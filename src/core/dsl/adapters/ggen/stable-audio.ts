import { defineGGenAsset } from "../../ggen-asset.js";

export const ggenStableAudio = defineGGenAsset({
  operation: "stable_audio/audio.generate",
  description:
    "Stable Audio 3 Medium — SFX, a one-shot or an instrumental bed from a prompt, cut to the shot it plays over; never vocals.",
  allowedIn: ["reference", "timeline", "shot"],
  uses: ["audio.sound", "audio.music"],
  recommendedFor: ["audio.sound"],
  guide: "konte/guides/stable-audio-3.md",
  inputs: {
    prompt: { field: "inputs.prompt", type: "prompt", required: true },
    negativePrompt: { field: "inputs.negativePrompt", type: "negativePrompt", default: "" },
    duration: {
      field: "params.duration",
      type: "seconds",
      default: 150,
      description:
        "Clip length in seconds; follows the shot's duration where one is in scope, and the default stands in on the timeline.",
    },
    seed: { field: "params.seed", type: "seed" },
    steps: { field: "params.steps", type: "number", default: 8 },
    cfg: { field: "params.cfgScale", type: "number", default: 1 },
  },
});
