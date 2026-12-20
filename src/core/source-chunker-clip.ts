// A clip source is read as an original to adapt: every shot shown, in windows of about three minutes
// (`w1`, `w2` …) whose locators are the file's clock.
//
// The cuts and the heard words are read once per file and kept in the workspace by its sha256
// (`.konte/clip-readings/<sha>.json`), outside `chunks/`, which a recount clears. The structure is
// counted off that reading where it is there — windows snapped to the nearest cut — and off the
// length alone where it is not, so the locator check never decodes the picture. `konte source import
// clip` reads the cuts first, and recounts a structure counted without them.

import { existsSync, readFileSync, statSync } from "node:fs";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { writeFileAtomic } from "./atomic-write.js";
import { hashFile, shortHash } from "./content-hash.js";
import { FFMPEG_CONCURRENCY, mapConcurrent } from "./concurrency.js";
import {
  type ContactSheetCell,
  drawContactSheet,
  planContactSheetLayout,
} from "./contact-sheet.js";
import { KonteError, errorMessage } from "./errors.js";
import { x264Args } from "./ffmpeg.js";
import { runFfmpeg } from "./ffmpeg-exec.js";
import { formatClock } from "./format-duration.js";
import { separateVoice } from "../ggen/analyze.js";
import { formatClipClock } from "./source-locator.js";
import {
  INDEX_JSON,
  type SourceRef,
  type SourceChunker,
  type ChunkOptions,
  readSourceIndex,
  sourceChunksDir,
} from "./source-chunker.js";
import { hearFile } from "./speech-hearing.js";
import { detectSceneChanges, extractFrameAt, lastSeekableTime } from "./frame-extract.js";
import { probeHasAudio, probeVideo, type VideoProbeResult } from "./video-probe.js";

const READING_VERSION = 3;

export const WINDOW_SEC = 180;
// A window boundary moves to a cut at most this far from where three minutes put it.
const SNAP_SEC = 60;
// A shot longer than this shows a frame every `LONG_SHOT_STEP_SEC` instead of one.
const LONG_SHOT_SEC = 10;
const LONG_SHOT_STEP_SEC = 5;
const MIN_SHOT_SEC = 0.25;
const SCENE_THRESHOLD = 0.3;
const SHEET_CELLS = 30;

// The picture is read off a copy whose short side is this long.
const PROXY_SHORT_SIDE = 360;

// Fewer tokens than this off the separated voice is noise the separation let through, not a voice.
const MIN_HEARD_TOKENS = 3;
// A pause this long between two heard tokens starts a new line.
const HEARD_LINE_GAP_SEC = 1.5;

export const UNSNAPPED_NOTE =
  "windows cut every 3:00 off the length alone — konte source import clip snaps them to the cuts";

type Shot = { startSec: number; endSec: number };

export type HeardClipLine = { startSec: number; text: string };

type ClipReading = {
  version: number;
  durationSec: number;
  shots: Shot[];
  heard: { lang: string; lines: HeardClipLine[] } | null;
};

// `<workspace>/videos/<name>/source`.
function workspaceRootOf(src: SourceRef): string {
  return path.resolve(src.dir, "../../..");
}

function originalOf(src: SourceRef): string {
  return path.join(src.dir, src.file);
}

// One hash per file per process, keyed by its size and mtime.
const hashes = new Map<string, { key: string; sha256: string }>();

async function clipSha256(file: string): Promise<string> {
  const st = statSync(file);
  const key = `${st.size}:${st.mtimeMs}`;
  const known = hashes.get(file);
  if (known?.key === key) return known.sha256;
  const sha256 = await hashFile(file);
  hashes.set(file, { key, sha256 });
  return sha256;
}

async function readingFile(src: SourceRef): Promise<string> {
  return path.join(
    workspaceRootOf(src),
    ".konte",
    "clip-readings",
    `${await clipSha256(originalOf(src))}.json`,
  );
}

async function cachedReading(src: SourceRef): Promise<ClipReading | null> {
  try {
    const reading = JSON.parse(readFileSync(await readingFile(src), "utf-8")) as ClipReading;
    return reading.version === READING_VERSION ? reading : null;
  } catch {
    return null;
  }
}

/** `file`'s probe, refused where it holds no picture. */
async function probeClip(file: string): Promise<VideoProbeResult> {
  if (!existsSync(file) || !statSync(file).isFile()) {
    throw new KonteError("SOURCE_UNREADABLE", `No such file: ${file}`);
  }
  let probe: VideoProbeResult;
  try {
    probe = await probeVideo(file);
  } catch (err) {
    throw new KonteError("SOURCE_UNREADABLE", `${file} is not a video: ${errorMessage(err)}`);
  }
  if (probe.width <= 0 || probe.height <= 0 || probe.videoDuration <= 0) {
    throw new KonteError("SOURCE_UNREADABLE", `${file} holds no picture`);
  }
  return probe;
}

/** The shots between the cuts at `cuts`, dropping a cut closer than `MIN_SHOT_SEC` to either end. */
export function shotsBetween(cuts: readonly number[], durationSec: number): Shot[] {
  const bounds = [0];
  for (const cut of cuts) {
    if (cut - bounds.at(-1)! >= MIN_SHOT_SEC && durationSec - cut >= MIN_SHOT_SEC) bounds.push(cut);
  }
  bounds.push(durationSec);
  return bounds.slice(1).map((endSec, i) => ({ startSec: bounds[i]!, endSec }));
}

/** The heard tokens as lines, each with the clock it starts at, broken at each pause. */
export function heardLineSpans(
  tokens: readonly { text: string; startSec: number }[],
): HeardClipLine[] {
  const lines: HeardClipLine[] = [];
  let last = -Infinity;
  for (const token of tokens) {
    if (token.startSec - last > HEARD_LINE_GAP_SEC || lines.length === 0) {
      lines.push({ startSec: token.startSec, text: "" });
    }
    lines.at(-1)!.text += token.text;
    last = token.startSec;
  }
  return lines.map((l) => ({ ...l, text: l.text.trim() })).filter((l) => l.text !== "");
}

async function ffmpeg(args: string[], what: string): Promise<void> {
  await runFfmpeg(["-v", "error", "-y", ...args], what);
}

async function makeProxy(file: string, out: string): Promise<void> {
  const s = PROXY_SHORT_SIDE;
  await ffmpeg(
    [
      "-i",
      file,
      "-map",
      "0:v:0",
      "-an",
      "-vf",
      `scale='if(gt(iw,ih),-2,trunc(min(${s},iw)/2)*2)':'if(gt(iw,ih),trunc(min(${s},ih)/2)*2,-2)'`,
      ...x264Args({ crf: 26, preset: "ultrafast" }),
      out,
    ],
    "ffmpeg could not make the clip proxy",
  );
}

// The words the clip's separated voice is heard to say, and the language they are heard in.
async function hearVoice(
  workspaceRoot: string,
  file: string,
  workDir: string,
): Promise<{ lang: string; lines: HeardClipLine[] } | null> {
  await fs.mkdir(workDir, { recursive: true });
  const stereo = path.join(workDir, "mix.wav");
  await ffmpeg(
    ["-i", file, "-map", "0:a:0", "-ac", "2", "-ar", "44100", "-c:a", "pcm_s16le", stereo],
    "ffmpeg could not extract the clip's audio",
  );
  const vocals = path.join(workDir, "vocals.wav");
  await separateVoice(workspaceRoot, stereo, {
    vocalsWav: vocals,
    instrumentalWav: path.join(workDir, "instrumental.wav"),
  });
  const { heard, lang } = await hearFile(workspaceRoot, vocals, null, workDir);
  if (heard.length < MIN_HEARD_TOKENS || !lang) return null;
  return { lang, lines: heardLineSpans(heard) };
}

/** The clip's cuts and heard words, read off the file where the cache does not hold them. */
async function ensureClipReading(
  src: SourceRef,
  progress: (line: string) => void,
): Promise<ClipReading> {
  const cached = await cachedReading(src);
  if (cached) return cached;
  const file = originalOf(src);
  const probe = await probeClip(file);
  const out = await readingFile(src);
  await fs.mkdir(path.dirname(out), { recursive: true });
  const workDir = await fs.mkdtemp(`${out.slice(0, -".json".length)}-`);
  try {
    progress("scaling the picture down");
    const proxy = path.join(workDir, "proxy.mp4");
    await makeProxy(file, proxy);
    progress("finding the cuts");
    const cuts = await detectSceneChanges(proxy, SCENE_THRESHOLD, MIN_SHOT_SEC);
    const shots = shotsBetween(cuts, probe.videoDuration);

    let heard: ClipReading["heard"] = null;
    if (await probeHasAudio(file)) {
      progress("listening for a voice");
      heard = await hearVoice(workspaceRootOf(src), file, path.join(workDir, "voice"));
    }
    const reading: ClipReading = {
      version: READING_VERSION,
      durationSec: probe.duration,
      shots,
      heard,
    };
    await writeFileAtomic(out, `${JSON.stringify(reading)}\n`);
    return reading;
  } finally {
    await fs.rm(workDir, { recursive: true, force: true });
  }
}

/**
 * The windows `durationSec` splits into: about `WINDOW_SEC` each, every boundary moved to the cut
 * nearest it within `SNAP_SEC` where `cuts` are known, and a last window shorter than half of one
 * folded into the one before.
 */
export function clipWindows(durationSec: number, cuts: readonly number[] | null): Shot[] {
  const bounds = [0];
  while (bounds.at(-1)! + WINDOW_SEC < durationSec - WINDOW_SEC / 2) {
    const last = bounds.at(-1)!;
    const nominal = last + WINDOW_SEC;
    let snapped: number | null = null;
    for (const cut of cuts ?? []) {
      if (cut <= last + WINDOW_SEC / 2 || cut >= durationSec - WINDOW_SEC / 2) continue;
      const off = Math.abs(cut - nominal);
      if (off <= SNAP_SEC && (snapped === null || off < Math.abs(snapped - nominal))) snapped = cut;
    }
    bounds.push(snapped ?? nominal);
  }
  bounds.push(durationSec);
  return bounds.slice(1).map((endSec, i) => ({ startSec: bounds[i]!, endSec }));
}

/** The moments a window's sheets show: one per shot, one every 5 s of a shot past 10 s. */
export function windowFrameTimes(shots: readonly Shot[], from: number, to: number): number[] {
  const times: number[] = [];
  for (const shot of shots) {
    const start = Math.max(shot.startSec, from);
    const end = Math.min(shot.endSec, to);
    if (end <= start) continue;
    if (end - start <= LONG_SHOT_SEC) {
      times.push((start + end) / 2);
      continue;
    }
    for (let t = start + LONG_SHOT_STEP_SEC / 2; t < end; t += LONG_SHOT_STEP_SEC) times.push(t);
  }
  return times;
}

function shotsIn(shots: readonly Shot[], from: number, to: number): number {
  return shots.filter((s) => Math.min(s.endSec, to) > Math.max(s.startSec, from)).length;
}

function sheetName(stem: string, n: number): string {
  return `${stem}-${n}.jpg`;
}

// A frame is named after the original it was taken from, so a replaced file never serves an old one.
async function frameAt(src: SourceRef, probe: VideoProbeResult, sec: number): Promise<string> {
  const st = statSync(originalOf(src));
  const of = shortHash(`${st.size}:${st.mtimeMs}`);
  const out = path.join(sourceChunksDir(src), `frame-${of}-${Math.round(sec * 1000)}.png`);
  if (!existsSync(out)) {
    await extractFrameAt(
      originalOf(src),
      Math.min(sec, lastSeekableTime(probe.videoDuration, probe.fps)),
      out,
    );
  }
  return out;
}

/** The frame of a source clip at `sec`, at the file's own size, kept in its `chunks/`. */
export async function sourceClipFrameAt(
  src: SourceRef,
  sec: number,
): Promise<{ path: string; probe: VideoProbeResult }> {
  const probe = await probeClip(originalOf(src));
  if (sec < 0 || sec >= probe.videoDuration) {
    throw new KonteError(
      "INVALID_OPTION",
      `--at ${formatClipClock(sec)} is outside ${src.file}, which runs ${formatClock(probe.videoDuration)}`,
    );
  }
  return { path: await frameAt(src, probe, sec), probe };
}

/**
 * Reads the clip's cuts and heard words where the cache lacks them, and drops an `index.json` whose
 * windows were counted off the length alone, so the chunking that follows snaps them to the cuts.
 */
export async function prepareClipSource(
  src: SourceRef,
  progress: (line: string) => void,
): Promise<void> {
  await ensureClipReading(src, progress);
  const known = readSourceIndex(src);
  if (known?.kind === "clip" && known.notes.includes(UNSNAPPED_NOTE)) {
    await fs.rm(path.join(sourceChunksDir(src), INDEX_JSON), { force: true });
  }
}

export const CLIP_CHUNKER: SourceChunker = {
  excerptReadsChunk: false,
  kind: "clip",
  version: 2,

  async structure(src: SourceRef, _opts: ChunkOptions) {
    const reading = await cachedReading(src);
    const durationSec = reading?.durationSec ?? (await probeClip(originalOf(src))).duration;
    const cuts = reading ? reading.shots.slice(1).map((s) => s.startSec) : null;
    const windows = clipWindows(durationSec, cuts);
    const chunks = windows.map((w, i) => {
      const id = `w${i + 1}`;
      const length = formatClock(w.endSec - w.startSec);
      return {
        id,
        title: `${formatClipClock(w.startSec)}-${formatClipClock(w.endSec)}`,
        unit: id,
        from: w.startSec,
        to: w.endSec,
        size: reading
          ? `${length} · ${shotsIn(reading.shots, w.startSec, w.endSec)} shots`
          : length,
      };
    });
    const summary = [
      formatClock(durationSec),
      `${windows.length} window${windows.length === 1 ? "" : "s"}`,
      ...(reading ? [`${reading.shots.length.toLocaleString("en-US")} shots`] : []),
      ...(reading?.heard ? [`heard ${reading.heard.lang}`] : []),
    ].join(" · ");
    return {
      summary,
      notes: reading ? [] : [UNSNAPPED_NOTE],
      names: [],
      units: chunks.map((c) => ({ id: c.id, title: c.title })),
      chunks,
    };
  },

  async writeChunk(src, index, chunk, stem) {
    const entry = index.chunks.find((c) => c.id === chunk)!;
    const reading = await ensureClipReading(src, () => {});
    const probe = await probeClip(originalOf(src));
    const chunksDir = sourceChunksDir(src);
    await fs.mkdir(chunksDir, { recursive: true });
    const lastFrame = lastSeekableTime(probe.videoDuration, probe.fps);
    const times = windowFrameTimes(reading.shots, entry.from, entry.to);
    const aspect = probe.width / probe.height;
    const workDir = await fs.mkdtemp(path.join(chunksDir, `.${stem}-`));
    const sheets: string[] = [];
    try {
      const cells: ContactSheetCell[] = await mapConcurrent(
        times,
        FFMPEG_CONCURRENCY,
        async (t, i) => {
          const file = path.join(workDir, `f-${String(i).padStart(5, "0")}.jpg`);
          await extractFrameAt(originalOf(src), Math.min(t, lastFrame), file);
          return { label: formatClipClock(t), file, aspect };
        },
      );
      const maxCells = Math.min(SHEET_CELLS, Math.max(cells.length, 1));
      for (let at = 0; at < cells.length; at += SHEET_CELLS) {
        const page = cells.slice(at, at + SHEET_CELLS);
        const layout = planContactSheetLayout(maxCells, page.length, { aspect });
        const { bytes } = await drawContactSheet(page, layout);
        const name = sheetName(stem, sheets.length + 1);
        await fs.writeFile(path.join(chunksDir, name), bytes);
        sheets.push(`${name}  ${page[0]!.label}-${page.at(-1)!.label}  ${page.length} frame(s)`);
      }
    } finally {
      await fs.rm(workDir, { recursive: true, force: true });
    }
    const heard = (reading.heard?.lines ?? []).filter(
      (l) => l.startSec >= entry.from && l.startSec < entry.to,
    );
    const lines = [
      `# ${chunk}  ${entry.title ?? ""}`,
      "",
      reading.heard ? `Heard (${reading.heard.lang}):` : "Heard: nothing",
      ...heard.map((l) => `${formatClipClock(l.startSec)} ${l.text}`),
      "",
      "Sheets (one frame per shot, one every 5 s of a shot past 10 s, each labelled with its clock):",
      ...sheets.map((s) => `- ${s}`),
    ];
    // Last: its presence is what says the chunk is whole.
    await writeFileAtomic(path.join(chunksDir, `${stem}.md`), `${lines.join("\n")}\n`);
  },

  // The sheets are listed inside the md, which is written after them.
  chunkFiles(_index, _chunk, stem) {
    return [`${stem}.md`];
  },

  async excerpt(src, _index, _chunk, _stem, at) {
    const probe = await probeClip(originalOf(src));
    const moments = at.to > at.from ? [at.from, at.to] : [at.from];
    return { images: await Promise.all(moments.map((sec) => frameAt(src, probe, sec))) };
  },
};
