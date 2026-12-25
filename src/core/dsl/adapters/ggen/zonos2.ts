import { defineGGenAsset } from "../../ggen-asset.js";

export const ggenZonos2 = defineGGenAsset({
  operation: "zonos2/audio.speech",
  description:
    "ZONOS2 voice clone — narration from text in the voice of a reference clip; multilingual, no transcript. It reads a line, it cannot act one.",
  allowedIn: ["reference", "timeline", "shot"],
  uses: ["audio.speech"],
  guide: "konte/guides/zonos2.md",
  inputs: {
    referenceAudio: {
      field: "inputs.references",
      type: "audio",
      list: true,
      itemKey: "audio",
      required: true,
    },
    script: { field: "inputs.prompt", type: "spokenText", required: true },
    cleanSpeakerBackground: {
      field: "params.cleanSpeakerBackground",
      type: "boolean",
      default: false,
    },
    maxTokens: { field: "params.maxTokens", type: "number", default: 1024 },
    repetitionPenalty: { field: "params.repetitionPenalty", type: "number", default: 1.2 },
    seed: { field: "params.seed", type: "seed" },
  },
});
