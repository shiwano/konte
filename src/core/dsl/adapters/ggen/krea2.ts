import { defineGGenAsset } from "../../ggen-asset.js";

export const ggenKrea2 = defineGGenAsset({
  operation: "krea2/image.generate",
  description:
    "Krea 2 Turbo — generate a still from text in eight steps. Choose it for illustrated or stylized references whose line, palette and shading establish the piece's finished look. Describe the subject and target style in words.",
  allowedIn: ["reference", "plate", "timeline", "thumbnail", "shot"],
  guide: "konte/guides/krea2-turbo.md",
  inputs: {
    prompt: { field: "inputs.prompt", type: "prompt", required: true },
    width: { field: "inputs.width", type: "width", default: 1280, grid: { step: 16 } },
    height: { field: "inputs.height", type: "height", default: 720, grid: { step: 16 } },
    seed: { field: "params.seed", type: "seed" },
    steps: {
      field: "params.steps",
      type: "number",
      default: 8,
      description: "The checkpoint is distilled for 8; raising it costs time and changes little.",
    },
  },
});
