import { describe, expect, it } from "vitest";
import type { VideoDefinition } from "../types/index.js";
import {
  minRenditionMegabytes,
  planRenditionEncoding,
  renditionFrameSize,
  shrinkVideoKbps,
} from "../rendition.js";
import { starvedRenditions } from "../rendition-starved.js";

const FHD = { width: 1920, height: 1080 };

describe("planRenditionEncoding", () => {
  it("splits the budget between picture and sound, under the cap", () => {
    const enc = planRenditionEncoding({
      rendition: { name: "x", maxMegabytes: 10 },
      durationSec: 60,
      hasAudio: true,
      size: FHD,
    })!;
    expect(enc.audioKbps).toBe(127);
    expect(enc.videoKbps).toBe(1266 - 127);
    expect(((enc.videoKbps + enc.audioKbps!) * 1000 * 60) / 8).toBeLessThan(10_000_000);
  });

  it("encodes at the deliverable's frame unless a height is named", () => {
    const at = (height?: number) =>
      planRenditionEncoding({
        rendition: { name: "x", maxMegabytes: 1, ...(height ? { height } : {}) },
        durationSec: 30,
        hasAudio: true,
        size: FHD,
      })!.size;
    expect(at()).toEqual(FHD);
    expect(at(540)).toEqual({ width: 960, height: 540 });
  });

  it("gives the whole budget to the picture when there is no sound", () => {
    const enc = planRenditionEncoding({
      rendition: { name: "x", maxMegabytes: 10 },
      durationSec: 60,
      hasAudio: false,
      size: FHD,
    })!;
    expect(enc).toMatchObject({ videoKbps: 1266, audioKbps: null });
  });

  it("refuses a budget that would starve the picture", () => {
    expect(
      planRenditionEncoding({
        rendition: { name: "x", maxMegabytes: 1 },
        durationSec: 600,
        hasAudio: true,
        size: FHD,
      }),
    ).toBeNull();
  });
});

describe("renditionFrameSize", () => {
  it("keeps the deliverable's frame when no height is named, however tight the cap", () => {
    expect(renditionFrameSize(FHD, undefined)).toEqual(FHD);
  });

  it("scales down to the named height, keeping the aspect on an even width", () => {
    expect(renditionFrameSize(FHD, 720)).toEqual({ width: 1280, height: 720 });
    expect(renditionFrameSize({ width: 1248, height: 704 }, 480)).toEqual({
      width: 850,
      height: 480,
    });
  });

  it("never enlarges past the deliverable", () => {
    expect(renditionFrameSize(FHD, 2160)).toEqual(FHD);
  });
});

describe("minRenditionMegabytes", () => {
  it("leaves room for the sound only when there is sound", () => {
    expect(minRenditionMegabytes(120, true)).toBeGreaterThan(minRenditionMegabytes(120, false));
  });
});

describe("starvedRenditions", () => {
  const video = (renditions: Array<{ name: string; maxMegabytes: number }>, song?: string) =>
    ({
      shots: [{ duration: 60 }, { duration: 60 }],
      export: { renditions },
      ...(song ? { song } : {}),
    }) as unknown as VideoDefinition;

  it("names a cap the cut cannot fit even without sound, with the cap that would", () => {
    const min = minRenditionMegabytes(120, false);
    expect(
      starvedRenditions(
        video([
          { name: "ok", maxMegabytes: min },
          { name: "tiny", maxMegabytes: min * 0.9 },
        ]),
      ),
    ).toEqual([{ name: "tiny", minMegabytes: Math.ceil(min * 10) / 10 }]);
  });

  const between = (minRenditionMegabytes(120, false) + minRenditionMegabytes(120, true)) / 2;

  it("passes a cap that fits the picture but not a sound the definition leaves open", () => {
    expect(starvedRenditions(video([{ name: "x", maxMegabytes: between }]))).toEqual([]);
  });

  it("counts the sound when the song settles it", () => {
    expect(
      starvedRenditions(video([{ name: "x", maxMegabytes: between }], "reference:song")),
    ).toEqual([{ name: "x", minMegabytes: Math.ceil(minRenditionMegabytes(120, true) * 10) / 10 }]);
  });
});

describe("shrinkVideoKbps", () => {
  const enc = { videoKbps: 1000, audioKbps: 96, size: FHD };

  it("lowers the bitrate in proportion to the overshoot", () => {
    expect(shrinkVideoKbps(enc, 11_000_000, 10_000_000)).toBe(863);
  });

  it("gives up when the next pass would starve the picture", () => {
    expect(shrinkVideoKbps({ ...enc, videoKbps: 120 }, 20_000_000, 10_000_000)).toBeNull();
  });
});
