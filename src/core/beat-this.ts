import { mkdirSync } from "node:fs";
import * as path from "node:path";
import { analyzeBeats } from "../ggen/analyze.js";
import { runFfmpeg } from "./ffmpeg-exec.js";
import { mediaDurationSec } from "./variant-media.js";
import { probeMediaInfo } from "./video-probe.js";

// The rate Beat This! reads.
const SAMPLE_RATE = 22050;

/** Each bar head moved onto its nearest beat (the earlier on a tie), deduplicated, ascending. */
export function snapDownbeats(beats: readonly number[], downbeats: readonly number[]): number[] {
  if (beats.length === 0) return [...new Set(downbeats)].sort((a, b) => a - b);
  const snapped = downbeats.map((d) => {
    let best = beats[0]!;
    for (const b of beats) if (Math.abs(b - d) < Math.abs(best - d)) best = b;
    return best;
  });
  return [...new Set(snapped)].sort((a, b) => a - b);
}

/**
 * Take-seconds of every beat and bar head Beat This! hears in the first audio stream of `file`,
 * ascending, and how long that stream runs. `root` is a directory of the workspace; `workDir` holds
 * the audio sent.
 */
export async function detectBeats(
  root: string,
  file: string,
  workDir: string,
  onLog?: (line: string) => void,
): Promise<{ beats: number[]; downbeats: number[]; durationSec: number }> {
  mkdirSync(workDir, { recursive: true });
  const wav = path.join(workDir, "beats.wav");
  await runFfmpeg(
    [
      "-v",
      "quiet",
      "-y",
      "-i",
      file,
      "-map",
      "0:a:0",
      "-ac",
      "1",
      "-ar",
      String(SAMPLE_RATE),
      "-c:a",
      "pcm_s16le",
      wav,
    ],
    "ffmpeg could not extract the audio to beat-track",
  );
  const [{ beats, downbeats }, media] = await Promise.all([
    analyzeBeats(root, wav, onLog),
    probeMediaInfo(wav),
  ]);
  return {
    beats,
    downbeats: snapDownbeats(beats, downbeats),
    durationSec: mediaDurationSec(media) ?? 0,
  };
}
