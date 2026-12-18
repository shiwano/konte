import { defineGGenAsset } from "../../ggen-asset.js";

export const ggenRelayVsrUpscale = defineGGenAsset({
  operation: "relay_vsr/video.upscale",
  description: "RelayVSR — doubles a finished clip's width and height, no prompt.",
  allowedIn: ["upscale"],
  uses: ["upscale.video"],
  recommendedFor: ["upscale.video"],
  guide: "konte/guides/relay-vsr.md",
  inputs: {
    video: { field: "inputs.videos", type: "video", list: true, required: true },
    seed: { field: "params.seed", type: "seed" },
  },
});
