import { defineGGenAsset } from "../../ggen-asset.js";

export const ggenAceStep = defineGGenAsset({
  operation: "ace_step/audio.generate",
  description:
    "ACE-Step 1.5 XL turbo — a sung song, or a bed with lyrics left empty, from tags, cut to the shot it plays over. A fallback for a song whose takes keep missing the declared tempo.",
  allowedIn: ["reference", "timeline", "shot"],
  guide: "konte/guides/ace-step.md",
  inputs: {
    tags: { field: "inputs.prompt", type: "prompt", required: true },
    lyrics: { field: "inputs.lyrics", type: "spokenText", default: "" },
    bpm: { field: "params.bpm", type: "number", default: 95 },
    timeSignature: { field: "params.timesignature", type: "string", default: "4" },
    language: { field: "params.language", type: "string", default: "en" },
    keyScale: { field: "params.keyscale", type: "string", default: "E minor" },
    steps: { field: "params.steps", type: "number", default: 8 },
    cfg: { field: "params.cfgScale", type: "number", default: 1 },
    duration: {
      field: "params.duration",
      type: "seconds",
      default: 120,
      description:
        "Clip length in seconds; follows the shot's duration where one is in scope, and the default stands in on the timeline.",
    },
    seed: { field: "params.seed", type: "seed" },
  },
});
