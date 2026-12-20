import * as fs from "node:fs";
import { detectBeats } from "./beat-this.js";
import { errorMessage } from "./errors.js";
import { runFfmpeg } from "./ffmpeg-exec.js";
import { ANALYSIS_RATE, readSongBeat, readSungPhrases } from "./song-beat.js";
import { songParts } from "./song-parts.js";
import { formatSongTempo, songTempo } from "./song-variant.js";
import { recognizesSpeechIn } from "./speech-languages.js";
import { hearSpeech } from "./speech-hearing.js";
import type { SongReading } from "./types/index.js";

async function decodeMono(file: string): Promise<Float32Array> {
  const { stdout } = await runFfmpeg(
    [
      "-v",
      "quiet",
      "-i",
      file,
      "-map",
      "0:a:0",
      "-ac",
      "1",
      "-ar",
      String(ANALYSIS_RATE),
      "-f",
      "f32le",
      "-",
    ],
    "ffmpeg could not decode the audio",
    { encoding: "buffer" },
  );
  const copy = new Uint8Array(stdout.byteLength - (stdout.byteLength % 4));
  copy.set(stdout.subarray(0, copy.byteLength));
  return new Float32Array(copy.buffer);
}

/**
 * Read one take of the song: its beats off the mix by Beat This!, and where it is sung and what it is
 * heard to sing off the vocal track ggen separates from it. A separation that fails leaves `phrases`
 * and `heard` null, a recognition that fails `heard` alone, and says why in `log`; the clock still
 * stands.
 */
export async function analyzeSongVariant(opts: {
  variantId: string;
  file: string;
  outputHash: string | null | undefined;
  videoRoot: string;
  // The language the lyrics are sung in.
  lang: string;
  // A scratch directory under the video, removed when the analysis ends.
  workDir: string;
  log: (line: string) => void;
}): Promise<SongReading> {
  try {
    const heardBeats = await detectBeats(opts.videoRoot, opts.file, opts.workDir, opts.log);
    const beat = readSongBeat(await decodeMono(opts.file), heardBeats);
    const beatZero = beat.beats[beat.firstBeat];
    opts.log(
      `Clock: ${beat.beats.length} beat(s), ${formatSongTempo(songTempo(beat))}, ` +
        `${beat.beatsPerBar}/bar, beat 0 at ${beatZero ?? 0}s, ` +
        `${beat.sectionSecs.length} section boundary candidate(s)`,
    );

    let phrases: SongReading["phrases"] = null;
    let heard: SongReading["heard"] = null;
    try {
      const { vocals } = await songParts(opts.videoRoot, {
        variantId: opts.variantId,
        file: opts.file,
        outputHash: opts.outputHash,
      });
      const voice = await decodeMono(vocals);
      phrases = readSungPhrases(voice);
      opts.log(`Singing: ${phrases.length} sung stretch(es)`);
      if (!recognizesSpeechIn(opts.lang)) {
        opts.log(`Warning: speech in ${opts.lang} is not recognized, so no line is placed`);
      } else {
        try {
          heard = await hearSpeech(opts.videoRoot, vocals, opts.lang, opts.workDir, opts.log);
          opts.log(`Heard: ${heard.length} token(s)`);
        } catch (err) {
          opts.log(
            `Warning: the vocal track could not be recognized, so no line is placed: ${errorMessage(err)}`,
          );
        }
      }
    } catch (err) {
      opts.log(
        `Warning: the vocal track could not be separated, so no line is placed: ${errorMessage(err)}`,
      );
    }

    return {
      beats: beat.beats,
      firstBeat: beat.firstBeat,
      beatsPerBar: beat.beatsPerBar,
      sectionSecs: beat.sectionSecs,
      phrases,
      heard,
    };
  } finally {
    fs.rmSync(opts.workDir, { recursive: true, force: true });
  }
}
