export const MISSING_ADAPTER_REMEDY =
  'An import from "konte/workspace/adapters/…" names no file under adapters/. konte\'s own model adapters are `adapters.<name>` of `import { adapters } from "konte"` — `konte adapter list` names them.';

// SUNSET(0.7.0): each ComfyUI adapter konte once bundled into adapters/comfy/, and the
// `adapters.*` built-in that replaced it.
export const RETIRED_COMFY_ADAPTERS: Readonly<Record<string, string>> = {
  audio_ace_step1_5_xl_turbo: "ggenAceStep",
  audio_drama3_tts: "ggenDrama3",
  audio_minimax_h3_r2a: "ggenDrama3",
  audio_minimax_music_3: "ggenYue2",
  audio_stable_audio_3_medium: "ggenStableAudio",
  audio_yue2: "ggenYue2",
  audio_zonos2_voice_clone: "ggenZonos2",
  image_krea2_turbo_reference: "ggenQwenImageEdit",
  image_minimax_h3_image_edit: "ggenMinimaxH3ImageEdit",
  image_minimax_h3_image_view: "ggenMinimaxH3ImageEdit",
  image_minimax_h3_r2i: "ggenMinimaxH3R2i",
  image_moss_image_t2i: "ggenMossImage",
  image_qwen_image_edit_2_1: "ggenQwenImageEdit",
  image_qwen_image_edit_2_1_inpaint: "ggenMinimaxH3ImageEdit",
  image_z_image_base: "ggenMossImage",
  video_minimax_h3_r2v: "ggenMinimaxH3R2v",
  video_seedvr2_upscale: "ggenSeedvr2Upscale",
};

const RETIRED_COMFY_RE = /(?:^|\/)adapters\/comfy\/([\w-]+?)(?:\.[jt]sx?)?$/;

/** The built-in replacing a retired ComfyUI adapter an import names, as a remedy line. */
export function retiredComfyRemedy(specifier: string): string | null {
  const name = RETIRED_COMFY_RE.exec(specifier)?.[1];
  if (name === undefined || !Object.hasOwn(RETIRED_COMFY_ADAPTERS, name)) return null;
  const successor = RETIRED_COMFY_ADAPTERS[name];
  return `${specifier} was konte's ComfyUI ${name}, replaced by \`adapters.${successor}\` (ggen); \`konte adapter show ${successor}\` gives its inputs.`;
}

// SUNSET(0.7.0): each `adapters.*` model adapter konte dropped, and the built-in a definition
// writes in its place.
const RETIRED_MODEL_ADAPTERS: Readonly<Record<string, string>> = {
  falMinimaxH3MaxT2v: "ggenMinimaxH3R2v",
  falMinimaxH3MaxI2v: "ggenMinimaxH3R2v",
  falMinimaxH3MaxR2v: "ggenMinimaxH3R2v",
  falSeedance25T2v: "falSeedance25",
  falSeedance25I2v: "falSeedance25",
  falSeedance25R2v: "falSeedance25",
  falVideoUpscale: "ggenSeedvr2Upscale",
};

/** The built-in replacing a dropped `adapters.<name>`, as a remedy line. */
export function retiredModelRemedy(name: string): string | null {
  if (!Object.hasOwn(RETIRED_MODEL_ADAPTERS, name)) return null;
  const successor = RETIRED_MODEL_ADAPTERS[name];
  return `adapters.${name} was removed; use \`adapters.${successor}\` — \`konte adapter show ${successor}\` gives its inputs.`;
}
