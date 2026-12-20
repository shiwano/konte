import { mkdirSync, readFileSync } from "node:fs";
import type { GGenTranscriptContent } from "@shiwano/ggen";
import * as path from "node:path";
import { transcribe } from "../ggen/analyze.js";
import { writeFileAtomic } from "./atomic-write.js";
import { definitionForAddress, type StageDefinitions } from "./definition-hashes.js";
import { tryParseAddress } from "./address.js";
import { collectShots } from "./direction-frames.js";
import type { Direction } from "./dsl/direction.js";
import { type HearingProfile, loadHearing } from "./hearing/index.js";
import { KonteError } from "./errors.js";
import { lineMishearing, type SaidLine } from "./line-hearing.js";
import { carriedSpelling } from "./spoken-text.js";
import { lineText } from "./types/script.js";
import { spokenLinesAt } from "./prompt-check.js";
import { runFfmpeg } from "./ffmpeg-exec.js";
import { heardLanguage } from "./speech-languages.js";
import { type HeardSpeech, HeardSpeechSchema } from "./types/index.js";
import { variantDir } from "./variant-dir.js";

const HEARD_SPEECH_FILE = "heard.json";
// The rate qwen3_asr reads.
const HEARING_RATE = 16000;

/**
 * A transcript's spans as tokens on its audio's clock, each carrying the transcript's text since
 * the last.
 */
export function heardTokens(
  transcript: Pick<GGenTranscriptContent, "text" | "spans">,
): HeardSpeech["heard"] {
  let at = 0;
  return transcript.spans.map((span) => {
    const found = transcript.text.indexOf(span.text, at);
    const text = found < 0 ? span.text : transcript.text.slice(at, found + span.text.length);
    if (found >= 0) at = found + span.text.length;
    return { text, startSec: Math.round(span.start * 1000) / 1000 };
  });
}

/**
 * What the first audio stream of `file` (an audio or a video file) is heard to say, token by token
 * on the file's clock, and the language it is heard in: `lang` (a BCP 47 tag `recognizesSpeechIn`
 * accepts), or the one qwen3_asr tells where null. `root` is a directory of the workspace; `workDir`
 * holds the audio sent.
 */
export async function hearFile(
  root: string,
  file: string,
  lang: string | null,
  workDir: string,
  onLog?: (line: string) => void,
): Promise<{ heard: HeardSpeech["heard"]; lang: string | null }> {
  const language = lang === null ? null : heardLanguage(lang);
  if (lang !== null && language === null) {
    throw new KonteError("VALIDATION_FAILED", `Speech in "${lang}" is not recognized.`);
  }
  mkdirSync(workDir, { recursive: true });
  const wav = path.join(workDir, "heard.wav");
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
      String(HEARING_RATE),
      "-c:a",
      "pcm_s16le",
      wav,
    ],
    "ffmpeg could not extract the audio to hear",
  );
  const transcript = await transcribe(root, wav, language, onLog);
  return { heard: heardTokens(transcript), lang: transcript.language };
}

export async function hearSpeech(
  root: string,
  file: string,
  lang: string,
  workDir: string,
  onLog?: (line: string) => void,
): Promise<HeardSpeech["heard"]> {
  return (await hearFile(root, file, lang, workDir, onLog)).heard;
}

function heardSpeechPath(videoRoot: string, address: string, variantId: string): string {
  return path.join(variantDir(videoRoot, address, variantId), HEARD_SPEECH_FILE);
}

export async function writeHeardSpeech(
  videoRoot: string,
  address: string,
  variantId: string,
  speech: HeardSpeech,
): Promise<void> {
  await writeFileAtomic(
    heardSpeechPath(videoRoot, address, variantId),
    `${JSON.stringify(speech, null, 2)}\n`,
  );
}

// What the take is heard to say, null where it was never heard or was heard off other bytes.
export function readHeardSpeech(
  videoRoot: string,
  address: string,
  variantId: string,
  outputHash: string | null | undefined,
): HeardSpeech["heard"] | null {
  if (!outputHash) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(heardSpeechPath(videoRoot, address, variantId), "utf-8"));
  } catch {
    return null;
  }
  const parsed = HeardSpeechSchema.safeParse(raw);
  if (!parsed.success || parsed.data.outputHash !== outputHash) return null;
  return parsed.data.heard;
}

export function heardText(heard: HeardSpeech["heard"]): string {
  return heard
    .map((t) => t.text)
    .join("")
    .trim();
}

// The lines a take at `address` owes, read off the stage that defines it.
function linesOwedAt(definitions: StageDefinitions, address: string): string[] {
  const def = definitionForAddress(definitions, address);
  return def ? spokenLinesAt(def.prompts ?? [], address) : [];
}

/**
 * The lines a take owes, as the direction writes them (`lines`, in the order the take says them,
 * numbered by the shot's script) and as its prompt spells them (`owed`). A take no shot's script
 * answers for is owed its prompt's words, numbered in order, and is not `scripted`.
 */
export type SaidLines = { lines: SaidLine[]; owed: string[]; scripted: boolean };

export function linesSaidAt(
  definitions: StageDefinitions,
  direction: Direction | null,
  address: string,
): SaidLines {
  const owed = linesOwedAt(definitions, address);
  const fallback = {
    lines: owed.map((text, i) => ({ text, number: i + 1 })),
    owed,
    scripted: false,
  };
  const def = definitionForAddress(definitions, address);
  const parsed = tryParseAddress(address);
  if (!direction || !def || !("stage" in def) || parsed?.kind !== "shot") return fallback;
  const shot = collectShots(direction).find((s) => s.id === parsed.shotId);
  const script = shot && "script" in shot ? (shot.script ?? []) : [];
  const words = owed.join(" ");
  const matched = script.flatMap((line, i) => {
    const spelling = carriedSpelling(def, parsed.shotId, owed, line);
    return spelling === null ? [] : [{ text: lineText(line), number: i + 1, spelling }];
  });
  // Each line is said where its words occur and no longer line the take says already stands, the
  // longest claiming first.
  const claimed: [number, number][] = [];
  const free = (at: number, end: number) => claimed.every(([s, e]) => end <= s || e <= at);
  const lines = [...matched]
    .sort((x, y) => y.spelling.length - x.spelling.length)
    .flatMap((m) => {
      for (let at = words.indexOf(m.spelling); at >= 0; at = words.indexOf(m.spelling, at + 1)) {
        if (!free(at, at + m.spelling.length)) continue;
        claimed.push([at, at + m.spelling.length]);
        return [{ text: m.text, number: m.number, at }];
      }
      return [];
    })
    .sort((x, y) => x.at - y.at || x.number - y.number)
    .map(({ text, number }) => ({ text, number }));
  return lines.length > 0 ? { lines, owed, scripted: true } : fallback;
}

/**
 * What a take gets wrong of the lines it owes, heard as `hearing` hears their language, as clauses,
 * or null where it says them. A respelled line is judged as the direction writes it and as the
 * prompt spells it, and is wrong only where both are.
 */
export function takeMishearing(
  said: Pick<SaidLines, "lines" | "owed">,
  heard: HeardSpeech["heard"],
  hearing: HearingProfile,
): string | null {
  const wrong = lineMishearing(said.lines, heard, hearing);
  if (!wrong) return null;
  const respelled = said.owed.join(" ") !== said.lines.map((l) => l.text).join(" ");
  if (!respelled) return wrong;
  const owedLines = said.owed.map((text, i) => ({ text, number: i + 1 }));
  return lineMishearing(owedLines, heard, hearing) ? wrong : null;
}

// What a take gets wrong of the lines it owes, written in `lang`, as `heard "…" — <what>`, or null
// where it says them or was never heard.
export async function variantMishearing(
  videoRoot: string,
  address: string,
  variantId: string,
  outputHash: string | null | undefined,
  said: SaidLines,
  lang: string,
): Promise<string | null> {
  if (said.lines.length === 0) return null;
  const heard = readHeardSpeech(videoRoot, address, variantId, outputHash);
  if (!heard) return null;
  const wrong = takeMishearing(said, heard, await loadHearing(lang));
  return wrong ? `heard "${heardText(heard)}" — ${wrong}` : null;
}
