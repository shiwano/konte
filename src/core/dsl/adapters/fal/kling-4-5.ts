import { defineFalAsset } from "../../fal-asset.js";
import { requireOneOf, type AdapterValidator } from "../../validators/index.js";

// A quote a speaking verb leads. Any other quoted text is lettering in the frame.
const SPOKEN_LINE =
  /\b(?:says?|asks?|answers?|repl(?:y|ies)|whispers?|murmurs?|mutters?|shouts?|yells?|sings?)\b[^"“”.\n]*["“]([^"“”\n]+)["”]/i;

const MIN_SECONDS = 3;
const MAX_SECONDS = 45;

const wholeSeconds: AdapterValidator = ({ duration }) =>
  typeof duration === "number" &&
  !(Number.isInteger(duration) && duration >= MIN_SECONDS && duration <= MAX_SECONDS)
    ? `"duration" is ${duration}, and the model takes whole seconds from ${MIN_SECONDS} to ${MAX_SECONDS}. In a shot, leave it unset.`
    : undefined;
wholeSeconds.inputs = ["duration"];

export const falKling45 = defineFalAsset({
  endpointId: "kling/v4.5-preview/image-to-video",
  description:
    "Kling 4.5 (preview) — a shot of 3 to 45s in one pass with native audio and lip-synced speech, pinned to a first frame, a last frame or both.",
  allowedIn: ["reference", "timeline", "shot"],
  uses: ["video.shot"],
  mediaType: "video",
  guide: "konte/guides/kling-4-5.md",
  inputs: {
    prompt: { field: "prompt", type: "prompt", required: true },
    startImage: {
      field: "start_image_url",
      type: "image",
      pin: "start",
      description:
        "Keyframe the shot starts from, addressed @image_1. The output ratio follows this frame. At least 300px a side, ratio between 2:5 and 5:2.",
    },
    endImage: {
      field: "end_image_url",
      type: "image",
      pin: "end",
      description:
        "Frame the shot lands on, addressed @image_2. Sets the output ratio when there is no `startImage`. Same limits as `startImage`.",
    },
    duration: {
      field: "duration",
      type: "seconds",
      default: 10,
      min: MIN_SECONDS,
      max: MAX_SECONDS,
    },
    resolution: {
      field: "resolution",
      type: "string",
      default: "1080p",
      values: ["480p", "1080p"],
      description: "480p is the model's draft tier, at about a quarter of the 1080p price.",
    },
  },
  promptExemptions: [/\bno music\b/i],
  spokenTextPattern: SPOKEN_LINE,
  validators: [
    requireOneOf({
      inputs: { startImage: [], endImage: [] },
      reason: "the model animates from a pinned frame. Wire at least one.",
    }),
    wholeSeconds,
  ],
});
