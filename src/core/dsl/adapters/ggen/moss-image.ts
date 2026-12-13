import { defineGGenAsset } from "../../ggen-asset.js";

export const ggenMossImage = defineGGenAsset({
  operation: "moss_image/image.generate",
  description:
    "MOSS-Image — generate a still from text for realistic subject, location or prop references. Choose it to establish readable physical structure: body build, garment cut, materials and shape from different views.",
  allowedIn: ["reference", "plate", "timeline", "thumbnail", "shot"],
  guide: "konte/guides/moss-image.md",
  inputs: {
    prompt: { field: "inputs.prompt", type: "prompt", required: true },
    negativePrompt: {
      field: "inputs.negativePrompt",
      type: "negativePrompt",
      default: "nsfw, worst quality, bad anatomy, watermark, jpeg artifact",
    },
    width: { field: "inputs.width", type: "width", default: 1280, grid: { step: 16 } },
    height: { field: "inputs.height", type: "height", default: 720, grid: { step: 16 } },
    seed: { field: "params.seed", type: "seed" },
    steps: { field: "params.steps", type: "number", default: 25 },
    cfg: { field: "params.cfgScale", type: "number", default: 2.5 },
  },
});
