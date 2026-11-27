// source-hash: 151d81baec5d46d5f118d1e2d1c46dc10146174698566e664d7dc0a54ada9657
// source: konte / workflows/konte/audio_drama3_tts.json (hand-authored)
import { defineComfyAsset } from "konte";

export const audioDrama3Tts = defineComfyAsset({
  workflow: "audio_drama3_tts.json",
  description:
    "Fish Audio Drama 3 — one spoken line acted from cues written into the script, in the voice of a reference clip; with none, the model invents a voice. Multilingual, voice only.",
  allowedIn: ["reference", "timeline", "shot"],
  guide: "konte/guides/drama3.md",
  models: [
    {
      filename: "drama3_w4a8experts_bf16.safetensors",
      type: "diffusion_model",
      url: "https://huggingface.co/PedroMarinhoDev/Drama-3-ComfyUI/resolve/main/drama3_w4a8experts_bf16.safetensors",
    },
    {
      filename: "drama3_codec.safetensors",
      type: "VAE",
      url: "https://huggingface.co/PedroMarinhoDev/Drama-3-ComfyUI/resolve/main/drama3_codec.safetensors",
    },
    {
      filename: "qwen3_asr_1.7b_bf16.safetensors",
      type: "checkpoint",
      nodeId: "3",
      savePath: "asr",
      url: "https://huggingface.co/PedroMarinhoDev/Qwen3-ASR-ComfyUI/resolve/main/qwen3_asr_1.7b_bf16.safetensors",
    },
  ],
  nodes: [{ id: "drama3" }],
  inputs: {
    // LoadAudio → Qwen3ASRTranscribe.audio, Drama3EncodeVoice.audio
    referenceAudio: {
      nodeId: "4",
      field: "audio",
      type: "audio",
      branch: ["3", "5", "6"],
      description:
        "The voice to clone. Omitted, the model invents one, a different person on every seed.",
    },
    // Drama3Generate → Drama3Decode.codes
    script: { nodeId: "7", field: "text", type: "spokenText", required: true },
    // Drama3Generate → Drama3Decode.codes
    seed: { nodeId: "7", field: "seed", type: "seed", default: 0 },
    // Drama3Generate → Drama3Decode.codes
    maxFrames: {
      nodeId: "7",
      field: "max_frames",
      type: "number",
      default: 0,
      min: 0,
      max: 8192,
      description:
        "A ceiling in frames, 21.5 per second; the take ends earlier at the end of speech. 0 sizes it from the script.",
    },
    // Drama3Decode → SaveAudioAdvanced.audio
    shortenLongPauses: {
      nodeId: "8",
      field: "shorten_long_pauses",
      type: "boolean",
      default: true,
      description: "Cuts every pause over 0.75s to 0.75s and the silence before the first sound.",
    },
    // Drama3Loader → Drama3Generate.model
    modelName: {
      nodeId: "1",
      field: "model_name",
      type: "string",
      default: "drama3_w4a8experts_bf16.safetensors",
    },
  },
  outputs: {
    audio: { nodeId: "9", type: "audio" },
  },
  spokenCuePattern: /\[[^\]\n]*\]|<\/?[A-Za-z][^<>\n]*>|^Direction:[^\n]*\n\s*Line:[^\S\n]*/gm,
});
