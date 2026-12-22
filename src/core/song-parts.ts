import * as fs from "node:fs";
import * as path from "node:path";
import { sha256Hex } from "./content-hash.js";
import { SEPARATE, separateVoice } from "../ggen/analyze.js";
import { runFfmpeg } from "./ffmpeg-exec.js";
import { songPartsVariantDir } from "./video-cache.js";

type SongPart = "vocals" | "instrumental";

type SongParts = Record<SongPart, string>;

// A take of the song separated into its voice and the rest, each a WAV on the take's own clock.
// Kept under the video's cache by the take's output hash and the separator, so each take is
// separated once.
export async function songParts(
  videoRoot: string,
  variant: { variantId: string; file: string; outputHash: string | null | undefined },
): Promise<SongParts> {
  const hash = variant.outputHash ?? sha256Hex(fs.readFileSync(variant.file));
  const dir = path.join(
    songPartsVariantDir(videoRoot, variant.variantId),
    sha256Hex(hash, SEPARATE),
  );
  const parts: SongParts = {
    vocals: path.join(dir, "vocals.wav"),
    instrumental: path.join(dir, "instrumental.wav"),
  };
  if (fs.existsSync(dir)) return parts;
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  const staging = fs.mkdtempSync(`${dir}-`);
  try {
    const stereo = path.join(staging, "song.wav");
    await runFfmpeg(
      [
        "-v",
        "quiet",
        "-y",
        "-i",
        variant.file,
        "-map",
        "0:a:0",
        "-ac",
        "2",
        "-ar",
        "44100",
        "-c:a",
        "pcm_s16le",
        stereo,
      ],
      "ffmpeg could not decode the song",
    );
    await separateVoice(videoRoot, stereo, {
      vocalsWav: path.join(staging, "vocals.wav"),
      instrumentalWav: path.join(staging, "instrumental.wav"),
    });
    fs.rmSync(stereo);
    try {
      fs.renameSync(staging, dir);
    } catch (err) {
      // Another run separated the same take meanwhile.
      if (!fs.existsSync(dir)) throw err;
    }
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
  return parts;
}
