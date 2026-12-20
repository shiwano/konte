import {
  type GGen,
  type GGenBeatsContent,
  GGenError,
  type GGenTranscriptContent,
} from "@shiwano/ggen";
import { KonteError } from "../core/errors.js";
import { findWorkspaceRoot } from "../core/roots.js";
import type { HeardLanguage } from "../core/speech-languages.js";
import { freeLocalComfyUI } from "./free-comfyui.js";
import { ggenRoute } from "./routing.js";
import { forgetGGenSession, ggenFailure, ggenSession, workspaceGGenConfig } from "./session.js";

const TRANSCRIBE = "qwen3_asr/audio.transcribe";
const SEPARATE = "bs_roformer/audio.separate";
const BEATS = "beat_this/audio.analyze";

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
  language: HeardLanguage | null,
  onLog?: (line: string) => void,
): Promise<GGenTranscriptContent> {
  return inSession(
    within,
    TRANSCRIBE,
    async (ggen) => {
      const { transcript } = await ggen.generate(TRANSCRIBE, {
        inputs: { audios: [file] },
        params: language === null ? {} : { language },
      });
      return transcript.read();
    },
    onLog,
  );
}

/** Separate the WAV `file` into its voice (`vocalsWav`) and the rest (`instrumentalWav`). */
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
      const { vocals, instrumental } = await ggen.generate(SEPARATE, {
        inputs: { audios: [file] },
      });
      await Promise.all([vocals.save(out.vocalsWav), instrumental.save(out.instrumentalWav)]);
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
      const { beats } = await ggen.generate(BEATS, { inputs: { audios: [file] } });
      return beats.read();
    },
    onLog,
  );
}
