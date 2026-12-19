import { defineGGenAsset } from "../../ggen-asset.js";

export const ggenDrama3 = defineGGenAsset({
  operation: "fish_drama3/audio.speech",
  description:
    "Fish Audio Drama 3 — one spoken line acted from cues written into the script, in the voice of a reference clip; with none, the model invents a voice. Multilingual, voice only.",
  allowedIn: ["reference", "timeline", "shot"],
  uses: ["audio.speech"],
  recommendedFor: ["audio.speech"],
  guide: "konte/guides/drama3.md",
  inputs: {
    referenceAudio: {
      field: "inputs.references",
      type: "audio",
      list: true,
      itemKey: "audio",
      description:
        "The voice to clone. Omitted, the model invents one, a different person on every seed.",
    },
    script: { field: "inputs.prompt", type: "spokenText", required: true },
    previousTakes: {
      field: "inputs.previousTakes",
      type: "audio",
      sceneTakes: true,
      itemKey: "audio",
      itemText: { key: "text", from: "inputs.prompt" },
      description:
        "Set by konte: the takes of the scene's last lines before this one, which the line carries the performance on from.",
    },
    seed: { field: "params.seed", type: "seed" },
    maxFrames: {
      field: "params.maxFrames",
      type: "number",
      default: 0,
      max: 8192,
      description:
        "A ceiling in frames, 21.5 per second; the take ends earlier at the end of speech, and a take that reaches it fails. 0 sizes it from the script.",
    },
    shortenLongPauses: {
      field: "params.shortenLongPauses",
      type: "boolean",
      default: true,
      description: "Cuts every pause over 0.75s to 0.75s and the silence before the first sound.",
    },
  },
  spokenCuePattern: /\[[^\]\n]*\]|<\/?[A-Za-z][^<>\n]*>|^Direction:[^\n]*\n\s*Line:[^\S\n]*/gm,
});
