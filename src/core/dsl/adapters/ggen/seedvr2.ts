import { defineGGenAsset } from "../../ggen-asset.js";

export const ggenSeedvr2Upscale = defineGGenAsset({
  operation: "seedvr2/video.upscale",
  description: "SeedVR2 — restores and enlarges a finished clip, no prompt.",
  allowedIn: ["upscale"],
  uses: ["upscale.video"],
  recommendedFor: ["upscale.video"],
  guide: "konte/guides/seedvr2.md",
  inputs: {
    video: { field: "inputs.videos", type: "video", list: true, required: true },
    resolution: {
      field: "params.resolution",
      type: "number",
      default: 1080,
      description:
        "Target shortest edge in pixels; preserves aspect ratio. Use 720 for a 720×1280 portrait target.",
    },
    seed: { field: "params.seed", type: "seed" },
  },
});
