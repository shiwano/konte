import {
  falMinimaxH3MaxI2v,
  falMinimaxH3MaxR2v,
  falMinimaxH3MaxT2v,
} from "./fal/minimax-h3-max.js";
import { falNanoBanana2, falNanoBanana2Edit } from "./fal/nano-banana-2.js";
import { falSeedance25I2v, falSeedance25R2v, falSeedance25T2v } from "./fal/seedance-2-5.js";
import { falVideoUpscale } from "./fal/video-upscale.js";
import { markBuiltInGGenAdapters } from "../ggen-asset.js";
import { ggenAceStep } from "./ggen/ace-step.js";
import { ggenDrama3 } from "./ggen/drama3.js";
import { ggenKrea2 } from "./ggen/krea2.js";
import { ggenMinimaxH3ImageEdit } from "./ggen/minimax-h3-image.js";
import { ggenMinimaxH3R2i, ggenMinimaxH3R2v } from "./ggen/minimax-h3.js";
import { ggenMossImage } from "./ggen/moss-image.js";
import { ggenQwenImageEdit } from "./ggen/qwen-image.js";
import { ggenSeedvr2Upscale } from "./ggen/seedvr2.js";
import { ggenStableAudio } from "./ggen/stable-audio.js";
import { ggenYue2 } from "./ggen/yue2.js";
import { ggenZonos2 } from "./ggen/zonos2.js";

export const modelAdapters = {
  ggenAceStep,
  ggenDrama3,
  ggenKrea2,
  ggenMinimaxH3ImageEdit,
  ggenMinimaxH3R2i,
  ggenMinimaxH3R2v,
  ggenMossImage,
  ggenQwenImageEdit,
  ggenSeedvr2Upscale,
  ggenStableAudio,
  ggenYue2,
  ggenZonos2,
  falMinimaxH3MaxT2v,
  falMinimaxH3MaxI2v,
  falMinimaxH3MaxR2v,
  falNanoBanana2,
  falNanoBanana2Edit,
  falSeedance25T2v,
  falSeedance25I2v,
  falSeedance25R2v,
  falVideoUpscale,
};

const builtInGGen = Object.values(modelAdapters).filter((a) => a.meta.backend === "ggen");
markBuiltInGGenAdapters(builtInGGen);

/** The operations of konte's own ggen adapters: what a `ggen.components` key can name. */
export const builtInGGenOperations: readonly string[] = builtInGGen.map((a) => a.meta.ref);
