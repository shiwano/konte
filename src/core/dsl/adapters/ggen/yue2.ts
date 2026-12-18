import { defineGGenAsset } from "../../ggen-asset.js";

export const ggenYue2 = defineGGenAsset({
  operation: "yue2/audio.generate",
  description:
    "YuE2 — a sung song, or an instrumental with lyrics left empty, from a style line and tagged lyrics, planned as a score and played at the given bpm; length follows the lyrics, and an instrumental often ends short of maxDuration.",
  allowedIn: ["reference", "timeline", "shot"],
  uses: ["audio.music"],
  recommendedFor: ["audio.music"],
  guide: "konte/guides/yue2.md",
  inputs: {
    style: { field: "inputs.prompt", type: "prompt", default: "" },
    lyrics: { field: "inputs.lyrics", type: "spokenText", default: "" },
    bpm: {
      field: "params.bpm",
      type: "number",
      default: 120,
      description:
        "Quarter-note tempo, a whole number, written into the planned score's Q: line, which the take plays at.",
    },
    mode: {
      field: "params.mode",
      type: "string",
      default: "full",
      values: ["full", "melody"],
      description:
        "full plans melody and chords; melody plans the melody alone and leaves the accompaniment freer.",
    },
    maxDuration: {
      field: "params.maxDuration",
      type: "seconds",
      default: 360,
      description:
        "Ceiling in seconds: a longer song is cut there mid-phrase; follows the shot's duration where one is in scope.",
    },
    seed: { field: "params.seed", type: "seed" },
  },
});
