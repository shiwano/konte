import { describe, expect, it } from "vitest";
import { Audio, Composition } from "../dsl/composition/index.js";
import { defineComfyAsset } from "../dsl/comfy-asset.js";
import { asset, defineDirection, defineVideo } from "../dsl/index.js";
import { computeExportPlanDigest, computeExportSignature } from "../export-signature.js";
import type { VideoDefinition } from "../types/index.js";
import { directionDefaults } from "./helpers/direction.js";
import { ASSET_SITES } from "../dsl/adapter.js";

const voice = defineComfyAsset({
  allowedIn: ASSET_SITES,
  workflow: "voice.json",
  description: "test adapter",
  inputs: { text: { nodeId: "3", field: "text", type: "string" } },
  outputs: { result: { nodeId: "9", type: "audio" } },
});

const direction = defineDirection({
  ...directionDefaults,
  sequence: {
    lens: "mini-drama",
    pleasure: "cute",
    shots: [{ kind: "graphic", id: "01", role: "hero", action: "the title card", duration: 2 }],
  },
});

const cut = (title: string, lineStart?: number) =>
  defineVideo(direction, {
    timeline: ({ graphicShot }) => ({
      shots: graphicShot("01", () => (
        <Composition>
          <div id="title">{title}</div>
          {lineStart !== undefined ? (
            <Audio src={asset("line", voice, { text: "hello" })} start={lineStart} />
          ) : null}
        </Composition>
      )),
    }),
  }) as unknown as VideoDefinition;

function makeVideo(over: Partial<VideoDefinition> = {}): VideoDefinition {
  return {
    stage: "video",
    format: { fps: 24, size: { width: 100, height: 100 } },
    shots: [{ id: "01", duration: 2, action: "i", assets: {} }],
    ...over,
  } as unknown as VideoDefinition;
}

describe("computeExportSignature", () => {
  it("is stable for an unchanged definition", () => {
    expect(computeExportSignature(cut("konte", 0))).toBe(computeExportSignature(cut("konte", 0)));
  });

  it("changes when a shot's picture changes", () => {
    expect(computeExportSignature(cut("konte"))).not.toBe(computeExportSignature(cut("nazuna")));
  });

  it("changes when a shot's audio changes", () => {
    expect(computeExportSignature(cut("konte", 0))).not.toBe(
      computeExportSignature(cut("konte", 0.5)),
    );
  });

  it("changes when a timeline soundtrack changes", () => {
    const a = makeVideo();
    const b = makeVideo({
      timelineSoundtracks: [
        {
          __soundtrackEntry: true,
          id: "bgm",
          src: { src: "__konte:reference:bgm__" },
          options: {},
        },
      ],
    } as unknown as Partial<VideoDefinition>);
    expect(computeExportSignature(a)).not.toBe(computeExportSignature(b));
  });

  it("changes when the delivery config changes", () => {
    const a = makeVideo();
    const b = makeVideo({
      export: { delivery: { size: { width: 200, height: 200 } } },
    } as unknown as Partial<VideoDefinition>);
    expect(computeExportSignature(a)).not.toBe(computeExportSignature(b));
  });

  it("changes when a rendition's cap changes", () => {
    const at = (maxMegabytes: number) =>
      makeVideo({
        export: { renditions: [{ name: "discord", maxMegabytes }] },
      } as unknown as Partial<VideoDefinition>);
    expect(computeExportSignature(at(10))).not.toBe(computeExportSignature(at(8)));
  });

  it("rejects a rendition named after the deliverable, or named twice", () => {
    const withRenditions =
      (renditions: Array<{ name: string; maxMegabytes: number; height?: number }>) => () =>
        defineVideo(direction, {
          export: { renditions },
          timeline: ({ graphicShot }) => ({
            shots: graphicShot("01", () => <Composition />),
          }),
        });
    expect(withRenditions([{ name: "video", maxMegabytes: 10 }])).toThrow(/reserved/);
    expect(
      withRenditions([
        { name: "a", maxMegabytes: 10 },
        { name: "a", maxMegabytes: 20 },
      ]),
    ).toThrow(/declared twice/);
    expect(withRenditions([{ name: "Video", maxMegabytes: 10 }])).toThrow(/reserved/);
    expect(
      withRenditions([
        { name: "Discord", maxMegabytes: 10 },
        { name: "discord", maxMegabytes: 20 },
      ]),
    ).toThrow(/ignoring case/);
    expect(withRenditions([{ name: "NUL", maxMegabytes: 10 }])).toThrow(/Windows device name/);
    expect(withRenditions([{ name: "com1", maxMegabytes: 10 }])).toThrow(/Windows device name/);
    expect(withRenditions([{ name: "a.b", maxMegabytes: 10 }])).toThrow(/Invalid rendition name/);
    expect(withRenditions([{ name: "a", maxMegabytes: 0 }])).toThrow(/positive/);
    expect(withRenditions([{ name: "a", maxMegabytes: 10, height: 721 }])).toThrow(/even integer/);
  });
});

describe("computeExportPlanDigest", () => {
  it("is stable for an unchanged definition and covers the signature", () => {
    expect(computeExportPlanDigest(cut("konte"))).toBe(computeExportPlanDigest(cut("konte")));
    expect(computeExportPlanDigest(cut("konte"))).not.toBe(computeExportPlanDigest(cut("nazuna")));
  });

  it("changes when the direction hands a shot a different length", () => {
    const a = makeVideo({
      shots: [{ id: "01", duration: 1, action: "i", assets: {} }],
    } as unknown as Partial<VideoDefinition>);
    const b = makeVideo({
      shots: [{ id: "01", duration: 1.5, action: "i", assets: {} }],
    } as unknown as Partial<VideoDefinition>);
    expect(computeExportSignature(a)).toBe(computeExportSignature(b));
    expect(computeExportPlanDigest(a)).not.toBe(computeExportPlanDigest(b));
  });
});
