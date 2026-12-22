import {
  type GGen,
  type GGenBeatsContent,
  GGenError,
  type GGenTranscriptContent,
} from "@shiwano/ggen";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { DEPTH_INPUT_SIZE, DEPTH_OPERATION, DEPTH_WEIGHTS } from "../core/depth-model.js";
import { KonteError } from "../core/errors.js";
import { makeWorkTmpDir } from "../core/exec-file.js";
import { runFfmpeg } from "../core/ffmpeg-exec.js";
import { findWorkspaceRoot } from "../core/roots.js";
import type { HeardLanguage } from "../core/speech-languages.js";
import { freeLocalComfyUI } from "./free-comfyui.js";
import { ggenRoute } from "./routing.js";
import { forgetGGenSession, ggenFailure, ggenSession, workspaceGGenConfig } from "./session.js";

const TRANSCRIBE = "qwen3_asr/audio.transcribe";
export const SEPARATE = "htdemucs/audio.separate";
const BEATS = "beat_this/audio.beats";

// Runs `run` in the session `kind`'s model routes to, for the workspace `within` lies in. A session
// that exited under it is replaced once.
async function inSession<T>(
  within: string,
  kind: string,
  run: (ggen: GGen) => Promise<T>,
  onLog?: (line: string) => void,
): Promise<T> {
  const workspaceRoot = await findWorkspaceRoot(within);
  if (workspaceRoot === null) {
    throw new KonteError("GGEN_ERROR", `${within} is in no konte workspace`);
  }
  const config = await workspaceGGenConfig(workspaceRoot);
  const { target } = ggenRoute(config, kind);
  try {
    if (target === "local" && config?.backend !== "cpu") {
      await freeLocalComfyUI(workspaceRoot, new AbortController().signal, onLog);
    }
    for (let reopened = false; ; reopened = true) {
      const ggen = await ggenSession(config, target, onLog);
      try {
        return await run(ggen);
      } catch (error) {
        if (!(error instanceof GGenError) || error.code !== "PROCESS_EXITED") throw error;
        forgetGGenSession(config, target);
        if (reopened) throw error;
      }
    }
  } catch (error) {
    throw ggenFailure(error, target, kind);
  }
}

/**
 * What the WAV `file` is heard to say, in `language`, or in the language qwen3_asr tells where
 * null.
 */
export function transcribe(
  within: string,
  file: string,
  language: HeardLanguage,
  onLog?: (line: string) => void,
): Promise<GGenTranscriptContent> {
  return inSession(
    within,
    TRANSCRIBE,
    async (ggen) => {
      const { transcript } = await ggen.run(TRANSCRIBE, {
        inputs: { audios: [file] },
        params: { language },
      });
      return transcript.read();
    },
    onLog,
  );
}

/**
 * Separate the WAV `file` into its voice (`vocalsWav`) and the rest (`instrumentalWav`), the sum of
 * every other stem.
 */
export function separateVoice(
  within: string,
  file: string,
  out: { vocalsWav: string; instrumentalWav: string },
  onLog?: (line: string) => void,
): Promise<void> {
  return inSession(
    within,
    SEPARATE,
    async (ggen) => {
      const { vocals, drums, bass, other } = await ggen.run(SEPARATE, {
        inputs: { audios: [file] },
      });
      const rest = [drums, bass, other].map((stem) =>
        path.join(path.dirname(out.instrumentalWav), `${stem.name}.wav`),
      );
      try {
        await Promise.all([
          vocals.save(out.vocalsWav),
          drums.save(rest[0]!),
          bass.save(rest[1]!),
          other.save(rest[2]!),
        ]);
        await runFfmpeg(
          [
            "-v",
            "quiet",
            "-y",
            ...rest.flatMap((f) => ["-i", f]),
            "-filter_complex",
            `amix=inputs=${rest.length}:normalize=0`,
            "-c:a",
            "pcm_f32le",
            out.instrumentalWav,
          ],
          "ffmpeg could not sum the instrumental stems",
        );
      } finally {
        await Promise.all(rest.map((f) => fs.rm(f, { force: true })));
      }
    },
    onLog,
  );
}

/** The seconds of every beat and bar head Beat This! hears in the WAV `file`. */
export function analyzeBeats(
  within: string,
  file: string,
  onLog?: (line: string) => void,
): Promise<GGenBeatsContent> {
  return inSession(
    within,
    BEATS,
    async (ggen) => {
      const { beats } = await ggen.run(BEATS, { inputs: { audios: [file] } });
      return beats.read();
    },
    onLog,
  );
}

/** One picture's geometry: camera-space points per pixel, x right, y down, z forward, at one unknown scale. */
export type PictureGeometry = {
  width: number;
  height: number;
  points: Float32Array;
  // The 3×3 camera matrix in pixels, row by row.
  intrinsics: number[][];
};

/** The geometry Depth Anything 3 Base reads off the PNG `file`. */
export function estimateGeometry(
  within: string,
  file: string,
  onLog?: (line: string) => void,
): Promise<PictureGeometry> {
  return inSession(
    within,
    DEPTH_OPERATION,
    async (ggen) => {
      const { points, intrinsics, depth, confidence } = await ggen.run(DEPTH_OPERATION, {
        inputs: { images: [file] },
        params: { inputSize: DEPTH_INPUT_SIZE },
        components: { model: DEPTH_WEIGHTS },
      });
      // An output left unsaved stays in the session until it closes, so every one is moved here.
      const dir = await makeWorkTmpDir("konte-geometry-");
      try {
        await Promise.all(
          [points, intrinsics, depth, confidence].map((output) =>
            output.save(path.join(dir, output.name)),
          ),
        );
        const bytes = await fs.readFile(points.file);
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        return {
          width: points.width,
          height: points.height,
          points: new Float32Array(copy.buffer),
          intrinsics: (await intrinsics.read()).matrix,
        };
      } finally {
        await fs.rm(dir, { recursive: true, force: true });
      }
    },
    onLog,
  );
}
