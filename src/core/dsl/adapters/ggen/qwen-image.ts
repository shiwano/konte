import { defineGGenAsset } from "../../ggen-asset.js";
import { inertInputs } from "../../validators/index.js";

export const ggenQwenImageEdit = defineGGenAsset({
  operation: "qwen_image_2_1/image.edit",
  description:
    "Qwen Image 2.1 — edits from up to three images, keeping what the prompt does not change: in reference, live action redrawn in a drawn medium (a photograph as anime) or a new pose or outfit of an existing subject, never a restyle of a picture already drawn or another view of a location (`views`); in a timeline, a change to a picture several shots show; in a shot, a keyframe on the same camera from another already drawn, never a new viewpoint, a cut or a new composition.",
  guide: "konte/guides/qwen-image-edit-2-1.md",
  allowedIn: ["reference", "timeline", "shot"],
  inputs: {
    image1: {
      field: "inputs.images",
      type: "image",
      list: true,
      required: true,
      description:
        "Source image: the image to convert, the subject to redraw in a new pose or view, or the keyframe before on the same camera.",
    },
    image2: {
      field: "inputs.images",
      type: "image",
      list: true,
      description: "Optional style or character reference, addressed as <image2>.",
    },
    image3: {
      field: "inputs.images",
      type: "image",
      list: true,
      description: "Optional reference after image2, addressed as <image3>.",
    },
    width: { field: "inputs.width", type: "width", default: 1280, grid: { step: 32 } },
    height: { field: "inputs.height", type: "height", default: 736, grid: { step: 32 } },
    prompt: { field: "inputs.prompt", type: "prompt", required: true },
    negativePrompt: {
      field: "inputs.negativePrompt",
      type: "negativePrompt",
      default: "",
      description: "Artifact terms; only effective with cfg above 1.",
    },
    seed: { field: "params.seed", type: "seed" },
    steps: { field: "params.steps", type: "number", default: 40 },
    cfg: {
      field: "params.cfgScale",
      type: "number",
      default: 4,
      description: "Above 1 enables negativePrompt.",
    },
  },
  validators: [
    (inputs) => {
      if (inputs.image3 !== undefined && inputs.image2 === undefined)
        return "image3 requires image2; reference slots must be consecutive.";
      const count = inputs.image3 !== undefined ? 3 : inputs.image2 !== undefined ? 2 : 1;
      for (const match of String(inputs.prompt).matchAll(/<image(\d+)>/g)) {
        const ordinal = Number(match[1]);
        if (ordinal < 1 || ordinal > count) return `${match[0]} has no connected reference image.`;
      }
    },
    inertInputs({
      inputs: { negativePrompt: ["", " "] },
      when: { cfg: 1 },
      reason: "cfg is 1",
      fix: "Clear negativePrompt or set cfg above 1.",
    }),
  ],
});
