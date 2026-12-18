import { defineFalAsset } from "../../fal-asset.js";
import type { AdapterValidator } from "../../validators/index.js";

const DURATION_SECONDS = [
  "auto",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "11",
  "12",
  "13",
  "14",
  "15",
  "16",
  "17",
  "18",
  "19",
  "20",
  "21",
  "22",
  "23",
  "24",
  "25",
  "26",
  "27",
  "28",
  "29",
  "30",
] as const;

const ASPECT_RATIOS = ["auto", "21:9", "16:9", "4:3", "1:1", "3:4", "9:16"] as const;
const RESOLUTIONS = ["480p", "720p", "1080p"] as const;

const RESOLUTION_DESC = "Higher = better quality but slower and more costly.";
const GENERATE_AUDIO_DESC =
  "Native sound effects, ambience and lip-synced speech; the take costs the same either way. With it on, the prompt's audio cues and its double-quoted lines drive the soundtrack.";
const BITRATE_MODE_DESC = "'high' asks for a larger-file, higher-quality encode of the same take.";

const I2V = "bytedance/seedance-2.5/image-to-video";
const R2V = "bytedance/seedance-2.5/reference-to-video";

const endImageNeedsStart: AdapterValidator = (inputs) =>
  inputs.endImage !== undefined && inputs.startImage === undefined
    ? `"endImage" is set with no "startImage" — wire "startImage" too.`
    : undefined;
endImageNeedsStart.inputs = ["startImage", "endImage"];

const audioNeedsPicture: AdapterValidator = (inputs) =>
  inputs.referenceAudios !== undefined &&
  inputs.referenceImages === undefined &&
  inputs.referenceVideos === undefined
    ? `"referenceAudios" is set with no picture reference. The model drives audio onto a subject it can see, so wire at least one "referenceImages" or "referenceVideos".`
    : undefined;
audioNeedsPicture.inputs = ["referenceAudios", "referenceImages", "referenceVideos"];

// `aspectRatio` is resolved only on the reference-to-video endpoint.
const referencesNeeded: AdapterValidator = (inputs) =>
  inputs.aspectRatio !== undefined &&
  inputs.referenceImages === undefined &&
  inputs.referenceVideos === undefined &&
  inputs.referenceAudios === undefined
    ? `"aspectRatio" reaches the reference-to-video endpoint, which has nothing to reference. Wire a reference, or pin a frame with "startImage" and leave "aspectRatio" unset.`
    : undefined;
referencesNeeded.inputs = ["aspectRatio", "referenceImages", "referenceVideos", "referenceAudios"];

export const falSeedance25 = defineFalAsset({
  endpointId: "bytedance/seedance-2.5",
  endpoints: {
    [I2V]: ["startImage", "endImage"],
    [R2V]: ["referenceImages", "referenceVideos", "referenceAudios", "aspectRatio"],
  },
  description:
    "Seedance 2.5 — a shot up to 30s in one pass with native audio: pinned to a first and optionally a last frame, or built from up to 30 reference images, 10 clips and 10 audios.",
  allowedIn: ["reference", "timeline", "shot"],
  uses: ["video.shot"],
  recommendedFor: ["video.shot"],
  mediaType: "video",
  guide: "konte/guides/seedance-2-5.md",
  inputs: {
    prompt: { field: "prompt", type: "prompt", required: true },
    startImage: {
      field: "image_url",
      type: "image",
      pin: "start",
      description:
        "Keyframe the shot starts from — don't re-describe it; repeat only a few identity anchors and describe the motion. The output ratio follows this frame. Takes no references.",
    },
    endImage: {
      field: "end_image_url",
      type: "image",
      pin: "end",
      description:
        "Frame the shot lands on, with `startImage` — describe the movement towards it, not the state it already fixes.",
    },
    referenceImages: {
      field: "image_urls",
      type: "image",
      array: true,
      description:
        "Identity, style and composition references, addressed @Image1, @Image2, … by array position. Up to 30. Takes no pinned frame.",
    },
    referenceVideos: {
      field: "video_urls",
      type: "video",
      array: true,
      description:
        "Motion and editing references, addressed @Video1, @Video2, … by array position. Up to 10, each 1.8-30.2s, 30.2s combined.",
    },
    referenceAudios: {
      field: "audio_urls",
      type: "audio",
      array: true,
      description:
        "Rhythm, timing and voice references driving lip-sync, addressed @Audio1, @Audio2, … by array position. Up to 10, each 1.8-30.2s, 30.2s combined.",
    },
    duration: { field: "duration", type: "seconds", default: "auto", values: DURATION_SECONDS },
    aspectRatio: {
      field: "aspect_ratio",
      type: "string",
      default: "auto",
      values: ASPECT_RATIOS,
      description: "With references only; a pinned frame sets the ratio itself.",
    },
    resolution: {
      field: "resolution",
      type: "string",
      default: "720p",
      values: RESOLUTIONS,
      description: RESOLUTION_DESC,
    },
    generateAudio: {
      field: "generate_audio",
      type: "boolean",
      default: true,
      description: GENERATE_AUDIO_DESC,
    },
    bitrateMode: {
      field: "bitrate_mode",
      type: "string",
      default: "standard",
      values: ["standard", "high"],
      description: BITRATE_MODE_DESC,
    },
  },
  validators: [endImageNeedsStart, referencesNeeded, audioNeedsPicture],
});
