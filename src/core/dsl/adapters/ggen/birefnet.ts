import { defineGGenAsset } from "../../ggen-asset.js";

export const ggenBirefnetMatte = defineGGenAsset({
  operation: "birefnet/image.matte",
  description:
    "BiRefNet — cuts the one main subject out of a still onto a transparent background, no prompt.",
  allowedIn: ["reference", "timeline", "thumbnail", "shot"],
  guide: "konte/guides/birefnet.md",
  deterministic: true,
  inputs: {
    image: { field: "inputs.images", type: "image", list: true, required: true },
  },
});
