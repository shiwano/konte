import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { withMovedTakes } from "../export-takes.js";
import { StateManager } from "../state/index.js";
import type { LastExport } from "../status-sections.js";
import type { VideoDefinition } from "../types/index.js";

const OUTPUT_FILE = "dist/video/20260716T000000000/video.mp4";

let tmpDir: string;
let manager: StateManager;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "konte-export-takes-"));
  manager = await StateManager.init(tmpDir);
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

function accept(address: string): string {
  const variantId = manager.reserveVariantId(address);
  manager.getAssetState(address).variants![variantId]!.file = `assets/${variantId}.mp4`;
  manager.setAccepted(address, variantId);
  return variantId;
}

async function writeManifest(variants: Record<string, string>): Promise<void> {
  const manifest = {
    id: "mf-test",
    konteVersion: "0.0.0",
    renderedAt: "2026-07-16T00:00:00.000Z",
    exportSignature: "sig",
    allowUnaccepted: false,
    fps: 24,
    size: { width: 1280, height: 720 },
    canvas: { width: 1280, height: 720 },
    deliveryUpscale: false,
    thumbnail: null,
    renditions: [],
    variants: Object.fromEntries(
      Object.entries(variants).map(([address, variantId]) => [
        address,
        { variantId, accepted: true },
      ]),
    ),
    shots: [],
    warnings: [],
  };
  const file = path.join(tmpDir, path.dirname(OUTPUT_FILE), "manifest.json");
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(manifest));
}

function delivered(over: Partial<LastExport> = {}): LastExport {
  return {
    label: "video",
    noDelivery: false,
    outputFile: OUTPUT_FILE,
    completedAt: null,
    outOfDate: false,
    ...over,
  };
}

async function outOfDate(
  last = delivered(),
  video: VideoDefinition | null = null,
): Promise<boolean> {
  const [result] = await withMovedTakes([last], tmpDir, manager, video);
  return result!.outOfDate;
}

describe("withMovedTakes", () => {
  it("leaves a delivery whose takes still resolve as rendered", async () => {
    const motion = accept("video:shot.01.motion");
    await writeManifest({ "video:shot.01.motion": motion });
    expect(await outOfDate()).toBe(false);
  });

  it("marks a delivery out of date once another take is accepted in its place", async () => {
    const motion = accept("video:shot.01.motion");
    await writeManifest({ "video:shot.01.motion": motion });
    accept("video:shot.01.motion");
    expect(await outOfDate()).toBe(true);
  });

  it("reads only the video's own addresses, never a #delivery derivative", async () => {
    const motion = accept("video:shot.01.motion");
    const upscaled = accept("video:shot.01.motion#delivery");
    const panel = accept("animatic:shot.01.first");
    await writeManifest({
      "video:shot.01.motion": motion,
      "video:shot.01.motion#delivery": upscaled,
      "animatic:shot.01.first": panel,
    });
    accept("video:shot.01.motion#delivery");
    accept("animatic:shot.01.first");
    expect(await outOfDate()).toBe(false);
  });

  it("reads the song the mux lays under the timeline", async () => {
    const song = accept("reference:song");
    await writeManifest({ "reference:song": song });
    accept("reference:song");
    expect(await outOfDate()).toBe(false);
    expect(await outOfDate(delivered(), { song: "reference:song" } as VideoDefinition)).toBe(true);
  });

  it("skips a manifest key that is no address", async () => {
    await writeManifest({ bogus: "v-x" });
    expect(await outOfDate()).toBe(false);
  });

  it("cannot tell without a manifest, and leaves a no-delivery check alone", async () => {
    accept("video:shot.01.motion");
    expect(await outOfDate()).toBe(false);
    await writeManifest({ "video:shot.01.motion": "v-gone" });
    expect(await outOfDate(delivered({ noDelivery: true }))).toBe(false);
  });
});
