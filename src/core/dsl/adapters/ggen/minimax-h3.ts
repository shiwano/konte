import { KonteError } from "../../../errors.js";
import { defineGGenAsset } from "../../ggen-asset.js";
import { formatCutTime } from "../../prompt-structure.js";
import {
  inertInputs,
  minimaxH3CutSource,
  minimaxH3Dialogue,
  minimaxH3Prompt,
  promptReferenceTags,
} from "../../validators/index.js";

type StillTask = "keyframe completion" | "reference generation";

const labelLines = (header: string) => (lines: readonly string[]) =>
  `${header}: ${lines.length > 0 ? lines.join("\n") : "N/A"}`;

const stillShotsText = (shots: readonly string[]) =>
  shots
    .map((shot, i) => {
      if (typeof shot !== "string") {
        throw new KonteError(
          "INVALID_ADAPTER_INPUT",
          `[Shot ${i + 1}] is its text alone — konte sets the cut time`,
        );
      }
      return i === 0 ? `[Shot 1] ${shot}` : `[Shot ${i + 1}] At ${formatCutTime(0.5)}, ${shot}`;
    })
    .join(" ");

type Task =
  | "keyframe completion"
  | "reference generation"
  | "video editing"
  | "video continuation"
  | "audio reuse"
  | "audio reference";
type Cut = { at: number; text: string };

const shotsText = (shots: readonly (string | Cut)[]) =>
  shots
    .map((shot, i) =>
      typeof shot === "string"
        ? `[Shot ${i + 1}] ${shot}`
        : `[Shot ${i + 1}] At ${formatCutTime(shot.at)}, ${shot.text}`,
    )
    .join(" ");

const PICTURES = [
  "image1",
  "image2",
  "image3",
  "image4",
  "image5",
  "image6",
  "image7",
  "image8",
  "image9",
] as const;

export const ggenMinimaxH3R2i = defineGGenAsset({
  operation: "minimax_h3:ref2va/video.generate",
  formats: { image: "png" },
  description:
    "MiniMax H3 R2I — a shot's keyframe from a prompt plus up to nine reference images, keeping the scene of every reference passed, so never a sheet. Takes a two-shot description, cutting into the frame from the panel before it.",
  allowedIn: ["shot"],
  guide: [
    "konte/guides/minimax-h3.md",
    "konte/guides/minimax-h3-picture.md",
    "konte/guides/minimax-h3-r2i.md",
  ],
  inputs: {
    image1: { field: "inputs.images", type: "image", list: true, required: true },
    image2: { field: "inputs.images", type: "image", list: true },
    image3: { field: "inputs.images", type: "image", list: true },
    image4: { field: "inputs.images", type: "image", list: true },
    image5: { field: "inputs.images", type: "image", list: true },
    image6: { field: "inputs.images", type: "image", list: true },
    image7: { field: "inputs.images", type: "image", list: true },
    image8: { field: "inputs.images", type: "image", list: true },
    image9: { field: "inputs.images", type: "image", list: true },
    prompt: {
      field: "inputs.prompt",
      type: "prompt",
      required: true,
      structure: {
        join: "\n\n",
        fields: {
          subjectDefinitions: {
            required: true,
            description: "one line per label, label written in the line",
            render: labelLines("subject_definitions"),
          },
          summary: {
            required: true,
            render: (s: { tasks: readonly [StillTask, ...StillTask[]]; text: string }) =>
              `summary: [${s.tasks.join(" + ")}] ${s.text}`,
          },
          retentionAnalysis: {
            required: true,
            description: "one line per label",
            render: labelLines("retention_analysis"),
          },
          detailedDescription: {
            required: true,
            description: "shots: [Shot 1], and [Shot 2] for a cut — each its text alone",
            render: (d: { style: string; shots: readonly [string] | readonly [string, string] }) =>
              `detailed_description: ${d.style} ${stillShotsText(d.shots)}`,
          },
          overallSoundscape: { render: () => "overall_soundscape: N/A" },
          nonDiegeticMusic: { render: () => "non_diegetic_music: N/A" },
        },
      },
    },
    width: { field: "inputs.width", type: "width", default: 1344, grid: { step: 32 } },
    height: { field: "inputs.height", type: "height", default: 768, grid: { step: 32 } },
    refImageSize: {
      field: "params.refImageSize",
      type: "string",
      default: "max",
      values: ["match", "max"],
      description:
        '"match" scales each reference to the generation\'s pixel area; "max" holds a 2048px short edge — stronger identity, several times the cost.',
    },
    seed: { field: "params.seed", type: "seed" },
    steps: { field: "params.steps", type: "number", default: 20 },
    length: { field: "params.length", type: "number" },
    frameIndex: { field: "formats.frame", type: "number" },
  },
  // The latent packs frames (1, 4, 4, 4, 4) per slot, repeating every 17; a frame kept from inside
  // a four-frame slot comes back smeared. Frame 17 is past the cut at frame 12.
  derive: {
    length: ({ prompt }) => (minimaxH3CutSource(prompt) === undefined ? 5 : 22),
    frameIndex: ({ prompt }) => (minimaxH3CutSource(prompt) === undefined ? 0 : 17),
  },
  validators: [
    minimaxH3Prompt({ mode: "r2i", length: "length" }),
    promptReferenceTags({
      tags: { Picture: PICTURES, Video: [], Audio: [] },
      prevPanel: { tag: "Picture", within: minimaxH3CutSource },
    }),
  ],
});

const TURBO_LORA = {
  file: "huggingface.co/lightx2v/Minimax-h3-Turbo/minimax_h3_ref2v_turbo_8step_v1.0_768p_comfyui_bf16.safetensors",
  url: "https://huggingface.co/lightx2v/Minimax-h3-Turbo/resolve/main/minimax_h3_ref2v_turbo_8step_v1.0_768p_comfyui_bf16.safetensors",
};

const soundtrackOf = (clip: string) =>
  `Takes \`${clip}\`'s own soundtrack in beside it as an \`<Audio N>\` — pass the same clip. Omitted, the clip goes in as picture alone and spends no ordinal.`;

export const ggenMinimaxH3R2v = defineGGenAsset({
  operation: "minimax_h3:ref2va/video.generate",
  description:
    "MiniMax H3 R2V — a ~≤15s shot from up to nine images, three clips, three audios; pins first/last frame to a panel, lip-syncs the stem.",
  allowedIn: ["reference", "timeline", "shot"],
  guide: [
    "konte/guides/minimax-h3.md",
    "konte/guides/minimax-h3-picture.md",
    "konte/guides/minimax-h3-sound.md",
    "konte/guides/minimax-h3-r2v.md",
  ],
  inputs: {
    image1: { field: "inputs.images", type: "image", list: true, required: true },
    image2: { field: "inputs.images", type: "image", list: true },
    image3: { field: "inputs.images", type: "image", list: true },
    image4: { field: "inputs.images", type: "image", list: true },
    image5: { field: "inputs.images", type: "image", list: true },
    image6: { field: "inputs.images", type: "image", list: true },
    image7: { field: "inputs.images", type: "image", list: true },
    image8: { field: "inputs.images", type: "image", list: true },
    image9: { field: "inputs.images", type: "image", list: true },
    video1: { field: "inputs.videos", type: "video", list: true, soundtrack: "video1Audio" },
    video2: { field: "inputs.videos", type: "video", list: true, soundtrack: "video2Audio" },
    video3: { field: "inputs.videos", type: "video", list: true, soundtrack: "video3Audio" },
    video1Audio: { type: "video", description: soundtrackOf("video1") },
    video2Audio: { type: "video", description: soundtrackOf("video2") },
    video3Audio: { type: "video", description: soundtrackOf("video3") },
    audio1: { field: "inputs.audios", type: "audio", list: true },
    audio2: { field: "inputs.audios", type: "audio", list: true },
    audio3: { field: "inputs.audios", type: "audio", list: true },
    audioStem: {
      field: "inputs.guideAudios",
      type: "audio",
      stem: true,
      frame: "start",
      description:
        "The take's own soundtrack, anchored at frame 0 so the lips follow it — the shot's `animatic.stem`; on a piece cut to its song konte fills it with `.songStem`. It takes no `<Audio N>` tag. Cropped to the take's length.",
    },
    startImage: {
      field: "inputs.guideImages",
      type: "image",
      pin: "start",
      frame: "start",
      description:
        "Pins the first frame to this image pixel for pixel, with or without a reference — an opening panel or a seam frame; a shot's key goes to `image1` alone. It takes no `<Picture N>` tag — pass the same panel as `image1` to name it in the prompt (keyframe completion).",
    },
    endImage: {
      field: "inputs.guideImages",
      type: "image",
      pin: "end",
      frame: "end",
      description:
        "Pins the shot's last frame to this image — at a continuous seam, the frame just past it, which the next shot opens on; the take lands on it instead of wherever the prompt takes it.",
    },
    prompt: {
      field: "inputs.prompt",
      type: "prompt",
      required: true,
      structure: {
        join: "\n\n",
        fields: {
          subjectDefinitions: {
            required: true,
            description: "one line per label, label written in the line",
            render: labelLines("subject_definitions"),
          },
          summary: {
            required: true,
            render: (s: { tasks: readonly [Task, ...Task[]]; text: string }) =>
              `summary: [${s.tasks.join(" + ")}] ${s.text}`,
          },
          retentionAnalysis: {
            required: true,
            description: "one line per label",
            render: labelLines("retention_analysis"),
          },
          detailedDescription: {
            required: true,
            description: "shots: [Shot 1] as a string, each later one as { at: seconds, text }",
            render: (d: { style: string; shots: readonly [string, ...Cut[]] }) =>
              `detailed_description: ${d.style} ${shotsText(d.shots)}`,
          },
          overallSoundscape: {
            required: true,
            render: (text: string) => `overall_soundscape: ${text}`,
          },
          nonDiegeticMusic: {
            required: true,
            render: (text: string) => `non_diegetic_music: ${text}`,
          },
        },
      },
    },
    width: { field: "inputs.width", type: "width", default: 1344, grid: { step: 32 } },
    height: { field: "inputs.height", type: "height", default: 768, grid: { step: 32 } },
    length: {
      field: "params.length",
      type: "frames",
      clock: 24,
      default: 120,
      grid: { step: 17, offset: 5 },
      max: 362,
      description:
        "Follows the shot's duration on a 24fps clock; the default stands in where none is in scope. Trained to 362 (~15s); a longer shot is rejected at load.",
    },
    refImageSize: {
      field: "params.refImageSize",
      type: "string",
      default: "max",
      values: ["match", "max"],
      description:
        '"match" scales each reference to the generation\'s pixel area; "max" holds a 2048px short edge — stronger identity, several times the cost.',
    },
    seed: { field: "params.seed", type: "seed" },
    steps: {
      type: "number",
      default: 20,
      description: "Not read under `useTurbo`, which samples through the 8-step turbo LoRA.",
    },
    useTurbo: {
      type: "boolean",
      default: false,
      turbo: true,
      description:
        "Samples through the 8-step turbo LoRA on its own euler/simple schedule instead of the base weights; `steps` is not read.",
    },
    sampledSteps: { field: "params.steps", type: "number" },
    sampler: { field: "params.sampler", type: "string", values: ["res_multistep", "euler"] },
    scheduler: { field: "params.scheduler", type: "string", values: ["beta", "simple"] },
  },
  derive: {
    sampledSteps: ({ useTurbo, steps }) => (useTurbo ? 8 : steps),
    sampler: ({ useTurbo }) => (useTurbo ? "euler" : undefined),
    scheduler: ({ useTurbo }) => (useTurbo ? "simple" : undefined),
  },
  components: ({ useTurbo }) =>
    useTurbo ? { diffusionModel: { loras: [TURBO_LORA] } } : undefined,
  validators: [
    minimaxH3Prompt({ mode: "r2v", length: "length" }),
    ...(["video1", "video2", "video3"] as const).map((clip) =>
      inertInputs({
        inputs: { [`${clip}Audio`]: "" },
        whenUnset: { [clip]: "" },
        reason: `a soundtrack rides on the clip it belongs to, and \`${clip}\` is not passed`,
        fix: `Pass the clip as \`${clip}\`, or drop \`${clip}Audio\`.`,
      }),
    ),
    promptReferenceTags({
      tags: {
        Picture: PICTURES,
        Video: ["video1", "video2", "video3"],
        // Not a numbered family: a silent clip leaves a hole here.
        Audio: ["video1Audio", "video2Audio", "video3Audio", "audio1", "audio2", "audio3"],
      },
    }),
  ],
  spokenTextPattern: minimaxH3Dialogue,
});
