import * as fs from "node:fs/promises";
import * as path from "node:path";
import { encodeAtBitrate, tagDeliverable } from "./ffmpeg.js";
import { KonteError, errorMessage } from "./errors.js";
import {
  planRenditionEncoding,
  renditionByteLimit,
  renditionFileName,
  renditionTooSmallError,
  shrinkVideoKbps,
  type RenditionEncoding,
} from "./rendition.js";
import type { Rendition } from "./types/index.js";
import { probeMediaDetail } from "./video-probe.js";

const MAX_PASSES = 3;

export type EncodedRendition = {
  rendition: Rendition;
  file: string;
  encoding: RenditionEncoding;
  bytes: number;
};

// Encode each rendition from the finished deliverable into `outputDir`, tagged as the deliverable
// is; the cap is held against the tagged file. A failed tag pass is a warning, as for the
// deliverable.
export async function writeRenditions(opts: {
  deliverable: string;
  outputDir: string;
  renditions: readonly Rendition[];
  tags: Record<string, string>;
  warnings: string[];
}): Promise<EncodedRendition[]> {
  const { deliverable, outputDir, renditions, tags, warnings } = opts;
  if (renditions.length === 0) return [];

  const detail = await probeMediaDetail(deliverable);
  const durationSec = detail?.durationSec;
  const size = detail?.video;
  if (!durationSec || !size) {
    throw new KonteError("FFMPEG_ERROR", `Cannot read ${deliverable} to encode its renditions`);
  }

  const encoded: EncodedRendition[] = [];
  for (const rendition of renditions) {
    const file = path.join(outputDir, renditionFileName(rendition));
    const limit = renditionByteLimit(rendition);
    const hasAudio = detail.audio !== null;
    let encoding = planRenditionEncoding({
      rendition,
      durationSec,
      hasAudio,
      size: { width: size.width, height: size.height },
    });
    if (!encoding) throw renditionTooSmallError(rendition, durationSec, hasAudio);

    let tagWarning: string | null = null;
    let bytes: number;
    for (let pass = 1; ; pass++) {
      await encodeAtBitrate({ inputFile: deliverable, outputFile: file, ...encoding });
      tagWarning = null;
      try {
        await tagDeliverable({ file, tags });
      } catch (err) {
        tagWarning = `could not tag ${path.basename(file)} with its manifest id: ${errorMessage(err)}`;
      }
      bytes = (await fs.stat(file)).size;
      if (bytes <= limit) break;
      const videoKbps = shrinkVideoKbps(encoding, bytes, limit);
      if (videoKbps === null || pass === MAX_PASSES) {
        await fs.rm(file, { force: true });
        throw new KonteError(
          "RENDITION_TOO_SMALL",
          `Rendition "${rendition.name}" came out ${bytes} bytes at ${encoding.videoKbps}k after ${pass} pass(es), over its ${rendition.maxMegabytes}MB — raise maxMegabytes`,
        );
      }
      encoding = { ...encoding, videoKbps };
    }
    if (tagWarning) warnings.push(tagWarning);
    encoded.push({ rendition, file, encoding, bytes });
  }
  return encoded;
}
