import { KonteError } from "./errors.js";
import type { Rendition } from "./types/index.js";

export const DELIVERABLE_NAME = "video";

export const BYTES_PER_MEGABYTE = 1_000_000;

// Container overhead and rate-control drift.
const BITRATE_MARGIN = 0.95;
const MIN_VIDEO_KBPS = 100;
const MIN_AUDIO_KBPS = 64;
const MAX_AUDIO_KBPS = 128;
const AUDIO_SHARE = 0.1;

export type RenditionEncoding = {
  videoKbps: number;
  audioKbps: number | null;
  size: { width: number; height: number };
};

export function renditionFileName(rendition: Rendition): string {
  return `${rendition.name}.mp4`;
}

export function renditionByteLimit(rendition: Rendition): number {
  return Math.floor(rendition.maxMegabytes * BYTES_PER_MEGABYTE);
}

function totalKbps(maxMegabytes: number, durationSec: number): number {
  return Math.floor((maxMegabytes * BYTES_PER_MEGABYTE * 8 * BITRATE_MARGIN) / durationSec / 1000);
}

function audioKbpsFor(total: number): number {
  return Math.min(MAX_AUDIO_KBPS, Math.max(MIN_AUDIO_KBPS, Math.round(total * AUDIO_SHARE)));
}

// The smallest `maxMegabytes` that leaves a picture worth encoding over `durationSec`.
export function minRenditionMegabytes(durationSec: number, hasAudio: boolean): number {
  const kbps = MIN_VIDEO_KBPS + (hasAudio ? MIN_AUDIO_KBPS : 0);
  return (kbps * 1000 * durationSec) / 8 / BITRATE_MARGIN / BYTES_PER_MEGABYTE;
}

function even(n: number): number {
  return Math.max(2, Math.floor(n / 2) * 2);
}

// The deliverable's frame, or one scaled down to `height` keeping its aspect. Never enlarged.
export function renditionFrameSize(
  source: { width: number; height: number },
  height: number | undefined,
): { width: number; height: number } {
  if (height === undefined || height >= source.height) return source;
  return { width: even((source.width * height) / source.height), height };
}

export function planRenditionEncoding(opts: {
  rendition: Rendition;
  durationSec: number;
  hasAudio: boolean;
  size: { width: number; height: number };
}): RenditionEncoding | null {
  const { rendition, durationSec, hasAudio, size } = opts;
  const total = totalKbps(rendition.maxMegabytes, durationSec);
  const audioKbps = hasAudio ? audioKbpsFor(total) : null;
  const videoKbps = total - (audioKbps ?? 0);
  if (videoKbps < MIN_VIDEO_KBPS) return null;
  return { videoKbps, audioKbps, size: renditionFrameSize(size, rendition.height) };
}

// The video bitrate for another pass after one came out `bytes` long, or null when it would starve
// the picture.
export function shrinkVideoKbps(
  encoding: RenditionEncoding,
  bytes: number,
  limit: number,
): number | null {
  const next = Math.floor(encoding.videoKbps * ((limit * BITRATE_MARGIN) / bytes));
  return next >= MIN_VIDEO_KBPS && next < encoding.videoKbps ? next : null;
}

export function roundUpTenth(mb: number): number {
  return Math.ceil(mb * 10) / 10;
}

export function renditionTooSmallError(
  rendition: Rendition,
  durationSec: number,
  hasAudio: boolean,
): KonteError {
  const min = roundUpTenth(minRenditionMegabytes(durationSec, hasAudio));
  return new KonteError(
    "RENDITION_TOO_SMALL",
    `Rendition "${rendition.name}": ${rendition.maxMegabytes}MB cannot hold ${Math.round(durationSec * 10) / 10}s of video${hasAudio ? " with its sound" : ""} — set maxMegabytes to at least ${min}`,
  );
}
