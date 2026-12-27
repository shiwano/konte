/* eslint-disable */
/// <reference path="./react.d.ts" />

declare namespace z {
  interface ZodTypeDef {}
  interface ZodType<Output = any, _Def extends ZodTypeDef = ZodTypeDef, Input = Output> {
    _output: Output;
    _input: Input;
  }
  type ZodTypeAny = ZodType<any, ZodTypeDef, any>;
  type infer<T extends ZodType<any, any, any>> = T["_output"];
  type ZodString = ZodType<string>;
  type ZodNumber = ZodType<number>;
  type ZodBoolean = ZodType<boolean>;
  type ZodLiteral<T> = ZodType<T>;
  type ZodUnknown = ZodType<unknown>;
  type ZodNever = ZodType<never>;
  interface ZodOptional<T extends ZodTypeAny> extends ZodType<
    T["_output"] | undefined,
    ZodTypeDef,
    T["_input"] | undefined
  > {}
  interface ZodNullable<T extends ZodTypeAny> extends ZodType<
    T["_output"] | null,
    ZodTypeDef,
    T["_input"] | null
  > {}
  interface ZodTuple<
    T extends readonly ZodTypeAny[] = ZodTypeAny[],
    _R extends ZodTypeAny | null = null,
  > extends ZodType<
    { -readonly [K in keyof T]: T[K] extends ZodTypeAny ? T[K]["_output"] : never },
    ZodTypeDef,
    { -readonly [K in keyof T]: T[K] extends ZodTypeAny ? T[K]["_input"] : never }
  > {}
  interface ZodEnum<T extends [string, ...string[]]> extends ZodType<T[number]> {}
  interface ZodRecord<K extends ZodType<string>, V extends ZodTypeAny> extends ZodType<
    Record<K["_output"], V["_output"]>
  > {}
  interface ZodArray<
    T extends ZodTypeAny,
    _C extends "many" | "atleastone" = "many",
  > extends ZodType<T["_output"][]> {}
  interface ZodObject<
    _S extends Record<string, ZodTypeAny> = Record<string, ZodTypeAny>,
    _M extends string = "strip",
    _C extends ZodTypeAny = ZodTypeAny,
    Output = any,
    Input = Output,
  > extends ZodType<Output, ZodTypeDef, Input> {}
  interface ZodDiscriminatedUnion<
    _K extends string = string,
    M extends readonly ZodObject[] = ZodObject[],
  > extends ZodType<M[number]["_output"], ZodTypeDef, M[number]["_input"]> {}
  interface ZodUnion<M extends readonly ZodTypeAny[] = ZodTypeAny[]> extends ZodType<
    M[number]["_output"],
    ZodTypeDef,
    M[number]["_input"]
  > {}
}

declare const LANGUAGES: readonly [
  "ja",
  "ko",
  "zh",
  "en",
  "fr",
  "de",
  "es",
  "pt",
  "it",
  "nl",
  "pl",
  "ru",
  "uk",
  "tr",
  "ar",
  "he",
  "hi",
  "th",
  "vi",
  "id",
];
export type Language = (typeof LANGUAGES)[number];
/**
 * What `policy.lang` accepts. Wider than `LANGUAGES` on one axis: subtags may ride along (`en-US`,
 * `pt-BR`, `zh-Hans-CN`) — an unknown one renders exactly as none at all. They are kept, not
 * stripped: for Chinese a region IS a script (`zh-CN` is Simplified), so dropping it loses the glyphs.
 */
export type LanguageTag = Language | `${Language}-${string}`;
export type MediaKind = "image" | "video" | "audio";
export interface MediaAsset<T extends MediaKind = MediaKind> {
  readonly src: string;
  readonly __kind?: T;
}
/** How far a bed yields to the lines over it, and how quickly. */
export interface DuckOptions {
  /** Gain the bed is held at under a line; 1 is no duck. Default 0.35 (≈ −9 dB). */
  depth?: number;
  /** Seconds the bed takes to drop, ending as the line starts. Default 0.15. */
  attack?: number;
  /** Seconds the bed takes to come back. Default 0.4. */
  release?: number;
  /** Seconds the bed stays down after the line before releasing. Default 0.2. */
  hold?: number;
}
/** `duck` as authored: `true` takes the defaults, `false` yields to nothing. */
export type Duck = boolean | DuckOptions;
export interface ShotAnchor<TId extends string = string> {
  /** The shot this anchor is relative to. */
  shot: TId;
  /** Seconds from that shot's start. Defaults: `from`→0 (shot head), `until`→the shot's end. */
  at?: number;
}
export interface SoundtrackOptions<TId extends string = string> {
  /**
   * Whether this bed yields to the spoken lines over it — `true` for the default curve, `false` for
   * a bed that holds its level through them. Required: konte cannot tell which lines a bed runs
   * under until the shots have real durations, long after this is written.
   */
  duck: Duck;
  /** Span start anchor. Omitted = the timeline start (0). */
  from?: ShotAnchor<TId>;
  /** Span end anchor. Omitted = the timeline end. */
  until?: ShotAnchor<TId>;
  /** Offset into the source media in seconds. */
  mediaStart?: number;
  /** Gain 0–MAX_AUDIO_GAIN (+12 dB), 1 = unity. */
  volume?: number;
  /** Fade-in seconds. */
  fadeIn?: number;
  /** Fade-out seconds. */
  fadeOut?: number;
  /** Loop the source to fill the span if it is shorter than the span. Defaults to true. */
  loop?: boolean;
}
export interface SoundtrackEntry<TId extends string = string> {
  __soundtrackEntry: true;
  id: string;
  src: MediaAsset<"audio">;
  options: SoundtrackOptions<TId>;
  song?: true;
}
export type PromptOccurrence = {
  address: string;
  input: string;
  value: string;
  media: "image" | "video" | "audio";
  negative?: true;
  spoken?: true;
  spokenWithin?: readonly string[];
  spokenMarks?: readonly string[];
  exemptions?: readonly RegExp[];
  script?: readonly string[];
};
export type PinOccurrence = {
  address: string;
  input: string;
  pin: "start" | "end";
  source?: string;
  clip?: {
    sec: number;
    frameSec: number;
    landsAt: number;
  };
  referable?: true;
};
/**
 * One wired image input that is not a `pin`, as declared at one address: the addresses it was
 * passed, and whether the declaration is generative rather than deterministic.
 */
export type ImageInputOccurrence = {
  address: string;
  sources: readonly string[];
  generative: boolean;
};
export type StemInputOccurrence = {
  address: string;
  source: string;
};
export type BuildFindingCode =
  | "script-unvoiced"
  | "cutin-required"
  | "cutin-undeclared"
  | "plate-undeclared-setup"
  | "soundtrack-anchor-unknown";
export type BuildFinding = {
  code: BuildFindingCode;
  subject: string;
  message: string;
  targets: readonly string[];
};
declare const AnimaticFormatSchema: z.ZodObject<
  {
    size: z.ZodObject<
      {
        width: z.ZodNumber;
        height: z.ZodNumber;
      },
      "strip",
      z.ZodTypeAny,
      {
        width: number;
        height: number;
      },
      {
        width: number;
        height: number;
      }
    >;
    fps: z.ZodNumber;
  },
  "strip",
  z.ZodTypeAny,
  {
    size: {
      width: number;
      height: number;
    };
    fps: number;
  },
  {
    size: {
      width: number;
      height: number;
    };
    fps: number;
  }
>;
export type AnimaticFormat = z.infer<typeof AnimaticFormatSchema>;
declare const AnimaticDefinitionSchema: z.ZodObject<
  {
    format: z.ZodObject<
      {
        size: z.ZodObject<
          {
            width: z.ZodNumber;
            height: z.ZodNumber;
          },
          "strip",
          z.ZodTypeAny,
          {
            width: number;
            height: number;
          },
          {
            width: number;
            height: number;
          }
        >;
        fps: z.ZodNumber;
      },
      "strip",
      z.ZodTypeAny,
      {
        size: {
          width: number;
          height: number;
        };
        fps: number;
      },
      {
        size: {
          width: number;
          height: number;
        };
        fps: number;
      }
    >;
    typography: z.ZodObject<
      {
        lang: z.ZodType<LanguageTag, z.ZodTypeDef, LanguageTag>;
        fonts: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
      },
      "strip",
      z.ZodTypeAny,
      {
        lang: LanguageTag;
        fonts?: string[] | undefined;
      },
      {
        lang: LanguageTag;
        fonts?: string[] | undefined;
      }
    >;
    shots: z.ZodArray<
      z.ZodObject<
        {
          id: z.ZodString;
          duration: z.ZodNumber;
          action: z.ZodString;
          assets: z.ZodRecord<
            z.ZodString,
            z.ZodDiscriminatedUnion<
              "kind",
              [
                z.ZodObject<
                  {
                    adapter: z.ZodOptional<
                      z.ZodObject<
                        {
                          id: z.ZodOptional<z.ZodString>;
                          assignedAs: z.ZodOptional<
                            z.ZodEnum<
                              [
                                "image.design",
                                "image.view",
                                "image.keyframe",
                                "image.edit",
                                "video.shot",
                                "audio.speech",
                                "audio.music",
                                "audio.sound",
                                "upscale.video",
                              ]
                            >
                          >;
                        },
                        "strip",
                        z.ZodTypeAny,
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        },
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      >
                    >;
                    deterministic: z.ZodOptional<z.ZodBoolean>;
                    kind: z.ZodLiteral<"comfy">;
                    workflow: z.ZodString;
                    workflowHash: z.ZodOptional<z.ZodString>;
                    inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
                    prunedNodes: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                    prunedPassThroughs: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                    outputNodeId: z.ZodOptional<z.ZodString>;
                    models: z.ZodOptional<
                      z.ZodArray<
                        z.ZodObject<
                          {
                            filename: z.ZodString;
                            type: z.ZodEnum<
                              [
                                "checkpoint",
                                "lora",
                                "VAE",
                                "clip",
                                "diffusion_model",
                                "controlnet",
                                "upscale",
                                "embeddings",
                                "clip_vision",
                                "unet",
                              ]
                            >;
                            nodeId: z.ZodOptional<z.ZodString>;
                            url: z.ZodString;
                            savePath: z.ZodOptional<z.ZodString>;
                            base: z.ZodOptional<z.ZodString>;
                            displayName: z.ZodOptional<z.ZodString>;
                          },
                          "strip",
                          z.ZodTypeAny,
                          {
                            type:
                              | "checkpoint"
                              | "lora"
                              | "VAE"
                              | "clip"
                              | "diffusion_model"
                              | "controlnet"
                              | "upscale"
                              | "embeddings"
                              | "clip_vision"
                              | "unet";
                            url: string;
                            filename: string;
                            nodeId?: string | undefined;
                            savePath?: string | undefined;
                            base?: string | undefined;
                            displayName?: string | undefined;
                          },
                          {
                            type:
                              | "checkpoint"
                              | "lora"
                              | "VAE"
                              | "clip"
                              | "diffusion_model"
                              | "controlnet"
                              | "upscale"
                              | "embeddings"
                              | "clip_vision"
                              | "unet";
                            url: string;
                            filename: string;
                            nodeId?: string | undefined;
                            savePath?: string | undefined;
                            base?: string | undefined;
                            displayName?: string | undefined;
                          }
                        >,
                        "many"
                      >
                    >;
                    nodes: z.ZodOptional<
                      z.ZodArray<
                        z.ZodObject<
                          {
                            id: z.ZodString;
                          },
                          "strip",
                          z.ZodTypeAny,
                          {
                            id: string;
                          },
                          {
                            id: string;
                          }
                        >,
                        "many"
                      >
                    >;
                    inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                    adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                    turbo: z.ZodOptional<z.ZodBoolean>;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    kind: "comfy";
                    workflow: string;
                    inputs: Record<string, unknown>;
                    workflowHash?: string | undefined;
                    prunedNodes?: string[] | undefined;
                    prunedPassThroughs?: Record<string, string> | undefined;
                    outputNodeId?: string | undefined;
                    models?:
                      | {
                          type:
                            | "checkpoint"
                            | "lora"
                            | "VAE"
                            | "clip"
                            | "diffusion_model"
                            | "controlnet"
                            | "upscale"
                            | "embeddings"
                            | "clip_vision"
                            | "unet";
                          url: string;
                          filename: string;
                          nodeId?: string | undefined;
                          savePath?: string | undefined;
                          base?: string | undefined;
                          displayName?: string | undefined;
                        }[]
                      | undefined;
                    nodes?:
                      | {
                          id: string;
                        }[]
                      | undefined;
                    inputLabels?: Record<string, string> | undefined;
                    adapterSuppliedInputs?: string[] | undefined;
                    turbo?: boolean | undefined;
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  },
                  {
                    kind: "comfy";
                    workflow: string;
                    inputs: Record<string, unknown>;
                    workflowHash?: string | undefined;
                    prunedNodes?: string[] | undefined;
                    prunedPassThroughs?: Record<string, string> | undefined;
                    outputNodeId?: string | undefined;
                    models?:
                      | {
                          type:
                            | "checkpoint"
                            | "lora"
                            | "VAE"
                            | "clip"
                            | "diffusion_model"
                            | "controlnet"
                            | "upscale"
                            | "embeddings"
                            | "clip_vision"
                            | "unet";
                          url: string;
                          filename: string;
                          nodeId?: string | undefined;
                          savePath?: string | undefined;
                          base?: string | undefined;
                          displayName?: string | undefined;
                        }[]
                      | undefined;
                    nodes?:
                      | {
                          id: string;
                        }[]
                      | undefined;
                    inputLabels?: Record<string, string> | undefined;
                    adapterSuppliedInputs?: string[] | undefined;
                    turbo?: boolean | undefined;
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  }
                >,
                z.ZodObject<
                  {
                    adapter: z.ZodOptional<
                      z.ZodObject<
                        {
                          id: z.ZodOptional<z.ZodString>;
                          assignedAs: z.ZodOptional<
                            z.ZodEnum<
                              [
                                "image.design",
                                "image.view",
                                "image.keyframe",
                                "image.edit",
                                "video.shot",
                                "audio.speech",
                                "audio.music",
                                "audio.sound",
                                "upscale.video",
                              ]
                            >
                          >;
                        },
                        "strip",
                        z.ZodTypeAny,
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        },
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      >
                    >;
                    deterministic: z.ZodOptional<z.ZodBoolean>;
                    kind: z.ZodLiteral<"file">;
                    path: z.ZodString;
                    type: z.ZodOptional<z.ZodEnum<["image", "video", "audio"]>>;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    path: string;
                    kind: "file";
                    type?: "image" | "video" | "audio" | undefined;
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  },
                  {
                    path: string;
                    kind: "file";
                    type?: "image" | "video" | "audio" | undefined;
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  }
                >,
                z.ZodObject<
                  {
                    adapter: z.ZodOptional<
                      z.ZodObject<
                        {
                          id: z.ZodOptional<z.ZodString>;
                          assignedAs: z.ZodOptional<
                            z.ZodEnum<
                              [
                                "image.design",
                                "image.view",
                                "image.keyframe",
                                "image.edit",
                                "video.shot",
                                "audio.speech",
                                "audio.music",
                                "audio.sound",
                                "upscale.video",
                              ]
                            >
                          >;
                        },
                        "strip",
                        z.ZodTypeAny,
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        },
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      >
                    >;
                    deterministic: z.ZodOptional<z.ZodBoolean>;
                    kind: z.ZodLiteral<"fal">;
                    endpointId: z.ZodString;
                    mediaType: z.ZodEnum<["image", "video", "audio"]>;
                    inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
                    inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                    adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                    turbo: z.ZodOptional<z.ZodBoolean>;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    kind: "fal";
                    inputs: Record<string, unknown>;
                    endpointId: string;
                    mediaType: "image" | "video" | "audio";
                    inputLabels?: Record<string, string> | undefined;
                    adapterSuppliedInputs?: string[] | undefined;
                    turbo?: boolean | undefined;
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  },
                  {
                    kind: "fal";
                    inputs: Record<string, unknown>;
                    endpointId: string;
                    mediaType: "image" | "video" | "audio";
                    inputLabels?: Record<string, string> | undefined;
                    adapterSuppliedInputs?: string[] | undefined;
                    turbo?: boolean | undefined;
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  }
                >,
                z.ZodObject<
                  {
                    adapter: z.ZodOptional<
                      z.ZodObject<
                        {
                          id: z.ZodOptional<z.ZodString>;
                          assignedAs: z.ZodOptional<
                            z.ZodEnum<
                              [
                                "image.design",
                                "image.view",
                                "image.keyframe",
                                "image.edit",
                                "video.shot",
                                "audio.speech",
                                "audio.music",
                                "audio.sound",
                                "upscale.video",
                              ]
                            >
                          >;
                        },
                        "strip",
                        z.ZodTypeAny,
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        },
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      >
                    >;
                    deterministic: z.ZodOptional<z.ZodBoolean>;
                    kind: z.ZodLiteral<"ggen">;
                    operation: z.ZodString;
                    mediaType: z.ZodEnum<["image", "video", "audio"]>;
                    inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
                    inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                    adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                    turbo: z.ZodOptional<z.ZodBoolean>;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    kind: "ggen";
                    inputs: Record<string, unknown>;
                    mediaType: "image" | "video" | "audio";
                    operation: string;
                    inputLabels?: Record<string, string> | undefined;
                    adapterSuppliedInputs?: string[] | undefined;
                    turbo?: boolean | undefined;
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  },
                  {
                    kind: "ggen";
                    inputs: Record<string, unknown>;
                    mediaType: "image" | "video" | "audio";
                    operation: string;
                    inputLabels?: Record<string, string> | undefined;
                    adapterSuppliedInputs?: string[] | undefined;
                    turbo?: boolean | undefined;
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  }
                >,
                z.ZodObject<
                  {
                    adapter: z.ZodOptional<
                      z.ZodObject<
                        {
                          id: z.ZodOptional<z.ZodString>;
                          assignedAs: z.ZodOptional<
                            z.ZodEnum<
                              [
                                "image.design",
                                "image.view",
                                "image.keyframe",
                                "image.edit",
                                "video.shot",
                                "audio.speech",
                                "audio.music",
                                "audio.sound",
                                "upscale.video",
                              ]
                            >
                          >;
                        },
                        "strip",
                        z.ZodTypeAny,
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        },
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      >
                    >;
                    deterministic: z.ZodOptional<z.ZodBoolean>;
                    kind: z.ZodLiteral<"local">;
                    operation: z.ZodEnum<
                      [
                        "resize",
                        "crop",
                        "blank",
                        "trim",
                        "retime",
                        "concat",
                        "frame",
                        "render",
                        "cutFrame",
                        "layout",
                      ]
                    >;
                    mediaType: z.ZodEnum<["image", "video", "audio"]>;
                    inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    kind: "local";
                    inputs: Record<string, unknown>;
                    mediaType: "image" | "video" | "audio";
                    operation:
                      | "concat"
                      | "trim"
                      | "resize"
                      | "crop"
                      | "blank"
                      | "retime"
                      | "frame"
                      | "render"
                      | "cutFrame"
                      | "layout";
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  },
                  {
                    kind: "local";
                    inputs: Record<string, unknown>;
                    mediaType: "image" | "video" | "audio";
                    operation:
                      | "concat"
                      | "trim"
                      | "resize"
                      | "crop"
                      | "blank"
                      | "retime"
                      | "frame"
                      | "render"
                      | "cutFrame"
                      | "layout";
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  }
                >,
              ]
            >
          >;
          shotFn: z.ZodOptional<z.ZodType<ShotFunction, z.ZodTypeDef, ShotFunction>>;
          compositionRefs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
          pictureRefs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
          stemRefs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
          narrationStemRefs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
          offFrameStemRefs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
          cueKinds: z.ZodOptional<
            z.ZodRecord<z.ZodString, z.ZodEnum<["voice", "narration", "mob", "sfx"]>>
          >;
          songCue: z.ZodOptional<
            z.ZodObject<
              {
                src: z.ZodString;
                mediaStart: z.ZodNumber;
                duration: z.ZodNumber;
              },
              "strip",
              z.ZodTypeAny,
              {
                duration: number;
                src: string;
                mediaStart: number;
              },
              {
                duration: number;
                src: string;
                mediaStart: number;
              }
            >
          >;
          songStem: z.ZodOptional<
            z.ZodDiscriminatedUnion<
              "part",
              [
                z.ZodObject<
                  {
                    part: z.ZodLiteral<"vocals">;
                    windows: z.ZodArray<
                      z.ZodObject<
                        {
                          start: z.ZodNumber;
                          duration: z.ZodNumber;
                        },
                        "strip",
                        z.ZodTypeAny,
                        {
                          duration: number;
                          start: number;
                        },
                        {
                          duration: number;
                          start: number;
                        }
                      >,
                      "many"
                    >;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    part: "vocals";
                    windows: {
                      duration: number;
                      start: number;
                    }[];
                  },
                  {
                    part: "vocals";
                    windows: {
                      duration: number;
                      start: number;
                    }[];
                  }
                >,
                z.ZodObject<
                  {
                    part: z.ZodLiteral<"instrumental">;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    part: "instrumental";
                  },
                  {
                    part: "instrumental";
                  }
                >,
              ]
            >
          >;
          panels: z.ZodOptional<
            z.ZodArray<
              z.ZodObject<
                {
                  assetName: z.ZodString;
                  address: z.ZodString;
                  start: z.ZodNumber;
                  duration: z.ZodNumber;
                  blocking: z.ZodOptional<z.ZodString>;
                  camera: z.ZodOptional<z.ZodString>;
                },
                "strip",
                z.ZodTypeAny,
                {
                  duration: number;
                  start: number;
                  assetName: string;
                  address: string;
                  blocking?: string | undefined;
                  camera?: string | undefined;
                },
                {
                  duration: number;
                  start: number;
                  assetName: string;
                  address: string;
                  blocking?: string | undefined;
                  camera?: string | undefined;
                }
              >,
              "many"
            >
          >;
          continuedBy: z.ZodOptional<
            z.ZodObject<
              {
                main: z.ZodOptional<z.ZodString>;
                cutin: z.ZodOptional<z.ZodString>;
              },
              "strip",
              z.ZodTypeAny,
              {
                main?: string | undefined;
                cutin?: string | undefined;
              },
              {
                main?: string | undefined;
                cutin?: string | undefined;
              }
            >
          >;
          coverage: z.ZodOptional<z.ZodLiteral<true>>;
          cutin: z.ZodOptional<
            z.ZodObject<
              {
                refs: z.ZodArray<z.ZodString, "many">;
                sharedRefs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                panels: z.ZodOptional<
                  z.ZodArray<
                    z.ZodObject<
                      {
                        assetName: z.ZodString;
                        address: z.ZodString;
                        start: z.ZodNumber;
                        duration: z.ZodNumber;
                        blocking: z.ZodOptional<z.ZodString>;
                        camera: z.ZodOptional<z.ZodString>;
                      },
                      "strip",
                      z.ZodTypeAny,
                      {
                        duration: number;
                        start: number;
                        assetName: string;
                        address: string;
                        blocking?: string | undefined;
                        camera?: string | undefined;
                      },
                      {
                        duration: number;
                        start: number;
                        assetName: string;
                        address: string;
                        blocking?: string | undefined;
                        camera?: string | undefined;
                      }
                    >,
                    "many"
                  >
                >;
              },
              "strip",
              z.ZodTypeAny,
              {
                refs: string[];
                panels?:
                  | {
                      duration: number;
                      start: number;
                      assetName: string;
                      address: string;
                      blocking?: string | undefined;
                      camera?: string | undefined;
                    }[]
                  | undefined;
                sharedRefs?: string[] | undefined;
              },
              {
                refs: string[];
                panels?:
                  | {
                      duration: number;
                      start: number;
                      assetName: string;
                      address: string;
                      blocking?: string | undefined;
                      camera?: string | undefined;
                    }[]
                  | undefined;
                sharedRefs?: string[] | undefined;
              }
            >
          >;
          graphic: z.ZodOptional<z.ZodLiteral<true>>;
          pending: z.ZodOptional<z.ZodLiteral<true>>;
          aside: z.ZodOptional<z.ZodLiteral<true>>;
        },
        "strip",
        z.ZodTypeAny,
        {
          id: string;
          duration: number;
          action: string;
          assets: Record<
            string,
            | {
                kind: "comfy";
                workflow: string;
                inputs: Record<string, unknown>;
                workflowHash?: string | undefined;
                prunedNodes?: string[] | undefined;
                prunedPassThroughs?: Record<string, string> | undefined;
                outputNodeId?: string | undefined;
                models?:
                  | {
                      type:
                        | "checkpoint"
                        | "lora"
                        | "VAE"
                        | "clip"
                        | "diffusion_model"
                        | "controlnet"
                        | "upscale"
                        | "embeddings"
                        | "clip_vision"
                        | "unet";
                      url: string;
                      filename: string;
                      nodeId?: string | undefined;
                      savePath?: string | undefined;
                      base?: string | undefined;
                      displayName?: string | undefined;
                    }[]
                  | undefined;
                nodes?:
                  | {
                      id: string;
                    }[]
                  | undefined;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            | {
                path: string;
                kind: "file";
                type?: "image" | "video" | "audio" | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            | {
                kind: "fal";
                inputs: Record<string, unknown>;
                endpointId: string;
                mediaType: "image" | "video" | "audio";
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            | {
                kind: "ggen";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation: string;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            | {
                kind: "local";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation:
                  | "concat"
                  | "trim"
                  | "resize"
                  | "crop"
                  | "blank"
                  | "retime"
                  | "frame"
                  | "render"
                  | "cutFrame"
                  | "layout";
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
          >;
          shotFn?: ShotFunction | undefined;
          compositionRefs?: string[] | undefined;
          pictureRefs?: string[] | undefined;
          stemRefs?: string[] | undefined;
          narrationStemRefs?: string[] | undefined;
          offFrameStemRefs?: string[] | undefined;
          cueKinds?: Record<string, "voice" | "narration" | "mob" | "sfx"> | undefined;
          songCue?:
            | {
                duration: number;
                src: string;
                mediaStart: number;
              }
            | undefined;
          songStem?:
            | {
                part: "vocals";
                windows: {
                  duration: number;
                  start: number;
                }[];
              }
            | {
                part: "instrumental";
              }
            | undefined;
          panels?:
            | {
                duration: number;
                start: number;
                assetName: string;
                address: string;
                blocking?: string | undefined;
                camera?: string | undefined;
              }[]
            | undefined;
          cutin?:
            | {
                refs: string[];
                panels?:
                  | {
                      duration: number;
                      start: number;
                      assetName: string;
                      address: string;
                      blocking?: string | undefined;
                      camera?: string | undefined;
                    }[]
                  | undefined;
                sharedRefs?: string[] | undefined;
              }
            | undefined;
          continuedBy?:
            | {
                main?: string | undefined;
                cutin?: string | undefined;
              }
            | undefined;
          coverage?: true | undefined;
          graphic?: true | undefined;
          pending?: true | undefined;
          aside?: true | undefined;
        },
        {
          id: string;
          duration: number;
          action: string;
          assets: Record<
            string,
            | {
                kind: "comfy";
                workflow: string;
                inputs: Record<string, unknown>;
                workflowHash?: string | undefined;
                prunedNodes?: string[] | undefined;
                prunedPassThroughs?: Record<string, string> | undefined;
                outputNodeId?: string | undefined;
                models?:
                  | {
                      type:
                        | "checkpoint"
                        | "lora"
                        | "VAE"
                        | "clip"
                        | "diffusion_model"
                        | "controlnet"
                        | "upscale"
                        | "embeddings"
                        | "clip_vision"
                        | "unet";
                      url: string;
                      filename: string;
                      nodeId?: string | undefined;
                      savePath?: string | undefined;
                      base?: string | undefined;
                      displayName?: string | undefined;
                    }[]
                  | undefined;
                nodes?:
                  | {
                      id: string;
                    }[]
                  | undefined;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            | {
                path: string;
                kind: "file";
                type?: "image" | "video" | "audio" | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            | {
                kind: "fal";
                inputs: Record<string, unknown>;
                endpointId: string;
                mediaType: "image" | "video" | "audio";
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            | {
                kind: "ggen";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation: string;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            | {
                kind: "local";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation:
                  | "concat"
                  | "trim"
                  | "resize"
                  | "crop"
                  | "blank"
                  | "retime"
                  | "frame"
                  | "render"
                  | "cutFrame"
                  | "layout";
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
          >;
          shotFn?: ShotFunction | undefined;
          compositionRefs?: string[] | undefined;
          pictureRefs?: string[] | undefined;
          stemRefs?: string[] | undefined;
          narrationStemRefs?: string[] | undefined;
          offFrameStemRefs?: string[] | undefined;
          cueKinds?: Record<string, "voice" | "narration" | "mob" | "sfx"> | undefined;
          songCue?:
            | {
                duration: number;
                src: string;
                mediaStart: number;
              }
            | undefined;
          songStem?:
            | {
                part: "vocals";
                windows: {
                  duration: number;
                  start: number;
                }[];
              }
            | {
                part: "instrumental";
              }
            | undefined;
          panels?:
            | {
                duration: number;
                start: number;
                assetName: string;
                address: string;
                blocking?: string | undefined;
                camera?: string | undefined;
              }[]
            | undefined;
          cutin?:
            | {
                refs: string[];
                panels?:
                  | {
                      duration: number;
                      start: number;
                      assetName: string;
                      address: string;
                      blocking?: string | undefined;
                      camera?: string | undefined;
                    }[]
                  | undefined;
                sharedRefs?: string[] | undefined;
              }
            | undefined;
          continuedBy?:
            | {
                main?: string | undefined;
                cutin?: string | undefined;
              }
            | undefined;
          coverage?: true | undefined;
          graphic?: true | undefined;
          pending?: true | undefined;
          aside?: true | undefined;
        }
      >,
      "many"
    >;
    topLevelAssets: z.ZodOptional<
      z.ZodRecord<
        z.ZodString,
        z.ZodDiscriminatedUnion<
          "kind",
          [
            z.ZodObject<
              {
                adapter: z.ZodOptional<
                  z.ZodObject<
                    {
                      id: z.ZodOptional<z.ZodString>;
                      assignedAs: z.ZodOptional<
                        z.ZodEnum<
                          [
                            "image.design",
                            "image.view",
                            "image.keyframe",
                            "image.edit",
                            "video.shot",
                            "audio.speech",
                            "audio.music",
                            "audio.sound",
                            "upscale.video",
                          ]
                        >
                      >;
                    },
                    "strip",
                    z.ZodTypeAny,
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    },
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  >
                >;
                deterministic: z.ZodOptional<z.ZodBoolean>;
                kind: z.ZodLiteral<"comfy">;
                workflow: z.ZodString;
                workflowHash: z.ZodOptional<z.ZodString>;
                inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
                prunedNodes: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                prunedPassThroughs: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                outputNodeId: z.ZodOptional<z.ZodString>;
                models: z.ZodOptional<
                  z.ZodArray<
                    z.ZodObject<
                      {
                        filename: z.ZodString;
                        type: z.ZodEnum<
                          [
                            "checkpoint",
                            "lora",
                            "VAE",
                            "clip",
                            "diffusion_model",
                            "controlnet",
                            "upscale",
                            "embeddings",
                            "clip_vision",
                            "unet",
                          ]
                        >;
                        nodeId: z.ZodOptional<z.ZodString>;
                        url: z.ZodString;
                        savePath: z.ZodOptional<z.ZodString>;
                        base: z.ZodOptional<z.ZodString>;
                        displayName: z.ZodOptional<z.ZodString>;
                      },
                      "strip",
                      z.ZodTypeAny,
                      {
                        type:
                          | "checkpoint"
                          | "lora"
                          | "VAE"
                          | "clip"
                          | "diffusion_model"
                          | "controlnet"
                          | "upscale"
                          | "embeddings"
                          | "clip_vision"
                          | "unet";
                        url: string;
                        filename: string;
                        nodeId?: string | undefined;
                        savePath?: string | undefined;
                        base?: string | undefined;
                        displayName?: string | undefined;
                      },
                      {
                        type:
                          | "checkpoint"
                          | "lora"
                          | "VAE"
                          | "clip"
                          | "diffusion_model"
                          | "controlnet"
                          | "upscale"
                          | "embeddings"
                          | "clip_vision"
                          | "unet";
                        url: string;
                        filename: string;
                        nodeId?: string | undefined;
                        savePath?: string | undefined;
                        base?: string | undefined;
                        displayName?: string | undefined;
                      }
                    >,
                    "many"
                  >
                >;
                nodes: z.ZodOptional<
                  z.ZodArray<
                    z.ZodObject<
                      {
                        id: z.ZodString;
                      },
                      "strip",
                      z.ZodTypeAny,
                      {
                        id: string;
                      },
                      {
                        id: string;
                      }
                    >,
                    "many"
                  >
                >;
                inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                turbo: z.ZodOptional<z.ZodBoolean>;
              },
              "strip",
              z.ZodTypeAny,
              {
                kind: "comfy";
                workflow: string;
                inputs: Record<string, unknown>;
                workflowHash?: string | undefined;
                prunedNodes?: string[] | undefined;
                prunedPassThroughs?: Record<string, string> | undefined;
                outputNodeId?: string | undefined;
                models?:
                  | {
                      type:
                        | "checkpoint"
                        | "lora"
                        | "VAE"
                        | "clip"
                        | "diffusion_model"
                        | "controlnet"
                        | "upscale"
                        | "embeddings"
                        | "clip_vision"
                        | "unet";
                      url: string;
                      filename: string;
                      nodeId?: string | undefined;
                      savePath?: string | undefined;
                      base?: string | undefined;
                      displayName?: string | undefined;
                    }[]
                  | undefined;
                nodes?:
                  | {
                      id: string;
                    }[]
                  | undefined;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              },
              {
                kind: "comfy";
                workflow: string;
                inputs: Record<string, unknown>;
                workflowHash?: string | undefined;
                prunedNodes?: string[] | undefined;
                prunedPassThroughs?: Record<string, string> | undefined;
                outputNodeId?: string | undefined;
                models?:
                  | {
                      type:
                        | "checkpoint"
                        | "lora"
                        | "VAE"
                        | "clip"
                        | "diffusion_model"
                        | "controlnet"
                        | "upscale"
                        | "embeddings"
                        | "clip_vision"
                        | "unet";
                      url: string;
                      filename: string;
                      nodeId?: string | undefined;
                      savePath?: string | undefined;
                      base?: string | undefined;
                      displayName?: string | undefined;
                    }[]
                  | undefined;
                nodes?:
                  | {
                      id: string;
                    }[]
                  | undefined;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            >,
            z.ZodObject<
              {
                adapter: z.ZodOptional<
                  z.ZodObject<
                    {
                      id: z.ZodOptional<z.ZodString>;
                      assignedAs: z.ZodOptional<
                        z.ZodEnum<
                          [
                            "image.design",
                            "image.view",
                            "image.keyframe",
                            "image.edit",
                            "video.shot",
                            "audio.speech",
                            "audio.music",
                            "audio.sound",
                            "upscale.video",
                          ]
                        >
                      >;
                    },
                    "strip",
                    z.ZodTypeAny,
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    },
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  >
                >;
                deterministic: z.ZodOptional<z.ZodBoolean>;
                kind: z.ZodLiteral<"file">;
                path: z.ZodString;
                type: z.ZodOptional<z.ZodEnum<["image", "video", "audio"]>>;
              },
              "strip",
              z.ZodTypeAny,
              {
                path: string;
                kind: "file";
                type?: "image" | "video" | "audio" | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              },
              {
                path: string;
                kind: "file";
                type?: "image" | "video" | "audio" | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            >,
            z.ZodObject<
              {
                adapter: z.ZodOptional<
                  z.ZodObject<
                    {
                      id: z.ZodOptional<z.ZodString>;
                      assignedAs: z.ZodOptional<
                        z.ZodEnum<
                          [
                            "image.design",
                            "image.view",
                            "image.keyframe",
                            "image.edit",
                            "video.shot",
                            "audio.speech",
                            "audio.music",
                            "audio.sound",
                            "upscale.video",
                          ]
                        >
                      >;
                    },
                    "strip",
                    z.ZodTypeAny,
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    },
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  >
                >;
                deterministic: z.ZodOptional<z.ZodBoolean>;
                kind: z.ZodLiteral<"fal">;
                endpointId: z.ZodString;
                mediaType: z.ZodEnum<["image", "video", "audio"]>;
                inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
                inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                turbo: z.ZodOptional<z.ZodBoolean>;
              },
              "strip",
              z.ZodTypeAny,
              {
                kind: "fal";
                inputs: Record<string, unknown>;
                endpointId: string;
                mediaType: "image" | "video" | "audio";
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              },
              {
                kind: "fal";
                inputs: Record<string, unknown>;
                endpointId: string;
                mediaType: "image" | "video" | "audio";
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            >,
            z.ZodObject<
              {
                adapter: z.ZodOptional<
                  z.ZodObject<
                    {
                      id: z.ZodOptional<z.ZodString>;
                      assignedAs: z.ZodOptional<
                        z.ZodEnum<
                          [
                            "image.design",
                            "image.view",
                            "image.keyframe",
                            "image.edit",
                            "video.shot",
                            "audio.speech",
                            "audio.music",
                            "audio.sound",
                            "upscale.video",
                          ]
                        >
                      >;
                    },
                    "strip",
                    z.ZodTypeAny,
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    },
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  >
                >;
                deterministic: z.ZodOptional<z.ZodBoolean>;
                kind: z.ZodLiteral<"ggen">;
                operation: z.ZodString;
                mediaType: z.ZodEnum<["image", "video", "audio"]>;
                inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
                inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                turbo: z.ZodOptional<z.ZodBoolean>;
              },
              "strip",
              z.ZodTypeAny,
              {
                kind: "ggen";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation: string;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              },
              {
                kind: "ggen";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation: string;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            >,
            z.ZodObject<
              {
                adapter: z.ZodOptional<
                  z.ZodObject<
                    {
                      id: z.ZodOptional<z.ZodString>;
                      assignedAs: z.ZodOptional<
                        z.ZodEnum<
                          [
                            "image.design",
                            "image.view",
                            "image.keyframe",
                            "image.edit",
                            "video.shot",
                            "audio.speech",
                            "audio.music",
                            "audio.sound",
                            "upscale.video",
                          ]
                        >
                      >;
                    },
                    "strip",
                    z.ZodTypeAny,
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    },
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  >
                >;
                deterministic: z.ZodOptional<z.ZodBoolean>;
                kind: z.ZodLiteral<"local">;
                operation: z.ZodEnum<
                  [
                    "resize",
                    "crop",
                    "blank",
                    "trim",
                    "retime",
                    "concat",
                    "frame",
                    "render",
                    "cutFrame",
                    "layout",
                  ]
                >;
                mediaType: z.ZodEnum<["image", "video", "audio"]>;
                inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
              },
              "strip",
              z.ZodTypeAny,
              {
                kind: "local";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation:
                  | "concat"
                  | "trim"
                  | "resize"
                  | "crop"
                  | "blank"
                  | "retime"
                  | "frame"
                  | "render"
                  | "cutFrame"
                  | "layout";
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              },
              {
                kind: "local";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation:
                  | "concat"
                  | "trim"
                  | "resize"
                  | "crop"
                  | "blank"
                  | "retime"
                  | "frame"
                  | "render"
                  | "cutFrame"
                  | "layout";
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            >,
          ]
        >
      >
    >;
    timelineSoundtracks: z.ZodOptional<
      z.ZodType<
        readonly SoundtrackEntry<string>[],
        z.ZodTypeDef,
        readonly SoundtrackEntry<string>[]
      >
    >;
    song: z.ZodOptional<z.ZodString>;
    overlay: z.ZodOptional<z.ZodType<OverlayDefinition, z.ZodTypeDef, OverlayDefinition>>;
    timelineFn: z.ZodOptional<z.ZodType<TimelineFunction, z.ZodTypeDef, TimelineFunction>>;
    prompts: z.ZodOptional<
      z.ZodType<readonly PromptOccurrence[], z.ZodTypeDef, readonly PromptOccurrence[]>
    >;
    pins: z.ZodOptional<
      z.ZodType<readonly PinOccurrence[], z.ZodTypeDef, readonly PinOccurrence[]>
    >;
    imageInputs: z.ZodOptional<
      z.ZodType<readonly ImageInputOccurrence[], z.ZodTypeDef, readonly ImageInputOccurrence[]>
    >;
    stemInputs: z.ZodOptional<
      z.ZodType<readonly StemInputOccurrence[], z.ZodTypeDef, readonly StemInputOccurrence[]>
    >;
    respellings: z.ZodOptional<
      z.ZodArray<
        z.ZodObject<
          {
            shot: z.ZodOptional<z.ZodString>;
            line: z.ZodString;
            as: z.ZodString;
          },
          "strip",
          z.ZodTypeAny,
          {
            line: string;
            as: string;
            shot?: string | undefined;
          },
          {
            line: string;
            as: string;
            shot?: string | undefined;
          }
        >,
        "many"
      >
    >;
    buildFindings: z.ZodOptional<
      z.ZodType<readonly BuildFinding[], z.ZodTypeDef, readonly BuildFinding[]>
    >;
  } & {
    stage: z.ZodLiteral<"animatic">;
    plates: z.ZodOptional<
      z.ZodRecord<
        z.ZodString,
        z.ZodDiscriminatedUnion<
          "kind",
          [
            z.ZodObject<
              {
                adapter: z.ZodOptional<
                  z.ZodObject<
                    {
                      id: z.ZodOptional<z.ZodString>;
                      assignedAs: z.ZodOptional<
                        z.ZodEnum<
                          [
                            "image.design",
                            "image.view",
                            "image.keyframe",
                            "image.edit",
                            "video.shot",
                            "audio.speech",
                            "audio.music",
                            "audio.sound",
                            "upscale.video",
                          ]
                        >
                      >;
                    },
                    "strip",
                    z.ZodTypeAny,
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    },
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  >
                >;
                deterministic: z.ZodOptional<z.ZodBoolean>;
                kind: z.ZodLiteral<"comfy">;
                workflow: z.ZodString;
                workflowHash: z.ZodOptional<z.ZodString>;
                inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
                prunedNodes: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                prunedPassThroughs: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                outputNodeId: z.ZodOptional<z.ZodString>;
                models: z.ZodOptional<
                  z.ZodArray<
                    z.ZodObject<
                      {
                        filename: z.ZodString;
                        type: z.ZodEnum<
                          [
                            "checkpoint",
                            "lora",
                            "VAE",
                            "clip",
                            "diffusion_model",
                            "controlnet",
                            "upscale",
                            "embeddings",
                            "clip_vision",
                            "unet",
                          ]
                        >;
                        nodeId: z.ZodOptional<z.ZodString>;
                        url: z.ZodString;
                        savePath: z.ZodOptional<z.ZodString>;
                        base: z.ZodOptional<z.ZodString>;
                        displayName: z.ZodOptional<z.ZodString>;
                      },
                      "strip",
                      z.ZodTypeAny,
                      {
                        type:
                          | "checkpoint"
                          | "lora"
                          | "VAE"
                          | "clip"
                          | "diffusion_model"
                          | "controlnet"
                          | "upscale"
                          | "embeddings"
                          | "clip_vision"
                          | "unet";
                        url: string;
                        filename: string;
                        nodeId?: string | undefined;
                        savePath?: string | undefined;
                        base?: string | undefined;
                        displayName?: string | undefined;
                      },
                      {
                        type:
                          | "checkpoint"
                          | "lora"
                          | "VAE"
                          | "clip"
                          | "diffusion_model"
                          | "controlnet"
                          | "upscale"
                          | "embeddings"
                          | "clip_vision"
                          | "unet";
                        url: string;
                        filename: string;
                        nodeId?: string | undefined;
                        savePath?: string | undefined;
                        base?: string | undefined;
                        displayName?: string | undefined;
                      }
                    >,
                    "many"
                  >
                >;
                nodes: z.ZodOptional<
                  z.ZodArray<
                    z.ZodObject<
                      {
                        id: z.ZodString;
                      },
                      "strip",
                      z.ZodTypeAny,
                      {
                        id: string;
                      },
                      {
                        id: string;
                      }
                    >,
                    "many"
                  >
                >;
                inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                turbo: z.ZodOptional<z.ZodBoolean>;
              },
              "strip",
              z.ZodTypeAny,
              {
                kind: "comfy";
                workflow: string;
                inputs: Record<string, unknown>;
                workflowHash?: string | undefined;
                prunedNodes?: string[] | undefined;
                prunedPassThroughs?: Record<string, string> | undefined;
                outputNodeId?: string | undefined;
                models?:
                  | {
                      type:
                        | "checkpoint"
                        | "lora"
                        | "VAE"
                        | "clip"
                        | "diffusion_model"
                        | "controlnet"
                        | "upscale"
                        | "embeddings"
                        | "clip_vision"
                        | "unet";
                      url: string;
                      filename: string;
                      nodeId?: string | undefined;
                      savePath?: string | undefined;
                      base?: string | undefined;
                      displayName?: string | undefined;
                    }[]
                  | undefined;
                nodes?:
                  | {
                      id: string;
                    }[]
                  | undefined;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              },
              {
                kind: "comfy";
                workflow: string;
                inputs: Record<string, unknown>;
                workflowHash?: string | undefined;
                prunedNodes?: string[] | undefined;
                prunedPassThroughs?: Record<string, string> | undefined;
                outputNodeId?: string | undefined;
                models?:
                  | {
                      type:
                        | "checkpoint"
                        | "lora"
                        | "VAE"
                        | "clip"
                        | "diffusion_model"
                        | "controlnet"
                        | "upscale"
                        | "embeddings"
                        | "clip_vision"
                        | "unet";
                      url: string;
                      filename: string;
                      nodeId?: string | undefined;
                      savePath?: string | undefined;
                      base?: string | undefined;
                      displayName?: string | undefined;
                    }[]
                  | undefined;
                nodes?:
                  | {
                      id: string;
                    }[]
                  | undefined;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            >,
            z.ZodObject<
              {
                adapter: z.ZodOptional<
                  z.ZodObject<
                    {
                      id: z.ZodOptional<z.ZodString>;
                      assignedAs: z.ZodOptional<
                        z.ZodEnum<
                          [
                            "image.design",
                            "image.view",
                            "image.keyframe",
                            "image.edit",
                            "video.shot",
                            "audio.speech",
                            "audio.music",
                            "audio.sound",
                            "upscale.video",
                          ]
                        >
                      >;
                    },
                    "strip",
                    z.ZodTypeAny,
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    },
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  >
                >;
                deterministic: z.ZodOptional<z.ZodBoolean>;
                kind: z.ZodLiteral<"file">;
                path: z.ZodString;
                type: z.ZodOptional<z.ZodEnum<["image", "video", "audio"]>>;
              },
              "strip",
              z.ZodTypeAny,
              {
                path: string;
                kind: "file";
                type?: "image" | "video" | "audio" | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              },
              {
                path: string;
                kind: "file";
                type?: "image" | "video" | "audio" | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            >,
            z.ZodObject<
              {
                adapter: z.ZodOptional<
                  z.ZodObject<
                    {
                      id: z.ZodOptional<z.ZodString>;
                      assignedAs: z.ZodOptional<
                        z.ZodEnum<
                          [
                            "image.design",
                            "image.view",
                            "image.keyframe",
                            "image.edit",
                            "video.shot",
                            "audio.speech",
                            "audio.music",
                            "audio.sound",
                            "upscale.video",
                          ]
                        >
                      >;
                    },
                    "strip",
                    z.ZodTypeAny,
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    },
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  >
                >;
                deterministic: z.ZodOptional<z.ZodBoolean>;
                kind: z.ZodLiteral<"fal">;
                endpointId: z.ZodString;
                mediaType: z.ZodEnum<["image", "video", "audio"]>;
                inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
                inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                turbo: z.ZodOptional<z.ZodBoolean>;
              },
              "strip",
              z.ZodTypeAny,
              {
                kind: "fal";
                inputs: Record<string, unknown>;
                endpointId: string;
                mediaType: "image" | "video" | "audio";
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              },
              {
                kind: "fal";
                inputs: Record<string, unknown>;
                endpointId: string;
                mediaType: "image" | "video" | "audio";
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            >,
            z.ZodObject<
              {
                adapter: z.ZodOptional<
                  z.ZodObject<
                    {
                      id: z.ZodOptional<z.ZodString>;
                      assignedAs: z.ZodOptional<
                        z.ZodEnum<
                          [
                            "image.design",
                            "image.view",
                            "image.keyframe",
                            "image.edit",
                            "video.shot",
                            "audio.speech",
                            "audio.music",
                            "audio.sound",
                            "upscale.video",
                          ]
                        >
                      >;
                    },
                    "strip",
                    z.ZodTypeAny,
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    },
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  >
                >;
                deterministic: z.ZodOptional<z.ZodBoolean>;
                kind: z.ZodLiteral<"ggen">;
                operation: z.ZodString;
                mediaType: z.ZodEnum<["image", "video", "audio"]>;
                inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
                inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                turbo: z.ZodOptional<z.ZodBoolean>;
              },
              "strip",
              z.ZodTypeAny,
              {
                kind: "ggen";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation: string;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              },
              {
                kind: "ggen";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation: string;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            >,
            z.ZodObject<
              {
                adapter: z.ZodOptional<
                  z.ZodObject<
                    {
                      id: z.ZodOptional<z.ZodString>;
                      assignedAs: z.ZodOptional<
                        z.ZodEnum<
                          [
                            "image.design",
                            "image.view",
                            "image.keyframe",
                            "image.edit",
                            "video.shot",
                            "audio.speech",
                            "audio.music",
                            "audio.sound",
                            "upscale.video",
                          ]
                        >
                      >;
                    },
                    "strip",
                    z.ZodTypeAny,
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    },
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  >
                >;
                deterministic: z.ZodOptional<z.ZodBoolean>;
                kind: z.ZodLiteral<"local">;
                operation: z.ZodEnum<
                  [
                    "resize",
                    "crop",
                    "blank",
                    "trim",
                    "retime",
                    "concat",
                    "frame",
                    "render",
                    "cutFrame",
                    "layout",
                  ]
                >;
                mediaType: z.ZodEnum<["image", "video", "audio"]>;
                inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
              },
              "strip",
              z.ZodTypeAny,
              {
                kind: "local";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation:
                  | "concat"
                  | "trim"
                  | "resize"
                  | "crop"
                  | "blank"
                  | "retime"
                  | "frame"
                  | "render"
                  | "cutFrame"
                  | "layout";
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              },
              {
                kind: "local";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation:
                  | "concat"
                  | "trim"
                  | "resize"
                  | "crop"
                  | "blank"
                  | "retime"
                  | "frame"
                  | "render"
                  | "cutFrame"
                  | "layout";
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            >,
          ]
        >
      >
    >;
    exposedPlateIds: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
  },
  "strip",
  z.ZodTypeAny,
  {
    stage: "animatic";
    format: {
      size: {
        width: number;
        height: number;
      };
      fps: number;
    };
    typography: {
      lang: LanguageTag;
      fonts?: string[] | undefined;
    };
    shots: {
      id: string;
      duration: number;
      action: string;
      assets: Record<
        string,
        | {
            kind: "comfy";
            workflow: string;
            inputs: Record<string, unknown>;
            workflowHash?: string | undefined;
            prunedNodes?: string[] | undefined;
            prunedPassThroughs?: Record<string, string> | undefined;
            outputNodeId?: string | undefined;
            models?:
              | {
                  type:
                    | "checkpoint"
                    | "lora"
                    | "VAE"
                    | "clip"
                    | "diffusion_model"
                    | "controlnet"
                    | "upscale"
                    | "embeddings"
                    | "clip_vision"
                    | "unet";
                  url: string;
                  filename: string;
                  nodeId?: string | undefined;
                  savePath?: string | undefined;
                  base?: string | undefined;
                  displayName?: string | undefined;
                }[]
              | undefined;
            nodes?:
              | {
                  id: string;
                }[]
              | undefined;
            inputLabels?: Record<string, string> | undefined;
            adapterSuppliedInputs?: string[] | undefined;
            turbo?: boolean | undefined;
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
        | {
            path: string;
            kind: "file";
            type?: "image" | "video" | "audio" | undefined;
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
        | {
            kind: "fal";
            inputs: Record<string, unknown>;
            endpointId: string;
            mediaType: "image" | "video" | "audio";
            inputLabels?: Record<string, string> | undefined;
            adapterSuppliedInputs?: string[] | undefined;
            turbo?: boolean | undefined;
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
        | {
            kind: "ggen";
            inputs: Record<string, unknown>;
            mediaType: "image" | "video" | "audio";
            operation: string;
            inputLabels?: Record<string, string> | undefined;
            adapterSuppliedInputs?: string[] | undefined;
            turbo?: boolean | undefined;
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
        | {
            kind: "local";
            inputs: Record<string, unknown>;
            mediaType: "image" | "video" | "audio";
            operation:
              | "concat"
              | "trim"
              | "resize"
              | "crop"
              | "blank"
              | "retime"
              | "frame"
              | "render"
              | "cutFrame"
              | "layout";
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
      >;
      shotFn?: ShotFunction | undefined;
      compositionRefs?: string[] | undefined;
      pictureRefs?: string[] | undefined;
      stemRefs?: string[] | undefined;
      narrationStemRefs?: string[] | undefined;
      offFrameStemRefs?: string[] | undefined;
      cueKinds?: Record<string, "voice" | "narration" | "mob" | "sfx"> | undefined;
      songCue?:
        | {
            duration: number;
            src: string;
            mediaStart: number;
          }
        | undefined;
      songStem?:
        | {
            part: "vocals";
            windows: {
              duration: number;
              start: number;
            }[];
          }
        | {
            part: "instrumental";
          }
        | undefined;
      panels?:
        | {
            duration: number;
            start: number;
            assetName: string;
            address: string;
            blocking?: string | undefined;
            camera?: string | undefined;
          }[]
        | undefined;
      cutin?:
        | {
            refs: string[];
            panels?:
              | {
                  duration: number;
                  start: number;
                  assetName: string;
                  address: string;
                  blocking?: string | undefined;
                  camera?: string | undefined;
                }[]
              | undefined;
            sharedRefs?: string[] | undefined;
          }
        | undefined;
      continuedBy?:
        | {
            main?: string | undefined;
            cutin?: string | undefined;
          }
        | undefined;
      coverage?: true | undefined;
      graphic?: true | undefined;
      pending?: true | undefined;
      aside?: true | undefined;
    }[];
    topLevelAssets?:
      | Record<
          string,
          | {
              kind: "comfy";
              workflow: string;
              inputs: Record<string, unknown>;
              workflowHash?: string | undefined;
              prunedNodes?: string[] | undefined;
              prunedPassThroughs?: Record<string, string> | undefined;
              outputNodeId?: string | undefined;
              models?:
                | {
                    type:
                      | "checkpoint"
                      | "lora"
                      | "VAE"
                      | "clip"
                      | "diffusion_model"
                      | "controlnet"
                      | "upscale"
                      | "embeddings"
                      | "clip_vision"
                      | "unet";
                    url: string;
                    filename: string;
                    nodeId?: string | undefined;
                    savePath?: string | undefined;
                    base?: string | undefined;
                    displayName?: string | undefined;
                  }[]
                | undefined;
              nodes?:
                | {
                    id: string;
                  }[]
                | undefined;
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              path: string;
              kind: "file";
              type?: "image" | "video" | "audio" | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              kind: "fal";
              inputs: Record<string, unknown>;
              endpointId: string;
              mediaType: "image" | "video" | "audio";
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              kind: "ggen";
              inputs: Record<string, unknown>;
              mediaType: "image" | "video" | "audio";
              operation: string;
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              kind: "local";
              inputs: Record<string, unknown>;
              mediaType: "image" | "video" | "audio";
              operation:
                | "concat"
                | "trim"
                | "resize"
                | "crop"
                | "blank"
                | "retime"
                | "frame"
                | "render"
                | "cutFrame"
                | "layout";
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
        >
      | undefined;
    timelineSoundtracks?: readonly SoundtrackEntry<string>[] | undefined;
    song?: string | undefined;
    overlay?: OverlayDefinition | undefined;
    timelineFn?: TimelineFunction | undefined;
    prompts?: readonly PromptOccurrence[] | undefined;
    pins?: readonly PinOccurrence[] | undefined;
    imageInputs?: readonly ImageInputOccurrence[] | undefined;
    stemInputs?: readonly StemInputOccurrence[] | undefined;
    respellings?:
      | {
          line: string;
          as: string;
          shot?: string | undefined;
        }[]
      | undefined;
    buildFindings?: readonly BuildFinding[] | undefined;
    plates?:
      | Record<
          string,
          | {
              kind: "comfy";
              workflow: string;
              inputs: Record<string, unknown>;
              workflowHash?: string | undefined;
              prunedNodes?: string[] | undefined;
              prunedPassThroughs?: Record<string, string> | undefined;
              outputNodeId?: string | undefined;
              models?:
                | {
                    type:
                      | "checkpoint"
                      | "lora"
                      | "VAE"
                      | "clip"
                      | "diffusion_model"
                      | "controlnet"
                      | "upscale"
                      | "embeddings"
                      | "clip_vision"
                      | "unet";
                    url: string;
                    filename: string;
                    nodeId?: string | undefined;
                    savePath?: string | undefined;
                    base?: string | undefined;
                    displayName?: string | undefined;
                  }[]
                | undefined;
              nodes?:
                | {
                    id: string;
                  }[]
                | undefined;
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              path: string;
              kind: "file";
              type?: "image" | "video" | "audio" | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              kind: "fal";
              inputs: Record<string, unknown>;
              endpointId: string;
              mediaType: "image" | "video" | "audio";
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              kind: "ggen";
              inputs: Record<string, unknown>;
              mediaType: "image" | "video" | "audio";
              operation: string;
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              kind: "local";
              inputs: Record<string, unknown>;
              mediaType: "image" | "video" | "audio";
              operation:
                | "concat"
                | "trim"
                | "resize"
                | "crop"
                | "blank"
                | "retime"
                | "frame"
                | "render"
                | "cutFrame"
                | "layout";
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
        >
      | undefined;
    exposedPlateIds?: string[] | undefined;
  },
  {
    stage: "animatic";
    format: {
      size: {
        width: number;
        height: number;
      };
      fps: number;
    };
    typography: {
      lang: LanguageTag;
      fonts?: string[] | undefined;
    };
    shots: {
      id: string;
      duration: number;
      action: string;
      assets: Record<
        string,
        | {
            kind: "comfy";
            workflow: string;
            inputs: Record<string, unknown>;
            workflowHash?: string | undefined;
            prunedNodes?: string[] | undefined;
            prunedPassThroughs?: Record<string, string> | undefined;
            outputNodeId?: string | undefined;
            models?:
              | {
                  type:
                    | "checkpoint"
                    | "lora"
                    | "VAE"
                    | "clip"
                    | "diffusion_model"
                    | "controlnet"
                    | "upscale"
                    | "embeddings"
                    | "clip_vision"
                    | "unet";
                  url: string;
                  filename: string;
                  nodeId?: string | undefined;
                  savePath?: string | undefined;
                  base?: string | undefined;
                  displayName?: string | undefined;
                }[]
              | undefined;
            nodes?:
              | {
                  id: string;
                }[]
              | undefined;
            inputLabels?: Record<string, string> | undefined;
            adapterSuppliedInputs?: string[] | undefined;
            turbo?: boolean | undefined;
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
        | {
            path: string;
            kind: "file";
            type?: "image" | "video" | "audio" | undefined;
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
        | {
            kind: "fal";
            inputs: Record<string, unknown>;
            endpointId: string;
            mediaType: "image" | "video" | "audio";
            inputLabels?: Record<string, string> | undefined;
            adapterSuppliedInputs?: string[] | undefined;
            turbo?: boolean | undefined;
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
        | {
            kind: "ggen";
            inputs: Record<string, unknown>;
            mediaType: "image" | "video" | "audio";
            operation: string;
            inputLabels?: Record<string, string> | undefined;
            adapterSuppliedInputs?: string[] | undefined;
            turbo?: boolean | undefined;
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
        | {
            kind: "local";
            inputs: Record<string, unknown>;
            mediaType: "image" | "video" | "audio";
            operation:
              | "concat"
              | "trim"
              | "resize"
              | "crop"
              | "blank"
              | "retime"
              | "frame"
              | "render"
              | "cutFrame"
              | "layout";
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
      >;
      shotFn?: ShotFunction | undefined;
      compositionRefs?: string[] | undefined;
      pictureRefs?: string[] | undefined;
      stemRefs?: string[] | undefined;
      narrationStemRefs?: string[] | undefined;
      offFrameStemRefs?: string[] | undefined;
      cueKinds?: Record<string, "voice" | "narration" | "mob" | "sfx"> | undefined;
      songCue?:
        | {
            duration: number;
            src: string;
            mediaStart: number;
          }
        | undefined;
      songStem?:
        | {
            part: "vocals";
            windows: {
              duration: number;
              start: number;
            }[];
          }
        | {
            part: "instrumental";
          }
        | undefined;
      panels?:
        | {
            duration: number;
            start: number;
            assetName: string;
            address: string;
            blocking?: string | undefined;
            camera?: string | undefined;
          }[]
        | undefined;
      cutin?:
        | {
            refs: string[];
            panels?:
              | {
                  duration: number;
                  start: number;
                  assetName: string;
                  address: string;
                  blocking?: string | undefined;
                  camera?: string | undefined;
                }[]
              | undefined;
            sharedRefs?: string[] | undefined;
          }
        | undefined;
      continuedBy?:
        | {
            main?: string | undefined;
            cutin?: string | undefined;
          }
        | undefined;
      coverage?: true | undefined;
      graphic?: true | undefined;
      pending?: true | undefined;
      aside?: true | undefined;
    }[];
    topLevelAssets?:
      | Record<
          string,
          | {
              kind: "comfy";
              workflow: string;
              inputs: Record<string, unknown>;
              workflowHash?: string | undefined;
              prunedNodes?: string[] | undefined;
              prunedPassThroughs?: Record<string, string> | undefined;
              outputNodeId?: string | undefined;
              models?:
                | {
                    type:
                      | "checkpoint"
                      | "lora"
                      | "VAE"
                      | "clip"
                      | "diffusion_model"
                      | "controlnet"
                      | "upscale"
                      | "embeddings"
                      | "clip_vision"
                      | "unet";
                    url: string;
                    filename: string;
                    nodeId?: string | undefined;
                    savePath?: string | undefined;
                    base?: string | undefined;
                    displayName?: string | undefined;
                  }[]
                | undefined;
              nodes?:
                | {
                    id: string;
                  }[]
                | undefined;
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              path: string;
              kind: "file";
              type?: "image" | "video" | "audio" | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              kind: "fal";
              inputs: Record<string, unknown>;
              endpointId: string;
              mediaType: "image" | "video" | "audio";
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              kind: "ggen";
              inputs: Record<string, unknown>;
              mediaType: "image" | "video" | "audio";
              operation: string;
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              kind: "local";
              inputs: Record<string, unknown>;
              mediaType: "image" | "video" | "audio";
              operation:
                | "concat"
                | "trim"
                | "resize"
                | "crop"
                | "blank"
                | "retime"
                | "frame"
                | "render"
                | "cutFrame"
                | "layout";
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
        >
      | undefined;
    timelineSoundtracks?: readonly SoundtrackEntry<string>[] | undefined;
    song?: string | undefined;
    overlay?: OverlayDefinition | undefined;
    timelineFn?: TimelineFunction | undefined;
    prompts?: readonly PromptOccurrence[] | undefined;
    pins?: readonly PinOccurrence[] | undefined;
    imageInputs?: readonly ImageInputOccurrence[] | undefined;
    stemInputs?: readonly StemInputOccurrence[] | undefined;
    respellings?:
      | {
          line: string;
          as: string;
          shot?: string | undefined;
        }[]
      | undefined;
    buildFindings?: readonly BuildFinding[] | undefined;
    plates?:
      | Record<
          string,
          | {
              kind: "comfy";
              workflow: string;
              inputs: Record<string, unknown>;
              workflowHash?: string | undefined;
              prunedNodes?: string[] | undefined;
              prunedPassThroughs?: Record<string, string> | undefined;
              outputNodeId?: string | undefined;
              models?:
                | {
                    type:
                      | "checkpoint"
                      | "lora"
                      | "VAE"
                      | "clip"
                      | "diffusion_model"
                      | "controlnet"
                      | "upscale"
                      | "embeddings"
                      | "clip_vision"
                      | "unet";
                    url: string;
                    filename: string;
                    nodeId?: string | undefined;
                    savePath?: string | undefined;
                    base?: string | undefined;
                    displayName?: string | undefined;
                  }[]
                | undefined;
              nodes?:
                | {
                    id: string;
                  }[]
                | undefined;
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              path: string;
              kind: "file";
              type?: "image" | "video" | "audio" | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              kind: "fal";
              inputs: Record<string, unknown>;
              endpointId: string;
              mediaType: "image" | "video" | "audio";
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              kind: "ggen";
              inputs: Record<string, unknown>;
              mediaType: "image" | "video" | "audio";
              operation: string;
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              kind: "local";
              inputs: Record<string, unknown>;
              mediaType: "image" | "video" | "audio";
              operation:
                | "concat"
                | "trim"
                | "resize"
                | "crop"
                | "blank"
                | "retime"
                | "frame"
                | "render"
                | "cutFrame"
                | "layout";
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
        >
      | undefined;
    exposedPlateIds?: string[] | undefined;
  }
>;
export type AnimaticDefinition = z.infer<typeof AnimaticDefinitionSchema>;
declare const ComfyModelTypeSchema: z.ZodEnum<
  [
    "checkpoint",
    "lora",
    "VAE",
    "clip",
    "diffusion_model",
    "controlnet",
    "upscale",
    "embeddings",
    "clip_vision",
    "unet",
  ]
>;
export type ComfyModelType = z.infer<typeof ComfyModelTypeSchema>;
declare const ComfyModelDeclarationSchema: z.ZodObject<
  {
    filename: z.ZodString;
    type: z.ZodEnum<
      [
        "checkpoint",
        "lora",
        "VAE",
        "clip",
        "diffusion_model",
        "controlnet",
        "upscale",
        "embeddings",
        "clip_vision",
        "unet",
      ]
    >;
    nodeId: z.ZodOptional<z.ZodString>;
    url: z.ZodString;
    savePath: z.ZodOptional<z.ZodString>;
    base: z.ZodOptional<z.ZodString>;
    displayName: z.ZodOptional<z.ZodString>;
  },
  "strip",
  z.ZodTypeAny,
  {
    type:
      | "checkpoint"
      | "lora"
      | "VAE"
      | "clip"
      | "diffusion_model"
      | "controlnet"
      | "upscale"
      | "embeddings"
      | "clip_vision"
      | "unet";
    url: string;
    filename: string;
    nodeId?: string | undefined;
    savePath?: string | undefined;
    base?: string | undefined;
    displayName?: string | undefined;
  },
  {
    type:
      | "checkpoint"
      | "lora"
      | "VAE"
      | "clip"
      | "diffusion_model"
      | "controlnet"
      | "upscale"
      | "embeddings"
      | "clip_vision"
      | "unet";
    url: string;
    filename: string;
    nodeId?: string | undefined;
    savePath?: string | undefined;
    base?: string | undefined;
    displayName?: string | undefined;
  }
>;
export type ComfyModelDeclaration = z.infer<typeof ComfyModelDeclarationSchema>;
declare const ComfyNodeDeclarationSchema: z.ZodObject<
  {
    id: z.ZodString;
  },
  "strip",
  z.ZodTypeAny,
  {
    id: string;
  },
  {
    id: string;
  }
>;
export type ComfyNodeDeclaration = z.infer<typeof ComfyNodeDeclarationSchema>;
declare const ComfyAssetDefinitionSchema: z.ZodObject<
  {
    adapter: z.ZodOptional<
      z.ZodObject<
        {
          id: z.ZodOptional<z.ZodString>;
          assignedAs: z.ZodOptional<
            z.ZodEnum<
              [
                "image.design",
                "image.view",
                "image.keyframe",
                "image.edit",
                "video.shot",
                "audio.speech",
                "audio.music",
                "audio.sound",
                "upscale.video",
              ]
            >
          >;
        },
        "strip",
        z.ZodTypeAny,
        {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        },
        {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        }
      >
    >;
    deterministic: z.ZodOptional<z.ZodBoolean>;
    kind: z.ZodLiteral<"comfy">;
    workflow: z.ZodString;
    workflowHash: z.ZodOptional<z.ZodString>;
    inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
    prunedNodes: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    prunedPassThroughs: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
    outputNodeId: z.ZodOptional<z.ZodString>;
    models: z.ZodOptional<
      z.ZodArray<
        z.ZodObject<
          {
            filename: z.ZodString;
            type: z.ZodEnum<
              [
                "checkpoint",
                "lora",
                "VAE",
                "clip",
                "diffusion_model",
                "controlnet",
                "upscale",
                "embeddings",
                "clip_vision",
                "unet",
              ]
            >;
            nodeId: z.ZodOptional<z.ZodString>;
            url: z.ZodString;
            savePath: z.ZodOptional<z.ZodString>;
            base: z.ZodOptional<z.ZodString>;
            displayName: z.ZodOptional<z.ZodString>;
          },
          "strip",
          z.ZodTypeAny,
          {
            type:
              | "checkpoint"
              | "lora"
              | "VAE"
              | "clip"
              | "diffusion_model"
              | "controlnet"
              | "upscale"
              | "embeddings"
              | "clip_vision"
              | "unet";
            url: string;
            filename: string;
            nodeId?: string | undefined;
            savePath?: string | undefined;
            base?: string | undefined;
            displayName?: string | undefined;
          },
          {
            type:
              | "checkpoint"
              | "lora"
              | "VAE"
              | "clip"
              | "diffusion_model"
              | "controlnet"
              | "upscale"
              | "embeddings"
              | "clip_vision"
              | "unet";
            url: string;
            filename: string;
            nodeId?: string | undefined;
            savePath?: string | undefined;
            base?: string | undefined;
            displayName?: string | undefined;
          }
        >,
        "many"
      >
    >;
    nodes: z.ZodOptional<
      z.ZodArray<
        z.ZodObject<
          {
            id: z.ZodString;
          },
          "strip",
          z.ZodTypeAny,
          {
            id: string;
          },
          {
            id: string;
          }
        >,
        "many"
      >
    >;
    inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
    adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    turbo: z.ZodOptional<z.ZodBoolean>;
  },
  "strip",
  z.ZodTypeAny,
  {
    kind: "comfy";
    workflow: string;
    inputs: Record<string, unknown>;
    workflowHash?: string | undefined;
    prunedNodes?: string[] | undefined;
    prunedPassThroughs?: Record<string, string> | undefined;
    outputNodeId?: string | undefined;
    models?:
      | {
          type:
            | "checkpoint"
            | "lora"
            | "VAE"
            | "clip"
            | "diffusion_model"
            | "controlnet"
            | "upscale"
            | "embeddings"
            | "clip_vision"
            | "unet";
          url: string;
          filename: string;
          nodeId?: string | undefined;
          savePath?: string | undefined;
          base?: string | undefined;
          displayName?: string | undefined;
        }[]
      | undefined;
    nodes?:
      | {
          id: string;
        }[]
      | undefined;
    inputLabels?: Record<string, string> | undefined;
    adapterSuppliedInputs?: string[] | undefined;
    turbo?: boolean | undefined;
    adapter?:
      | {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        }
      | undefined;
    deterministic?: boolean | undefined;
  },
  {
    kind: "comfy";
    workflow: string;
    inputs: Record<string, unknown>;
    workflowHash?: string | undefined;
    prunedNodes?: string[] | undefined;
    prunedPassThroughs?: Record<string, string> | undefined;
    outputNodeId?: string | undefined;
    models?:
      | {
          type:
            | "checkpoint"
            | "lora"
            | "VAE"
            | "clip"
            | "diffusion_model"
            | "controlnet"
            | "upscale"
            | "embeddings"
            | "clip_vision"
            | "unet";
          url: string;
          filename: string;
          nodeId?: string | undefined;
          savePath?: string | undefined;
          base?: string | undefined;
          displayName?: string | undefined;
        }[]
      | undefined;
    nodes?:
      | {
          id: string;
        }[]
      | undefined;
    inputLabels?: Record<string, string> | undefined;
    adapterSuppliedInputs?: string[] | undefined;
    turbo?: boolean | undefined;
    adapter?:
      | {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        }
      | undefined;
    deterministic?: boolean | undefined;
  }
>;
export type ComfyAssetDefinition = z.infer<typeof ComfyAssetDefinitionSchema>;
declare const FileAssetDefinitionSchema: z.ZodObject<
  {
    adapter: z.ZodOptional<
      z.ZodObject<
        {
          id: z.ZodOptional<z.ZodString>;
          assignedAs: z.ZodOptional<
            z.ZodEnum<
              [
                "image.design",
                "image.view",
                "image.keyframe",
                "image.edit",
                "video.shot",
                "audio.speech",
                "audio.music",
                "audio.sound",
                "upscale.video",
              ]
            >
          >;
        },
        "strip",
        z.ZodTypeAny,
        {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        },
        {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        }
      >
    >;
    deterministic: z.ZodOptional<z.ZodBoolean>;
    kind: z.ZodLiteral<"file">;
    path: z.ZodString;
    type: z.ZodOptional<z.ZodEnum<["image", "video", "audio"]>>;
  },
  "strip",
  z.ZodTypeAny,
  {
    path: string;
    kind: "file";
    type?: "image" | "video" | "audio" | undefined;
    adapter?:
      | {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        }
      | undefined;
    deterministic?: boolean | undefined;
  },
  {
    path: string;
    kind: "file";
    type?: "image" | "video" | "audio" | undefined;
    adapter?:
      | {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        }
      | undefined;
    deterministic?: boolean | undefined;
  }
>;
export type FileAssetDefinition = z.infer<typeof FileAssetDefinitionSchema>;
declare const FalAssetDefinitionSchema: z.ZodObject<
  {
    adapter: z.ZodOptional<
      z.ZodObject<
        {
          id: z.ZodOptional<z.ZodString>;
          assignedAs: z.ZodOptional<
            z.ZodEnum<
              [
                "image.design",
                "image.view",
                "image.keyframe",
                "image.edit",
                "video.shot",
                "audio.speech",
                "audio.music",
                "audio.sound",
                "upscale.video",
              ]
            >
          >;
        },
        "strip",
        z.ZodTypeAny,
        {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        },
        {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        }
      >
    >;
    deterministic: z.ZodOptional<z.ZodBoolean>;
    kind: z.ZodLiteral<"fal">;
    endpointId: z.ZodString;
    mediaType: z.ZodEnum<["image", "video", "audio"]>;
    inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
    inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
    adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    turbo: z.ZodOptional<z.ZodBoolean>;
  },
  "strip",
  z.ZodTypeAny,
  {
    kind: "fal";
    inputs: Record<string, unknown>;
    endpointId: string;
    mediaType: "image" | "video" | "audio";
    inputLabels?: Record<string, string> | undefined;
    adapterSuppliedInputs?: string[] | undefined;
    turbo?: boolean | undefined;
    adapter?:
      | {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        }
      | undefined;
    deterministic?: boolean | undefined;
  },
  {
    kind: "fal";
    inputs: Record<string, unknown>;
    endpointId: string;
    mediaType: "image" | "video" | "audio";
    inputLabels?: Record<string, string> | undefined;
    adapterSuppliedInputs?: string[] | undefined;
    turbo?: boolean | undefined;
    adapter?:
      | {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        }
      | undefined;
    deterministic?: boolean | undefined;
  }
>;
export type FalAssetDefinition = z.infer<typeof FalAssetDefinitionSchema>;
declare const GGenAssetDefinitionSchema: z.ZodObject<
  {
    adapter: z.ZodOptional<
      z.ZodObject<
        {
          id: z.ZodOptional<z.ZodString>;
          assignedAs: z.ZodOptional<
            z.ZodEnum<
              [
                "image.design",
                "image.view",
                "image.keyframe",
                "image.edit",
                "video.shot",
                "audio.speech",
                "audio.music",
                "audio.sound",
                "upscale.video",
              ]
            >
          >;
        },
        "strip",
        z.ZodTypeAny,
        {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        },
        {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        }
      >
    >;
    deterministic: z.ZodOptional<z.ZodBoolean>;
    kind: z.ZodLiteral<"ggen">;
    operation: z.ZodString;
    mediaType: z.ZodEnum<["image", "video", "audio"]>;
    inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
    inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
    adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    turbo: z.ZodOptional<z.ZodBoolean>;
  },
  "strip",
  z.ZodTypeAny,
  {
    kind: "ggen";
    inputs: Record<string, unknown>;
    mediaType: "image" | "video" | "audio";
    operation: string;
    inputLabels?: Record<string, string> | undefined;
    adapterSuppliedInputs?: string[] | undefined;
    turbo?: boolean | undefined;
    adapter?:
      | {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        }
      | undefined;
    deterministic?: boolean | undefined;
  },
  {
    kind: "ggen";
    inputs: Record<string, unknown>;
    mediaType: "image" | "video" | "audio";
    operation: string;
    inputLabels?: Record<string, string> | undefined;
    adapterSuppliedInputs?: string[] | undefined;
    turbo?: boolean | undefined;
    adapter?:
      | {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        }
      | undefined;
    deterministic?: boolean | undefined;
  }
>;
export type GGenAssetDefinition = z.infer<typeof GGenAssetDefinitionSchema>;
declare const LocalAssetDefinitionSchema: z.ZodObject<
  {
    adapter: z.ZodOptional<
      z.ZodObject<
        {
          id: z.ZodOptional<z.ZodString>;
          assignedAs: z.ZodOptional<
            z.ZodEnum<
              [
                "image.design",
                "image.view",
                "image.keyframe",
                "image.edit",
                "video.shot",
                "audio.speech",
                "audio.music",
                "audio.sound",
                "upscale.video",
              ]
            >
          >;
        },
        "strip",
        z.ZodTypeAny,
        {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        },
        {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        }
      >
    >;
    deterministic: z.ZodOptional<z.ZodBoolean>;
    kind: z.ZodLiteral<"local">;
    operation: z.ZodEnum<
      [
        "resize",
        "crop",
        "blank",
        "trim",
        "retime",
        "concat",
        "frame",
        "render",
        "cutFrame",
        "layout",
      ]
    >;
    mediaType: z.ZodEnum<["image", "video", "audio"]>;
    inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
  },
  "strip",
  z.ZodTypeAny,
  {
    kind: "local";
    inputs: Record<string, unknown>;
    mediaType: "image" | "video" | "audio";
    operation:
      | "concat"
      | "trim"
      | "resize"
      | "crop"
      | "blank"
      | "retime"
      | "frame"
      | "render"
      | "cutFrame"
      | "layout";
    adapter?:
      | {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        }
      | undefined;
    deterministic?: boolean | undefined;
  },
  {
    kind: "local";
    inputs: Record<string, unknown>;
    mediaType: "image" | "video" | "audio";
    operation:
      | "concat"
      | "trim"
      | "resize"
      | "crop"
      | "blank"
      | "retime"
      | "frame"
      | "render"
      | "cutFrame"
      | "layout";
    adapter?:
      | {
          id?: string | undefined;
          assignedAs?:
            | "image.design"
            | "image.view"
            | "image.keyframe"
            | "image.edit"
            | "video.shot"
            | "audio.speech"
            | "audio.music"
            | "audio.sound"
            | "upscale.video"
            | undefined;
        }
      | undefined;
    deterministic?: boolean | undefined;
  }
>;
export type LocalAssetDefinition = z.infer<typeof LocalAssetDefinitionSchema>;
declare const AssetDefinitionSchema: z.ZodDiscriminatedUnion<
  "kind",
  [
    z.ZodObject<
      {
        adapter: z.ZodOptional<
          z.ZodObject<
            {
              id: z.ZodOptional<z.ZodString>;
              assignedAs: z.ZodOptional<
                z.ZodEnum<
                  [
                    "image.design",
                    "image.view",
                    "image.keyframe",
                    "image.edit",
                    "video.shot",
                    "audio.speech",
                    "audio.music",
                    "audio.sound",
                    "upscale.video",
                  ]
                >
              >;
            },
            "strip",
            z.ZodTypeAny,
            {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            },
            {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            }
          >
        >;
        deterministic: z.ZodOptional<z.ZodBoolean>;
        kind: z.ZodLiteral<"comfy">;
        workflow: z.ZodString;
        workflowHash: z.ZodOptional<z.ZodString>;
        inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
        prunedNodes: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        prunedPassThroughs: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
        outputNodeId: z.ZodOptional<z.ZodString>;
        models: z.ZodOptional<
          z.ZodArray<
            z.ZodObject<
              {
                filename: z.ZodString;
                type: z.ZodEnum<
                  [
                    "checkpoint",
                    "lora",
                    "VAE",
                    "clip",
                    "diffusion_model",
                    "controlnet",
                    "upscale",
                    "embeddings",
                    "clip_vision",
                    "unet",
                  ]
                >;
                nodeId: z.ZodOptional<z.ZodString>;
                url: z.ZodString;
                savePath: z.ZodOptional<z.ZodString>;
                base: z.ZodOptional<z.ZodString>;
                displayName: z.ZodOptional<z.ZodString>;
              },
              "strip",
              z.ZodTypeAny,
              {
                type:
                  | "checkpoint"
                  | "lora"
                  | "VAE"
                  | "clip"
                  | "diffusion_model"
                  | "controlnet"
                  | "upscale"
                  | "embeddings"
                  | "clip_vision"
                  | "unet";
                url: string;
                filename: string;
                nodeId?: string | undefined;
                savePath?: string | undefined;
                base?: string | undefined;
                displayName?: string | undefined;
              },
              {
                type:
                  | "checkpoint"
                  | "lora"
                  | "VAE"
                  | "clip"
                  | "diffusion_model"
                  | "controlnet"
                  | "upscale"
                  | "embeddings"
                  | "clip_vision"
                  | "unet";
                url: string;
                filename: string;
                nodeId?: string | undefined;
                savePath?: string | undefined;
                base?: string | undefined;
                displayName?: string | undefined;
              }
            >,
            "many"
          >
        >;
        nodes: z.ZodOptional<
          z.ZodArray<
            z.ZodObject<
              {
                id: z.ZodString;
              },
              "strip",
              z.ZodTypeAny,
              {
                id: string;
              },
              {
                id: string;
              }
            >,
            "many"
          >
        >;
        inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
        adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        turbo: z.ZodOptional<z.ZodBoolean>;
      },
      "strip",
      z.ZodTypeAny,
      {
        kind: "comfy";
        workflow: string;
        inputs: Record<string, unknown>;
        workflowHash?: string | undefined;
        prunedNodes?: string[] | undefined;
        prunedPassThroughs?: Record<string, string> | undefined;
        outputNodeId?: string | undefined;
        models?:
          | {
              type:
                | "checkpoint"
                | "lora"
                | "VAE"
                | "clip"
                | "diffusion_model"
                | "controlnet"
                | "upscale"
                | "embeddings"
                | "clip_vision"
                | "unet";
              url: string;
              filename: string;
              nodeId?: string | undefined;
              savePath?: string | undefined;
              base?: string | undefined;
              displayName?: string | undefined;
            }[]
          | undefined;
        nodes?:
          | {
              id: string;
            }[]
          | undefined;
        inputLabels?: Record<string, string> | undefined;
        adapterSuppliedInputs?: string[] | undefined;
        turbo?: boolean | undefined;
        adapter?:
          | {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            }
          | undefined;
        deterministic?: boolean | undefined;
      },
      {
        kind: "comfy";
        workflow: string;
        inputs: Record<string, unknown>;
        workflowHash?: string | undefined;
        prunedNodes?: string[] | undefined;
        prunedPassThroughs?: Record<string, string> | undefined;
        outputNodeId?: string | undefined;
        models?:
          | {
              type:
                | "checkpoint"
                | "lora"
                | "VAE"
                | "clip"
                | "diffusion_model"
                | "controlnet"
                | "upscale"
                | "embeddings"
                | "clip_vision"
                | "unet";
              url: string;
              filename: string;
              nodeId?: string | undefined;
              savePath?: string | undefined;
              base?: string | undefined;
              displayName?: string | undefined;
            }[]
          | undefined;
        nodes?:
          | {
              id: string;
            }[]
          | undefined;
        inputLabels?: Record<string, string> | undefined;
        adapterSuppliedInputs?: string[] | undefined;
        turbo?: boolean | undefined;
        adapter?:
          | {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            }
          | undefined;
        deterministic?: boolean | undefined;
      }
    >,
    z.ZodObject<
      {
        adapter: z.ZodOptional<
          z.ZodObject<
            {
              id: z.ZodOptional<z.ZodString>;
              assignedAs: z.ZodOptional<
                z.ZodEnum<
                  [
                    "image.design",
                    "image.view",
                    "image.keyframe",
                    "image.edit",
                    "video.shot",
                    "audio.speech",
                    "audio.music",
                    "audio.sound",
                    "upscale.video",
                  ]
                >
              >;
            },
            "strip",
            z.ZodTypeAny,
            {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            },
            {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            }
          >
        >;
        deterministic: z.ZodOptional<z.ZodBoolean>;
        kind: z.ZodLiteral<"file">;
        path: z.ZodString;
        type: z.ZodOptional<z.ZodEnum<["image", "video", "audio"]>>;
      },
      "strip",
      z.ZodTypeAny,
      {
        path: string;
        kind: "file";
        type?: "image" | "video" | "audio" | undefined;
        adapter?:
          | {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            }
          | undefined;
        deterministic?: boolean | undefined;
      },
      {
        path: string;
        kind: "file";
        type?: "image" | "video" | "audio" | undefined;
        adapter?:
          | {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            }
          | undefined;
        deterministic?: boolean | undefined;
      }
    >,
    z.ZodObject<
      {
        adapter: z.ZodOptional<
          z.ZodObject<
            {
              id: z.ZodOptional<z.ZodString>;
              assignedAs: z.ZodOptional<
                z.ZodEnum<
                  [
                    "image.design",
                    "image.view",
                    "image.keyframe",
                    "image.edit",
                    "video.shot",
                    "audio.speech",
                    "audio.music",
                    "audio.sound",
                    "upscale.video",
                  ]
                >
              >;
            },
            "strip",
            z.ZodTypeAny,
            {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            },
            {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            }
          >
        >;
        deterministic: z.ZodOptional<z.ZodBoolean>;
        kind: z.ZodLiteral<"fal">;
        endpointId: z.ZodString;
        mediaType: z.ZodEnum<["image", "video", "audio"]>;
        inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
        inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
        adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        turbo: z.ZodOptional<z.ZodBoolean>;
      },
      "strip",
      z.ZodTypeAny,
      {
        kind: "fal";
        inputs: Record<string, unknown>;
        endpointId: string;
        mediaType: "image" | "video" | "audio";
        inputLabels?: Record<string, string> | undefined;
        adapterSuppliedInputs?: string[] | undefined;
        turbo?: boolean | undefined;
        adapter?:
          | {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            }
          | undefined;
        deterministic?: boolean | undefined;
      },
      {
        kind: "fal";
        inputs: Record<string, unknown>;
        endpointId: string;
        mediaType: "image" | "video" | "audio";
        inputLabels?: Record<string, string> | undefined;
        adapterSuppliedInputs?: string[] | undefined;
        turbo?: boolean | undefined;
        adapter?:
          | {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            }
          | undefined;
        deterministic?: boolean | undefined;
      }
    >,
    z.ZodObject<
      {
        adapter: z.ZodOptional<
          z.ZodObject<
            {
              id: z.ZodOptional<z.ZodString>;
              assignedAs: z.ZodOptional<
                z.ZodEnum<
                  [
                    "image.design",
                    "image.view",
                    "image.keyframe",
                    "image.edit",
                    "video.shot",
                    "audio.speech",
                    "audio.music",
                    "audio.sound",
                    "upscale.video",
                  ]
                >
              >;
            },
            "strip",
            z.ZodTypeAny,
            {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            },
            {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            }
          >
        >;
        deterministic: z.ZodOptional<z.ZodBoolean>;
        kind: z.ZodLiteral<"ggen">;
        operation: z.ZodString;
        mediaType: z.ZodEnum<["image", "video", "audio"]>;
        inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
        inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
        adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        turbo: z.ZodOptional<z.ZodBoolean>;
      },
      "strip",
      z.ZodTypeAny,
      {
        kind: "ggen";
        inputs: Record<string, unknown>;
        mediaType: "image" | "video" | "audio";
        operation: string;
        inputLabels?: Record<string, string> | undefined;
        adapterSuppliedInputs?: string[] | undefined;
        turbo?: boolean | undefined;
        adapter?:
          | {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            }
          | undefined;
        deterministic?: boolean | undefined;
      },
      {
        kind: "ggen";
        inputs: Record<string, unknown>;
        mediaType: "image" | "video" | "audio";
        operation: string;
        inputLabels?: Record<string, string> | undefined;
        adapterSuppliedInputs?: string[] | undefined;
        turbo?: boolean | undefined;
        adapter?:
          | {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            }
          | undefined;
        deterministic?: boolean | undefined;
      }
    >,
    z.ZodObject<
      {
        adapter: z.ZodOptional<
          z.ZodObject<
            {
              id: z.ZodOptional<z.ZodString>;
              assignedAs: z.ZodOptional<
                z.ZodEnum<
                  [
                    "image.design",
                    "image.view",
                    "image.keyframe",
                    "image.edit",
                    "video.shot",
                    "audio.speech",
                    "audio.music",
                    "audio.sound",
                    "upscale.video",
                  ]
                >
              >;
            },
            "strip",
            z.ZodTypeAny,
            {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            },
            {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            }
          >
        >;
        deterministic: z.ZodOptional<z.ZodBoolean>;
        kind: z.ZodLiteral<"local">;
        operation: z.ZodEnum<
          [
            "resize",
            "crop",
            "blank",
            "trim",
            "retime",
            "concat",
            "frame",
            "render",
            "cutFrame",
            "layout",
          ]
        >;
        mediaType: z.ZodEnum<["image", "video", "audio"]>;
        inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
      },
      "strip",
      z.ZodTypeAny,
      {
        kind: "local";
        inputs: Record<string, unknown>;
        mediaType: "image" | "video" | "audio";
        operation:
          | "concat"
          | "trim"
          | "resize"
          | "crop"
          | "blank"
          | "retime"
          | "frame"
          | "render"
          | "cutFrame"
          | "layout";
        adapter?:
          | {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            }
          | undefined;
        deterministic?: boolean | undefined;
      },
      {
        kind: "local";
        inputs: Record<string, unknown>;
        mediaType: "image" | "video" | "audio";
        operation:
          | "concat"
          | "trim"
          | "resize"
          | "crop"
          | "blank"
          | "retime"
          | "frame"
          | "render"
          | "cutFrame"
          | "layout";
        adapter?:
          | {
              id?: string | undefined;
              assignedAs?:
                | "image.design"
                | "image.view"
                | "image.keyframe"
                | "image.edit"
                | "video.shot"
                | "audio.speech"
                | "audio.music"
                | "audio.sound"
                | "upscale.video"
                | undefined;
            }
          | undefined;
        deterministic?: boolean | undefined;
      }
    >,
  ]
>;
export type AssetDefinition = z.infer<typeof AssetDefinitionSchema>;
declare const PanelDefinitionSchema: z.ZodObject<
  {
    assetName: z.ZodString;
    address: z.ZodString;
    start: z.ZodNumber;
    duration: z.ZodNumber;
    blocking: z.ZodOptional<z.ZodString>;
    camera: z.ZodOptional<z.ZodString>;
  },
  "strip",
  z.ZodTypeAny,
  {
    duration: number;
    start: number;
    assetName: string;
    address: string;
    blocking?: string | undefined;
    camera?: string | undefined;
  },
  {
    duration: number;
    start: number;
    assetName: string;
    address: string;
    blocking?: string | undefined;
    camera?: string | undefined;
  }
>;
export type PanelDefinition = z.infer<typeof PanelDefinitionSchema>;
export type ShotJoin = "continuous" | "jump-back" | "jump-forward";
declare const ShotDefinitionSchema: z.ZodObject<
  {
    id: z.ZodString;
    duration: z.ZodNumber;
    action: z.ZodString;
    assets: z.ZodRecord<
      z.ZodString,
      z.ZodDiscriminatedUnion<
        "kind",
        [
          z.ZodObject<
            {
              adapter: z.ZodOptional<
                z.ZodObject<
                  {
                    id: z.ZodOptional<z.ZodString>;
                    assignedAs: z.ZodOptional<
                      z.ZodEnum<
                        [
                          "image.design",
                          "image.view",
                          "image.keyframe",
                          "image.edit",
                          "video.shot",
                          "audio.speech",
                          "audio.music",
                          "audio.sound",
                          "upscale.video",
                        ]
                      >
                    >;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  },
                  {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                >
              >;
              deterministic: z.ZodOptional<z.ZodBoolean>;
              kind: z.ZodLiteral<"comfy">;
              workflow: z.ZodString;
              workflowHash: z.ZodOptional<z.ZodString>;
              inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
              prunedNodes: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
              prunedPassThroughs: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
              outputNodeId: z.ZodOptional<z.ZodString>;
              models: z.ZodOptional<
                z.ZodArray<
                  z.ZodObject<
                    {
                      filename: z.ZodString;
                      type: z.ZodEnum<
                        [
                          "checkpoint",
                          "lora",
                          "VAE",
                          "clip",
                          "diffusion_model",
                          "controlnet",
                          "upscale",
                          "embeddings",
                          "clip_vision",
                          "unet",
                        ]
                      >;
                      nodeId: z.ZodOptional<z.ZodString>;
                      url: z.ZodString;
                      savePath: z.ZodOptional<z.ZodString>;
                      base: z.ZodOptional<z.ZodString>;
                      displayName: z.ZodOptional<z.ZodString>;
                    },
                    "strip",
                    z.ZodTypeAny,
                    {
                      type:
                        | "checkpoint"
                        | "lora"
                        | "VAE"
                        | "clip"
                        | "diffusion_model"
                        | "controlnet"
                        | "upscale"
                        | "embeddings"
                        | "clip_vision"
                        | "unet";
                      url: string;
                      filename: string;
                      nodeId?: string | undefined;
                      savePath?: string | undefined;
                      base?: string | undefined;
                      displayName?: string | undefined;
                    },
                    {
                      type:
                        | "checkpoint"
                        | "lora"
                        | "VAE"
                        | "clip"
                        | "diffusion_model"
                        | "controlnet"
                        | "upscale"
                        | "embeddings"
                        | "clip_vision"
                        | "unet";
                      url: string;
                      filename: string;
                      nodeId?: string | undefined;
                      savePath?: string | undefined;
                      base?: string | undefined;
                      displayName?: string | undefined;
                    }
                  >,
                  "many"
                >
              >;
              nodes: z.ZodOptional<
                z.ZodArray<
                  z.ZodObject<
                    {
                      id: z.ZodString;
                    },
                    "strip",
                    z.ZodTypeAny,
                    {
                      id: string;
                    },
                    {
                      id: string;
                    }
                  >,
                  "many"
                >
              >;
              inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
              adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
              turbo: z.ZodOptional<z.ZodBoolean>;
            },
            "strip",
            z.ZodTypeAny,
            {
              kind: "comfy";
              workflow: string;
              inputs: Record<string, unknown>;
              workflowHash?: string | undefined;
              prunedNodes?: string[] | undefined;
              prunedPassThroughs?: Record<string, string> | undefined;
              outputNodeId?: string | undefined;
              models?:
                | {
                    type:
                      | "checkpoint"
                      | "lora"
                      | "VAE"
                      | "clip"
                      | "diffusion_model"
                      | "controlnet"
                      | "upscale"
                      | "embeddings"
                      | "clip_vision"
                      | "unet";
                    url: string;
                    filename: string;
                    nodeId?: string | undefined;
                    savePath?: string | undefined;
                    base?: string | undefined;
                    displayName?: string | undefined;
                  }[]
                | undefined;
              nodes?:
                | {
                    id: string;
                  }[]
                | undefined;
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            },
            {
              kind: "comfy";
              workflow: string;
              inputs: Record<string, unknown>;
              workflowHash?: string | undefined;
              prunedNodes?: string[] | undefined;
              prunedPassThroughs?: Record<string, string> | undefined;
              outputNodeId?: string | undefined;
              models?:
                | {
                    type:
                      | "checkpoint"
                      | "lora"
                      | "VAE"
                      | "clip"
                      | "diffusion_model"
                      | "controlnet"
                      | "upscale"
                      | "embeddings"
                      | "clip_vision"
                      | "unet";
                    url: string;
                    filename: string;
                    nodeId?: string | undefined;
                    savePath?: string | undefined;
                    base?: string | undefined;
                    displayName?: string | undefined;
                  }[]
                | undefined;
              nodes?:
                | {
                    id: string;
                  }[]
                | undefined;
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          >,
          z.ZodObject<
            {
              adapter: z.ZodOptional<
                z.ZodObject<
                  {
                    id: z.ZodOptional<z.ZodString>;
                    assignedAs: z.ZodOptional<
                      z.ZodEnum<
                        [
                          "image.design",
                          "image.view",
                          "image.keyframe",
                          "image.edit",
                          "video.shot",
                          "audio.speech",
                          "audio.music",
                          "audio.sound",
                          "upscale.video",
                        ]
                      >
                    >;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  },
                  {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                >
              >;
              deterministic: z.ZodOptional<z.ZodBoolean>;
              kind: z.ZodLiteral<"file">;
              path: z.ZodString;
              type: z.ZodOptional<z.ZodEnum<["image", "video", "audio"]>>;
            },
            "strip",
            z.ZodTypeAny,
            {
              path: string;
              kind: "file";
              type?: "image" | "video" | "audio" | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            },
            {
              path: string;
              kind: "file";
              type?: "image" | "video" | "audio" | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          >,
          z.ZodObject<
            {
              adapter: z.ZodOptional<
                z.ZodObject<
                  {
                    id: z.ZodOptional<z.ZodString>;
                    assignedAs: z.ZodOptional<
                      z.ZodEnum<
                        [
                          "image.design",
                          "image.view",
                          "image.keyframe",
                          "image.edit",
                          "video.shot",
                          "audio.speech",
                          "audio.music",
                          "audio.sound",
                          "upscale.video",
                        ]
                      >
                    >;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  },
                  {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                >
              >;
              deterministic: z.ZodOptional<z.ZodBoolean>;
              kind: z.ZodLiteral<"fal">;
              endpointId: z.ZodString;
              mediaType: z.ZodEnum<["image", "video", "audio"]>;
              inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
              inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
              adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
              turbo: z.ZodOptional<z.ZodBoolean>;
            },
            "strip",
            z.ZodTypeAny,
            {
              kind: "fal";
              inputs: Record<string, unknown>;
              endpointId: string;
              mediaType: "image" | "video" | "audio";
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            },
            {
              kind: "fal";
              inputs: Record<string, unknown>;
              endpointId: string;
              mediaType: "image" | "video" | "audio";
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          >,
          z.ZodObject<
            {
              adapter: z.ZodOptional<
                z.ZodObject<
                  {
                    id: z.ZodOptional<z.ZodString>;
                    assignedAs: z.ZodOptional<
                      z.ZodEnum<
                        [
                          "image.design",
                          "image.view",
                          "image.keyframe",
                          "image.edit",
                          "video.shot",
                          "audio.speech",
                          "audio.music",
                          "audio.sound",
                          "upscale.video",
                        ]
                      >
                    >;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  },
                  {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                >
              >;
              deterministic: z.ZodOptional<z.ZodBoolean>;
              kind: z.ZodLiteral<"ggen">;
              operation: z.ZodString;
              mediaType: z.ZodEnum<["image", "video", "audio"]>;
              inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
              inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
              adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
              turbo: z.ZodOptional<z.ZodBoolean>;
            },
            "strip",
            z.ZodTypeAny,
            {
              kind: "ggen";
              inputs: Record<string, unknown>;
              mediaType: "image" | "video" | "audio";
              operation: string;
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            },
            {
              kind: "ggen";
              inputs: Record<string, unknown>;
              mediaType: "image" | "video" | "audio";
              operation: string;
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          >,
          z.ZodObject<
            {
              adapter: z.ZodOptional<
                z.ZodObject<
                  {
                    id: z.ZodOptional<z.ZodString>;
                    assignedAs: z.ZodOptional<
                      z.ZodEnum<
                        [
                          "image.design",
                          "image.view",
                          "image.keyframe",
                          "image.edit",
                          "video.shot",
                          "audio.speech",
                          "audio.music",
                          "audio.sound",
                          "upscale.video",
                        ]
                      >
                    >;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  },
                  {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                >
              >;
              deterministic: z.ZodOptional<z.ZodBoolean>;
              kind: z.ZodLiteral<"local">;
              operation: z.ZodEnum<
                [
                  "resize",
                  "crop",
                  "blank",
                  "trim",
                  "retime",
                  "concat",
                  "frame",
                  "render",
                  "cutFrame",
                  "layout",
                ]
              >;
              mediaType: z.ZodEnum<["image", "video", "audio"]>;
              inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
            },
            "strip",
            z.ZodTypeAny,
            {
              kind: "local";
              inputs: Record<string, unknown>;
              mediaType: "image" | "video" | "audio";
              operation:
                | "concat"
                | "trim"
                | "resize"
                | "crop"
                | "blank"
                | "retime"
                | "frame"
                | "render"
                | "cutFrame"
                | "layout";
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            },
            {
              kind: "local";
              inputs: Record<string, unknown>;
              mediaType: "image" | "video" | "audio";
              operation:
                | "concat"
                | "trim"
                | "resize"
                | "crop"
                | "blank"
                | "retime"
                | "frame"
                | "render"
                | "cutFrame"
                | "layout";
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          >,
        ]
      >
    >;
    shotFn: z.ZodOptional<z.ZodType<ShotFunction, z.ZodTypeDef, ShotFunction>>;
    compositionRefs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    pictureRefs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    stemRefs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    narrationStemRefs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    offFrameStemRefs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    cueKinds: z.ZodOptional<
      z.ZodRecord<z.ZodString, z.ZodEnum<["voice", "narration", "mob", "sfx"]>>
    >;
    songCue: z.ZodOptional<
      z.ZodObject<
        {
          src: z.ZodString;
          mediaStart: z.ZodNumber;
          duration: z.ZodNumber;
        },
        "strip",
        z.ZodTypeAny,
        {
          duration: number;
          src: string;
          mediaStart: number;
        },
        {
          duration: number;
          src: string;
          mediaStart: number;
        }
      >
    >;
    songStem: z.ZodOptional<
      z.ZodDiscriminatedUnion<
        "part",
        [
          z.ZodObject<
            {
              part: z.ZodLiteral<"vocals">;
              windows: z.ZodArray<
                z.ZodObject<
                  {
                    start: z.ZodNumber;
                    duration: z.ZodNumber;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    duration: number;
                    start: number;
                  },
                  {
                    duration: number;
                    start: number;
                  }
                >,
                "many"
              >;
            },
            "strip",
            z.ZodTypeAny,
            {
              part: "vocals";
              windows: {
                duration: number;
                start: number;
              }[];
            },
            {
              part: "vocals";
              windows: {
                duration: number;
                start: number;
              }[];
            }
          >,
          z.ZodObject<
            {
              part: z.ZodLiteral<"instrumental">;
            },
            "strip",
            z.ZodTypeAny,
            {
              part: "instrumental";
            },
            {
              part: "instrumental";
            }
          >,
        ]
      >
    >;
    panels: z.ZodOptional<
      z.ZodArray<
        z.ZodObject<
          {
            assetName: z.ZodString;
            address: z.ZodString;
            start: z.ZodNumber;
            duration: z.ZodNumber;
            blocking: z.ZodOptional<z.ZodString>;
            camera: z.ZodOptional<z.ZodString>;
          },
          "strip",
          z.ZodTypeAny,
          {
            duration: number;
            start: number;
            assetName: string;
            address: string;
            blocking?: string | undefined;
            camera?: string | undefined;
          },
          {
            duration: number;
            start: number;
            assetName: string;
            address: string;
            blocking?: string | undefined;
            camera?: string | undefined;
          }
        >,
        "many"
      >
    >;
    continuedBy: z.ZodOptional<
      z.ZodObject<
        {
          main: z.ZodOptional<z.ZodString>;
          cutin: z.ZodOptional<z.ZodString>;
        },
        "strip",
        z.ZodTypeAny,
        {
          main?: string | undefined;
          cutin?: string | undefined;
        },
        {
          main?: string | undefined;
          cutin?: string | undefined;
        }
      >
    >;
    coverage: z.ZodOptional<z.ZodLiteral<true>>;
    cutin: z.ZodOptional<
      z.ZodObject<
        {
          refs: z.ZodArray<z.ZodString, "many">;
          sharedRefs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
          panels: z.ZodOptional<
            z.ZodArray<
              z.ZodObject<
                {
                  assetName: z.ZodString;
                  address: z.ZodString;
                  start: z.ZodNumber;
                  duration: z.ZodNumber;
                  blocking: z.ZodOptional<z.ZodString>;
                  camera: z.ZodOptional<z.ZodString>;
                },
                "strip",
                z.ZodTypeAny,
                {
                  duration: number;
                  start: number;
                  assetName: string;
                  address: string;
                  blocking?: string | undefined;
                  camera?: string | undefined;
                },
                {
                  duration: number;
                  start: number;
                  assetName: string;
                  address: string;
                  blocking?: string | undefined;
                  camera?: string | undefined;
                }
              >,
              "many"
            >
          >;
        },
        "strip",
        z.ZodTypeAny,
        {
          refs: string[];
          panels?:
            | {
                duration: number;
                start: number;
                assetName: string;
                address: string;
                blocking?: string | undefined;
                camera?: string | undefined;
              }[]
            | undefined;
          sharedRefs?: string[] | undefined;
        },
        {
          refs: string[];
          panels?:
            | {
                duration: number;
                start: number;
                assetName: string;
                address: string;
                blocking?: string | undefined;
                camera?: string | undefined;
              }[]
            | undefined;
          sharedRefs?: string[] | undefined;
        }
      >
    >;
    graphic: z.ZodOptional<z.ZodLiteral<true>>;
    pending: z.ZodOptional<z.ZodLiteral<true>>;
    aside: z.ZodOptional<z.ZodLiteral<true>>;
  },
  "strip",
  z.ZodTypeAny,
  {
    id: string;
    duration: number;
    action: string;
    assets: Record<
      string,
      | {
          kind: "comfy";
          workflow: string;
          inputs: Record<string, unknown>;
          workflowHash?: string | undefined;
          prunedNodes?: string[] | undefined;
          prunedPassThroughs?: Record<string, string> | undefined;
          outputNodeId?: string | undefined;
          models?:
            | {
                type:
                  | "checkpoint"
                  | "lora"
                  | "VAE"
                  | "clip"
                  | "diffusion_model"
                  | "controlnet"
                  | "upscale"
                  | "embeddings"
                  | "clip_vision"
                  | "unet";
                url: string;
                filename: string;
                nodeId?: string | undefined;
                savePath?: string | undefined;
                base?: string | undefined;
                displayName?: string | undefined;
              }[]
            | undefined;
          nodes?:
            | {
                id: string;
              }[]
            | undefined;
          inputLabels?: Record<string, string> | undefined;
          adapterSuppliedInputs?: string[] | undefined;
          turbo?: boolean | undefined;
          adapter?:
            | {
                id?: string | undefined;
                assignedAs?:
                  | "image.design"
                  | "image.view"
                  | "image.keyframe"
                  | "image.edit"
                  | "video.shot"
                  | "audio.speech"
                  | "audio.music"
                  | "audio.sound"
                  | "upscale.video"
                  | undefined;
              }
            | undefined;
          deterministic?: boolean | undefined;
        }
      | {
          path: string;
          kind: "file";
          type?: "image" | "video" | "audio" | undefined;
          adapter?:
            | {
                id?: string | undefined;
                assignedAs?:
                  | "image.design"
                  | "image.view"
                  | "image.keyframe"
                  | "image.edit"
                  | "video.shot"
                  | "audio.speech"
                  | "audio.music"
                  | "audio.sound"
                  | "upscale.video"
                  | undefined;
              }
            | undefined;
          deterministic?: boolean | undefined;
        }
      | {
          kind: "fal";
          inputs: Record<string, unknown>;
          endpointId: string;
          mediaType: "image" | "video" | "audio";
          inputLabels?: Record<string, string> | undefined;
          adapterSuppliedInputs?: string[] | undefined;
          turbo?: boolean | undefined;
          adapter?:
            | {
                id?: string | undefined;
                assignedAs?:
                  | "image.design"
                  | "image.view"
                  | "image.keyframe"
                  | "image.edit"
                  | "video.shot"
                  | "audio.speech"
                  | "audio.music"
                  | "audio.sound"
                  | "upscale.video"
                  | undefined;
              }
            | undefined;
          deterministic?: boolean | undefined;
        }
      | {
          kind: "ggen";
          inputs: Record<string, unknown>;
          mediaType: "image" | "video" | "audio";
          operation: string;
          inputLabels?: Record<string, string> | undefined;
          adapterSuppliedInputs?: string[] | undefined;
          turbo?: boolean | undefined;
          adapter?:
            | {
                id?: string | undefined;
                assignedAs?:
                  | "image.design"
                  | "image.view"
                  | "image.keyframe"
                  | "image.edit"
                  | "video.shot"
                  | "audio.speech"
                  | "audio.music"
                  | "audio.sound"
                  | "upscale.video"
                  | undefined;
              }
            | undefined;
          deterministic?: boolean | undefined;
        }
      | {
          kind: "local";
          inputs: Record<string, unknown>;
          mediaType: "image" | "video" | "audio";
          operation:
            | "concat"
            | "trim"
            | "resize"
            | "crop"
            | "blank"
            | "retime"
            | "frame"
            | "render"
            | "cutFrame"
            | "layout";
          adapter?:
            | {
                id?: string | undefined;
                assignedAs?:
                  | "image.design"
                  | "image.view"
                  | "image.keyframe"
                  | "image.edit"
                  | "video.shot"
                  | "audio.speech"
                  | "audio.music"
                  | "audio.sound"
                  | "upscale.video"
                  | undefined;
              }
            | undefined;
          deterministic?: boolean | undefined;
        }
    >;
    shotFn?: ShotFunction | undefined;
    compositionRefs?: string[] | undefined;
    pictureRefs?: string[] | undefined;
    stemRefs?: string[] | undefined;
    narrationStemRefs?: string[] | undefined;
    offFrameStemRefs?: string[] | undefined;
    cueKinds?: Record<string, "voice" | "narration" | "mob" | "sfx"> | undefined;
    songCue?:
      | {
          duration: number;
          src: string;
          mediaStart: number;
        }
      | undefined;
    songStem?:
      | {
          part: "vocals";
          windows: {
            duration: number;
            start: number;
          }[];
        }
      | {
          part: "instrumental";
        }
      | undefined;
    panels?:
      | {
          duration: number;
          start: number;
          assetName: string;
          address: string;
          blocking?: string | undefined;
          camera?: string | undefined;
        }[]
      | undefined;
    cutin?:
      | {
          refs: string[];
          panels?:
            | {
                duration: number;
                start: number;
                assetName: string;
                address: string;
                blocking?: string | undefined;
                camera?: string | undefined;
              }[]
            | undefined;
          sharedRefs?: string[] | undefined;
        }
      | undefined;
    continuedBy?:
      | {
          main?: string | undefined;
          cutin?: string | undefined;
        }
      | undefined;
    coverage?: true | undefined;
    graphic?: true | undefined;
    pending?: true | undefined;
    aside?: true | undefined;
  },
  {
    id: string;
    duration: number;
    action: string;
    assets: Record<
      string,
      | {
          kind: "comfy";
          workflow: string;
          inputs: Record<string, unknown>;
          workflowHash?: string | undefined;
          prunedNodes?: string[] | undefined;
          prunedPassThroughs?: Record<string, string> | undefined;
          outputNodeId?: string | undefined;
          models?:
            | {
                type:
                  | "checkpoint"
                  | "lora"
                  | "VAE"
                  | "clip"
                  | "diffusion_model"
                  | "controlnet"
                  | "upscale"
                  | "embeddings"
                  | "clip_vision"
                  | "unet";
                url: string;
                filename: string;
                nodeId?: string | undefined;
                savePath?: string | undefined;
                base?: string | undefined;
                displayName?: string | undefined;
              }[]
            | undefined;
          nodes?:
            | {
                id: string;
              }[]
            | undefined;
          inputLabels?: Record<string, string> | undefined;
          adapterSuppliedInputs?: string[] | undefined;
          turbo?: boolean | undefined;
          adapter?:
            | {
                id?: string | undefined;
                assignedAs?:
                  | "image.design"
                  | "image.view"
                  | "image.keyframe"
                  | "image.edit"
                  | "video.shot"
                  | "audio.speech"
                  | "audio.music"
                  | "audio.sound"
                  | "upscale.video"
                  | undefined;
              }
            | undefined;
          deterministic?: boolean | undefined;
        }
      | {
          path: string;
          kind: "file";
          type?: "image" | "video" | "audio" | undefined;
          adapter?:
            | {
                id?: string | undefined;
                assignedAs?:
                  | "image.design"
                  | "image.view"
                  | "image.keyframe"
                  | "image.edit"
                  | "video.shot"
                  | "audio.speech"
                  | "audio.music"
                  | "audio.sound"
                  | "upscale.video"
                  | undefined;
              }
            | undefined;
          deterministic?: boolean | undefined;
        }
      | {
          kind: "fal";
          inputs: Record<string, unknown>;
          endpointId: string;
          mediaType: "image" | "video" | "audio";
          inputLabels?: Record<string, string> | undefined;
          adapterSuppliedInputs?: string[] | undefined;
          turbo?: boolean | undefined;
          adapter?:
            | {
                id?: string | undefined;
                assignedAs?:
                  | "image.design"
                  | "image.view"
                  | "image.keyframe"
                  | "image.edit"
                  | "video.shot"
                  | "audio.speech"
                  | "audio.music"
                  | "audio.sound"
                  | "upscale.video"
                  | undefined;
              }
            | undefined;
          deterministic?: boolean | undefined;
        }
      | {
          kind: "ggen";
          inputs: Record<string, unknown>;
          mediaType: "image" | "video" | "audio";
          operation: string;
          inputLabels?: Record<string, string> | undefined;
          adapterSuppliedInputs?: string[] | undefined;
          turbo?: boolean | undefined;
          adapter?:
            | {
                id?: string | undefined;
                assignedAs?:
                  | "image.design"
                  | "image.view"
                  | "image.keyframe"
                  | "image.edit"
                  | "video.shot"
                  | "audio.speech"
                  | "audio.music"
                  | "audio.sound"
                  | "upscale.video"
                  | undefined;
              }
            | undefined;
          deterministic?: boolean | undefined;
        }
      | {
          kind: "local";
          inputs: Record<string, unknown>;
          mediaType: "image" | "video" | "audio";
          operation:
            | "concat"
            | "trim"
            | "resize"
            | "crop"
            | "blank"
            | "retime"
            | "frame"
            | "render"
            | "cutFrame"
            | "layout";
          adapter?:
            | {
                id?: string | undefined;
                assignedAs?:
                  | "image.design"
                  | "image.view"
                  | "image.keyframe"
                  | "image.edit"
                  | "video.shot"
                  | "audio.speech"
                  | "audio.music"
                  | "audio.sound"
                  | "upscale.video"
                  | undefined;
              }
            | undefined;
          deterministic?: boolean | undefined;
        }
    >;
    shotFn?: ShotFunction | undefined;
    compositionRefs?: string[] | undefined;
    pictureRefs?: string[] | undefined;
    stemRefs?: string[] | undefined;
    narrationStemRefs?: string[] | undefined;
    offFrameStemRefs?: string[] | undefined;
    cueKinds?: Record<string, "voice" | "narration" | "mob" | "sfx"> | undefined;
    songCue?:
      | {
          duration: number;
          src: string;
          mediaStart: number;
        }
      | undefined;
    songStem?:
      | {
          part: "vocals";
          windows: {
            duration: number;
            start: number;
          }[];
        }
      | {
          part: "instrumental";
        }
      | undefined;
    panels?:
      | {
          duration: number;
          start: number;
          assetName: string;
          address: string;
          blocking?: string | undefined;
          camera?: string | undefined;
        }[]
      | undefined;
    cutin?:
      | {
          refs: string[];
          panels?:
            | {
                duration: number;
                start: number;
                assetName: string;
                address: string;
                blocking?: string | undefined;
                camera?: string | undefined;
              }[]
            | undefined;
          sharedRefs?: string[] | undefined;
        }
      | undefined;
    continuedBy?:
      | {
          main?: string | undefined;
          cutin?: string | undefined;
        }
      | undefined;
    coverage?: true | undefined;
    graphic?: true | undefined;
    pending?: true | undefined;
    aside?: true | undefined;
  }
>;
export type ShotDefinition = z.infer<typeof ShotDefinitionSchema>;
/**
 * A composition stage's `timeline` callback. It both declares top-level (timeline) assets as a side
 * effect and returns the shot inputs; the shot starters it closes over are injected by the builder,
 * so callers pass only `{ format }` (the render size/fps assets may derive their inputs from).
 */
export type TimelineFunction = (args: { format: VideoFormat }) => {
  shots: Array<{
    id: string;
    fn: ShotFunction;
  }>;
  soundtracks: ReadonlyArray<SoundtrackEntry>;
  overlay?: ShotFunction;
};
/**
 * A stage's overlay (see `OverlayContext`): the timeline's length, the build its `<Composition>`
 * comes from (its context already bound), and the refs that composition draws.
 */
export type OverlayDefinition = {
  duration: number;
  fn: ShotFunction;
  compositionRefs: readonly string[];
};
/**
 * The video's thumbnail (`defineVideo`'s `thumbnail`). Its frame (`video:thumbnail#frame`) is the
 * cut at `at` on the timeline, `shotTime` into `shotId`, a `cutFrame` op. Its compose is the build
 * its still `<Composition>` comes from — run on the canvas it is laid out on, its `shot` already
 * bound — the refs that composition draws, and the still (`video:thumbnail#still`), a `render` op
 * over the working canvas; `assets` are the ones it declared (`video:thumbnail.<name>`).
 */
export type ThumbnailDefinition = {
  frame: ThumbnailFrame | null;
  assets: Record<string, AssetDefinition>;
  compose: ThumbnailCompose | null;
};
export type ThumbnailFrame = {
  at: number;
  shotId: string;
  shotTime: number;
  asset: LocalAssetDefinition;
};
export type ThumbnailCompose = {
  fn: (format: VideoFormat) => React.ReactElement;
  compositionRefs: readonly string[];
  still: LocalAssetDefinition;
};
/**
 * What konte hands a delivery upscale function at export time: the source `video` (one video
 * layer), the `scale` factor (delivery/working), and the absolute target `width`/`height` — the
 * layer's real size × scale (ffprobed at export, AR-preserving). The user threads whichever its
 * upscaler needs.
 */
export type DeliveryUpscaleInput = {
  video: MediaAsset<"video">;
  scale: number;
  width: number;
  height: number;
};
/**
 * A delivery upscale: a function that, given konte's injected inputs, returns the upscale
 * definition (an AssetDefinition, usually built via the `upscale(adapter, inputs)` helper).
 */
export type DeliveryUpscaleFn = (input: DeliveryUpscaleInput) => AssetDefinition;
declare const DeliverySchema: z.ZodObject<
  {
    size: z.ZodOptional<
      z.ZodObject<
        {
          width: z.ZodNumber;
          height: z.ZodNumber;
        },
        "strip",
        z.ZodTypeAny,
        {
          width: number;
          height: number;
        },
        {
          width: number;
          height: number;
        }
      >
    >;
    upscale: z.ZodOptional<z.ZodType<DeliveryUpscaleFn, z.ZodTypeDef, DeliveryUpscaleFn>>;
  },
  "strip",
  z.ZodTypeAny,
  {
    size?:
      | {
          width: number;
          height: number;
        }
      | undefined;
    upscale?: DeliveryUpscaleFn | undefined;
  },
  {
    size?:
      | {
          width: number;
          height: number;
        }
      | undefined;
    upscale?: DeliveryUpscaleFn | undefined;
  }
>;
export type Delivery = z.infer<typeof DeliverySchema>;
declare const VideoFormatSchema: z.ZodObject<
  {
    size: z.ZodObject<
      {
        width: z.ZodNumber;
        height: z.ZodNumber;
      },
      "strip",
      z.ZodTypeAny,
      {
        width: number;
        height: number;
      },
      {
        width: number;
        height: number;
      }
    >;
    fps: z.ZodNumber;
  },
  "strip",
  z.ZodTypeAny,
  {
    size: {
      width: number;
      height: number;
    };
    fps: number;
  },
  {
    size: {
      width: number;
      height: number;
    };
    fps: number;
  }
>;
export type VideoFormat = z.infer<typeof VideoFormatSchema>;
declare const RenditionSchema: z.ZodObject<
  {
    name: z.ZodString;
    maxMegabytes: z.ZodNumber;
    height: z.ZodOptional<z.ZodNumber>;
  },
  "strip",
  z.ZodTypeAny,
  {
    name: string;
    maxMegabytes: number;
    height?: number | undefined;
  },
  {
    name: string;
    maxMegabytes: number;
    height?: number | undefined;
  }
>;
export type Rendition = z.infer<typeof RenditionSchema>;
declare const ExportSchema: z.ZodObject<
  {
    delivery: z.ZodOptional<
      z.ZodObject<
        {
          size: z.ZodOptional<
            z.ZodObject<
              {
                width: z.ZodNumber;
                height: z.ZodNumber;
              },
              "strip",
              z.ZodTypeAny,
              {
                width: number;
                height: number;
              },
              {
                width: number;
                height: number;
              }
            >
          >;
          upscale: z.ZodOptional<z.ZodType<DeliveryUpscaleFn, z.ZodTypeDef, DeliveryUpscaleFn>>;
        },
        "strip",
        z.ZodTypeAny,
        {
          size?:
            | {
                width: number;
                height: number;
              }
            | undefined;
          upscale?: DeliveryUpscaleFn | undefined;
        },
        {
          size?:
            | {
                width: number;
                height: number;
              }
            | undefined;
          upscale?: DeliveryUpscaleFn | undefined;
        }
      >
    >;
    renditions: z.ZodOptional<
      z.ZodArray<
        z.ZodObject<
          {
            name: z.ZodString;
            maxMegabytes: z.ZodNumber;
            height: z.ZodOptional<z.ZodNumber>;
          },
          "strip",
          z.ZodTypeAny,
          {
            name: string;
            maxMegabytes: number;
            height?: number | undefined;
          },
          {
            name: string;
            maxMegabytes: number;
            height?: number | undefined;
          }
        >,
        "many"
      >
    >;
  },
  "strip",
  z.ZodTypeAny,
  {
    delivery?:
      | {
          size?:
            | {
                width: number;
                height: number;
              }
            | undefined;
          upscale?: DeliveryUpscaleFn | undefined;
        }
      | undefined;
    renditions?:
      | {
          name: string;
          maxMegabytes: number;
          height?: number | undefined;
        }[]
      | undefined;
  },
  {
    delivery?:
      | {
          size?:
            | {
                width: number;
                height: number;
              }
            | undefined;
          upscale?: DeliveryUpscaleFn | undefined;
        }
      | undefined;
    renditions?:
      | {
          name: string;
          maxMegabytes: number;
          height?: number | undefined;
        }[]
      | undefined;
  }
>;
export type Export = z.infer<typeof ExportSchema>;
declare const TypographySchema: z.ZodObject<
  {
    lang: z.ZodType<LanguageTag, z.ZodTypeDef, LanguageTag>;
    fonts: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
  },
  "strip",
  z.ZodTypeAny,
  {
    lang: LanguageTag;
    fonts?: string[] | undefined;
  },
  {
    lang: LanguageTag;
    fonts?: string[] | undefined;
  }
>;
export type Typography = z.infer<typeof TypographySchema>;
declare const VideoDefinitionSchema: z.ZodObject<
  {
    format: z.ZodObject<
      {
        size: z.ZodObject<
          {
            width: z.ZodNumber;
            height: z.ZodNumber;
          },
          "strip",
          z.ZodTypeAny,
          {
            width: number;
            height: number;
          },
          {
            width: number;
            height: number;
          }
        >;
        fps: z.ZodNumber;
      },
      "strip",
      z.ZodTypeAny,
      {
        size: {
          width: number;
          height: number;
        };
        fps: number;
      },
      {
        size: {
          width: number;
          height: number;
        };
        fps: number;
      }
    >;
    typography: z.ZodObject<
      {
        lang: z.ZodType<LanguageTag, z.ZodTypeDef, LanguageTag>;
        fonts: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
      },
      "strip",
      z.ZodTypeAny,
      {
        lang: LanguageTag;
        fonts?: string[] | undefined;
      },
      {
        lang: LanguageTag;
        fonts?: string[] | undefined;
      }
    >;
    shots: z.ZodArray<
      z.ZodObject<
        {
          id: z.ZodString;
          duration: z.ZodNumber;
          action: z.ZodString;
          assets: z.ZodRecord<
            z.ZodString,
            z.ZodDiscriminatedUnion<
              "kind",
              [
                z.ZodObject<
                  {
                    adapter: z.ZodOptional<
                      z.ZodObject<
                        {
                          id: z.ZodOptional<z.ZodString>;
                          assignedAs: z.ZodOptional<
                            z.ZodEnum<
                              [
                                "image.design",
                                "image.view",
                                "image.keyframe",
                                "image.edit",
                                "video.shot",
                                "audio.speech",
                                "audio.music",
                                "audio.sound",
                                "upscale.video",
                              ]
                            >
                          >;
                        },
                        "strip",
                        z.ZodTypeAny,
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        },
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      >
                    >;
                    deterministic: z.ZodOptional<z.ZodBoolean>;
                    kind: z.ZodLiteral<"comfy">;
                    workflow: z.ZodString;
                    workflowHash: z.ZodOptional<z.ZodString>;
                    inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
                    prunedNodes: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                    prunedPassThroughs: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                    outputNodeId: z.ZodOptional<z.ZodString>;
                    models: z.ZodOptional<
                      z.ZodArray<
                        z.ZodObject<
                          {
                            filename: z.ZodString;
                            type: z.ZodEnum<
                              [
                                "checkpoint",
                                "lora",
                                "VAE",
                                "clip",
                                "diffusion_model",
                                "controlnet",
                                "upscale",
                                "embeddings",
                                "clip_vision",
                                "unet",
                              ]
                            >;
                            nodeId: z.ZodOptional<z.ZodString>;
                            url: z.ZodString;
                            savePath: z.ZodOptional<z.ZodString>;
                            base: z.ZodOptional<z.ZodString>;
                            displayName: z.ZodOptional<z.ZodString>;
                          },
                          "strip",
                          z.ZodTypeAny,
                          {
                            type:
                              | "checkpoint"
                              | "lora"
                              | "VAE"
                              | "clip"
                              | "diffusion_model"
                              | "controlnet"
                              | "upscale"
                              | "embeddings"
                              | "clip_vision"
                              | "unet";
                            url: string;
                            filename: string;
                            nodeId?: string | undefined;
                            savePath?: string | undefined;
                            base?: string | undefined;
                            displayName?: string | undefined;
                          },
                          {
                            type:
                              | "checkpoint"
                              | "lora"
                              | "VAE"
                              | "clip"
                              | "diffusion_model"
                              | "controlnet"
                              | "upscale"
                              | "embeddings"
                              | "clip_vision"
                              | "unet";
                            url: string;
                            filename: string;
                            nodeId?: string | undefined;
                            savePath?: string | undefined;
                            base?: string | undefined;
                            displayName?: string | undefined;
                          }
                        >,
                        "many"
                      >
                    >;
                    nodes: z.ZodOptional<
                      z.ZodArray<
                        z.ZodObject<
                          {
                            id: z.ZodString;
                          },
                          "strip",
                          z.ZodTypeAny,
                          {
                            id: string;
                          },
                          {
                            id: string;
                          }
                        >,
                        "many"
                      >
                    >;
                    inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                    adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                    turbo: z.ZodOptional<z.ZodBoolean>;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    kind: "comfy";
                    workflow: string;
                    inputs: Record<string, unknown>;
                    workflowHash?: string | undefined;
                    prunedNodes?: string[] | undefined;
                    prunedPassThroughs?: Record<string, string> | undefined;
                    outputNodeId?: string | undefined;
                    models?:
                      | {
                          type:
                            | "checkpoint"
                            | "lora"
                            | "VAE"
                            | "clip"
                            | "diffusion_model"
                            | "controlnet"
                            | "upscale"
                            | "embeddings"
                            | "clip_vision"
                            | "unet";
                          url: string;
                          filename: string;
                          nodeId?: string | undefined;
                          savePath?: string | undefined;
                          base?: string | undefined;
                          displayName?: string | undefined;
                        }[]
                      | undefined;
                    nodes?:
                      | {
                          id: string;
                        }[]
                      | undefined;
                    inputLabels?: Record<string, string> | undefined;
                    adapterSuppliedInputs?: string[] | undefined;
                    turbo?: boolean | undefined;
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  },
                  {
                    kind: "comfy";
                    workflow: string;
                    inputs: Record<string, unknown>;
                    workflowHash?: string | undefined;
                    prunedNodes?: string[] | undefined;
                    prunedPassThroughs?: Record<string, string> | undefined;
                    outputNodeId?: string | undefined;
                    models?:
                      | {
                          type:
                            | "checkpoint"
                            | "lora"
                            | "VAE"
                            | "clip"
                            | "diffusion_model"
                            | "controlnet"
                            | "upscale"
                            | "embeddings"
                            | "clip_vision"
                            | "unet";
                          url: string;
                          filename: string;
                          nodeId?: string | undefined;
                          savePath?: string | undefined;
                          base?: string | undefined;
                          displayName?: string | undefined;
                        }[]
                      | undefined;
                    nodes?:
                      | {
                          id: string;
                        }[]
                      | undefined;
                    inputLabels?: Record<string, string> | undefined;
                    adapterSuppliedInputs?: string[] | undefined;
                    turbo?: boolean | undefined;
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  }
                >,
                z.ZodObject<
                  {
                    adapter: z.ZodOptional<
                      z.ZodObject<
                        {
                          id: z.ZodOptional<z.ZodString>;
                          assignedAs: z.ZodOptional<
                            z.ZodEnum<
                              [
                                "image.design",
                                "image.view",
                                "image.keyframe",
                                "image.edit",
                                "video.shot",
                                "audio.speech",
                                "audio.music",
                                "audio.sound",
                                "upscale.video",
                              ]
                            >
                          >;
                        },
                        "strip",
                        z.ZodTypeAny,
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        },
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      >
                    >;
                    deterministic: z.ZodOptional<z.ZodBoolean>;
                    kind: z.ZodLiteral<"file">;
                    path: z.ZodString;
                    type: z.ZodOptional<z.ZodEnum<["image", "video", "audio"]>>;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    path: string;
                    kind: "file";
                    type?: "image" | "video" | "audio" | undefined;
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  },
                  {
                    path: string;
                    kind: "file";
                    type?: "image" | "video" | "audio" | undefined;
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  }
                >,
                z.ZodObject<
                  {
                    adapter: z.ZodOptional<
                      z.ZodObject<
                        {
                          id: z.ZodOptional<z.ZodString>;
                          assignedAs: z.ZodOptional<
                            z.ZodEnum<
                              [
                                "image.design",
                                "image.view",
                                "image.keyframe",
                                "image.edit",
                                "video.shot",
                                "audio.speech",
                                "audio.music",
                                "audio.sound",
                                "upscale.video",
                              ]
                            >
                          >;
                        },
                        "strip",
                        z.ZodTypeAny,
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        },
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      >
                    >;
                    deterministic: z.ZodOptional<z.ZodBoolean>;
                    kind: z.ZodLiteral<"fal">;
                    endpointId: z.ZodString;
                    mediaType: z.ZodEnum<["image", "video", "audio"]>;
                    inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
                    inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                    adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                    turbo: z.ZodOptional<z.ZodBoolean>;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    kind: "fal";
                    inputs: Record<string, unknown>;
                    endpointId: string;
                    mediaType: "image" | "video" | "audio";
                    inputLabels?: Record<string, string> | undefined;
                    adapterSuppliedInputs?: string[] | undefined;
                    turbo?: boolean | undefined;
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  },
                  {
                    kind: "fal";
                    inputs: Record<string, unknown>;
                    endpointId: string;
                    mediaType: "image" | "video" | "audio";
                    inputLabels?: Record<string, string> | undefined;
                    adapterSuppliedInputs?: string[] | undefined;
                    turbo?: boolean | undefined;
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  }
                >,
                z.ZodObject<
                  {
                    adapter: z.ZodOptional<
                      z.ZodObject<
                        {
                          id: z.ZodOptional<z.ZodString>;
                          assignedAs: z.ZodOptional<
                            z.ZodEnum<
                              [
                                "image.design",
                                "image.view",
                                "image.keyframe",
                                "image.edit",
                                "video.shot",
                                "audio.speech",
                                "audio.music",
                                "audio.sound",
                                "upscale.video",
                              ]
                            >
                          >;
                        },
                        "strip",
                        z.ZodTypeAny,
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        },
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      >
                    >;
                    deterministic: z.ZodOptional<z.ZodBoolean>;
                    kind: z.ZodLiteral<"ggen">;
                    operation: z.ZodString;
                    mediaType: z.ZodEnum<["image", "video", "audio"]>;
                    inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
                    inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                    adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                    turbo: z.ZodOptional<z.ZodBoolean>;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    kind: "ggen";
                    inputs: Record<string, unknown>;
                    mediaType: "image" | "video" | "audio";
                    operation: string;
                    inputLabels?: Record<string, string> | undefined;
                    adapterSuppliedInputs?: string[] | undefined;
                    turbo?: boolean | undefined;
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  },
                  {
                    kind: "ggen";
                    inputs: Record<string, unknown>;
                    mediaType: "image" | "video" | "audio";
                    operation: string;
                    inputLabels?: Record<string, string> | undefined;
                    adapterSuppliedInputs?: string[] | undefined;
                    turbo?: boolean | undefined;
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  }
                >,
                z.ZodObject<
                  {
                    adapter: z.ZodOptional<
                      z.ZodObject<
                        {
                          id: z.ZodOptional<z.ZodString>;
                          assignedAs: z.ZodOptional<
                            z.ZodEnum<
                              [
                                "image.design",
                                "image.view",
                                "image.keyframe",
                                "image.edit",
                                "video.shot",
                                "audio.speech",
                                "audio.music",
                                "audio.sound",
                                "upscale.video",
                              ]
                            >
                          >;
                        },
                        "strip",
                        z.ZodTypeAny,
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        },
                        {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      >
                    >;
                    deterministic: z.ZodOptional<z.ZodBoolean>;
                    kind: z.ZodLiteral<"local">;
                    operation: z.ZodEnum<
                      [
                        "resize",
                        "crop",
                        "blank",
                        "trim",
                        "retime",
                        "concat",
                        "frame",
                        "render",
                        "cutFrame",
                        "layout",
                      ]
                    >;
                    mediaType: z.ZodEnum<["image", "video", "audio"]>;
                    inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    kind: "local";
                    inputs: Record<string, unknown>;
                    mediaType: "image" | "video" | "audio";
                    operation:
                      | "concat"
                      | "trim"
                      | "resize"
                      | "crop"
                      | "blank"
                      | "retime"
                      | "frame"
                      | "render"
                      | "cutFrame"
                      | "layout";
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  },
                  {
                    kind: "local";
                    inputs: Record<string, unknown>;
                    mediaType: "image" | "video" | "audio";
                    operation:
                      | "concat"
                      | "trim"
                      | "resize"
                      | "crop"
                      | "blank"
                      | "retime"
                      | "frame"
                      | "render"
                      | "cutFrame"
                      | "layout";
                    adapter?:
                      | {
                          id?: string | undefined;
                          assignedAs?:
                            | "image.design"
                            | "image.view"
                            | "image.keyframe"
                            | "image.edit"
                            | "video.shot"
                            | "audio.speech"
                            | "audio.music"
                            | "audio.sound"
                            | "upscale.video"
                            | undefined;
                        }
                      | undefined;
                    deterministic?: boolean | undefined;
                  }
                >,
              ]
            >
          >;
          shotFn: z.ZodOptional<z.ZodType<ShotFunction, z.ZodTypeDef, ShotFunction>>;
          compositionRefs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
          pictureRefs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
          stemRefs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
          narrationStemRefs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
          offFrameStemRefs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
          cueKinds: z.ZodOptional<
            z.ZodRecord<z.ZodString, z.ZodEnum<["voice", "narration", "mob", "sfx"]>>
          >;
          songCue: z.ZodOptional<
            z.ZodObject<
              {
                src: z.ZodString;
                mediaStart: z.ZodNumber;
                duration: z.ZodNumber;
              },
              "strip",
              z.ZodTypeAny,
              {
                duration: number;
                src: string;
                mediaStart: number;
              },
              {
                duration: number;
                src: string;
                mediaStart: number;
              }
            >
          >;
          songStem: z.ZodOptional<
            z.ZodDiscriminatedUnion<
              "part",
              [
                z.ZodObject<
                  {
                    part: z.ZodLiteral<"vocals">;
                    windows: z.ZodArray<
                      z.ZodObject<
                        {
                          start: z.ZodNumber;
                          duration: z.ZodNumber;
                        },
                        "strip",
                        z.ZodTypeAny,
                        {
                          duration: number;
                          start: number;
                        },
                        {
                          duration: number;
                          start: number;
                        }
                      >,
                      "many"
                    >;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    part: "vocals";
                    windows: {
                      duration: number;
                      start: number;
                    }[];
                  },
                  {
                    part: "vocals";
                    windows: {
                      duration: number;
                      start: number;
                    }[];
                  }
                >,
                z.ZodObject<
                  {
                    part: z.ZodLiteral<"instrumental">;
                  },
                  "strip",
                  z.ZodTypeAny,
                  {
                    part: "instrumental";
                  },
                  {
                    part: "instrumental";
                  }
                >,
              ]
            >
          >;
          panels: z.ZodOptional<
            z.ZodArray<
              z.ZodObject<
                {
                  assetName: z.ZodString;
                  address: z.ZodString;
                  start: z.ZodNumber;
                  duration: z.ZodNumber;
                  blocking: z.ZodOptional<z.ZodString>;
                  camera: z.ZodOptional<z.ZodString>;
                },
                "strip",
                z.ZodTypeAny,
                {
                  duration: number;
                  start: number;
                  assetName: string;
                  address: string;
                  blocking?: string | undefined;
                  camera?: string | undefined;
                },
                {
                  duration: number;
                  start: number;
                  assetName: string;
                  address: string;
                  blocking?: string | undefined;
                  camera?: string | undefined;
                }
              >,
              "many"
            >
          >;
          continuedBy: z.ZodOptional<
            z.ZodObject<
              {
                main: z.ZodOptional<z.ZodString>;
                cutin: z.ZodOptional<z.ZodString>;
              },
              "strip",
              z.ZodTypeAny,
              {
                main?: string | undefined;
                cutin?: string | undefined;
              },
              {
                main?: string | undefined;
                cutin?: string | undefined;
              }
            >
          >;
          coverage: z.ZodOptional<z.ZodLiteral<true>>;
          cutin: z.ZodOptional<
            z.ZodObject<
              {
                refs: z.ZodArray<z.ZodString, "many">;
                sharedRefs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                panels: z.ZodOptional<
                  z.ZodArray<
                    z.ZodObject<
                      {
                        assetName: z.ZodString;
                        address: z.ZodString;
                        start: z.ZodNumber;
                        duration: z.ZodNumber;
                        blocking: z.ZodOptional<z.ZodString>;
                        camera: z.ZodOptional<z.ZodString>;
                      },
                      "strip",
                      z.ZodTypeAny,
                      {
                        duration: number;
                        start: number;
                        assetName: string;
                        address: string;
                        blocking?: string | undefined;
                        camera?: string | undefined;
                      },
                      {
                        duration: number;
                        start: number;
                        assetName: string;
                        address: string;
                        blocking?: string | undefined;
                        camera?: string | undefined;
                      }
                    >,
                    "many"
                  >
                >;
              },
              "strip",
              z.ZodTypeAny,
              {
                refs: string[];
                panels?:
                  | {
                      duration: number;
                      start: number;
                      assetName: string;
                      address: string;
                      blocking?: string | undefined;
                      camera?: string | undefined;
                    }[]
                  | undefined;
                sharedRefs?: string[] | undefined;
              },
              {
                refs: string[];
                panels?:
                  | {
                      duration: number;
                      start: number;
                      assetName: string;
                      address: string;
                      blocking?: string | undefined;
                      camera?: string | undefined;
                    }[]
                  | undefined;
                sharedRefs?: string[] | undefined;
              }
            >
          >;
          graphic: z.ZodOptional<z.ZodLiteral<true>>;
          pending: z.ZodOptional<z.ZodLiteral<true>>;
          aside: z.ZodOptional<z.ZodLiteral<true>>;
        },
        "strip",
        z.ZodTypeAny,
        {
          id: string;
          duration: number;
          action: string;
          assets: Record<
            string,
            | {
                kind: "comfy";
                workflow: string;
                inputs: Record<string, unknown>;
                workflowHash?: string | undefined;
                prunedNodes?: string[] | undefined;
                prunedPassThroughs?: Record<string, string> | undefined;
                outputNodeId?: string | undefined;
                models?:
                  | {
                      type:
                        | "checkpoint"
                        | "lora"
                        | "VAE"
                        | "clip"
                        | "diffusion_model"
                        | "controlnet"
                        | "upscale"
                        | "embeddings"
                        | "clip_vision"
                        | "unet";
                      url: string;
                      filename: string;
                      nodeId?: string | undefined;
                      savePath?: string | undefined;
                      base?: string | undefined;
                      displayName?: string | undefined;
                    }[]
                  | undefined;
                nodes?:
                  | {
                      id: string;
                    }[]
                  | undefined;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            | {
                path: string;
                kind: "file";
                type?: "image" | "video" | "audio" | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            | {
                kind: "fal";
                inputs: Record<string, unknown>;
                endpointId: string;
                mediaType: "image" | "video" | "audio";
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            | {
                kind: "ggen";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation: string;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            | {
                kind: "local";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation:
                  | "concat"
                  | "trim"
                  | "resize"
                  | "crop"
                  | "blank"
                  | "retime"
                  | "frame"
                  | "render"
                  | "cutFrame"
                  | "layout";
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
          >;
          shotFn?: ShotFunction | undefined;
          compositionRefs?: string[] | undefined;
          pictureRefs?: string[] | undefined;
          stemRefs?: string[] | undefined;
          narrationStemRefs?: string[] | undefined;
          offFrameStemRefs?: string[] | undefined;
          cueKinds?: Record<string, "voice" | "narration" | "mob" | "sfx"> | undefined;
          songCue?:
            | {
                duration: number;
                src: string;
                mediaStart: number;
              }
            | undefined;
          songStem?:
            | {
                part: "vocals";
                windows: {
                  duration: number;
                  start: number;
                }[];
              }
            | {
                part: "instrumental";
              }
            | undefined;
          panels?:
            | {
                duration: number;
                start: number;
                assetName: string;
                address: string;
                blocking?: string | undefined;
                camera?: string | undefined;
              }[]
            | undefined;
          cutin?:
            | {
                refs: string[];
                panels?:
                  | {
                      duration: number;
                      start: number;
                      assetName: string;
                      address: string;
                      blocking?: string | undefined;
                      camera?: string | undefined;
                    }[]
                  | undefined;
                sharedRefs?: string[] | undefined;
              }
            | undefined;
          continuedBy?:
            | {
                main?: string | undefined;
                cutin?: string | undefined;
              }
            | undefined;
          coverage?: true | undefined;
          graphic?: true | undefined;
          pending?: true | undefined;
          aside?: true | undefined;
        },
        {
          id: string;
          duration: number;
          action: string;
          assets: Record<
            string,
            | {
                kind: "comfy";
                workflow: string;
                inputs: Record<string, unknown>;
                workflowHash?: string | undefined;
                prunedNodes?: string[] | undefined;
                prunedPassThroughs?: Record<string, string> | undefined;
                outputNodeId?: string | undefined;
                models?:
                  | {
                      type:
                        | "checkpoint"
                        | "lora"
                        | "VAE"
                        | "clip"
                        | "diffusion_model"
                        | "controlnet"
                        | "upscale"
                        | "embeddings"
                        | "clip_vision"
                        | "unet";
                      url: string;
                      filename: string;
                      nodeId?: string | undefined;
                      savePath?: string | undefined;
                      base?: string | undefined;
                      displayName?: string | undefined;
                    }[]
                  | undefined;
                nodes?:
                  | {
                      id: string;
                    }[]
                  | undefined;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            | {
                path: string;
                kind: "file";
                type?: "image" | "video" | "audio" | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            | {
                kind: "fal";
                inputs: Record<string, unknown>;
                endpointId: string;
                mediaType: "image" | "video" | "audio";
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            | {
                kind: "ggen";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation: string;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            | {
                kind: "local";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation:
                  | "concat"
                  | "trim"
                  | "resize"
                  | "crop"
                  | "blank"
                  | "retime"
                  | "frame"
                  | "render"
                  | "cutFrame"
                  | "layout";
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
          >;
          shotFn?: ShotFunction | undefined;
          compositionRefs?: string[] | undefined;
          pictureRefs?: string[] | undefined;
          stemRefs?: string[] | undefined;
          narrationStemRefs?: string[] | undefined;
          offFrameStemRefs?: string[] | undefined;
          cueKinds?: Record<string, "voice" | "narration" | "mob" | "sfx"> | undefined;
          songCue?:
            | {
                duration: number;
                src: string;
                mediaStart: number;
              }
            | undefined;
          songStem?:
            | {
                part: "vocals";
                windows: {
                  duration: number;
                  start: number;
                }[];
              }
            | {
                part: "instrumental";
              }
            | undefined;
          panels?:
            | {
                duration: number;
                start: number;
                assetName: string;
                address: string;
                blocking?: string | undefined;
                camera?: string | undefined;
              }[]
            | undefined;
          cutin?:
            | {
                refs: string[];
                panels?:
                  | {
                      duration: number;
                      start: number;
                      assetName: string;
                      address: string;
                      blocking?: string | undefined;
                      camera?: string | undefined;
                    }[]
                  | undefined;
                sharedRefs?: string[] | undefined;
              }
            | undefined;
          continuedBy?:
            | {
                main?: string | undefined;
                cutin?: string | undefined;
              }
            | undefined;
          coverage?: true | undefined;
          graphic?: true | undefined;
          pending?: true | undefined;
          aside?: true | undefined;
        }
      >,
      "many"
    >;
    topLevelAssets: z.ZodOptional<
      z.ZodRecord<
        z.ZodString,
        z.ZodDiscriminatedUnion<
          "kind",
          [
            z.ZodObject<
              {
                adapter: z.ZodOptional<
                  z.ZodObject<
                    {
                      id: z.ZodOptional<z.ZodString>;
                      assignedAs: z.ZodOptional<
                        z.ZodEnum<
                          [
                            "image.design",
                            "image.view",
                            "image.keyframe",
                            "image.edit",
                            "video.shot",
                            "audio.speech",
                            "audio.music",
                            "audio.sound",
                            "upscale.video",
                          ]
                        >
                      >;
                    },
                    "strip",
                    z.ZodTypeAny,
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    },
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  >
                >;
                deterministic: z.ZodOptional<z.ZodBoolean>;
                kind: z.ZodLiteral<"comfy">;
                workflow: z.ZodString;
                workflowHash: z.ZodOptional<z.ZodString>;
                inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
                prunedNodes: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                prunedPassThroughs: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                outputNodeId: z.ZodOptional<z.ZodString>;
                models: z.ZodOptional<
                  z.ZodArray<
                    z.ZodObject<
                      {
                        filename: z.ZodString;
                        type: z.ZodEnum<
                          [
                            "checkpoint",
                            "lora",
                            "VAE",
                            "clip",
                            "diffusion_model",
                            "controlnet",
                            "upscale",
                            "embeddings",
                            "clip_vision",
                            "unet",
                          ]
                        >;
                        nodeId: z.ZodOptional<z.ZodString>;
                        url: z.ZodString;
                        savePath: z.ZodOptional<z.ZodString>;
                        base: z.ZodOptional<z.ZodString>;
                        displayName: z.ZodOptional<z.ZodString>;
                      },
                      "strip",
                      z.ZodTypeAny,
                      {
                        type:
                          | "checkpoint"
                          | "lora"
                          | "VAE"
                          | "clip"
                          | "diffusion_model"
                          | "controlnet"
                          | "upscale"
                          | "embeddings"
                          | "clip_vision"
                          | "unet";
                        url: string;
                        filename: string;
                        nodeId?: string | undefined;
                        savePath?: string | undefined;
                        base?: string | undefined;
                        displayName?: string | undefined;
                      },
                      {
                        type:
                          | "checkpoint"
                          | "lora"
                          | "VAE"
                          | "clip"
                          | "diffusion_model"
                          | "controlnet"
                          | "upscale"
                          | "embeddings"
                          | "clip_vision"
                          | "unet";
                        url: string;
                        filename: string;
                        nodeId?: string | undefined;
                        savePath?: string | undefined;
                        base?: string | undefined;
                        displayName?: string | undefined;
                      }
                    >,
                    "many"
                  >
                >;
                nodes: z.ZodOptional<
                  z.ZodArray<
                    z.ZodObject<
                      {
                        id: z.ZodString;
                      },
                      "strip",
                      z.ZodTypeAny,
                      {
                        id: string;
                      },
                      {
                        id: string;
                      }
                    >,
                    "many"
                  >
                >;
                inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                turbo: z.ZodOptional<z.ZodBoolean>;
              },
              "strip",
              z.ZodTypeAny,
              {
                kind: "comfy";
                workflow: string;
                inputs: Record<string, unknown>;
                workflowHash?: string | undefined;
                prunedNodes?: string[] | undefined;
                prunedPassThroughs?: Record<string, string> | undefined;
                outputNodeId?: string | undefined;
                models?:
                  | {
                      type:
                        | "checkpoint"
                        | "lora"
                        | "VAE"
                        | "clip"
                        | "diffusion_model"
                        | "controlnet"
                        | "upscale"
                        | "embeddings"
                        | "clip_vision"
                        | "unet";
                      url: string;
                      filename: string;
                      nodeId?: string | undefined;
                      savePath?: string | undefined;
                      base?: string | undefined;
                      displayName?: string | undefined;
                    }[]
                  | undefined;
                nodes?:
                  | {
                      id: string;
                    }[]
                  | undefined;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              },
              {
                kind: "comfy";
                workflow: string;
                inputs: Record<string, unknown>;
                workflowHash?: string | undefined;
                prunedNodes?: string[] | undefined;
                prunedPassThroughs?: Record<string, string> | undefined;
                outputNodeId?: string | undefined;
                models?:
                  | {
                      type:
                        | "checkpoint"
                        | "lora"
                        | "VAE"
                        | "clip"
                        | "diffusion_model"
                        | "controlnet"
                        | "upscale"
                        | "embeddings"
                        | "clip_vision"
                        | "unet";
                      url: string;
                      filename: string;
                      nodeId?: string | undefined;
                      savePath?: string | undefined;
                      base?: string | undefined;
                      displayName?: string | undefined;
                    }[]
                  | undefined;
                nodes?:
                  | {
                      id: string;
                    }[]
                  | undefined;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            >,
            z.ZodObject<
              {
                adapter: z.ZodOptional<
                  z.ZodObject<
                    {
                      id: z.ZodOptional<z.ZodString>;
                      assignedAs: z.ZodOptional<
                        z.ZodEnum<
                          [
                            "image.design",
                            "image.view",
                            "image.keyframe",
                            "image.edit",
                            "video.shot",
                            "audio.speech",
                            "audio.music",
                            "audio.sound",
                            "upscale.video",
                          ]
                        >
                      >;
                    },
                    "strip",
                    z.ZodTypeAny,
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    },
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  >
                >;
                deterministic: z.ZodOptional<z.ZodBoolean>;
                kind: z.ZodLiteral<"file">;
                path: z.ZodString;
                type: z.ZodOptional<z.ZodEnum<["image", "video", "audio"]>>;
              },
              "strip",
              z.ZodTypeAny,
              {
                path: string;
                kind: "file";
                type?: "image" | "video" | "audio" | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              },
              {
                path: string;
                kind: "file";
                type?: "image" | "video" | "audio" | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            >,
            z.ZodObject<
              {
                adapter: z.ZodOptional<
                  z.ZodObject<
                    {
                      id: z.ZodOptional<z.ZodString>;
                      assignedAs: z.ZodOptional<
                        z.ZodEnum<
                          [
                            "image.design",
                            "image.view",
                            "image.keyframe",
                            "image.edit",
                            "video.shot",
                            "audio.speech",
                            "audio.music",
                            "audio.sound",
                            "upscale.video",
                          ]
                        >
                      >;
                    },
                    "strip",
                    z.ZodTypeAny,
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    },
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  >
                >;
                deterministic: z.ZodOptional<z.ZodBoolean>;
                kind: z.ZodLiteral<"fal">;
                endpointId: z.ZodString;
                mediaType: z.ZodEnum<["image", "video", "audio"]>;
                inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
                inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                turbo: z.ZodOptional<z.ZodBoolean>;
              },
              "strip",
              z.ZodTypeAny,
              {
                kind: "fal";
                inputs: Record<string, unknown>;
                endpointId: string;
                mediaType: "image" | "video" | "audio";
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              },
              {
                kind: "fal";
                inputs: Record<string, unknown>;
                endpointId: string;
                mediaType: "image" | "video" | "audio";
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            >,
            z.ZodObject<
              {
                adapter: z.ZodOptional<
                  z.ZodObject<
                    {
                      id: z.ZodOptional<z.ZodString>;
                      assignedAs: z.ZodOptional<
                        z.ZodEnum<
                          [
                            "image.design",
                            "image.view",
                            "image.keyframe",
                            "image.edit",
                            "video.shot",
                            "audio.speech",
                            "audio.music",
                            "audio.sound",
                            "upscale.video",
                          ]
                        >
                      >;
                    },
                    "strip",
                    z.ZodTypeAny,
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    },
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  >
                >;
                deterministic: z.ZodOptional<z.ZodBoolean>;
                kind: z.ZodLiteral<"ggen">;
                operation: z.ZodString;
                mediaType: z.ZodEnum<["image", "video", "audio"]>;
                inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
                inputLabels: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
                adapterSuppliedInputs: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                turbo: z.ZodOptional<z.ZodBoolean>;
              },
              "strip",
              z.ZodTypeAny,
              {
                kind: "ggen";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation: string;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              },
              {
                kind: "ggen";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation: string;
                inputLabels?: Record<string, string> | undefined;
                adapterSuppliedInputs?: string[] | undefined;
                turbo?: boolean | undefined;
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            >,
            z.ZodObject<
              {
                adapter: z.ZodOptional<
                  z.ZodObject<
                    {
                      id: z.ZodOptional<z.ZodString>;
                      assignedAs: z.ZodOptional<
                        z.ZodEnum<
                          [
                            "image.design",
                            "image.view",
                            "image.keyframe",
                            "image.edit",
                            "video.shot",
                            "audio.speech",
                            "audio.music",
                            "audio.sound",
                            "upscale.video",
                          ]
                        >
                      >;
                    },
                    "strip",
                    z.ZodTypeAny,
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    },
                    {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  >
                >;
                deterministic: z.ZodOptional<z.ZodBoolean>;
                kind: z.ZodLiteral<"local">;
                operation: z.ZodEnum<
                  [
                    "resize",
                    "crop",
                    "blank",
                    "trim",
                    "retime",
                    "concat",
                    "frame",
                    "render",
                    "cutFrame",
                    "layout",
                  ]
                >;
                mediaType: z.ZodEnum<["image", "video", "audio"]>;
                inputs: z.ZodRecord<z.ZodString, z.ZodUnknown>;
              },
              "strip",
              z.ZodTypeAny,
              {
                kind: "local";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation:
                  | "concat"
                  | "trim"
                  | "resize"
                  | "crop"
                  | "blank"
                  | "retime"
                  | "frame"
                  | "render"
                  | "cutFrame"
                  | "layout";
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              },
              {
                kind: "local";
                inputs: Record<string, unknown>;
                mediaType: "image" | "video" | "audio";
                operation:
                  | "concat"
                  | "trim"
                  | "resize"
                  | "crop"
                  | "blank"
                  | "retime"
                  | "frame"
                  | "render"
                  | "cutFrame"
                  | "layout";
                adapter?:
                  | {
                      id?: string | undefined;
                      assignedAs?:
                        | "image.design"
                        | "image.view"
                        | "image.keyframe"
                        | "image.edit"
                        | "video.shot"
                        | "audio.speech"
                        | "audio.music"
                        | "audio.sound"
                        | "upscale.video"
                        | undefined;
                    }
                  | undefined;
                deterministic?: boolean | undefined;
              }
            >,
          ]
        >
      >
    >;
    timelineSoundtracks: z.ZodOptional<
      z.ZodType<
        readonly SoundtrackEntry<string>[],
        z.ZodTypeDef,
        readonly SoundtrackEntry<string>[]
      >
    >;
    song: z.ZodOptional<z.ZodString>;
    overlay: z.ZodOptional<z.ZodType<OverlayDefinition, z.ZodTypeDef, OverlayDefinition>>;
    timelineFn: z.ZodOptional<z.ZodType<TimelineFunction, z.ZodTypeDef, TimelineFunction>>;
    prompts: z.ZodOptional<
      z.ZodType<readonly PromptOccurrence[], z.ZodTypeDef, readonly PromptOccurrence[]>
    >;
    pins: z.ZodOptional<
      z.ZodType<readonly PinOccurrence[], z.ZodTypeDef, readonly PinOccurrence[]>
    >;
    imageInputs: z.ZodOptional<
      z.ZodType<readonly ImageInputOccurrence[], z.ZodTypeDef, readonly ImageInputOccurrence[]>
    >;
    stemInputs: z.ZodOptional<
      z.ZodType<readonly StemInputOccurrence[], z.ZodTypeDef, readonly StemInputOccurrence[]>
    >;
    respellings: z.ZodOptional<
      z.ZodArray<
        z.ZodObject<
          {
            shot: z.ZodOptional<z.ZodString>;
            line: z.ZodString;
            as: z.ZodString;
          },
          "strip",
          z.ZodTypeAny,
          {
            line: string;
            as: string;
            shot?: string | undefined;
          },
          {
            line: string;
            as: string;
            shot?: string | undefined;
          }
        >,
        "many"
      >
    >;
    buildFindings: z.ZodOptional<
      z.ZodType<readonly BuildFinding[], z.ZodTypeDef, readonly BuildFinding[]>
    >;
  } & {
    stage: z.ZodLiteral<"video">;
    export: z.ZodOptional<
      z.ZodObject<
        {
          delivery: z.ZodOptional<
            z.ZodObject<
              {
                size: z.ZodOptional<
                  z.ZodObject<
                    {
                      width: z.ZodNumber;
                      height: z.ZodNumber;
                    },
                    "strip",
                    z.ZodTypeAny,
                    {
                      width: number;
                      height: number;
                    },
                    {
                      width: number;
                      height: number;
                    }
                  >
                >;
                upscale: z.ZodOptional<
                  z.ZodType<DeliveryUpscaleFn, z.ZodTypeDef, DeliveryUpscaleFn>
                >;
              },
              "strip",
              z.ZodTypeAny,
              {
                size?:
                  | {
                      width: number;
                      height: number;
                    }
                  | undefined;
                upscale?: DeliveryUpscaleFn | undefined;
              },
              {
                size?:
                  | {
                      width: number;
                      height: number;
                    }
                  | undefined;
                upscale?: DeliveryUpscaleFn | undefined;
              }
            >
          >;
          renditions: z.ZodOptional<
            z.ZodArray<
              z.ZodObject<
                {
                  name: z.ZodString;
                  maxMegabytes: z.ZodNumber;
                  height: z.ZodOptional<z.ZodNumber>;
                },
                "strip",
                z.ZodTypeAny,
                {
                  name: string;
                  maxMegabytes: number;
                  height?: number | undefined;
                },
                {
                  name: string;
                  maxMegabytes: number;
                  height?: number | undefined;
                }
              >,
              "many"
            >
          >;
        },
        "strip",
        z.ZodTypeAny,
        {
          delivery?:
            | {
                size?:
                  | {
                      width: number;
                      height: number;
                    }
                  | undefined;
                upscale?: DeliveryUpscaleFn | undefined;
              }
            | undefined;
          renditions?:
            | {
                name: string;
                maxMegabytes: number;
                height?: number | undefined;
              }[]
            | undefined;
        },
        {
          delivery?:
            | {
                size?:
                  | {
                      width: number;
                      height: number;
                    }
                  | undefined;
                upscale?: DeliveryUpscaleFn | undefined;
              }
            | undefined;
          renditions?:
            | {
                name: string;
                maxMegabytes: number;
                height?: number | undefined;
              }[]
            | undefined;
        }
      >
    >;
    thumbnail: z.ZodOptional<
      z.ZodType<ThumbnailDefinition | null, z.ZodTypeDef, ThumbnailDefinition | null>
    >;
  },
  "strip",
  z.ZodTypeAny,
  {
    stage: "video";
    format: {
      size: {
        width: number;
        height: number;
      };
      fps: number;
    };
    typography: {
      lang: LanguageTag;
      fonts?: string[] | undefined;
    };
    shots: {
      id: string;
      duration: number;
      action: string;
      assets: Record<
        string,
        | {
            kind: "comfy";
            workflow: string;
            inputs: Record<string, unknown>;
            workflowHash?: string | undefined;
            prunedNodes?: string[] | undefined;
            prunedPassThroughs?: Record<string, string> | undefined;
            outputNodeId?: string | undefined;
            models?:
              | {
                  type:
                    | "checkpoint"
                    | "lora"
                    | "VAE"
                    | "clip"
                    | "diffusion_model"
                    | "controlnet"
                    | "upscale"
                    | "embeddings"
                    | "clip_vision"
                    | "unet";
                  url: string;
                  filename: string;
                  nodeId?: string | undefined;
                  savePath?: string | undefined;
                  base?: string | undefined;
                  displayName?: string | undefined;
                }[]
              | undefined;
            nodes?:
              | {
                  id: string;
                }[]
              | undefined;
            inputLabels?: Record<string, string> | undefined;
            adapterSuppliedInputs?: string[] | undefined;
            turbo?: boolean | undefined;
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
        | {
            path: string;
            kind: "file";
            type?: "image" | "video" | "audio" | undefined;
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
        | {
            kind: "fal";
            inputs: Record<string, unknown>;
            endpointId: string;
            mediaType: "image" | "video" | "audio";
            inputLabels?: Record<string, string> | undefined;
            adapterSuppliedInputs?: string[] | undefined;
            turbo?: boolean | undefined;
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
        | {
            kind: "ggen";
            inputs: Record<string, unknown>;
            mediaType: "image" | "video" | "audio";
            operation: string;
            inputLabels?: Record<string, string> | undefined;
            adapterSuppliedInputs?: string[] | undefined;
            turbo?: boolean | undefined;
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
        | {
            kind: "local";
            inputs: Record<string, unknown>;
            mediaType: "image" | "video" | "audio";
            operation:
              | "concat"
              | "trim"
              | "resize"
              | "crop"
              | "blank"
              | "retime"
              | "frame"
              | "render"
              | "cutFrame"
              | "layout";
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
      >;
      shotFn?: ShotFunction | undefined;
      compositionRefs?: string[] | undefined;
      pictureRefs?: string[] | undefined;
      stemRefs?: string[] | undefined;
      narrationStemRefs?: string[] | undefined;
      offFrameStemRefs?: string[] | undefined;
      cueKinds?: Record<string, "voice" | "narration" | "mob" | "sfx"> | undefined;
      songCue?:
        | {
            duration: number;
            src: string;
            mediaStart: number;
          }
        | undefined;
      songStem?:
        | {
            part: "vocals";
            windows: {
              duration: number;
              start: number;
            }[];
          }
        | {
            part: "instrumental";
          }
        | undefined;
      panels?:
        | {
            duration: number;
            start: number;
            assetName: string;
            address: string;
            blocking?: string | undefined;
            camera?: string | undefined;
          }[]
        | undefined;
      cutin?:
        | {
            refs: string[];
            panels?:
              | {
                  duration: number;
                  start: number;
                  assetName: string;
                  address: string;
                  blocking?: string | undefined;
                  camera?: string | undefined;
                }[]
              | undefined;
            sharedRefs?: string[] | undefined;
          }
        | undefined;
      continuedBy?:
        | {
            main?: string | undefined;
            cutin?: string | undefined;
          }
        | undefined;
      coverage?: true | undefined;
      graphic?: true | undefined;
      pending?: true | undefined;
      aside?: true | undefined;
    }[];
    topLevelAssets?:
      | Record<
          string,
          | {
              kind: "comfy";
              workflow: string;
              inputs: Record<string, unknown>;
              workflowHash?: string | undefined;
              prunedNodes?: string[] | undefined;
              prunedPassThroughs?: Record<string, string> | undefined;
              outputNodeId?: string | undefined;
              models?:
                | {
                    type:
                      | "checkpoint"
                      | "lora"
                      | "VAE"
                      | "clip"
                      | "diffusion_model"
                      | "controlnet"
                      | "upscale"
                      | "embeddings"
                      | "clip_vision"
                      | "unet";
                    url: string;
                    filename: string;
                    nodeId?: string | undefined;
                    savePath?: string | undefined;
                    base?: string | undefined;
                    displayName?: string | undefined;
                  }[]
                | undefined;
              nodes?:
                | {
                    id: string;
                  }[]
                | undefined;
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              path: string;
              kind: "file";
              type?: "image" | "video" | "audio" | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              kind: "fal";
              inputs: Record<string, unknown>;
              endpointId: string;
              mediaType: "image" | "video" | "audio";
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              kind: "ggen";
              inputs: Record<string, unknown>;
              mediaType: "image" | "video" | "audio";
              operation: string;
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              kind: "local";
              inputs: Record<string, unknown>;
              mediaType: "image" | "video" | "audio";
              operation:
                | "concat"
                | "trim"
                | "resize"
                | "crop"
                | "blank"
                | "retime"
                | "frame"
                | "render"
                | "cutFrame"
                | "layout";
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
        >
      | undefined;
    timelineSoundtracks?: readonly SoundtrackEntry<string>[] | undefined;
    song?: string | undefined;
    overlay?: OverlayDefinition | undefined;
    timelineFn?: TimelineFunction | undefined;
    prompts?: readonly PromptOccurrence[] | undefined;
    pins?: readonly PinOccurrence[] | undefined;
    imageInputs?: readonly ImageInputOccurrence[] | undefined;
    stemInputs?: readonly StemInputOccurrence[] | undefined;
    respellings?:
      | {
          line: string;
          as: string;
          shot?: string | undefined;
        }[]
      | undefined;
    buildFindings?: readonly BuildFinding[] | undefined;
    export?:
      | {
          delivery?:
            | {
                size?:
                  | {
                      width: number;
                      height: number;
                    }
                  | undefined;
                upscale?: DeliveryUpscaleFn | undefined;
              }
            | undefined;
          renditions?:
            | {
                name: string;
                maxMegabytes: number;
                height?: number | undefined;
              }[]
            | undefined;
        }
      | undefined;
    thumbnail?: ThumbnailDefinition | null | undefined;
  },
  {
    stage: "video";
    format: {
      size: {
        width: number;
        height: number;
      };
      fps: number;
    };
    typography: {
      lang: LanguageTag;
      fonts?: string[] | undefined;
    };
    shots: {
      id: string;
      duration: number;
      action: string;
      assets: Record<
        string,
        | {
            kind: "comfy";
            workflow: string;
            inputs: Record<string, unknown>;
            workflowHash?: string | undefined;
            prunedNodes?: string[] | undefined;
            prunedPassThroughs?: Record<string, string> | undefined;
            outputNodeId?: string | undefined;
            models?:
              | {
                  type:
                    | "checkpoint"
                    | "lora"
                    | "VAE"
                    | "clip"
                    | "diffusion_model"
                    | "controlnet"
                    | "upscale"
                    | "embeddings"
                    | "clip_vision"
                    | "unet";
                  url: string;
                  filename: string;
                  nodeId?: string | undefined;
                  savePath?: string | undefined;
                  base?: string | undefined;
                  displayName?: string | undefined;
                }[]
              | undefined;
            nodes?:
              | {
                  id: string;
                }[]
              | undefined;
            inputLabels?: Record<string, string> | undefined;
            adapterSuppliedInputs?: string[] | undefined;
            turbo?: boolean | undefined;
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
        | {
            path: string;
            kind: "file";
            type?: "image" | "video" | "audio" | undefined;
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
        | {
            kind: "fal";
            inputs: Record<string, unknown>;
            endpointId: string;
            mediaType: "image" | "video" | "audio";
            inputLabels?: Record<string, string> | undefined;
            adapterSuppliedInputs?: string[] | undefined;
            turbo?: boolean | undefined;
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
        | {
            kind: "ggen";
            inputs: Record<string, unknown>;
            mediaType: "image" | "video" | "audio";
            operation: string;
            inputLabels?: Record<string, string> | undefined;
            adapterSuppliedInputs?: string[] | undefined;
            turbo?: boolean | undefined;
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
        | {
            kind: "local";
            inputs: Record<string, unknown>;
            mediaType: "image" | "video" | "audio";
            operation:
              | "concat"
              | "trim"
              | "resize"
              | "crop"
              | "blank"
              | "retime"
              | "frame"
              | "render"
              | "cutFrame"
              | "layout";
            adapter?:
              | {
                  id?: string | undefined;
                  assignedAs?:
                    | "image.design"
                    | "image.view"
                    | "image.keyframe"
                    | "image.edit"
                    | "video.shot"
                    | "audio.speech"
                    | "audio.music"
                    | "audio.sound"
                    | "upscale.video"
                    | undefined;
                }
              | undefined;
            deterministic?: boolean | undefined;
          }
      >;
      shotFn?: ShotFunction | undefined;
      compositionRefs?: string[] | undefined;
      pictureRefs?: string[] | undefined;
      stemRefs?: string[] | undefined;
      narrationStemRefs?: string[] | undefined;
      offFrameStemRefs?: string[] | undefined;
      cueKinds?: Record<string, "voice" | "narration" | "mob" | "sfx"> | undefined;
      songCue?:
        | {
            duration: number;
            src: string;
            mediaStart: number;
          }
        | undefined;
      songStem?:
        | {
            part: "vocals";
            windows: {
              duration: number;
              start: number;
            }[];
          }
        | {
            part: "instrumental";
          }
        | undefined;
      panels?:
        | {
            duration: number;
            start: number;
            assetName: string;
            address: string;
            blocking?: string | undefined;
            camera?: string | undefined;
          }[]
        | undefined;
      cutin?:
        | {
            refs: string[];
            panels?:
              | {
                  duration: number;
                  start: number;
                  assetName: string;
                  address: string;
                  blocking?: string | undefined;
                  camera?: string | undefined;
                }[]
              | undefined;
            sharedRefs?: string[] | undefined;
          }
        | undefined;
      continuedBy?:
        | {
            main?: string | undefined;
            cutin?: string | undefined;
          }
        | undefined;
      coverage?: true | undefined;
      graphic?: true | undefined;
      pending?: true | undefined;
      aside?: true | undefined;
    }[];
    topLevelAssets?:
      | Record<
          string,
          | {
              kind: "comfy";
              workflow: string;
              inputs: Record<string, unknown>;
              workflowHash?: string | undefined;
              prunedNodes?: string[] | undefined;
              prunedPassThroughs?: Record<string, string> | undefined;
              outputNodeId?: string | undefined;
              models?:
                | {
                    type:
                      | "checkpoint"
                      | "lora"
                      | "VAE"
                      | "clip"
                      | "diffusion_model"
                      | "controlnet"
                      | "upscale"
                      | "embeddings"
                      | "clip_vision"
                      | "unet";
                    url: string;
                    filename: string;
                    nodeId?: string | undefined;
                    savePath?: string | undefined;
                    base?: string | undefined;
                    displayName?: string | undefined;
                  }[]
                | undefined;
              nodes?:
                | {
                    id: string;
                  }[]
                | undefined;
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              path: string;
              kind: "file";
              type?: "image" | "video" | "audio" | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              kind: "fal";
              inputs: Record<string, unknown>;
              endpointId: string;
              mediaType: "image" | "video" | "audio";
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              kind: "ggen";
              inputs: Record<string, unknown>;
              mediaType: "image" | "video" | "audio";
              operation: string;
              inputLabels?: Record<string, string> | undefined;
              adapterSuppliedInputs?: string[] | undefined;
              turbo?: boolean | undefined;
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
          | {
              kind: "local";
              inputs: Record<string, unknown>;
              mediaType: "image" | "video" | "audio";
              operation:
                | "concat"
                | "trim"
                | "resize"
                | "crop"
                | "blank"
                | "retime"
                | "frame"
                | "render"
                | "cutFrame"
                | "layout";
              adapter?:
                | {
                    id?: string | undefined;
                    assignedAs?:
                      | "image.design"
                      | "image.view"
                      | "image.keyframe"
                      | "image.edit"
                      | "video.shot"
                      | "audio.speech"
                      | "audio.music"
                      | "audio.sound"
                      | "upscale.video"
                      | undefined;
                  }
                | undefined;
              deterministic?: boolean | undefined;
            }
        >
      | undefined;
    timelineSoundtracks?: readonly SoundtrackEntry<string>[] | undefined;
    song?: string | undefined;
    overlay?: OverlayDefinition | undefined;
    timelineFn?: TimelineFunction | undefined;
    prompts?: readonly PromptOccurrence[] | undefined;
    pins?: readonly PinOccurrence[] | undefined;
    imageInputs?: readonly ImageInputOccurrence[] | undefined;
    stemInputs?: readonly StemInputOccurrence[] | undefined;
    respellings?:
      | {
          line: string;
          as: string;
          shot?: string | undefined;
        }[]
      | undefined;
    buildFindings?: readonly BuildFinding[] | undefined;
    export?:
      | {
          delivery?:
            | {
                size?:
                  | {
                      width: number;
                      height: number;
                    }
                  | undefined;
                upscale?: DeliveryUpscaleFn | undefined;
              }
            | undefined;
          renditions?:
            | {
                name: string;
                maxMegabytes: number;
                height?: number | undefined;
              }[]
            | undefined;
        }
      | undefined;
    thumbnail?: ThumbnailDefinition | null | undefined;
  }
>;
export type VideoDefinition = z.infer<typeof VideoDefinitionSchema>;
export type ShotFunction = () => React.ReactElement;
/**
 * A reference is the shared upstream stage: a flat pool of named assets (characters, backgrounds,
 * bgm) shared across the animatic and video stages. Assets are stored in `topLevelAssets` (the
 * shared non-shot pool) with no shots.
 *
 * `exposedAssetNames` are the asset names the callback returned — the ones published as
 * `reference.<name>` to the other stages. They are the usage roots for the reference pool:
 * an exposed asset (and anything it transitively consumes) is "used" even before a panel
 * references it, while a declared asset that is neither exposed nor consumed is unused.
 */
export interface ReferenceDefinition {
  shots: never[];
  topLevelAssets?: Record<string, AssetDefinition>;
  exposedAssetNames?: string[];
  prompts?: readonly PromptOccurrence[];
  pins?: readonly PinOccurrence[];
}
declare const VIEWS: readonly ["front", "back", "side", "top"];
export type View = (typeof VIEWS)[number];
export type ImagedView = Exclude<View, "front">;
export type ShotStage = "animatic" | "video";
/**
 * The stages that own an asset address at all, in any shape.
 */
export type AssetStage = ShotStage | "reference";
/**
 * The stage canvas an adapter's format-derived inputs (width/height/fps) resolve against at
 * definition-build time.
 * `duration` (seconds) is the active shot's, present only inside a video shot discovery — a
 * timeline or reference build has no single duration — so a function default computing a frame
 * count from it must guard for undefined.
 */
export interface BuildFormat {
  size: {
    width: number;
    height: number;
  };
  fps?: number;
  duration?: number;
  endsOnSeam?: boolean;
  typography?: Typography;
}
/**
 * One field of a structured `"prompt"` input. `render` turns the caller's value into its section;
 * its parameter type is the type the caller passes. A `render` taking no argument is a constant
 * section: always written, never passed.
 */
export interface PromptStructureField {
  render: (value: never) => string;
  required?: boolean;
  description?: string;
}
/**
 * How a `"prompt"` input is assembled from fields: each field that has a value, rendered, in
 * declaration order, joined by `join`.
 */
export interface PromptStructure {
  join: string;
  fields: Record<string, PromptStructureField>;
}
export type Fields<S extends PromptStructure> = S["fields"];
export type ValuedFieldKey<S extends PromptStructure> = {
  [K in keyof Fields<S>]: Parameters<Fields<S>[K]["render"]> extends [] ? never : K;
}[keyof Fields<S>];
export type RequiredFieldKey<S extends PromptStructure> = {
  [K in ValuedFieldKey<S>]: Fields<S>[K] extends {
    required: true;
  }
    ? K
    : never;
}[ValuedFieldKey<S>];
export type FieldValue<F extends PromptStructureField> = Parameters<F["render"]>[0];
export type PromptStructureValue<S extends PromptStructure> = {
  [K in RequiredFieldKey<S>]: FieldValue<Fields<S>[K]>;
} & {
  [K in Exclude<ValuedFieldKey<S>, RequiredFieldKey<S>>]?: FieldValue<Fields<S>[K]>;
};
/** A structured prompt on the meta: the fields a caller passes, and the assembly `asset()` runs. */
export interface PromptStructureMeta {
  fields: Record<
    string,
    {
      required: boolean;
      description?: string;
    }
  >;
  assemble: (value: unknown) => string;
}
/** `seconds` as `mm:ss.mmm`, rounded to the millisecond first (`59.9996` is `01:00.000`). */
export declare function formatCutTime(seconds: number): string;
export type IdentifierChar =
  | "a"
  | "b"
  | "c"
  | "d"
  | "e"
  | "f"
  | "g"
  | "h"
  | "i"
  | "j"
  | "k"
  | "l"
  | "m"
  | "n"
  | "o"
  | "p"
  | "q"
  | "r"
  | "s"
  | "t"
  | "u"
  | "v"
  | "w"
  | "x"
  | "y"
  | "z"
  | "A"
  | "B"
  | "C"
  | "D"
  | "E"
  | "F"
  | "G"
  | "H"
  | "I"
  | "J"
  | "K"
  | "L"
  | "M"
  | "N"
  | "O"
  | "P"
  | "Q"
  | "R"
  | "S"
  | "T"
  | "U"
  | "V"
  | "W"
  | "X"
  | "Y"
  | "Z"
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "-"
  | "_";
export type IsIdentifierString<T extends string> = T extends ""
  ? false
  : T extends `${IdentifierChar}${infer Rest}`
    ? Rest extends ""
      ? true
      : IsIdentifierString<Rest>
    : false;
export type Identifier<T extends string> = string extends T
  ? T
  : IsIdentifierString<T> extends true
    ? T
    : never;
/**
 * A branded error carrying the offending id in a required property KEY, so a violation surfaces the
 * whole explanation verbatim ("Property 'konte: id "…" …' is missing").
 */
export type IdentifierViolation<T extends string> = {
  [P in `konte: id "${T}" must use only a-z A-Z 0-9 - _`]: never;
};
export type ValidatedIdentifier<T extends string> =
  Identifier<T> extends never ? IdentifierViolation<T> : T;
declare const ADAPTER_USES: readonly [
  "image.design",
  "image.view",
  "image.keyframe",
  "image.edit",
  "video.shot",
  "audio.speech",
  "audio.music",
  "audio.sound",
  "upscale.video",
];
export type AdapterUse = (typeof ADAPTER_USES)[number];
export type AdapterBackendKind = "comfy" | "fal" | "ggen" | "local" | "file";
/**
 * Where an adapter can be declared: the places `asset()` can be called from, and `upscale`, a
 * delivery's `upscale()`. A stage build reaches exactly one — a shot build clears the timeline
 * context. `view` is `defineReference`'s `views`.
 */
export type AssetDeclarationSite =
  | "patch"
  | "plate"
  | "reference"
  | "view"
  | "timeline"
  | "thumbnail"
  | "shot"
  | "upscale";
export type AllowedSites = readonly [AssetDeclarationSite, ...AssetDeclarationSite[]];
export interface AdapterMetaInput {
  type: string;
  required: boolean;
  default?: string | number | boolean;
  computed?: boolean;
  grid?: {
    step: number;
    offset?: number;
  };
  min?: number;
  max?: number;
  clock?: number;
  pin?: "start" | "end";
  stem?: true;
  turbo?: true;
  values?: readonly string[];
  array?: boolean;
  description?: string;
  structure?: PromptStructureMeta;
}
/**
 * What `konte adapter list`/`show` reports about an adapter without calling it: enough
 * to pick one (backend, media kind, required inputs, prose) and to write the asset()
 * call. `ref` is the backend's own identifier — a workflow filename, an endpoint id,
 * a model slug, an ffmpeg operation.
 */
export interface AdapterMeta {
  id?: string;
  backend: AdapterBackendKind;
  mediaType: MediaKind;
  description: string;
  ref: string;
  inputs: Record<string, AdapterMetaInput>;
  guide?: string | readonly string[];
  allowedIn: AllowedSites;
  uses?: readonly AdapterUse[];
  recommendedFor?: readonly AdapterUse[];
  promptExemptions?: readonly RegExp[];
  spokenTextPattern?: RegExp;
  spokenCuePattern?: RegExp;
  minPixels?: number;
  models?: readonly ComfyModelDeclaration[];
  nodes?: readonly ComfyNodeDeclaration[];
}
export interface AssetAdapter<TInputs extends Record<string, unknown>, TOutput extends MediaKind> {
  type: TOutput;
  meta: AdapterMeta;
  createDefinition(inputs: TInputs): AssetDefinition;
  timeOffset?(inputs: TInputs): number | null;
  assignedAs?: AdapterUse;
}
export type AnyAssetAdapter = AssetAdapter<Record<string, unknown>, MediaKind>;
export type DeclaredPin =
  | "start"
  | "end"
  | {
      end: {
        nodeId: string;
        field: string;
      };
    };
export type AdapterInputs<T> = T extends AssetAdapter<infer I, MediaKind> ? I : never;
export type AdapterOutput<T> = T extends AssetAdapter<Record<string, unknown>, infer O> ? O : never;
export type BrandedMediaAsset<TName extends string, TAdapter extends AnyAssetAdapter> = MediaAsset<
  AdapterOutput<TAdapter>
> & {
  readonly __partName: TName;
};
export declare function asset<TName extends string, TAdapter extends AnyAssetAdapter>(
  name: TName & Identifier<TName>,
  adapter: TAdapter,
  inputs: AdapterInputs<TAdapter>,
): BrandedMediaAsset<TName, TAdapter>;
export type FileAdapterInputs = {
  path: `assets/files/${string}`;
};
export declare const imageFile: AssetAdapter<FileAdapterInputs, "image">;
export declare const videoFile: AssetAdapter<FileAdapterInputs, "video">;
export declare const audioFile: AssetAdapter<FileAdapterInputs, "audio">;
export type ColorString = `#${string}`;
export type ImageResizeInputs = {
  image: MediaAsset<"image">;
  width: number;
  height: number;
};
export type TrimInputs<T extends "video" | "audio"> = {
  source: MediaAsset<T>;
  start: number | "tail";
  duration: number;
};
export type ImageCropInputs = {
  image: MediaAsset<"image">;
  x: number;
  y: number;
  width: number;
  height: number;
  outWidth?: number;
  outHeight?: number;
};
export type AudioRetimeInputs = {
  source: MediaAsset<"audio">;
  duration: number;
  waiver?: string;
};
export type AudioConcatInputs = {
  sources: readonly MediaAsset<"audio">[];
  crossfade: number;
};
export type VideoFrameInputs = {
  source: MediaAsset<"video">;
  at?: number | "last";
};
/** The canvas a build lays out against — the resolved pixel size of what it renders. */
export type JsxCanvas = {
  width: number;
  height: number;
};
/** The canvas the build lays out against — the resolved pixel size of the image it returns. */
export type JsxImageCanvas = JsxCanvas;
export type JsxImageInputs = {
  /** Omitted, the image is the `background` alone at the resolved canvas size. */
  build?: (canvas: JsxImageCanvas) => React.ReactElement;
  /** Defaults to the canvas the stage resolves for this asset; required where there is none. */
  width?: number;
  height?: number;
  /** `"transparent"` yields an alpha PNG. Defaults to `#000000`. */
  background?: ColorString | "transparent";
};
/**
 * Renders a JSX tree to a PNG through the same headless Chromium, `<Composition>` head and font
 * stack a shot's composition renders with. Every asset the tree references (`<Image src={…}>`)
 * becomes a dependency edge.
 *
 *   const card = asset("titleCard", adapters.jsxImage, {
 *     build: ({ height }) => (
 *       <div className="flex h-full items-center justify-center">
 *         <h1 style={{ fontSize: height * 0.1 }}>タイトル</h1>
 *       </div>
 *     ),
 *   });
 */
export declare const jsxImage: AssetAdapter<JsxImageInputs, "image">;
export type JsxVideoInputs = {
  /** `(canvas) => JSX` — the document body; an `<Animate>` in it may run its own clock. */
  build: (canvas: JsxCanvas) => React.ReactElement;
  /** Seconds. Defaults to the length of the shot it is declared in; required elsewhere. */
  duration?: number;
  /** Defaults to the canvas the stage resolves for this asset; required where there is none. */
  width?: number;
  height?: number;
  /** Defaults to `#000000`. */
  background?: ColorString;
};
/**
 * Bakes a JSX tree to an MP4 through the same headless Chromium, `<Composition>` head and font stack
 * a shot's composition renders with, one frame after another from t=0. `requestAnimationFrame`,
 * `performance.now`, `Date`, timers and `Math.random` run on the bake's clock, so a game loop or a
 * simulation comes out the same on every bake.
 *
 *   const race = asset("race", adapters.jsxVideo, {
 *     build: ({ width, height }) => (
 *       <>
 *         <canvas id="game" width={width} height={height} />
 *         <Animate data={course} script={({ data }) => { … requestAnimationFrame(loop) … }} />
 *       </>
 *     ),
 *   });
 */
export declare const jsxVideo: AssetAdapter<JsxVideoInputs, "video">;
export interface components {
  schemas: {
    AceStepAudioGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/CaptainArni/audio.cpp-gguf/ACE-Step1.5-GGUF/xl-turbo-q8dit/ace-step-1.5-xl-turbo-q8dit.gguf",
         *       "sha256": "60ddf6d4ebec685c89fb451af8a7983aca65c58baa6aa6e5e25d168b4b7613f8",
         *       "url": "https://huggingface.co/CaptainArni/audio.cpp-gguf/resolve/main/ACE-Step1.5-GGUF/xl-turbo-q8dit/ace-step-1.5-xl-turbo-q8dit.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default wav
         * @enum {string}
         */
        audio?: "wav" | "ogg";
      };
      inputs: {
        /** @default  */
        lyrics?: string;
        /**
         * @description Used while planning, with params.thinking and an lmCfgScale above 1.
         * @default
         */
        negativePrompt?: string;
        prompt: string;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "ace_step/audio.generate";
      params: {
        /** @default 95 */
        bpm?: number;
        /**
         * @description Turbo weights, such as the default, ignore it.
         * @default 1
         */
        cfgScale?: number;
        /**
         * Format: int64
         * @description Whole seconds.
         * @default 30
         */
        duration?: number;
        /** @default E minor */
        keyscale?: string;
        /** @default en */
        language?: string;
        /** @default 2 */
        lmCfgScale?: number;
        /** @default 1 */
        lmRepetitionPenalty?: number;
        /** @default 0.85 */
        lmTemperature?: number;
        /**
         * @description 0 keeps every candidate.
         * @default 0
         */
        lmTopK?: number;
        /** @default 0.9 */
        lmTopP?: number;
        /**
         * @default euler
         * @enum {string}
         */
        sampler?: "euler" | "heun";
        /** Format: int64 */
        seed?: number;
        /** @default 1 */
        shift?: number;
        /** @default 8 */
        steps?: number;
        /**
         * @description Plans the song's audio codes with the language model before the diffusion.
         * @default true
         */
        thinking?: boolean;
        /** @default 4 */
        timesignature?: string;
      };
    };
    AnimaImageGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/circlestone-labs/Anima/split_files/diffusion_models/anima-turbo-v1.2.safetensors",
         *       "sha256": "61399914175858db09b03f329a93193277a8e682077695b5ee006c12fb22be21",
         *       "url": "https://huggingface.co/circlestone-labs/Anima/resolve/main/split_files/diffusion_models/anima-turbo-v1.2.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/circlestone-labs/Anima/split_files/text_encoders/qwen_3_06b_base.safetensors",
         *       "sha256": "cd2a512003e2f9f3cd3c32a9c3573f820bb28c940f73c57b1ddaa983d9223eba",
         *       "url": "https://huggingface.co/circlestone-labs/Anima/resolve/main/split_files/text_encoders/qwen_3_06b_base.safetensors"
         *     }
         */
        llm?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/circlestone-labs/Anima/split_files/vae/qwen_image_vae.safetensors",
         *       "sha256": "a70580f0213e67967ee9c95f05bb400e8fb08307e017a924bf3441223e023d1f",
         *       "url": "https://huggingface.co/circlestone-labs/Anima/resolve/main/split_files/vae/qwen_image_vae.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        height: number;
        /** @default  */
        negativePrompt?: string;
        prompt: string;
        width: number;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "anima/image.generate";
      params: {
        /** @default 1 */
        cfgScale?: number;
        /** @description How much noise the sampler adds at each step. Only ddim_trailing, dpm++2s_a, er_sde, euler_a, euler_ge, res_2s, res_multistep and tcd use it, and er_sde adds either none at 0 or all of it. Omitted uses 1 for dpm++2s_a, er_sde and euler_a, and 0 for the others. */
        eta?: number;
        /**
         * @default euler
         * @enum {string}
         */
        sampler?:
          | "euler"
          | "euler_a"
          | "heun"
          | "dpm2"
          | "dpm++2s_a"
          | "dpm++2m"
          | "dpm++2mv2"
          | "ipndm"
          | "ipndm_v"
          | "lcm"
          | "ddim_trailing"
          | "tcd"
          | "res_multistep"
          | "res_2s"
          | "er_sde"
          | "euler_cfg_pp"
          | "euler_ge"
          | "lms";
        /**
         * @default simple
         * @enum {string}
         */
        scheduler?:
          | "discrete"
          | "karras"
          | "exponential"
          | "sgm_uniform"
          | "simple"
          | "smoothstep"
          | "kl_optimal"
          | "lcm"
          | "bong_tangent"
          | "ltx2"
          | "logit_normal"
          | "flux2"
          | "flux"
          | "beta"
          | "llada_image";
        /** Format: int64 */
        seed?: number;
        /** @description Omitted uses the model's. The flux, flux2, llada_image, logit_normal and ltx2 schedulers ignore it. */
        shift?: number;
        /** @default 10 */
        steps?: number;
      };
    };
    AnylineImageLineartRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/anyline-gguf/anyline-f32.gguf",
         *       "sha256": "08f637e7d2cb84b6e3f22f08e12b103626c6e3b967ec3330948fcd445532c969",
         *       "url": "https://huggingface.co/shiwano/anyline-gguf/resolve/main/anyline-f32.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        /** @description The lines are returned in grayscale, white on black. */
        images: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "anyline/image.lineart";
      params: {
        /**
         * @description The shorter edge of the output. The image is resized to it, up or down, keeping its aspect ratio; the longer edge must not exceed 16384 pixels.
         * @default 1280
         */
        inputSize?: number;
        /**
         * @description Fine lines fainter than this are removed. The bolder lines blended with them are not filtered.
         * @default 0
         */
        lowerBound?: number;
        /**
         * @description Fine lines of fewer connected pixels are removed.
         * @default 12
         */
        minSize?: number;
        /**
         * @description Fine lines stronger than this are removed.
         * @default 255
         */
        upperBound?: number;
      };
    };
    AudioOutput: {
      channels: number;
      /** @enum {string} */
      mediaType: "audio/wav" | "audio/ogg";
      name: string;
      path: string;
      sampleRate: number;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "audio";
    };
    BeatThisAudioBeatsRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/beat-this-gguf/beat_this-final0.gguf",
         *       "sha256": "9a910705036fde819f2a04bcac83650036870987a0ffbe4b3d8c808c10bcd3ad",
         *       "url": "https://huggingface.co/shiwano/beat-this-gguf/resolve/main/beat_this-final0.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default json
         * @enum {string}
         */
        beats?: "json";
      };
      inputs: {
        /** @description Music, mixed to mono and resampled to 22.05 kHz. */
        audios: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "beat_this/audio.beats";
      params: Record<string, unknown>;
    };
    Beats: {
      /** @description Each beat's time in seconds from the start of the audio, in order. */
      beats: number[];
      /** @description The beats that start a bar, in order. */
      downbeats: number[];
    };
    /** @description `Beats` as JSON. */
    BeatsOutput: {
      /** @enum {string} */
      mediaType: "application/json";
      name: string;
      path: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "beats";
    };
    Ben2ImageMatteRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/ben2-gguf/ben2-base-f16.gguf",
         *       "sha256": "61e7940d4a3ac9d1b8759c01ca41ce2f603de19a506ce88386b123be5e007308",
         *       "url": "https://huggingface.co/shiwano/ben2-gguf/resolve/main/ben2-base-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        images: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "ben2/image.matte";
      params: {
        /**
         * @description The edge of the square the image is resized to for the model.
         * @default 1024
         */
        inputSize?: number;
        /**
         * @description Recomputes the foreground colors of `image`.
         * @default false
         */
        refineForeground?: boolean;
      };
    };
    BirefnetImageMatteRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/birefnet-gguf/birefnet-f16.gguf",
         *       "sha256": "d5ee19528deae7f228cdf9af77be8f9bd61c1ed14598a72872e3ee5218e79d10",
         *       "url": "https://huggingface.co/shiwano/birefnet-gguf/resolve/main/birefnet-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        images: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "birefnet/image.matte";
      params: {
        /**
         * @description The edge of the square the image is resized to for the model.
         * @default 1024
         */
        inputSize?: number;
      };
    };
    BirefnetMattingImageMatteRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/birefnet-gguf/birefnet-matting-f16.gguf",
         *       "sha256": "f81e723bff2135335fd9ef61083c5c68c1b2f70f2a5ea9b856dba16d80c0817b",
         *       "url": "https://huggingface.co/shiwano/birefnet-gguf/resolve/main/birefnet-matting-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        images: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "birefnet:matting/image.matte";
      params: {
        /**
         * @description The edge of the square the image is resized to for the model.
         * @default 1024
         */
        inputSize?: number;
      };
    };
    Box: {
      x0: number;
      x1: number;
      y0: number;
      y1: number;
    };
    BsRoformerAudioSeparateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/audio.cpp-gguf/BS-RoFormer-ep368-GGUF/bs-roformer-ep368-q8_0.gguf",
         *       "sha256": "c3d3fc0ebf20a21f6dec38df66f919c892efed680dd006de367ec462611200bc",
         *       "url": "https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/main/BS-RoFormer-ep368-GGUF/bs-roformer-ep368-q8_0.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default wav
         * @enum {string}
         */
        audio?: "wav" | "ogg";
      };
      inputs: {
        /** @description Resampled to 44.1 kHz. */
        audios: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "bs_roformer/audio.separate";
      params: Record<string, unknown>;
    };
    CohereAsr2AudioTranscribeRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/audio.cpp-gguf/Cohere-Transcribe-2-GGUF/cohere-transcribe-2.0-q8_0.gguf",
         *       "sha256": "a06f3d11426cc7bc380d056bb97f6e66dc6d34a0a0bbbca5b0426612ca5c03c4",
         *       "url": "https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/main/Cohere-Transcribe-2-GGUF/cohere-transcribe-2.0-q8_0.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default json
         * @enum {string}
         */
        transcript?: "json";
      };
      inputs: {
        audios: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "cohere_asr2/audio.transcribe";
      params: {
        /**
         * @description Omitted detects the language.
         * @enum {string}
         */
        language?:
          | "ar"
          | "de"
          | "el"
          | "en"
          | "es"
          | "fr"
          | "it"
          | "ja"
          | "ko"
          | "nl"
          | "pl"
          | "pt"
          | "vi"
          | "zh";
        /**
         * @description Maximum tokens per audio chunk.
         * @default 512
         */
        maxTokens?: number;
        /**
         * @description 1 decodes greedily.
         * @default 1
         */
        numBeams?: number;
        /**
         * @description Times the transcript's spans; in ja and zh, a span is a tokenizer piece.
         * @default true
         */
        timestamps?: boolean;
        /**
         * @description clean removes spoken fillers and repetitions.
         * @default verbatim
         * @enum {string}
         */
        transcriptMode?: "verbatim" | "clean";
      };
    };
    /** @description Omit `file` to use the registered default. */
    Component: {
      /** @description Path relative to a `--model-dir`. */
      file?: string;
      /** @description Checked when the file is downloaded from `url`, and against `<file>.ggen.json` beside a local file when that exists. */
      sha256?: string;
      /**
       * Format: uri
       * @description HTTP or HTTPS source used when `file` is missing.
       */
      url?: string;
    };
    /** @description Omit `file` to use the registered default. */
    ComponentWithLoras: {
      /** @description Path relative to a `--model-dir`. */
      file?: string;
      /** @description LoRA adapters applied to this model in order, in place of the default ones. Without it, `file` has none. */
      loras?: components["schemas"]["Lora"][];
      /** @description Checked when the file is downloaded from `url`, and against `<file>.ggen.json` beside a local file when that exists. */
      sha256?: string;
      /**
       * Format: uri
       * @description HTTP or HTTPS source used when `file` is missing.
       */
      url?: string;
    };
    DepthAnything3ImageGeometryRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/depth-anything-gguf/depth-anything-3-base-f16.gguf",
         *       "sha256": "6aaaa3e7c0f59f0cec61d6b6d7b2c15bf845bcb2d9dbedd744fde5a20b8d54fd",
         *       "url": "https://huggingface.co/shiwano/depth-anything-gguf/resolve/main/depth-anything-3-base-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default f32
         * @enum {string}
         */
        raster?: "f32";
      };
      inputs: {
        images: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "depth_anything3/image.geometry";
      params: {
        /**
         * @description The long side the image is resized to for the model.
         * @default 504
         */
        inputSize?: number;
      };
    };
    Detection: {
      box: components["schemas"]["Box"];
      /** @description The name of the object's class, or the prompt that names it. */
      label: string;
      /** @description From 0 to 1. */
      score: number;
    };
    Detections: {
      /** @description The objects found, by descending score. */
      detections: components["schemas"]["Detection"][];
    };
    /** @description `Detections` as JSON. */
    DetectionsOutput: {
      /** @enum {string} */
      mediaType: "application/json";
      name: string;
      path: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "detections";
    };
    Dinov2ImageEmbedRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/dinov2-gguf/dinov2-small-f16.gguf",
         *       "sha256": "a133f8f6c4cc0633e6b6ba27ef1fa7ef1ca76bbadb667ab00e188263e5006629",
         *       "url": "https://huggingface.co/shiwano/dinov2-gguf/resolve/main/dinov2-small-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default json
         * @enum {string}
         */
        embedding?: "json";
      };
      inputs: {
        /** @description Only the central square, 7/8 of the shorter edge on each side, is embedded. */
        images: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "dinov2/image.embed";
      params: Record<string, unknown>;
    };
    Embedding: {
      /** @description Unit length: the dot product of two vectors is their cosine similarity. */
      vector: number[];
    };
    /** @description `Embedding` as JSON. */
    EmbeddingOutput: {
      /** @enum {string} */
      mediaType: "application/json";
      name: string;
      path: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "embedding";
    };
    Error: {
      error: components["schemas"]["ErrorDetail"];
    };
    /**
     * @description | code | HTTP | returned in |
     *     | --- | --- | --- |
     *     | `INPUT_INVALID` | 422 | response, job |
     *     | `UNSUPPORTED` | 422 | response |
     *     | `MODEL_UNAVAILABLE` | 422 | response, job |
     *     | `NOT_FOUND` | 404 | response |
     *     | `JOB_CONFLICT` | 409 | response |
     *     | `UNAUTHORIZED` | 401 | response |
     *     | `PAYLOAD_TOO_LARGE` | 413 | response |
     *     | `REQUEST_TIMEOUT` | 408 | response |
     *     | `OUT_OF_MEMORY` | — | job |
     *     | `CANCELLED` | — | job (only when the server stops) |
     *     | `VERSION_MISMATCH` | — | session (only with `--url`) |
     *     | `PROVIDER_FAILED` | — | session (only with `--runpod-gpu`), `ggen instances` |
     *     | `SERVER_STOPPING` | 503 | response |
     *     | `INTERNAL` | 500 | response, job |
     * @enum {string}
     */
    ErrorCode:
      | "INPUT_INVALID"
      | "UNSUPPORTED"
      | "MODEL_UNAVAILABLE"
      | "NOT_FOUND"
      | "JOB_CONFLICT"
      | "UNAUTHORIZED"
      | "PAYLOAD_TOO_LARGE"
      | "REQUEST_TIMEOUT"
      | "OUT_OF_MEMORY"
      | "CANCELLED"
      | "VERSION_MISMATCH"
      | "PROVIDER_FAILED"
      | "SERVER_STOPPING"
      | "INTERNAL";
    ErrorDetail: {
      code: components["schemas"]["ErrorCode"];
      /** @description Request field that caused the error, such as `params.steps`. */
      field?: string;
      message: string;
    };
    FetchModel: {
      components?: {
        [key: string]: components["schemas"]["ComponentWithLoras"];
      };
      /** @enum {string} */
      kind:
        | "ace_step/audio.generate"
        | "anima/image.generate"
        | "anyline/image.lineart"
        | "beat_this/audio.beats"
        | "ben2/image.matte"
        | "birefnet/image.matte"
        | "birefnet:matting/image.matte"
        | "bs_roformer/audio.separate"
        | "cohere_asr2/audio.transcribe"
        | "depth_anything3/image.geometry"
        | "dinov2/image.embed"
        | "fibo2/image.edit"
        | "fibo2/image.generate"
        | "fish_drama3/audio.speech"
        | "flux3/image.edit"
        | "flux3/image.generate"
        | "htdemucs/audio.separate"
        | "ideogram4/image.generate"
        | "irodori_tts/audio.speech"
        | "kandinsky_imagesr/image.upscale"
        | "krea2/image.generate"
        | "lama/image.inpaint"
        | "ltx2/video.generate"
        | "ltx2:base/video.generate"
        | "minimax_h3/video.generate"
        | "minimax_h3:base/video.generate"
        | "minimax_h3:ref2va/video.generate"
        | "minimax_h3:ref2va_base/video.generate"
        | "minimax_h3_image/image.edit"
        | "minimax_music3/audio.generate"
        | "moge2/image.geometry"
        | "moge3/image.geometry"
        | "moss_image/image.generate"
        | "moss_soundeffect/audio.generate"
        | "moss_transcribe_diarize/audio.transcribe"
        | "nafnet/image.enhance"
        | "nafnet:deblur/image.enhance"
        | "qwen3_asr/audio.transcribe"
        | "qwen3_tts/audio.speech"
        | "qwen3_tts:voicedesign/audio.speech"
        | "qwen_image2_1/image.edit"
        | "qwen_image2_1/image.generate"
        | "real_cugan/image.upscale"
        | "realesrgan/image.upscale"
        | "realesrgan:animevideov3/image.upscale"
        | "relay_vsr/video.upscale"
        | "rf_detr/image.detect"
        | "rf_detr/video.track"
        | "rife/video.interpolate"
        | "sam/image.segment"
        | "sam2_1/image.segment"
        | "sam2_1/video.segment"
        | "sam3/image.segment"
        | "sam3_1/image.segment"
        | "sam3_1/video.segment"
        | "seedvr2/video.upscale"
        | "sidon/audio.enhance"
        | "siglip2/image.embed"
        | "siglip2/text.embed"
        | "stable_audio/audio.generate"
        | "transnet2/video.shots"
        | "video_depth_anything/video.geometry"
        | "vitmatte/image.matte"
        | "voice_isolator/audio.enhance"
        | "voxcpm2/audio.speech"
        | "yue2/audio.generate"
        | "z_image/image.generate"
        | "zonos2/audio.speech"
        | "zonos3/audio.speech";
    };
    /** @description Downloads the components a kind loads, the defaults with any given in `model` in their place, without running the model. */
    FetchRequest: {
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "fetch";
      model: components["schemas"]["FetchModel"];
      /**
       * @description Computes the SHA-256 of each component with a `sha256` already in the model dirs instead of trusting its record.
       * @default false
       */
      verify?: boolean;
    };
    Fibo2ImageEditRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Fibo-2.0/diffusion_models/fibo2_dev_int8_convrot.safetensors",
         *       "sha256": "063dd397395809fd22234c6bd32932cfcb22619f4d2282bdbf1dc58c406fe325",
         *       "url": "https://huggingface.co/Comfy-Org/Fibo-2.0/resolve/main/diffusion_models/fibo2_dev_int8_convrot.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Fibo-2.0/text_encoders/qwen3vl_4b_bf16.safetensors",
         *       "sha256": "36f3ff447ef59201722e8f9ce6020c9819fdcfba6aa2608c4e09b1c0ce114e34",
         *       "url": "https://huggingface.co/Comfy-Org/Fibo-2.0/resolve/main/text_encoders/qwen3vl_4b_bf16.safetensors"
         *     }
         */
        llm?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Fibo-2.0/vae/flux2-vae.safetensors",
         *       "sha256": "868fe7b343cc8f3a19dbcfcafbc3d5f888802be3f89bd81b65b3621a066ce8f3",
         *       "url": "https://huggingface.co/Comfy-Org/Fibo-2.0/resolve/main/vae/flux2-vae.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        height: number;
        images: components["schemas"]["MediaRef"][];
        /** @default  */
        negativePrompt?: string;
        prompt: string;
        width: number;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "fibo2/image.edit";
      params: {
        /** @default 5 */
        cfgScale?: number;
        /** @description How much noise the sampler adds at each step. Only ddim_trailing, dpm++2s_a, er_sde, euler_a, euler_ge, res_2s, res_multistep and tcd use it, and er_sde adds either none at 0 or all of it. Omitted uses 1 for dpm++2s_a, er_sde and euler_a, and 0 for the others. */
        eta?: number;
        /**
         * @default euler
         * @enum {string}
         */
        sampler?:
          | "euler"
          | "euler_a"
          | "heun"
          | "dpm2"
          | "dpm++2s_a"
          | "dpm++2m"
          | "dpm++2mv2"
          | "ipndm"
          | "ipndm_v"
          | "lcm"
          | "ddim_trailing"
          | "tcd"
          | "res_multistep"
          | "res_2s"
          | "er_sde"
          | "euler_cfg_pp"
          | "euler_ge"
          | "lms";
        /**
         * @default simple
         * @enum {string}
         */
        scheduler?:
          | "discrete"
          | "karras"
          | "exponential"
          | "sgm_uniform"
          | "simple"
          | "smoothstep"
          | "kl_optimal"
          | "lcm"
          | "bong_tangent"
          | "ltx2"
          | "logit_normal"
          | "flux2"
          | "flux"
          | "beta"
          | "llada_image";
        /** Format: int64 */
        seed?: number;
        /** @description Omitted uses the model's. The flux, flux2, llada_image, logit_normal and ltx2 schedulers ignore it. */
        shift?: number;
        /** @default 50 */
        steps?: number;
      };
    };
    Fibo2ImageGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Fibo-2.0/diffusion_models/fibo2_dev_int8_convrot.safetensors",
         *       "sha256": "063dd397395809fd22234c6bd32932cfcb22619f4d2282bdbf1dc58c406fe325",
         *       "url": "https://huggingface.co/Comfy-Org/Fibo-2.0/resolve/main/diffusion_models/fibo2_dev_int8_convrot.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Fibo-2.0/text_encoders/qwen3vl_4b_bf16.safetensors",
         *       "sha256": "36f3ff447ef59201722e8f9ce6020c9819fdcfba6aa2608c4e09b1c0ce114e34",
         *       "url": "https://huggingface.co/Comfy-Org/Fibo-2.0/resolve/main/text_encoders/qwen3vl_4b_bf16.safetensors"
         *     }
         */
        llm?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Fibo-2.0/vae/flux2-vae.safetensors",
         *       "sha256": "868fe7b343cc8f3a19dbcfcafbc3d5f888802be3f89bd81b65b3621a066ce8f3",
         *       "url": "https://huggingface.co/Comfy-Org/Fibo-2.0/resolve/main/vae/flux2-vae.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        height: number;
        /** @default  */
        negativePrompt?: string;
        prompt: string;
        width: number;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "fibo2/image.generate";
      params: {
        /** @default 5 */
        cfgScale?: number;
        /** @description How much noise the sampler adds at each step. Only ddim_trailing, dpm++2s_a, er_sde, euler_a, euler_ge, res_2s, res_multistep and tcd use it, and er_sde adds either none at 0 or all of it. Omitted uses 1 for dpm++2s_a, er_sde and euler_a, and 0 for the others. */
        eta?: number;
        /**
         * @default euler
         * @enum {string}
         */
        sampler?:
          | "euler"
          | "euler_a"
          | "heun"
          | "dpm2"
          | "dpm++2s_a"
          | "dpm++2m"
          | "dpm++2mv2"
          | "ipndm"
          | "ipndm_v"
          | "lcm"
          | "ddim_trailing"
          | "tcd"
          | "res_multistep"
          | "res_2s"
          | "er_sde"
          | "euler_cfg_pp"
          | "euler_ge"
          | "lms";
        /**
         * @default simple
         * @enum {string}
         */
        scheduler?:
          | "discrete"
          | "karras"
          | "exponential"
          | "sgm_uniform"
          | "simple"
          | "smoothstep"
          | "kl_optimal"
          | "lcm"
          | "bong_tangent"
          | "ltx2"
          | "logit_normal"
          | "flux2"
          | "flux"
          | "beta"
          | "llada_image";
        /** Format: int64 */
        seed?: number;
        /** @description Omitted uses the model's. The flux, flux2, llada_image, logit_normal and ltx2 schedulers ignore it. */
        shift?: number;
        /** @default 50 */
        steps?: number;
      };
    };
    FishDrama3AudioSpeechRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/audio.cpp-gguf/Qwen3-ASR-1.7B-GGUF/qwen3-asr-1.7b-q8_0.gguf",
         *       "sha256": "3bc2462eca3a3a8f56abcd860d0943ffdc0546547dde55a9d08589607d6f3936",
         *       "url": "https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/main/Qwen3-ASR-1.7B-GGUF/qwen3-asr-1.7b-q8_0.gguf"
         *     }
         */
        asr?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Jmica/Drama-3-GGUF/drama-3-backbone-8bit-experts-Q2_K.gguf",
         *       "sha256": "5cb86588eff6404f4482830cfd3d69713f27115c02530a29f772535262fb7826",
         *       "url": "https://huggingface.co/Jmica/Drama-3-GGUF/resolve/main/drama-3-backbone-8bit-experts-Q2_K.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default wav
         * @enum {string}
         */
        audio?: "wav" | "ogg";
      };
      inputs: {
        /**
         * @description Earlier takes the speech continues, oldest first. Each `text` is the take's prompt.
         * @default []
         */
        previousTakes?: components["schemas"]["Take"][];
        /** @description `<|speaker:i|>` switches to the voice of `references[i]`; text before any tag is speaker 0. */
        prompt: string;
        /**
         * @description Voice samples, `references[i]` the voice of speaker i. One without `text` is transcribed.
         * @default []
         */
        references?: components["schemas"]["VoiceReference"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "fish_drama3/audio.speech";
      params: {
        /**
         * @description Maximum acoustic frames per text chunk; a chunk that reaches it fails the job. 0 sizes the limit from the prompt.
         * @default 0
         */
        maxFrames?: number;
        /** Format: int64 */
        seed?: number;
        /** @default true */
        shortenLongPauses?: boolean;
        /** @default 1 */
        temperature?: number;
        /** @default 4097 */
        topK?: number;
        /** @default 0.9 */
        topP?: number;
      };
    };
    Flux3ImageEditRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/black-forest-labs/flux-3-image-klein-comfy/diffusion_models/flux3-image-klein-int8-convrot.safetensors",
         *       "sha256": "847d8933548afd93df4af2cac2498e70891bf28d9dae06d695f536992e168fe2",
         *       "url": "https://huggingface.co/black-forest-labs/flux-3-image-klein-comfy/resolve/main/diffusion_models/flux3-image-klein-int8-convrot.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/black-forest-labs/flux-3-image-klein-comfy/text_encoders/qwen3vl_4b_int8_convrot.safetensors",
         *       "sha256": "32de113cbf8282b02cbff0794b637b9d6676da09314a1db5a30bcea9bf4ee01c",
         *       "url": "https://huggingface.co/black-forest-labs/flux-3-image-klein-comfy/resolve/main/text_encoders/qwen3vl_4b_int8_convrot.safetensors"
         *     }
         */
        llm?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/black-forest-labs/flux-3-image-klein-comfy/vae/flux2-vae.safetensors",
         *       "sha256": "868fe7b343cc8f3a19dbcfcafbc3d5f888802be3f89bd81b65b3621a066ce8f3",
         *       "url": "https://huggingface.co/black-forest-labs/flux-3-image-klein-comfy/resolve/main/vae/flux2-vae.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        height: number;
        images: components["schemas"]["MediaRef"][];
        prompt: string;
        width: number;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "flux3/image.edit";
      params: {
        /** @default 1 */
        cfgScale?: number;
        /** @description How much noise the sampler adds at each step. Only ddim_trailing, dpm++2s_a, er_sde, euler_a, euler_ge, res_2s, res_multistep and tcd use it, and er_sde adds either none at 0 or all of it. Omitted uses 1 for dpm++2s_a, er_sde and euler_a, and 0 for the others. */
        eta?: number;
        /**
         * @default euler
         * @enum {string}
         */
        sampler?:
          | "euler"
          | "euler_a"
          | "heun"
          | "dpm2"
          | "dpm++2s_a"
          | "dpm++2m"
          | "dpm++2mv2"
          | "ipndm"
          | "ipndm_v"
          | "lcm"
          | "ddim_trailing"
          | "tcd"
          | "res_multistep"
          | "res_2s"
          | "er_sde"
          | "euler_cfg_pp"
          | "euler_ge"
          | "lms";
        /**
         * @default simple
         * @enum {string}
         */
        scheduler?:
          | "discrete"
          | "karras"
          | "exponential"
          | "sgm_uniform"
          | "simple"
          | "smoothstep"
          | "kl_optimal"
          | "lcm"
          | "bong_tangent"
          | "ltx2"
          | "logit_normal"
          | "flux2"
          | "flux"
          | "beta"
          | "llada_image";
        /** Format: int64 */
        seed?: number;
        /** @description Omitted uses the model's. The flux, flux2, llada_image, logit_normal and ltx2 schedulers ignore it. */
        shift?: number;
        /** @default 16 */
        steps?: number;
      };
    };
    Flux3ImageGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/black-forest-labs/flux-3-image-klein-comfy/diffusion_models/flux3-image-klein-int8-convrot.safetensors",
         *       "sha256": "847d8933548afd93df4af2cac2498e70891bf28d9dae06d695f536992e168fe2",
         *       "url": "https://huggingface.co/black-forest-labs/flux-3-image-klein-comfy/resolve/main/diffusion_models/flux3-image-klein-int8-convrot.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/black-forest-labs/flux-3-image-klein-comfy/text_encoders/qwen3vl_4b_int8_convrot.safetensors",
         *       "sha256": "32de113cbf8282b02cbff0794b637b9d6676da09314a1db5a30bcea9bf4ee01c",
         *       "url": "https://huggingface.co/black-forest-labs/flux-3-image-klein-comfy/resolve/main/text_encoders/qwen3vl_4b_int8_convrot.safetensors"
         *     }
         */
        llm?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/black-forest-labs/flux-3-image-klein-comfy/vae/flux2-vae.safetensors",
         *       "sha256": "868fe7b343cc8f3a19dbcfcafbc3d5f888802be3f89bd81b65b3621a066ce8f3",
         *       "url": "https://huggingface.co/black-forest-labs/flux-3-image-klein-comfy/resolve/main/vae/flux2-vae.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        height: number;
        prompt: string;
        width: number;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "flux3/image.generate";
      params: {
        /** @default 1 */
        cfgScale?: number;
        /** @description How much noise the sampler adds at each step. Only ddim_trailing, dpm++2s_a, er_sde, euler_a, euler_ge, res_2s, res_multistep and tcd use it, and er_sde adds either none at 0 or all of it. Omitted uses 1 for dpm++2s_a, er_sde and euler_a, and 0 for the others. */
        eta?: number;
        /**
         * @default euler
         * @enum {string}
         */
        sampler?:
          | "euler"
          | "euler_a"
          | "heun"
          | "dpm2"
          | "dpm++2s_a"
          | "dpm++2m"
          | "dpm++2mv2"
          | "ipndm"
          | "ipndm_v"
          | "lcm"
          | "ddim_trailing"
          | "tcd"
          | "res_multistep"
          | "res_2s"
          | "er_sde"
          | "euler_cfg_pp"
          | "euler_ge"
          | "lms";
        /**
         * @default simple
         * @enum {string}
         */
        scheduler?:
          | "discrete"
          | "karras"
          | "exponential"
          | "sgm_uniform"
          | "simple"
          | "smoothstep"
          | "kl_optimal"
          | "lcm"
          | "bong_tangent"
          | "ltx2"
          | "logit_normal"
          | "flux2"
          | "flux"
          | "beta"
          | "llada_image";
        /** Format: int64 */
        seed?: number;
        /** @description Omitted uses the model's. The flux, flux2, llada_image, logit_normal and ltx2 schedulers ignore it. */
        shift?: number;
        /** @default 16 */
        steps?: number;
      };
    };
    GuideMedia: {
      /** @description Must be less than the frame count: `params.length` rounded up to 5 + 17n. */
      frame: number;
      /** @description As in `MediaRef`. */
      path?: string;
      upload?: components["schemas"]["UploadId"];
    } & (unknown | unknown);
    Health: {
      /** @enum {string} */
      backend: "cuda" | "rocm" | "vulkan" | "metal" | "cpu";
      /** @description `index` of the device in `devices` that runs jobs. */
      device: number;
      devices: components["schemas"]["HealthDevice"][];
      loaded: null | components["schemas"]["LoadedSession"];
      /** @enum {string} */
      status: "ready";
      version: string;
    };
    HealthDevice: {
      index: number;
      /**
       * Format: int64
       * @description Bytes.
       */
      memoryFree: number;
      /**
       * Format: int64
       * @description Bytes.
       */
      memoryTotal: number;
      name: string;
    };
    HtdemucsAudioSeparateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/audio.cpp-gguf/HTDemucs-GGUF/htdemucs-q8_0.gguf",
         *       "sha256": "b0f532ac6e5f373aeb11fa0df73253251e133832d9c8b9942dc58f50bc5b4388",
         *       "url": "https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/main/HTDemucs-GGUF/htdemucs-q8_0.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default wav
         * @enum {string}
         */
        audio?: "wav" | "ogg";
      };
      inputs: {
        /** @description Resampled to 44.1 kHz. */
        audios: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "htdemucs/audio.separate";
      params: Record<string, unknown>;
    };
    Ideogram4ImageGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Ideogram-4/diffusion_models/ideogram4_int8_convrot.safetensors",
         *       "sha256": "a9164002943463b4c7b2abd88c82a488c088acc35762651e4d8604d6ce4a163d",
         *       "url": "https://huggingface.co/Comfy-Org/Ideogram-4/resolve/main/diffusion_models/ideogram4_int8_convrot.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Ideogram-4/text_encoders/qwen3vl_8b_fp8_scaled.safetensors",
         *       "sha256": "4ba424cf62e51392e4d1a39933e803706f4e823c1065f36aaf149c6453f66bcd",
         *       "url": "https://huggingface.co/Comfy-Org/Ideogram-4/resolve/main/text_encoders/qwen3vl_8b_fp8_scaled.safetensors"
         *     }
         */
        llm?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Ideogram-4/diffusion_models/ideogram4_unconditional_int8_convrot.safetensors",
         *       "sha256": "cd03ed94f244c9cb705e7d30ca0f40b5f5b004bb20674117adff88d16416c23d",
         *       "url": "https://huggingface.co/Comfy-Org/Ideogram-4/resolve/main/diffusion_models/ideogram4_unconditional_int8_convrot.safetensors"
         *     }
         */
        uncondDiffusionModel?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Ideogram-4/vae/flux2-vae.safetensors",
         *       "sha256": "868fe7b343cc8f3a19dbcfcafbc3d5f888802be3f89bd81b65b3621a066ce8f3",
         *       "url": "https://huggingface.co/Comfy-Org/Ideogram-4/resolve/main/vae/flux2-vae.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        height: number;
        /** @description JSON caption object with `compositional_deconstruction`, as in Ideogram 4's `docs/prompting.md`. */
        prompt: string;
        width: number;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "ideogram4/image.generate";
      params: {
        /** @default 7 */
        cfgScale?: number;
        /** @description How much noise the sampler adds at each step. Only ddim_trailing, dpm++2s_a, er_sde, euler_a, euler_ge, res_2s, res_multistep and tcd use it, and er_sde adds either none at 0 or all of it. Omitted uses 1 for dpm++2s_a, er_sde and euler_a, and 0 for the others. */
        eta?: number;
        /**
         * @default euler
         * @enum {string}
         */
        sampler?:
          | "euler"
          | "euler_a"
          | "heun"
          | "dpm2"
          | "dpm++2s_a"
          | "dpm++2m"
          | "dpm++2mv2"
          | "ipndm"
          | "ipndm_v"
          | "lcm"
          | "ddim_trailing"
          | "tcd"
          | "res_multistep"
          | "res_2s"
          | "er_sde"
          | "euler_cfg_pp"
          | "euler_ge"
          | "lms";
        /**
         * @default logit_normal
         * @enum {string}
         */
        scheduler?:
          | "discrete"
          | "karras"
          | "exponential"
          | "sgm_uniform"
          | "simple"
          | "smoothstep"
          | "kl_optimal"
          | "lcm"
          | "bong_tangent"
          | "ltx2"
          | "logit_normal"
          | "flux2"
          | "flux"
          | "beta"
          | "llada_image";
        /** Format: int64 */
        seed?: number;
        /** @description Omitted uses the model's. The flux, flux2, llada_image, logit_normal and ltx2 schedulers ignore it. */
        shift?: number;
        /** @default 20 */
        steps?: number;
      };
    };
    ImageOutput: {
      height: number;
      /** @enum {string} */
      mediaType: "image/png";
      name: string;
      path: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "image";
      width: number;
    };
    ImagesOutput: {
      count: number;
      /** @description Present for all frames of a video. */
      fps?: number;
      /** @description Shared by all items. */
      height: number;
      items: {
        sha256: string;
        /** Format: int64 */
        size: number;
      }[];
      /** @enum {string} */
      mediaType: "image/png";
      name: string;
      /** @description Append `/{index}` to fetch an item. */
      path: string;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "images";
      /** @description Shared by all items. */
      width: number;
    };
    Intrinsics: {
      /** @description The 3×3 camera matrix in pixels, row by row, with the center of the top-left pixel at (0.5, 0.5). */
      matrix: number[][];
    };
    /** @description `Intrinsics` as JSON. */
    IntrinsicsOutput: {
      /** @enum {string} */
      mediaType: "application/json";
      name: string;
      path: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "intrinsics";
    };
    IrodoriTtsAudioSpeechRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/audio.cpp-gguf/Irodori-TTS-v4-Small-GGUF/irodori-tts-v4-small-q8_0.gguf",
         *       "sha256": "9be716e8ab66c887417acf446d198e5dc53f1669bb90136a410706232f1a0d38",
         *       "url": "https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/main/Irodori-TTS-v4-Small-GGUF/irodori-tts-v4-small-q8_0.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default wav
         * @enum {string}
         */
        audio?: "wav" | "ogg";
      };
      inputs: {
        /** @description Natural-language description of the voice. */
        instruct?: string;
        prompt: string;
        /**
         * @description The voice, without `text`.
         * @default []
         */
        references?: components["schemas"]["VoiceReference"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "irodori_tts/audio.speech";
      params: {
        /**
         * @description Guidance of inputs.instruct.
         * @default 3
         */
        captionCfgScale?: number;
        /** @default 1 */
        cfgMaxT?: number;
        /**
         * @description Guidance applies from this timestep up to cfgMaxT; sampling goes from 1 to 0. MeanFlow weights ignore it.
         * @default 0.5
         */
        cfgMinT?: number;
        /**
         * @description joint guides by every condition at once, so the scales above 0 of the given conditions must be equal. MeanFlow weights ignore it.
         * @default independent
         * @enum {string}
         */
        cfgMode?: "independent" | "joint" | "alternating";
        /** @description Seconds of speech per text chunk. Omitted predicts it from the text. */
        duration?: number;
        /**
         * @description Multiplies the predicted duration.
         * @default 1
         */
        durationScale?: number;
        /**
         * @description MeanFlow weights ignore it.
         * @default linear
         * @enum {string}
         */
        scheduler?: "linear" | "sway";
        /** Format: int64 */
        seed?: number;
        /** @default 5 */
        speakerCfgScale?: number;
        /** @description Omitted uses the checkpoint default. */
        steps?: number;
        /**
         * @description Used by the sway scheduler.
         * @default -1
         */
        swayCoefficient?: number;
        /** @default 3 */
        textCfgScale?: number;
      };
    };
    Job: {
      /** @description Model configuration, matching `Health.loaded.configId`. */
      configId: string;
      /** Format: date-time */
      createdAt: string;
      error: null | components["schemas"]["JobError"];
      /**
       * Format: date-time
       * @description When a finished job and its outputs are deleted.
       */
      expiresAt: string | null;
      /** Format: date-time */
      finishedAt: string | null;
      /** @description Progress of the current status, from 0 to 1; null while unknown. Never decreases until the status changes. */
      fraction: number | null;
      id: string;
      kind: string;
      /**
       * Format: int64
       * @description Number of log records.
       */
      logCount: number;
      outputs: components["schemas"]["JobOutput"][];
      queuePosition: number | null;
      /** @description The validated request with defaults filled in. */
      request: components["schemas"]["JobRequest"];
      /**
       * Format: int64
       * @description Increments on every change.
       */
      revision: number;
      /** Format: date-time */
      startedAt: string | null;
      status: components["schemas"]["JobStatus"];
    };
    JobError: {
      code: components["schemas"]["ErrorCode"];
      /** @description Request field that caused the error, such as `formats.frame`. */
      field?: string;
      message: string;
    };
    JobLog: {
      /**
       * Format: int64
       * @description Offset for the next read.
       */
      nextOffset: number;
      records: components["schemas"]["LogRecord"][];
    };
    JobOutput:
      | components["schemas"]["ImageOutput"]
      | components["schemas"]["AudioOutput"]
      | components["schemas"]["ImagesOutput"]
      | components["schemas"]["VideoOutput"]
      | components["schemas"]["TranscriptOutput"]
      | components["schemas"]["BeatsOutput"]
      | components["schemas"]["RasterOutput"]
      | components["schemas"]["IntrinsicsOutput"]
      | components["schemas"]["EmbeddingOutput"]
      | components["schemas"]["DetectionsOutput"]
      | components["schemas"]["ShotsOutput"]
      | components["schemas"]["TracksOutput"];
    JobRequest:
      | components["schemas"]["Krea2ImageGenerateRequest"]
      | components["schemas"]["MinimaxH3VideoGenerateRequest"]
      | components["schemas"]["MinimaxH3BaseVideoGenerateRequest"]
      | components["schemas"]["MinimaxH3Ref2vaVideoGenerateRequest"]
      | components["schemas"]["MinimaxH3Ref2vaBaseVideoGenerateRequest"]
      | components["schemas"]["MinimaxH3ImageImageEditRequest"]
      | components["schemas"]["QwenImage21ImageGenerateRequest"]
      | components["schemas"]["QwenImage21ImageEditRequest"]
      | components["schemas"]["MossImageImageGenerateRequest"]
      | components["schemas"]["Flux3ImageGenerateRequest"]
      | components["schemas"]["Flux3ImageEditRequest"]
      | components["schemas"]["ZImageImageGenerateRequest"]
      | components["schemas"]["Ideogram4ImageGenerateRequest"]
      | components["schemas"]["Fibo2ImageGenerateRequest"]
      | components["schemas"]["Fibo2ImageEditRequest"]
      | components["schemas"]["AnimaImageGenerateRequest"]
      | components["schemas"]["Ltx2VideoGenerateRequest"]
      | components["schemas"]["Ltx2BaseVideoGenerateRequest"]
      | components["schemas"]["Seedvr2VideoUpscaleRequest"]
      | components["schemas"]["RelayVsrVideoUpscaleRequest"]
      | components["schemas"]["RifeVideoInterpolateRequest"]
      | components["schemas"]["VideoDepthAnythingVideoGeometryRequest"]
      | components["schemas"]["Transnet2VideoShotsRequest"]
      | components["schemas"]["KandinskyImagesrImageUpscaleRequest"]
      | components["schemas"]["Moge3ImageGeometryRequest"]
      | components["schemas"]["Moge2ImageGeometryRequest"]
      | components["schemas"]["DepthAnything3ImageGeometryRequest"]
      | components["schemas"]["Ben2ImageMatteRequest"]
      | components["schemas"]["BirefnetImageMatteRequest"]
      | components["schemas"]["BirefnetMattingImageMatteRequest"]
      | components["schemas"]["VitmatteImageMatteRequest"]
      | components["schemas"]["Sam21ImageSegmentRequest"]
      | components["schemas"]["Sam21VideoSegmentRequest"]
      | components["schemas"]["SamImageSegmentRequest"]
      | components["schemas"]["Sam3ImageSegmentRequest"]
      | components["schemas"]["Sam31ImageSegmentRequest"]
      | components["schemas"]["Sam31VideoSegmentRequest"]
      | components["schemas"]["RfDetrImageDetectRequest"]
      | components["schemas"]["RfDetrVideoTrackRequest"]
      | components["schemas"]["AnylineImageLineartRequest"]
      | components["schemas"]["LamaImageInpaintRequest"]
      | components["schemas"]["RealesrganImageUpscaleRequest"]
      | components["schemas"]["RealesrganAnimevideov3ImageUpscaleRequest"]
      | components["schemas"]["RealCuganImageUpscaleRequest"]
      | components["schemas"]["NafnetImageEnhanceRequest"]
      | components["schemas"]["NafnetDeblurImageEnhanceRequest"]
      | components["schemas"]["Siglip2ImageEmbedRequest"]
      | components["schemas"]["Siglip2TextEmbedRequest"]
      | components["schemas"]["Dinov2ImageEmbedRequest"]
      | components["schemas"]["StableAudioAudioGenerateRequest"]
      | components["schemas"]["Zonos2AudioSpeechRequest"]
      | components["schemas"]["FishDrama3AudioSpeechRequest"]
      | components["schemas"]["Qwen3TtsAudioSpeechRequest"]
      | components["schemas"]["Qwen3TtsVoicedesignAudioSpeechRequest"]
      | components["schemas"]["Zonos3AudioSpeechRequest"]
      | components["schemas"]["Voxcpm2AudioSpeechRequest"]
      | components["schemas"]["IrodoriTtsAudioSpeechRequest"]
      | components["schemas"]["AceStepAudioGenerateRequest"]
      | components["schemas"]["Yue2AudioGenerateRequest"]
      | components["schemas"]["MinimaxMusic3AudioGenerateRequest"]
      | components["schemas"]["MossSoundeffectAudioGenerateRequest"]
      | components["schemas"]["Qwen3AsrAudioTranscribeRequest"]
      | components["schemas"]["CohereAsr2AudioTranscribeRequest"]
      | components["schemas"]["MossTranscribeDiarizeAudioTranscribeRequest"]
      | components["schemas"]["BsRoformerAudioSeparateRequest"]
      | components["schemas"]["HtdemucsAudioSeparateRequest"]
      | components["schemas"]["VoiceIsolatorAudioEnhanceRequest"]
      | components["schemas"]["SidonAudioEnhanceRequest"]
      | components["schemas"]["BeatThisAudioBeatsRequest"]
      | components["schemas"]["FetchRequest"];
    /** @enum {string} */
    JobStatus:
      | "downloading"
      | "queued"
      | "loading"
      | "running"
      | "succeeded"
      | "failed"
      | "cancelled";
    JobSummary: {
      /** Format: date-time */
      createdAt: string;
      /** Format: date-time */
      finishedAt: string | null;
      id: string;
      kind: string;
      status: components["schemas"]["JobStatus"];
    };
    KandinskyImagesrImageUpscaleRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/kandinskylab/Kandinsky-ImageSR-2.0/transformer/diffusion_pytorch_model.safetensors",
         *       "sha256": "ec04f8d456b197bb0281d0ea7bb263f096d4ba3899233fa5c2ff8aceea8796af",
         *       "url": "https://huggingface.co/kandinskylab/Kandinsky-ImageSR-2.0/resolve/main/transformer/diffusion_pytorch_model.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/kandinskylab/Kandinsky-ImageSR-2.0/vae/diffusion_pytorch_model.safetensors",
         *       "sha256": "f5b59a26851551b67ae1fe58d32e76486e1e812def4696a4bea97f16604d40a3",
         *       "url": "https://huggingface.co/kandinskylab/Kandinsky-ImageSR-2.0/resolve/main/vae/diffusion_pytorch_model.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        images: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "kandinsky_imagesr/image.upscale";
      params: {
        /** @default 2 */
        scale?: number;
      };
    };
    Krea2ImageGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Krea-2/diffusion_models/krea2_turbo_int8_convrot.safetensors",
         *       "sha256": "8e4eeda70dd5037ab1ba2bef6b417f9f901e26093117cf397f741fc1fdaaf3f1",
         *       "url": "https://huggingface.co/Comfy-Org/Krea-2/resolve/main/diffusion_models/krea2_turbo_int8_convrot.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Krea-2/text_encoders/qwen3vl_4b_fp8_scaled.safetensors",
         *       "sha256": "54bd5144df0bbc25dd6ccadfcb826b521445a1b06ae5a42570bdd2974ca87094",
         *       "url": "https://huggingface.co/Comfy-Org/Krea-2/resolve/main/text_encoders/qwen3vl_4b_fp8_scaled.safetensors"
         *     }
         */
        llm?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Krea-2/vae/qwen_image_vae.safetensors",
         *       "sha256": "a70580f0213e67967ee9c95f05bb400e8fb08307e017a924bf3441223e023d1f",
         *       "url": "https://huggingface.co/Comfy-Org/Krea-2/resolve/main/vae/qwen_image_vae.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        height: number;
        prompt: string;
        width: number;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "krea2/image.generate";
      params: {
        /** @default 1 */
        cfgScale?: number;
        /** @description How much noise the sampler adds at each step. Only ddim_trailing, dpm++2s_a, er_sde, euler_a, euler_ge, res_2s, res_multistep and tcd use it, and er_sde adds either none at 0 or all of it. Omitted uses 1 for dpm++2s_a, er_sde and euler_a, and 0 for the others. */
        eta?: number;
        /**
         * @default euler
         * @enum {string}
         */
        sampler?:
          | "euler"
          | "euler_a"
          | "heun"
          | "dpm2"
          | "dpm++2s_a"
          | "dpm++2m"
          | "dpm++2mv2"
          | "ipndm"
          | "ipndm_v"
          | "lcm"
          | "ddim_trailing"
          | "tcd"
          | "res_multistep"
          | "res_2s"
          | "er_sde"
          | "euler_cfg_pp"
          | "euler_ge"
          | "lms";
        /**
         * @default simple
         * @enum {string}
         */
        scheduler?:
          | "discrete"
          | "karras"
          | "exponential"
          | "sgm_uniform"
          | "simple"
          | "smoothstep"
          | "kl_optimal"
          | "lcm"
          | "bong_tangent"
          | "ltx2"
          | "logit_normal"
          | "flux2"
          | "flux"
          | "beta"
          | "llada_image";
        /** Format: int64 */
        seed?: number;
        /** @description Omitted uses the model's. The flux, flux2, llada_image, logit_normal and ltx2 schedulers ignore it. */
        shift?: number;
        /** @default 8 */
        steps?: number;
      };
    };
    LamaImageInpaintRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/lama-gguf/big-lama-f16.gguf",
         *       "sha256": "52fbc1201446541f205635121d3355232e4a54cf5aabeb23d8fe388bc8f9f2a1",
         *       "url": "https://huggingface.co/shiwano/lama-gguf/resolve/main/big-lama-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        images: components["schemas"]["MediaRef"][];
        /** @description The pixels to fill, nonzero in any color channel, at the size of `images`. */
        masks: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "lama/image.inpaint";
      params: {
        /**
         * @description Processes only the bounding box of the masked pixels, extended by this many pixels on each side. 0 processes the whole image. The processed area is scaled down to at most 512 pixels on its longer edge.
         * @default 0
         */
        cropPadding?: number;
      };
    };
    LoadedSession: {
      configId: string;
      family: string;
      variant?: string;
    };
    /** @description One line of a job log. */
    LogRecord: {
      /** @enum {string} */
      level: "debug" | "info" | "warn" | "error";
      message: string;
    };
    Lora: {
      /** @description Path relative to a `--model-dir`. */
      file: string;
      /** @description Checked when the file is downloaded from `url`, and against `<file>.ggen.json` beside a local file when that exists. */
      sha256?: string;
      /**
       * @description Multiplier applied to the adapter weights.
       * @default 1
       */
      strength?: number;
      /**
       * Format: uri
       * @description HTTP or HTTPS source used when `file` is missing.
       */
      url?: string;
    };
    Ltx2BaseVideoGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Lightricks/LTX-2.5/vae/ltx-2.5-audio-vae-bf16.safetensors",
         *       "sha256": "c52733d37f6a7fb7949c3dc0fb468c6cb2169e4d836983a73babb9f0d54837a5",
         *       "url": "https://huggingface.co/Lightricks/LTX-2.5/resolve/main/vae/ltx-2.5-audio-vae-bf16.safetensors"
         *     }
         */
        audioVae?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Lightricks/LTX-2.5/diffusion_models/ltx-2.5-22b-dev-transformer-comfy-int8-convrot.safetensors",
         *       "sha256": "2edbdb4465cd6c3b532cd67a31ddb38a63e97dcad20be3729675e2a4e8caf92b",
         *       "url": "https://huggingface.co/Lightricks/LTX-2.5/resolve/main/diffusion_models/ltx-2.5-22b-dev-transformer-comfy-int8-convrot.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["ComponentWithLoras"];
        embeddingsConnectors?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Lightricks/LTX-2.5/text_encoders/gemma4-12b-with-proj-ltx-2.5-comfy-int8-convrot.safetensors",
         *       "sha256": "6ce688a0aa98a5fa36a9f1e6c3f42152a498cc2b53ee8c15674c64244f91487f",
         *       "url": "https://huggingface.co/Lightricks/LTX-2.5/resolve/main/text_encoders/gemma4-12b-with-proj-ltx-2.5-comfy-int8-convrot.safetensors"
         *     }
         */
        llm?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Lightricks/LTX-2.5/vae/ltx-2.5-video-vae-conv-bf16.safetensors",
         *       "sha256": "685b06ee3d9b2039647698fc4ea33175112462fc374e2777312c907897dfce8d",
         *       "url": "https://huggingface.co/Lightricks/LTX-2.5/resolve/main/vae/ltx-2.5-video-vae-conv-bf16.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats: the key of one output, the first by default. */
      formats?:
        | {
            /** @description The 0-based frames to also return, as PNG and in this order. A negative one counts from the end: -1 is the last. */
            frames?: number[];
            /**
             * @default webm
             * @enum {string}
             */
            video?: "webm";
          }
        | {
            /**
             * @default png
             * @enum {string}
             */
            images: "png";
          }
        | {
            /** @description The 0-based frame to return. A negative one counts from the end: -1 is the last. */
            frame: number;
            /**
             * @default png
             * @enum {string}
             */
            image: "png";
          }
        | {
            /**
             * @default wav
             * @enum {string}
             */
            audio: "wav" | "ogg";
          };
      inputs: {
        height: number;
        /**
         * @description The first frame, then optionally the last frame.
         * @default []
         */
        images?: components["schemas"]["MediaRef"][];
        /** @default  */
        negativePrompt?: string;
        prompt: string;
        width: number;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "ltx2:base/video.generate";
      params: {
        /** @default 3 */
        cfgScale?: number;
        /** @description Seconds; cannot be combined with length. Gives duration × fps frames, rounded to the nearest whole number, then up to 8n + 1. Omitted uses length. */
        duration?: number;
        /** @description How much noise the sampler adds at each step. Only ddim_trailing, dpm++2s_a, er_sde, euler_a, euler_ge, res_2s, res_multistep and tcd use it, and er_sde adds either none at 0 or all of it. Omitted uses 1 for dpm++2s_a, er_sde and euler_a, and 0 for the others. */
        eta?: number;
        /** @default 24 */
        fps?: number;
        /**
         * @description How closely the output keeps the frames in inputs.images.
         * @default 0.75
         */
        imageStrength?: number;
        /**
         * @description Frame count. Must be 8n + 1.
         * @default 121
         */
        length?: number;
        /**
         * @default euler
         * @enum {string}
         */
        sampler?:
          | "euler"
          | "euler_a"
          | "heun"
          | "dpm2"
          | "dpm++2s_a"
          | "dpm++2m"
          | "dpm++2mv2"
          | "ipndm"
          | "ipndm_v"
          | "lcm"
          | "ddim_trailing"
          | "tcd"
          | "res_multistep"
          | "res_2s"
          | "er_sde"
          | "euler_cfg_pp"
          | "euler_ge"
          | "lms";
        /**
         * @default ltx2
         * @enum {string}
         */
        scheduler?:
          | "discrete"
          | "karras"
          | "exponential"
          | "sgm_uniform"
          | "simple"
          | "smoothstep"
          | "kl_optimal"
          | "lcm"
          | "bong_tangent"
          | "ltx2"
          | "logit_normal"
          | "flux2"
          | "flux"
          | "beta"
          | "llada_image";
        /** Format: int64 */
        seed?: number;
        /** @description Omitted uses the model's. The flux, flux2, llada_image, logit_normal and ltx2 schedulers ignore it. */
        shift?: number;
        /** @default 20 */
        steps?: number;
      };
    };
    Ltx2VideoGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Lightricks/LTX-2.5/vae/ltx-2.5-audio-vae-bf16.safetensors",
         *       "sha256": "c52733d37f6a7fb7949c3dc0fb468c6cb2169e4d836983a73babb9f0d54837a5",
         *       "url": "https://huggingface.co/Lightricks/LTX-2.5/resolve/main/vae/ltx-2.5-audio-vae-bf16.safetensors"
         *     }
         */
        audioVae?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Lightricks/LTX-2.5/diffusion_models/ltx-2.5-22b-distilled-transformer-comfy-int8-convrot.safetensors",
         *       "sha256": "c4279eeff115cbeaca494bd2183e7d768c38fe85a184dc6afbb7159157c44334",
         *       "url": "https://huggingface.co/Lightricks/LTX-2.5/resolve/main/diffusion_models/ltx-2.5-22b-distilled-transformer-comfy-int8-convrot.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["ComponentWithLoras"];
        embeddingsConnectors?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Lightricks/LTX-2.5/text_encoders/gemma4-12b-with-proj-ltx-2.5-comfy-int8-convrot.safetensors",
         *       "sha256": "6ce688a0aa98a5fa36a9f1e6c3f42152a498cc2b53ee8c15674c64244f91487f",
         *       "url": "https://huggingface.co/Lightricks/LTX-2.5/resolve/main/text_encoders/gemma4-12b-with-proj-ltx-2.5-comfy-int8-convrot.safetensors"
         *     }
         */
        llm?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Lightricks/LTX-2.5/vae/ltx-2.5-video-vae-conv-bf16.safetensors",
         *       "sha256": "685b06ee3d9b2039647698fc4ea33175112462fc374e2777312c907897dfce8d",
         *       "url": "https://huggingface.co/Lightricks/LTX-2.5/resolve/main/vae/ltx-2.5-video-vae-conv-bf16.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats: the key of one output, the first by default. */
      formats?:
        | {
            /** @description The 0-based frames to also return, as PNG and in this order. A negative one counts from the end: -1 is the last. */
            frames?: number[];
            /**
             * @default webm
             * @enum {string}
             */
            video?: "webm";
          }
        | {
            /**
             * @default png
             * @enum {string}
             */
            images: "png";
          }
        | {
            /** @description The 0-based frame to return. A negative one counts from the end: -1 is the last. */
            frame: number;
            /**
             * @default png
             * @enum {string}
             */
            image: "png";
          }
        | {
            /**
             * @default wav
             * @enum {string}
             */
            audio: "wav" | "ogg";
          };
      inputs: {
        height: number;
        /**
         * @description The first frame, then optionally the last frame.
         * @default []
         */
        images?: components["schemas"]["MediaRef"][];
        /** @default  */
        negativePrompt?: string;
        prompt: string;
        width: number;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "ltx2/video.generate";
      params: {
        /** @default 1 */
        cfgScale?: number;
        /** @description Seconds; cannot be combined with length. Gives duration × fps frames, rounded to the nearest whole number, then up to 8n + 1. Omitted uses length. */
        duration?: number;
        /** @description How much noise the sampler adds at each step. Only ddim_trailing, dpm++2s_a, er_sde, euler_a, euler_ge, res_2s, res_multistep and tcd use it, and er_sde adds either none at 0 or all of it. Omitted uses 1 for dpm++2s_a, er_sde and euler_a, and 0 for the others. */
        eta?: number;
        /** @default 24 */
        fps?: number;
        /**
         * @description How closely the output keeps the frames in inputs.images.
         * @default 0.75
         */
        imageStrength?: number;
        /**
         * @description Frame count. Must be 8n + 1.
         * @default 121
         */
        length?: number;
        /**
         * @default euler
         * @enum {string}
         */
        sampler?:
          | "euler"
          | "euler_a"
          | "heun"
          | "dpm2"
          | "dpm++2s_a"
          | "dpm++2m"
          | "dpm++2mv2"
          | "ipndm"
          | "ipndm_v"
          | "lcm"
          | "ddim_trailing"
          | "tcd"
          | "res_multistep"
          | "res_2s"
          | "er_sde"
          | "euler_cfg_pp"
          | "euler_ge"
          | "lms";
        /**
         * @default ltx2
         * @enum {string}
         */
        scheduler?: "ltx2";
        /** Format: int64 */
        seed?: number;
        /** @default 8 */
        steps?: number;
      };
    };
    MediaRef:
      | {
          upload: components["schemas"]["UploadId"];
        }
      | {
          /** @description File read by `ggen session` at submission. Relative to the session's current directory. Rejected over HTTP. */
          path: string;
        };
    MinimaxH3BaseVideoGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/MiniMax-H3/vae/minimax_h3_audio_vae_fp32.safetensors",
         *       "sha256": "8e505d95dd1561d47abd43d4238fd40d9bb1ae9e147ed0a4cba778d76ae4db48",
         *       "url": "https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_audio_vae_fp32.safetensors"
         *     }
         */
        audioVae?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/MiniMax-H3/diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors",
         *       "sha256": "e889202c41dafb67b10d67b97f0d8541508036a6090af23425a5c2615d03c47a",
         *       "url": "https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/leejet/MiniMax-H3-GGUF/qwen3vl_32b_minimax_h3-Q4_K_M.gguf",
         *       "sha256": "11e6efe70a57ce7f4838c47bdbd1a1c4b8ce10e2b7747f1b065990b70f4b05fc",
         *       "url": "https://huggingface.co/leejet/MiniMax-H3-GGUF/resolve/main/qwen3vl_32b_minimax_h3-Q4_K_M.gguf"
         *     }
         */
        llm?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/MiniMax-H3/vae/minimax_h3_video_vae_int8_convrot.safetensors",
         *       "sha256": "52a2c8c73583c86e4f41cdcce3a6ad0ea562987bc0bf3d60a0cef5f5c8e60c0e",
         *       "url": "https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_video_vae_int8_convrot.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats: the key of one output, the first by default. */
      formats?:
        | {
            /** @description The 0-based frames to also return, as PNG and in this order. A negative one counts from the end: -1 is the last. */
            frames?: number[];
            /**
             * @default webm
             * @enum {string}
             */
            video?: "webm";
          }
        | {
            /**
             * @default png
             * @enum {string}
             */
            images: "png";
          }
        | {
            /** @description The 0-based frame to return. A negative one counts from the end: -1 is the last. */
            frame: number;
            /**
             * @default png
             * @enum {string}
             */
            image: "png";
          }
        | {
            /**
             * @default wav
             * @enum {string}
             */
            audio: "wav" | "ogg";
          };
      inputs: {
        height: number;
        /**
         * @description The first frame, then optionally the last frame.
         * @default []
         */
        images?: components["schemas"]["MediaRef"][];
        prompt: string;
        width: number;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "minimax_h3:base/video.generate";
      params: {
        /** @default 1 */
        cfgScale?: number;
        /** @description Seconds; cannot be combined with length. Gives duration × fps frames, rounded to the nearest whole number, then up to 17n + 5. Omitted uses length. */
        duration?: number;
        /** @description How much noise the sampler adds at each step. Only ddim_trailing, dpm++2s_a, er_sde, euler_a, euler_ge, res_2s, res_multistep and tcd use it, and er_sde adds either none at 0 or all of it. Omitted uses 1 for dpm++2s_a, er_sde and euler_a, and 0 for the others. */
        eta?: number;
        /** @default 24 */
        fps?: number;
        /**
         * @description Frame count. Must be 17n + 5.
         * @default 124
         */
        length?: number;
        /**
         * @default res_multistep
         * @enum {string}
         */
        sampler?:
          | "euler"
          | "euler_a"
          | "heun"
          | "dpm2"
          | "dpm++2s_a"
          | "dpm++2m"
          | "dpm++2mv2"
          | "ipndm"
          | "ipndm_v"
          | "lcm"
          | "ddim_trailing"
          | "tcd"
          | "res_multistep"
          | "res_2s"
          | "er_sde"
          | "euler_cfg_pp"
          | "euler_ge"
          | "lms";
        /**
         * @default beta
         * @enum {string}
         */
        scheduler?:
          | "discrete"
          | "karras"
          | "exponential"
          | "sgm_uniform"
          | "simple"
          | "smoothstep"
          | "kl_optimal"
          | "lcm"
          | "bong_tangent"
          | "ltx2"
          | "logit_normal"
          | "flux2"
          | "flux"
          | "beta"
          | "llada_image";
        /** Format: int64 */
        seed?: number;
        /**
         * @description The flux, flux2, llada_image, logit_normal and ltx2 schedulers ignore it.
         * @default 12
         */
        shift?: number;
        /** @default 20 */
        steps?: number;
      };
    };
    MinimaxH3ImageImageEditRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/MiniMax-H3-Image/diffusion_models/minimax_h3_image_pruned_int8_convrot.safetensors",
         *       "sha256": "83eb140f1ff95c068f8a6886e6d3f3d0d4ab2e07bb2fe6d2ef992a51146ee622",
         *       "url": "https://huggingface.co/Comfy-Org/MiniMax-H3-Image/resolve/main/diffusion_models/minimax_h3_image_pruned_int8_convrot.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/leejet/MiniMax-H3-GGUF/qwen3vl_32b_minimax_h3-Q4_K_M.gguf",
         *       "sha256": "11e6efe70a57ce7f4838c47bdbd1a1c4b8ce10e2b7747f1b065990b70f4b05fc",
         *       "url": "https://huggingface.co/leejet/MiniMax-H3-GGUF/resolve/main/qwen3vl_32b_minimax_h3-Q4_K_M.gguf"
         *     }
         */
        llm?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/MiniMax-H3-Image/vae/minimax_h3_image_vae_fp16.safetensors",
         *       "sha256": "d80e9c2e5cfc9844869961ff5a58c9a9e52182df6bfb30b26018dd7f348721af",
         *       "url": "https://huggingface.co/Comfy-Org/MiniMax-H3-Image/resolve/main/vae/minimax_h3_image_vae_fp16.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        height: number;
        images: components["schemas"]["MediaRef"][];
        prompt: string;
        width: number;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "minimax_h3_image/image.edit";
      params: {
        /** @default 1 */
        cfgScale?: number;
        /**
         * @default euler
         * @enum {string}
         */
        sampler?: "euler";
        /**
         * @default simple
         * @enum {string}
         */
        scheduler?: "simple";
        /** Format: int64 */
        seed?: number;
        /** @default 6 */
        steps?: number;
      };
    };
    MinimaxH3Ref2vaBaseVideoGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/MiniMax-H3/vae/minimax_h3_audio_vae_fp32.safetensors",
         *       "sha256": "8e505d95dd1561d47abd43d4238fd40d9bb1ae9e147ed0a4cba778d76ae4db48",
         *       "url": "https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_audio_vae_fp32.safetensors"
         *     }
         */
        audioVae?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/MiniMax-H3/diffusion_models/minimax_h3_ref2va_pruned_int8_convrot.safetensors",
         *       "sha256": "9255f52b6677845ad238f20dfaafa94727053694127ab7f255c048f0f9365779",
         *       "url": "https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/diffusion_models/minimax_h3_ref2va_pruned_int8_convrot.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/leejet/MiniMax-H3-GGUF/qwen3vl_32b_minimax_h3-Q4_K_M.gguf",
         *       "sha256": "11e6efe70a57ce7f4838c47bdbd1a1c4b8ce10e2b7747f1b065990b70f4b05fc",
         *       "url": "https://huggingface.co/leejet/MiniMax-H3-GGUF/resolve/main/qwen3vl_32b_minimax_h3-Q4_K_M.gguf"
         *     }
         */
        llm?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/MiniMax-H3/vae/minimax_h3_video_vae_int8_convrot.safetensors",
         *       "sha256": "52a2c8c73583c86e4f41cdcce3a6ad0ea562987bc0bf3d60a0cef5f5c8e60c0e",
         *       "url": "https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_video_vae_int8_convrot.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats: the key of one output, the first by default. */
      formats?:
        | {
            /** @description The 0-based frames to also return, as PNG and in this order. A negative one counts from the end: -1 is the last. */
            frames?: number[];
            /**
             * @default webm
             * @enum {string}
             */
            video?: "webm";
          }
        | {
            /**
             * @default png
             * @enum {string}
             */
            images: "png";
          }
        | {
            /** @description The 0-based frame to return. A negative one counts from the end: -1 is the last. */
            frame: number;
            /**
             * @default png
             * @enum {string}
             */
            image: "png";
          }
        | {
            /**
             * @default wav
             * @enum {string}
             */
            audio: "wav" | "ogg";
          };
      inputs: {
        /** @default [] */
        audios?: components["schemas"]["MediaRef"][];
        /** @default [] */
        guideAudios?: components["schemas"]["GuideMedia"][];
        /** @default [] */
        guideImages?: components["schemas"]["GuideMedia"][];
        height: number;
        /** @default [] */
        images?: components["schemas"]["MediaRef"][];
        prompt: string;
        /** @default [] */
        videos?: components["schemas"]["VideoInput"][];
        width: number;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "minimax_h3:ref2va_base/video.generate";
      params: {
        /** @default 1 */
        cfgScale?: number;
        /** @description Seconds; cannot be combined with length. Gives duration × fps frames, rounded to the nearest whole number, then up to 17n + 5. Omitted uses length. */
        duration?: number;
        /** @description How much noise the sampler adds at each step. Only ddim_trailing, dpm++2s_a, er_sde, euler_a, euler_ge, res_2s, res_multistep and tcd use it, and er_sde adds either none at 0 or all of it. Omitted uses 1 for dpm++2s_a, er_sde and euler_a, and 0 for the others. */
        eta?: number;
        /** @default 24 */
        fps?: number;
        /**
         * @description Frame count. Must be 17n + 5.
         * @default 124
         */
        length?: number;
        /**
         * @default match
         * @enum {string}
         */
        refImageSize?: "match" | "max";
        /**
         * @default res_multistep
         * @enum {string}
         */
        sampler?:
          | "euler"
          | "euler_a"
          | "heun"
          | "dpm2"
          | "dpm++2s_a"
          | "dpm++2m"
          | "dpm++2mv2"
          | "ipndm"
          | "ipndm_v"
          | "lcm"
          | "ddim_trailing"
          | "tcd"
          | "res_multistep"
          | "res_2s"
          | "er_sde"
          | "euler_cfg_pp"
          | "euler_ge"
          | "lms";
        /**
         * @default beta
         * @enum {string}
         */
        scheduler?:
          | "discrete"
          | "karras"
          | "exponential"
          | "sgm_uniform"
          | "simple"
          | "smoothstep"
          | "kl_optimal"
          | "lcm"
          | "bong_tangent"
          | "ltx2"
          | "logit_normal"
          | "flux2"
          | "flux"
          | "beta"
          | "llada_image";
        /** Format: int64 */
        seed?: number;
        /**
         * @description The flux, flux2, llada_image, logit_normal and ltx2 schedulers ignore it.
         * @default 12
         */
        shift?: number;
        /** @default 20 */
        steps?: number;
      };
    };
    MinimaxH3Ref2vaVideoGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/MiniMax-H3/vae/minimax_h3_audio_vae_fp32.safetensors",
         *       "sha256": "8e505d95dd1561d47abd43d4238fd40d9bb1ae9e147ed0a4cba778d76ae4db48",
         *       "url": "https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_audio_vae_fp32.safetensors"
         *     }
         */
        audioVae?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/MiniMax-H3/diffusion_models/minimax_h3_ref2va_pruned_int8_convrot.safetensors",
         *       "loras": [
         *         {
         *           "file": "huggingface.co/lightx2v/Minimax-h3-Turbo/minimax_h3_ref2v_turbo_8step_v1.1_768p_comfyui_bf16.safetensors",
         *           "sha256": "e56863a7524e0300729cbb7b64cc8b548d90698c1abbf7d83898b0122fbe1e81",
         *           "url": "https://huggingface.co/lightx2v/Minimax-h3-Turbo/resolve/main/minimax_h3_ref2v_turbo_8step_v1.1_768p_comfyui_bf16.safetensors"
         *         }
         *       ],
         *       "sha256": "9255f52b6677845ad238f20dfaafa94727053694127ab7f255c048f0f9365779",
         *       "url": "https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/diffusion_models/minimax_h3_ref2va_pruned_int8_convrot.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/leejet/MiniMax-H3-GGUF/qwen3vl_32b_minimax_h3-Q4_K_M.gguf",
         *       "sha256": "11e6efe70a57ce7f4838c47bdbd1a1c4b8ce10e2b7747f1b065990b70f4b05fc",
         *       "url": "https://huggingface.co/leejet/MiniMax-H3-GGUF/resolve/main/qwen3vl_32b_minimax_h3-Q4_K_M.gguf"
         *     }
         */
        llm?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/MiniMax-H3/vae/minimax_h3_video_vae_int8_convrot.safetensors",
         *       "sha256": "52a2c8c73583c86e4f41cdcce3a6ad0ea562987bc0bf3d60a0cef5f5c8e60c0e",
         *       "url": "https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_video_vae_int8_convrot.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats: the key of one output, the first by default. */
      formats?:
        | {
            /** @description The 0-based frames to also return, as PNG and in this order. A negative one counts from the end: -1 is the last. */
            frames?: number[];
            /**
             * @default webm
             * @enum {string}
             */
            video?: "webm";
          }
        | {
            /**
             * @default png
             * @enum {string}
             */
            images: "png";
          }
        | {
            /** @description The 0-based frame to return. A negative one counts from the end: -1 is the last. */
            frame: number;
            /**
             * @default png
             * @enum {string}
             */
            image: "png";
          }
        | {
            /**
             * @default wav
             * @enum {string}
             */
            audio: "wav" | "ogg";
          };
      inputs: {
        /** @default [] */
        audios?: components["schemas"]["MediaRef"][];
        /** @default [] */
        guideAudios?: components["schemas"]["GuideMedia"][];
        /** @default [] */
        guideImages?: components["schemas"]["GuideMedia"][];
        height: number;
        /** @default [] */
        images?: components["schemas"]["MediaRef"][];
        prompt: string;
        /** @default [] */
        videos?: components["schemas"]["VideoInput"][];
        width: number;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "minimax_h3:ref2va/video.generate";
      params: {
        /** @default 1 */
        cfgScale?: number;
        /** @description Seconds; cannot be combined with length. Gives duration × fps frames, rounded to the nearest whole number, then up to 17n + 5. Omitted uses length. */
        duration?: number;
        /** @description How much noise the sampler adds at each step. Only ddim_trailing, dpm++2s_a, er_sde, euler_a, euler_ge, res_2s, res_multistep and tcd use it, and er_sde adds either none at 0 or all of it. Omitted uses 1 for dpm++2s_a, er_sde and euler_a, and 0 for the others. */
        eta?: number;
        /** @default 24 */
        fps?: number;
        /**
         * @description Frame count. Must be 17n + 5.
         * @default 124
         */
        length?: number;
        /**
         * @default match
         * @enum {string}
         */
        refImageSize?: "match" | "max";
        /**
         * @default euler
         * @enum {string}
         */
        sampler?:
          | "euler"
          | "euler_a"
          | "heun"
          | "dpm2"
          | "dpm++2s_a"
          | "dpm++2m"
          | "dpm++2mv2"
          | "ipndm"
          | "ipndm_v"
          | "lcm"
          | "ddim_trailing"
          | "tcd"
          | "res_multistep"
          | "res_2s"
          | "er_sde"
          | "euler_cfg_pp"
          | "euler_ge"
          | "lms";
        /**
         * @default simple
         * @enum {string}
         */
        scheduler?:
          | "discrete"
          | "karras"
          | "exponential"
          | "sgm_uniform"
          | "simple"
          | "smoothstep"
          | "kl_optimal"
          | "lcm"
          | "bong_tangent"
          | "ltx2"
          | "logit_normal"
          | "flux2"
          | "flux"
          | "beta"
          | "llada_image";
        /** Format: int64 */
        seed?: number;
        /**
         * @description The flux, flux2, llada_image, logit_normal and ltx2 schedulers ignore it.
         * @default 6
         */
        shift?: number;
        /** @default 8 */
        steps?: number;
      };
    };
    MinimaxH3VideoGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/MiniMax-H3/vae/minimax_h3_audio_vae_fp32.safetensors",
         *       "sha256": "8e505d95dd1561d47abd43d4238fd40d9bb1ae9e147ed0a4cba778d76ae4db48",
         *       "url": "https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_audio_vae_fp32.safetensors"
         *     }
         */
        audioVae?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/MiniMax-H3/diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors",
         *       "loras": [
         *         {
         *           "file": "huggingface.co/lightx2v/Minimax-h3-Turbo/minimax_h3_fl2v_turbo_8step_v1.2_768p_comfyui_bf16.safetensors",
         *           "sha256": "2d8e2235c2f24c44507ab762f7b48e6f80dcd6cca3d304b9eb80212be2d93fd2",
         *           "url": "https://huggingface.co/lightx2v/Minimax-h3-Turbo/resolve/main/minimax_h3_fl2v_turbo_8step_v1.2_768p_comfyui_bf16.safetensors"
         *         }
         *       ],
         *       "sha256": "e889202c41dafb67b10d67b97f0d8541508036a6090af23425a5c2615d03c47a",
         *       "url": "https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/leejet/MiniMax-H3-GGUF/qwen3vl_32b_minimax_h3-Q4_K_M.gguf",
         *       "sha256": "11e6efe70a57ce7f4838c47bdbd1a1c4b8ce10e2b7747f1b065990b70f4b05fc",
         *       "url": "https://huggingface.co/leejet/MiniMax-H3-GGUF/resolve/main/qwen3vl_32b_minimax_h3-Q4_K_M.gguf"
         *     }
         */
        llm?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/MiniMax-H3/vae/minimax_h3_video_vae_int8_convrot.safetensors",
         *       "sha256": "52a2c8c73583c86e4f41cdcce3a6ad0ea562987bc0bf3d60a0cef5f5c8e60c0e",
         *       "url": "https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_video_vae_int8_convrot.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats: the key of one output, the first by default. */
      formats?:
        | {
            /** @description The 0-based frames to also return, as PNG and in this order. A negative one counts from the end: -1 is the last. */
            frames?: number[];
            /**
             * @default webm
             * @enum {string}
             */
            video?: "webm";
          }
        | {
            /**
             * @default png
             * @enum {string}
             */
            images: "png";
          }
        | {
            /** @description The 0-based frame to return. A negative one counts from the end: -1 is the last. */
            frame: number;
            /**
             * @default png
             * @enum {string}
             */
            image: "png";
          }
        | {
            /**
             * @default wav
             * @enum {string}
             */
            audio: "wav" | "ogg";
          };
      inputs: {
        height: number;
        /**
         * @description The first frame, then optionally the last frame.
         * @default []
         */
        images?: components["schemas"]["MediaRef"][];
        prompt: string;
        width: number;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "minimax_h3/video.generate";
      params: {
        /** @default 1 */
        cfgScale?: number;
        /** @description Seconds; cannot be combined with length. Gives duration × fps frames, rounded to the nearest whole number, then up to 17n + 5. Omitted uses length. */
        duration?: number;
        /** @description How much noise the sampler adds at each step. Only ddim_trailing, dpm++2s_a, er_sde, euler_a, euler_ge, res_2s, res_multistep and tcd use it, and er_sde adds either none at 0 or all of it. Omitted uses 1 for dpm++2s_a, er_sde and euler_a, and 0 for the others. */
        eta?: number;
        /** @default 24 */
        fps?: number;
        /**
         * @description Frame count. Must be 17n + 5.
         * @default 124
         */
        length?: number;
        /**
         * @default euler
         * @enum {string}
         */
        sampler?:
          | "euler"
          | "euler_a"
          | "heun"
          | "dpm2"
          | "dpm++2s_a"
          | "dpm++2m"
          | "dpm++2mv2"
          | "ipndm"
          | "ipndm_v"
          | "lcm"
          | "ddim_trailing"
          | "tcd"
          | "res_multistep"
          | "res_2s"
          | "er_sde"
          | "euler_cfg_pp"
          | "euler_ge"
          | "lms";
        /**
         * @default simple
         * @enum {string}
         */
        scheduler?:
          | "discrete"
          | "karras"
          | "exponential"
          | "sgm_uniform"
          | "simple"
          | "smoothstep"
          | "kl_optimal"
          | "lcm"
          | "bong_tangent"
          | "ltx2"
          | "logit_normal"
          | "flux2"
          | "flux"
          | "beta"
          | "llada_image";
        /** Format: int64 */
        seed?: number;
        /**
         * @description The flux, flux2, llada_image, logit_normal and ltx2 schedulers ignore it.
         * @default 6
         */
        shift?: number;
        /** @default 8 */
        steps?: number;
      };
    };
    MinimaxMusic3AudioGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/MiniMax-Music3-GGUF/condition_encoder.gguf",
         *       "sha256": "ae4be8b6154645b0717d1928f5c195359bdee8fd025099c49954ed302257cd20",
         *       "url": "https://huggingface.co/audio-cpp/MiniMax-Music3-GGUF/resolve/main/condition_encoder.gguf"
         *     }
         */
        conditionEncoder?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/MiniMax-Music3-GGUF/config/condition_encoder.json",
         *       "sha256": "1cdea3f36506719128ae4a29cdfff74b1134e607eb4a504ce6d810568fac8263",
         *       "url": "https://huggingface.co/audio-cpp/MiniMax-Music3-GGUF/resolve/main/config/condition_encoder.json"
         *     }
         */
        conditionEncoderConfig?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/MiniMax-Music3-GGUF/config.json",
         *       "sha256": "1ffcff67d916d5519d1ef9a36853232ee6bcb7e14a936623c4e85559f5dce106",
         *       "url": "https://huggingface.co/audio-cpp/MiniMax-Music3-GGUF/resolve/main/config.json"
         *     }
         */
        config?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/MiniMax-Music3-GGUF/config/language_model.json",
         *       "sha256": "34ded58fcd5e8181557f1417e76af9f3e95109a5ce113a4771fd16f8625b53c0",
         *       "url": "https://huggingface.co/audio-cpp/MiniMax-Music3-GGUF/resolve/main/config/language_model.json"
         *     }
         */
        languageModelConfig?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/MiniMax-Music3-GGUF/language_model_q4_0.gguf",
         *       "sha256": "6f621dd636320403c03e9f755b3e2047f5754d055e0fcc6c0c444ae52ffbfa90",
         *       "url": "https://huggingface.co/audio-cpp/MiniMax-Music3-GGUF/resolve/main/language_model_q4_0.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/MiniMax-Music3-GGUF/rvq_depth_decoder_q8_0.gguf",
         *       "sha256": "d5b7495fb1a7845abfeab13df829510de442fd4ea0fd55467fe9895fe8ec5db6",
         *       "url": "https://huggingface.co/audio-cpp/MiniMax-Music3-GGUF/resolve/main/rvq_depth_decoder_q8_0.gguf"
         *     }
         */
        rvqDepthDecoder?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/MiniMax-Music3-GGUF/config/rvq_depth_decoder.json",
         *       "sha256": "b38c7f72d4b2fa8667442071f9e4a63ca5a7b5d0859e5e64ee7f79c4bc64520c",
         *       "url": "https://huggingface.co/audio-cpp/MiniMax-Music3-GGUF/resolve/main/config/rvq_depth_decoder.json"
         *     }
         */
        rvqDepthDecoderConfig?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/MiniMax-Music3-GGUF/tokenizer/tokenizer.json",
         *       "sha256": "b1537fa9e59a537276ecbc2e12d0438edff635a1f4a4948e679774b5feb3e610",
         *       "url": "https://huggingface.co/audio-cpp/MiniMax-Music3-GGUF/resolve/main/tokenizer/tokenizer.json"
         *     }
         */
        tokenizer?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/MiniMax-Music3-GGUF/tokenizer/tokenizer_config.json",
         *       "sha256": "1689852cc9c45010de040c8302a8acdc0d2c4c6c740dd7e9dd0a8c704e16eada",
         *       "url": "https://huggingface.co/audio-cpp/MiniMax-Music3-GGUF/resolve/main/tokenizer/tokenizer_config.json"
         *     }
         */
        tokenizerConfig?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/MiniMax-Music3-GGUF/transformer_q4_0.gguf",
         *       "sha256": "18d3b2461a2988f59e197ccf05dc3931663099290b42443baa2a30e4fd15e506",
         *       "url": "https://huggingface.co/audio-cpp/MiniMax-Music3-GGUF/resolve/main/transformer_q4_0.gguf"
         *     }
         */
        transformer?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/MiniMax-Music3-GGUF/config/transformer.json",
         *       "sha256": "f60856be934127a8b8223510aff2e38a9efd8bbdbc230c3d3339b96e2cb12f00",
         *       "url": "https://huggingface.co/audio-cpp/MiniMax-Music3-GGUF/resolve/main/config/transformer.json"
         *     }
         */
        transformerConfig?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/MiniMax-Music3-GGUF/vocoder.gguf",
         *       "sha256": "5d40e6d52349d50d2aeaaaf6ba934afbf490e4cbc1ba5bb715c3133ea45cdca4",
         *       "url": "https://huggingface.co/audio-cpp/MiniMax-Music3-GGUF/resolve/main/vocoder.gguf"
         *     }
         */
        vocoder?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/MiniMax-Music3-GGUF/config/vocoder.json",
         *       "sha256": "4161afd07ba7d5b949e29c8a7a005592259fba73e9110b6ece9dfd38d3489eac",
         *       "url": "https://huggingface.co/audio-cpp/MiniMax-Music3-GGUF/resolve/main/config/vocoder.json"
         *     }
         */
        vocoderConfig?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default wav
         * @enum {string}
         */
        audio?: "wav" | "ogg";
      };
      inputs: {
        lyrics: string;
        prompt: string;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "minimax_music3/audio.generate";
      params: {
        /**
         * @description Guidance of the autoregressive stage, before the flow stage that cfgScale guides.
         * @default 1.5
         */
        arCfgScale?: number;
        /** @default 1.7 */
        cfgScale?: number;
        /**
         * @description Seconds; the song can end earlier.
         * @default 20
         */
        maxDuration?: number;
        /** Format: int64 */
        seed?: number;
        /** @default 30 */
        steps?: number;
        /** @default 50 */
        topK?: number;
      };
    };
    Moge2ImageGeometryRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/moge-gguf/moge-2-vitl-normal-f16.gguf",
         *       "sha256": "905e6e800245a27f89da81065efb7533a418c3950b9fadc0833fdd13015d52f9",
         *       "url": "https://huggingface.co/shiwano/moge-gguf/resolve/main/moge-2-vitl-normal-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default f32
         * @enum {string}
         */
        raster?: "f32";
      };
      inputs: {
        images: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "moge2/image.geometry";
      params: {
        /**
         * @description The ViT tokens the image is resized to, keeping its aspect ratio.
         * @default 1200
         */
        tokens?: number;
      };
    };
    Moge3ImageGeometryRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/moge-gguf/moge-3-vitl-f16.gguf",
         *       "sha256": "3797b1a11fd9c925f824a1c08d9e15945595711d067bef5e92d6ecfbecc94b09",
         *       "url": "https://huggingface.co/shiwano/moge-gguf/resolve/main/moge-3-vitl-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default f32
         * @enum {string}
         */
        raster?: "f32";
      };
      inputs: {
        images: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "moge3/image.geometry";
      params: {
        /**
         * @description Passes that refine the depth. 0 returns the base estimate.
         * @default 3
         */
        refineSteps?: number;
        /**
         * @description The ViT tokens the image is resized to, keeping its aspect ratio.
         * @default 1200
         */
        tokens?: number;
      };
    };
    MossImageImageGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/MOSS-Image/diffusion_models/moss_image_sft_int8_convrot.safetensors",
         *       "sha256": "b4d1475bc7eeffd7b809e82ea13a1fba1fb85c4e18365af3813722faa5c0fe4f",
         *       "url": "https://huggingface.co/Comfy-Org/MOSS-Image/resolve/main/diffusion_models/moss_image_sft_int8_convrot.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/MOSS-Image/text_encoders/qwen3.5_9b_w4a8_gptq.safetensors",
         *       "sha256": "4cc6a1543ad2061806da46f35f90cadb4801dcba246c44782cf42ec0feb6407c",
         *       "url": "https://huggingface.co/Comfy-Org/MOSS-Image/resolve/main/text_encoders/qwen3.5_9b_w4a8_gptq.safetensors"
         *     }
         */
        llm?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/OpenMOSS-Team/MOSS-Image-Base/tokenizer/tokenizer.json",
         *       "sha256": "06b9509352d2af50381ab2247e083b80d32d5c0aba91c272ca9ff729b6a0e523",
         *       "url": "https://huggingface.co/OpenMOSS-Team/MOSS-Image-Base/resolve/main/tokenizer/tokenizer.json"
         *     }
         */
        tokenizer?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/MOSS-Image/vae/flux2-vae_small.safetensors",
         *       "sha256": "d8d52ba036475f5fb07c8b435e176d3d97ebfa82f0d1a1c317f9cc1e25bd013b",
         *       "url": "https://huggingface.co/Comfy-Org/MOSS-Image/resolve/main/vae/flux2-vae_small.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        height: number;
        /** @default  */
        negativePrompt?: string;
        prompt: string;
        width: number;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "moss_image/image.generate";
      params: {
        /** @default 2.5 */
        cfgScale?: number;
        /** @description How much noise the sampler adds at each step. Only ddim_trailing, dpm++2s_a, er_sde, euler_a, euler_ge, res_2s, res_multistep and tcd use it, and er_sde adds either none at 0 or all of it. Omitted uses 1 for dpm++2s_a, er_sde and euler_a, and 0 for the others. */
        eta?: number;
        /**
         * @default er_sde
         * @enum {string}
         */
        sampler?:
          | "euler"
          | "euler_a"
          | "heun"
          | "dpm2"
          | "dpm++2s_a"
          | "dpm++2m"
          | "dpm++2mv2"
          | "ipndm"
          | "ipndm_v"
          | "lcm"
          | "ddim_trailing"
          | "tcd"
          | "res_multistep"
          | "res_2s"
          | "er_sde"
          | "euler_cfg_pp"
          | "euler_ge"
          | "lms";
        /**
         * @default simple
         * @enum {string}
         */
        scheduler?:
          | "discrete"
          | "karras"
          | "exponential"
          | "sgm_uniform"
          | "simple"
          | "smoothstep"
          | "kl_optimal"
          | "lcm"
          | "bong_tangent"
          | "ltx2"
          | "logit_normal"
          | "flux2"
          | "flux"
          | "beta"
          | "llada_image";
        /** Format: int64 */
        seed?: number;
        /** @description Omitted uses the model's. The flux, flux2, llada_image, logit_normal and ltx2 schedulers ignore it. */
        shift?: number;
        /** @default 25 */
        steps?: number;
      };
    };
    MossSoundeffectAudioGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/audio.cpp-gguf/MOSS-SoundEffect-v2-GGUF/moss-soundeffect-v2-q8_0.gguf",
         *       "sha256": "99feab80176e5fdd178aa005fa5e4079f8f6a8c45e576b8c4b48f26981ce63a1",
         *       "url": "https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/main/MOSS-SoundEffect-v2-GGUF/moss-soundeffect-v2-q8_0.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default wav
         * @enum {string}
         */
        audio?: "wav" | "ogg";
      };
      inputs: {
        /** @default  */
        negativePrompt?: string;
        prompt: string;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "moss_soundeffect/audio.generate";
      params: {
        /** @default 4 */
        cfgScale?: number;
        /** @default 10 */
        duration?: number;
        /** Format: int64 */
        seed?: number;
        /** @default 5 */
        shift?: number;
        /** @default 100 */
        steps?: number;
      };
    };
    MossTranscribeDiarizeAudioTranscribeRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/audio.cpp-gguf/MOSS-Transcribe-Diarize-GGUF/moss-transcribe-diarize-q8_0.gguf",
         *       "sha256": "93eea5865615e270b827752945f2dfd0f522ed673f4f551675e9013170173679",
         *       "url": "https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/main/MOSS-Transcribe-Diarize-GGUF/moss-transcribe-diarize-q8_0.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default json
         * @enum {string}
         */
        transcript?: "json";
      };
      inputs: {
        audios: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "moss_transcribe_diarize/audio.transcribe";
      params: {
        /** @description The job fails when the transcript needs more. Omitted uses the checkpoint's generation config. */
        maxTokens?: number;
      };
    };
    NafnetDeblurImageEnhanceRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/nafnet-gguf/nafnet-gopro-width32-f16.gguf",
         *       "sha256": "ba321e3d7669f7b4f3589c8f3694b28da305ac201c8cb421c461ef2ca682c254",
         *       "url": "https://huggingface.co/shiwano/nafnet-gguf/resolve/main/nafnet-gopro-width32-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        /** @description Motion blur is removed. Noise in the image can corrupt the result. With each edge rounded up to a multiple of 16, the image has fewer than 33554432 pixels. */
        images: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "nafnet:deblur/image.enhance";
      params: Record<string, unknown>;
    };
    NafnetImageEnhanceRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/nafnet-gguf/nafnet-sidd-width32-f16.gguf",
         *       "sha256": "9ca6c422abfc56796240616290cfb8a1b59a7054295be52dd5eeabf06a60f898",
         *       "url": "https://huggingface.co/shiwano/nafnet-gguf/resolve/main/nafnet-sidd-width32-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        /** @description Camera noise is removed. With each edge rounded up to a multiple of 16, the image has fewer than 33554432 pixels. */
        images: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "nafnet/image.enhance";
      params: Record<string, unknown>;
    };
    /** @description An object followed through a video. */
    ObjectTrack: {
      /** @description Where the object is, by frame. */
      boxes: components["schemas"]["TrackedBox"][];
      id: number;
      /** @description The name of the object's class, or the prompt that names it. */
      label: string;
    };
    OperationDefinition: {
      components: {
        [key: string]: Record<string, unknown>;
      };
      /** @description What the operation does and what it suits. */
      description: string;
      family: string;
      /** @description Page of the model the default weights come from. */
      homepage: string;
      inputs: {
        [key: string]: Record<string, unknown>;
      };
      /** @description `<family>[:<variant>]/<operation>`. */
      kind: string;
      operation: string;
      outputs: {
        [key: string]: Record<string, unknown>;
      };
      params: {
        [key: string]: Record<string, unknown>;
      };
      /** @description Name of the request schema in this document. */
      requestSchema: string;
      /** @description For each group, field names of which a request gives at least one. */
      requireOneOf?: {
        [key: string]: string[];
      };
      /** @description The incompatible version of the operation within its family; absent for the default. */
      variant?: string;
    };
    Point: {
      /**
       * @description Whether the pixel belongs to the subject.
       * @default true
       */
      foreground?: boolean;
      x: number;
      y: number;
    };
    Qwen3AsrAudioTranscribeRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/audio.cpp-gguf/Qwen3-ForcedAligner-0.6B-GGUF/qwen3-forced-aligner-0.6b-q8_0.gguf",
         *       "sha256": "d37d7be5f34ee71a495fe7f391267f1cab88e91b7b7b257df07061eecdea936e",
         *       "url": "https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/main/Qwen3-ForcedAligner-0.6B-GGUF/qwen3-forced-aligner-0.6b-q8_0.gguf"
         *     }
         */
        aligner?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/audio.cpp-gguf/Qwen3-ASR-1.7B-GGUF/qwen3-asr-1.7b-q8_0.gguf",
         *       "sha256": "3bc2462eca3a3a8f56abcd860d0943ffdc0546547dde55a9d08589607d6f3936",
         *       "url": "https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/main/Qwen3-ASR-1.7B-GGUF/qwen3-asr-1.7b-q8_0.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default json
         * @enum {string}
         */
        transcript?: "json";
      };
      inputs: {
        audios: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "qwen3_asr/audio.transcribe";
      params: {
        /**
         * @description Omitted detects the language.
         * @enum {string}
         */
        language?:
          | "ar"
          | "cs"
          | "da"
          | "de"
          | "el"
          | "en"
          | "es"
          | "fa"
          | "fi"
          | "fil"
          | "fr"
          | "hi"
          | "hu"
          | "id"
          | "it"
          | "ja"
          | "ko"
          | "mk"
          | "ms"
          | "nl"
          | "pl"
          | "pt"
          | "ro"
          | "ru"
          | "sv"
          | "th"
          | "tr"
          | "vi"
          | "yue"
          | "zh";
        /** @description Maximum tokens per audio chunk. Omitted uses the checkpoint's generation config. */
        maxTokens?: number;
        /**
         * @description Times the transcript's spans in de, en, es, fr, it, ja, ko, pt, ru, yue and zh; in another language, spans is empty.
         * @default true
         */
        timestamps?: boolean;
      };
    };
    Qwen3TtsAudioSpeechRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/audio.cpp-gguf/Qwen3-ASR-1.7B-GGUF/qwen3-asr-1.7b-q8_0.gguf",
         *       "sha256": "3bc2462eca3a3a8f56abcd860d0943ffdc0546547dde55a9d08589607d6f3936",
         *       "url": "https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/main/Qwen3-ASR-1.7B-GGUF/qwen3-asr-1.7b-q8_0.gguf"
         *     }
         */
        asr?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/audio.cpp-gguf/Qwen3-TTS-12Hz-1.7B-Base-GGUF/qwen3-tts-12hz-1.7b-base-q8_0_v2.gguf",
         *       "sha256": "92641a8022d521efd79a5db45e952589b3f2b781680f9abfcf26f075d37b86c6",
         *       "url": "https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/main/Qwen3-TTS-12Hz-1.7B-Base-GGUF/qwen3-tts-12hz-1.7b-base-q8_0_v2.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default wav
         * @enum {string}
         */
        audio?: "wav" | "ogg";
      };
      inputs: {
        prompt: string;
        /** @description The voice. Without `text`, it is transcribed. */
        references: components["schemas"]["VoiceReference"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "qwen3_tts/audio.speech";
      params: {
        /**
         * @default auto
         * @enum {string}
         */
        language?: "auto" | "zh" | "en" | "ja" | "ko" | "de" | "fr" | "ru" | "pt" | "es" | "it";
        /** @description Maximum codec frames per text chunk. Omitted uses the checkpoint's generation config. */
        maxTokens?: number;
        /** @default 1.05 */
        repetitionPenalty?: number;
        /** Format: int64 */
        seed?: number;
        /**
         * @description The subtalker samples every codebook but the first.
         * @default 0.9
         */
        subtalkerTemperature?: number;
        /**
         * @description 0 keeps every candidate.
         * @default 50
         */
        subtalkerTopK?: number;
        /**
         * @description 0 keeps every candidate.
         * @default 1
         */
        subtalkerTopP?: number;
        /** @default 0.9 */
        temperature?: number;
        /**
         * @description 0 keeps every candidate.
         * @default 50
         */
        topK?: number;
        /**
         * @description 0 keeps every candidate.
         * @default 1
         */
        topP?: number;
      };
    };
    Qwen3TtsVoicedesignAudioSpeechRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/audio.cpp-gguf/Qwen3-TTS-12Hz-1.7B-VoiceDesign-GGUF/qwen3-tts-12hz-1.7b-voicedesign-q8_0.gguf",
         *       "sha256": "b86e03d1d2077bbaed157ab7a7fc646c3e309e69afa52c5e1c86b622b4715057",
         *       "url": "https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/main/Qwen3-TTS-12Hz-1.7B-VoiceDesign-GGUF/qwen3-tts-12hz-1.7b-voicedesign-q8_0.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default wav
         * @enum {string}
         */
        audio?: "wav" | "ogg";
      };
      inputs: {
        /** @description Natural-language description of the voice. */
        instruct: string;
        prompt: string;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "qwen3_tts:voicedesign/audio.speech";
      params: {
        /**
         * @default auto
         * @enum {string}
         */
        language?: "auto" | "zh" | "en" | "ja" | "ko" | "de" | "fr" | "ru" | "pt" | "es" | "it";
        /** @description Maximum codec frames per text chunk. Omitted uses the checkpoint's generation config. */
        maxTokens?: number;
        /** @default 1.05 */
        repetitionPenalty?: number;
        /** Format: int64 */
        seed?: number;
        /**
         * @description The subtalker samples every codebook but the first.
         * @default 0.9
         */
        subtalkerTemperature?: number;
        /**
         * @description 0 keeps every candidate.
         * @default 50
         */
        subtalkerTopK?: number;
        /**
         * @description 0 keeps every candidate.
         * @default 1
         */
        subtalkerTopP?: number;
        /** @default 0.9 */
        temperature?: number;
        /**
         * @description 0 keeps every candidate.
         * @default 50
         */
        topK?: number;
        /**
         * @description 0 keeps every candidate.
         * @default 1
         */
        topP?: number;
      };
    };
    QwenImage21ImageEditRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Qwen-Image-2.1/diffusion_models/qwen_image_2.1_int8_convrot.safetensors",
         *       "sha256": "cb74113cb03faecd79611b01fd7fd642f0aa60d6f0b95086abee214d75eaa57d",
         *       "url": "https://huggingface.co/Comfy-Org/Qwen-Image-2.1/resolve/main/diffusion_models/qwen_image_2.1_int8_convrot.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Qwen-Image-2.1/text_encoders/qwen3vl_8b_int8_convrot.safetensors",
         *       "sha256": "8bfd0f6e12abf2d2d697ecc888e5e90b0d6741d6708f05799f53afa560452e8f",
         *       "url": "https://huggingface.co/Comfy-Org/Qwen-Image-2.1/resolve/main/text_encoders/qwen3vl_8b_int8_convrot.safetensors"
         *     }
         */
        llm?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Qwen-Image-2.1/vae/qwen_image_2.1_vae_bf16.safetensors",
         *       "sha256": "bb21f7473051e1ac368515dd3f2e15cd44d7a11748ee8823e1ddca3e4876b7c9",
         *       "url": "https://huggingface.co/Comfy-Org/Qwen-Image-2.1/resolve/main/vae/qwen_image_2.1_vae_bf16.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        height: number;
        images: components["schemas"]["MediaRef"][];
        /** @default  */
        negativePrompt?: string;
        /** @description `This is an RGBA image with transparency.` before the description and `The image has alpha channel and the background is transparent.` after it ask for a transparent background, kept with `alpha`. */
        prompt: string;
        width: number;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "qwen_image2_1/image.edit";
      params: {
        /**
         * @description Gives an RGBA image with the model's alpha channel.
         * @default false
         */
        alpha?: boolean;
        /** @default 4 */
        cfgScale?: number;
        /** @description How much noise the sampler adds at each step. Only ddim_trailing, dpm++2s_a, er_sde, euler_a, euler_ge, res_2s, res_multistep and tcd use it, and er_sde adds either none at 0 or all of it. Omitted uses 1 for dpm++2s_a, er_sde and euler_a, and 0 for the others. */
        eta?: number;
        /**
         * @default euler
         * @enum {string}
         */
        sampler?:
          | "euler"
          | "euler_a"
          | "heun"
          | "dpm2"
          | "dpm++2s_a"
          | "dpm++2m"
          | "dpm++2mv2"
          | "ipndm"
          | "ipndm_v"
          | "lcm"
          | "ddim_trailing"
          | "tcd"
          | "res_multistep"
          | "res_2s"
          | "er_sde"
          | "euler_cfg_pp"
          | "euler_ge"
          | "lms";
        /**
         * @default simple
         * @enum {string}
         */
        scheduler?:
          | "discrete"
          | "karras"
          | "exponential"
          | "sgm_uniform"
          | "simple"
          | "smoothstep"
          | "kl_optimal"
          | "lcm"
          | "bong_tangent"
          | "ltx2"
          | "logit_normal"
          | "flux2"
          | "flux"
          | "beta"
          | "llada_image";
        /** Format: int64 */
        seed?: number;
        /** @description Omitted uses the model's. The flux, flux2, llada_image, logit_normal and ltx2 schedulers ignore it. */
        shift?: number;
        /** @default 40 */
        steps?: number;
      };
    };
    QwenImage21ImageGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Qwen-Image-2.1/diffusion_models/qwen_image_2.1_int8_convrot.safetensors",
         *       "sha256": "cb74113cb03faecd79611b01fd7fd642f0aa60d6f0b95086abee214d75eaa57d",
         *       "url": "https://huggingface.co/Comfy-Org/Qwen-Image-2.1/resolve/main/diffusion_models/qwen_image_2.1_int8_convrot.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Qwen-Image-2.1/text_encoders/qwen3vl_8b_int8_convrot.safetensors",
         *       "sha256": "8bfd0f6e12abf2d2d697ecc888e5e90b0d6741d6708f05799f53afa560452e8f",
         *       "url": "https://huggingface.co/Comfy-Org/Qwen-Image-2.1/resolve/main/text_encoders/qwen3vl_8b_int8_convrot.safetensors"
         *     }
         */
        llm?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Qwen-Image-2.1/vae/qwen_image_2.1_vae_bf16.safetensors",
         *       "sha256": "bb21f7473051e1ac368515dd3f2e15cd44d7a11748ee8823e1ddca3e4876b7c9",
         *       "url": "https://huggingface.co/Comfy-Org/Qwen-Image-2.1/resolve/main/vae/qwen_image_2.1_vae_bf16.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        height: number;
        /** @default  */
        negativePrompt?: string;
        /** @description `This is an RGBA image with transparency.` before the description and `The image has alpha channel and the background is transparent.` after it ask for a transparent background, kept with `alpha`. */
        prompt: string;
        width: number;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "qwen_image2_1/image.generate";
      params: {
        /**
         * @description Gives an RGBA image with the model's alpha channel.
         * @default false
         */
        alpha?: boolean;
        /** @default 4 */
        cfgScale?: number;
        /** @description How much noise the sampler adds at each step. Only ddim_trailing, dpm++2s_a, er_sde, euler_a, euler_ge, res_2s, res_multistep and tcd use it, and er_sde adds either none at 0 or all of it. Omitted uses 1 for dpm++2s_a, er_sde and euler_a, and 0 for the others. */
        eta?: number;
        /**
         * @default euler
         * @enum {string}
         */
        sampler?:
          | "euler"
          | "euler_a"
          | "heun"
          | "dpm2"
          | "dpm++2s_a"
          | "dpm++2m"
          | "dpm++2mv2"
          | "ipndm"
          | "ipndm_v"
          | "lcm"
          | "ddim_trailing"
          | "tcd"
          | "res_multistep"
          | "res_2s"
          | "er_sde"
          | "euler_cfg_pp"
          | "euler_ge"
          | "lms";
        /**
         * @default simple
         * @enum {string}
         */
        scheduler?:
          | "discrete"
          | "karras"
          | "exponential"
          | "sgm_uniform"
          | "simple"
          | "smoothstep"
          | "kl_optimal"
          | "lcm"
          | "bong_tangent"
          | "ltx2"
          | "logit_normal"
          | "flux2"
          | "flux"
          | "beta"
          | "llada_image";
        /** Format: int64 */
        seed?: number;
        /** @description Omitted uses the model's. The flux, flux2, llada_image, logit_normal and ltx2 schedulers ignore it. */
        shift?: number;
        /** @default 40 */
        steps?: number;
      };
    };
    /** @description Float32 values without a header, `channels` per pixel, row by row from the top left; for video, frame after frame. */
    RasterOutput: {
      /** @enum {string} */
      byteOrder: "little";
      channels: number;
      /** @description The number of frames. Present for video. */
      count?: number;
      /** @enum {string} */
      dtype: "float32";
      /** @description Present for video. */
      fps?: number;
      height: number;
      /** @enum {string} */
      layout: "hwc";
      /** @enum {string} */
      mediaType: "application/octet-stream";
      name: string;
      path: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "raster";
      width: number;
    };
    RealCuganImageUpscaleRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/real-cugan-gguf/real-cugan-x2-conservative-f32.gguf",
         *       "sha256": "3237521510789e95ea00daa227aa8ef3819fc880bee99aa833101031b64e39a6",
         *       "url": "https://huggingface.co/shiwano/real-cugan-gguf/resolve/main/real-cugan-x2-conservative-f32.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        /** @description An anime image of at most 4096 pixels per edge. Upscaled by the scale of `model`, 2× by default. */
        images: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "real_cugan/image.upscale";
      params: Record<string, unknown>;
    };
    RealesrganAnimevideov3ImageUpscaleRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/realesrgan-gguf/realesr-animevideov3-f32.gguf",
         *       "sha256": "7790b39e32efb5eea77ab156b185bd81260fd8314dba6a9c39f29fb41c09eef1",
         *       "url": "https://huggingface.co/shiwano/realesrgan-gguf/resolve/main/realesr-animevideov3-f32.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        /** @description Upscaled 4×. */
        images: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "realesrgan:animevideov3/image.upscale";
      params: Record<string, unknown>;
    };
    RealesrganImageUpscaleRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/realesrgan-gguf/realesr-general-x4v3-f32.gguf",
         *       "sha256": "e5a8063dce29ba4e0b45e120ec1f61b493a24d9cc66e1117a590f267e6fe3888",
         *       "url": "https://huggingface.co/shiwano/realesrgan-gguf/resolve/main/realesr-general-x4v3-f32.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        /** @description Upscaled 4×. */
        images: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "realesrgan/image.upscale";
      params: Record<string, unknown>;
    };
    RelayVsrVideoUpscaleRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/RelayVSR/diffusion_models/relayvsr_x2_lightx2v_int8_convrot.safetensors",
         *       "sha256": "240e75e0c17cf2845d559b25254a230ff7458f81449d7a8c5e7e3fb8275c7b3c",
         *       "url": "https://huggingface.co/Comfy-Org/RelayVSR/resolve/main/diffusion_models/relayvsr_x2_lightx2v_int8_convrot.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/RelayVSR/vae/relayvsr_flash_vae_x2_fp32.safetensors",
         *       "sha256": "b5bb0339acb5b52545911ea29a51b4c5b805776a779222b5a14591571f42e21c",
         *       "url": "https://huggingface.co/Comfy-Org/RelayVSR/resolve/main/vae/relayvsr_flash_vae_x2_fp32.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats: the key of one output, the first by default. */
      formats?:
        | {
            /** @description The 0-based frames to also return, as PNG and in this order. A negative one counts from the end: -1 is the last. */
            frames?: number[];
            /**
             * @default webm
             * @enum {string}
             */
            video?: "webm";
          }
        | {
            /**
             * @default png
             * @enum {string}
             */
            images: "png";
          }
        | {
            /** @description The 0-based frame to return. A negative one counts from the end: -1 is the last. */
            frame: number;
            /**
             * @default png
             * @enum {string}
             */
            image: "png";
          }
        | {
            /**
             * @default wav
             * @enum {string}
             */
            audio: "wav" | "ogg";
          };
      inputs: {
        videos: components["schemas"]["VideoInput"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "relay_vsr/video.upscale";
      params: {
        /**
         * @description Must match the weights. The default weights are 2x.
         * @default 2
         */
        scale?: number;
        /** Format: int64 */
        seed?: number;
        /** @default 16 */
        windowSize?: number;
      };
    };
    RfDetrImageDetectRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/rf-detr-gguf/rf-detr-nano-f16.gguf",
         *       "sha256": "e29218fed953b0d62110c829820797e1483eb781023d66c13b5d91c7895af481",
         *       "url": "https://huggingface.co/shiwano/rf-detr-gguf/resolve/main/rf-detr-nano-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default json
         * @enum {string}
         */
        detections?: "json";
      };
      inputs: {
        /** @description Objects of the 80 COCO classes are detected. */
        images: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "rf_detr/image.detect";
      params: {
        /**
         * @description Only detections with a higher score are returned.
         * @default 0.5
         */
        scoreThreshold?: number;
      };
    };
    RfDetrVideoTrackRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/rf-detr-gguf/rf-detr-nano-f16.gguf",
         *       "sha256": "e29218fed953b0d62110c829820797e1483eb781023d66c13b5d91c7895af481",
         *       "url": "https://huggingface.co/shiwano/rf-detr-gguf/resolve/main/rf-detr-nano-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default json
         * @enum {string}
         */
        tracks?: "json";
      };
      inputs: {
        /** @description Objects of the 80 COCO classes are followed. */
        videos: components["schemas"]["VideoInput"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "rf_detr/video.track";
      params: {
        /**
         * @description The 0-based frames that start a new shot. No object is followed across one.
         * @default []
         */
        cuts?: number[];
        /**
         * @description An object not found for more frames than this gets a new `id` when it returns.
         * @default 30
         */
        maxLostFrames?: number;
        /**
         * @description An object starts to be followed at a detection with a score at least 0.1 higher. In any but the first frame of a shot, it is returned from the next frame on, if found there again.
         * @default 0.5
         */
        scoreThreshold?: number;
      };
    };
    RifeVideoInterpolateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/rife-gguf/rife-f32.gguf",
         *       "sha256": "95c586ee0ed442759df1060d5010298c88984b7cf583a34045f68c7c1a02ce76",
         *       "url": "https://huggingface.co/shiwano/rife-gguf/resolve/main/rife-f32.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats: the key of one output, the first by default. */
      formats?:
        | {
            /** @description The 0-based frames to also return, as PNG and in this order. A negative one counts from the end: -1 is the last. */
            frames?: number[];
            /**
             * @default webm
             * @enum {string}
             */
            video?: "webm";
          }
        | {
            /**
             * @default png
             * @enum {string}
             */
            images: "png";
          }
        | {
            /** @description The 0-based frame to return. A negative one counts from the end: -1 is the last. */
            frame: number;
            /**
             * @default png
             * @enum {string}
             */
            image: "png";
          }
        | {
            /**
             * @default wav
             * @enum {string}
             */
            audio: "wav" | "ogg";
          };
      inputs: {
        /** @description The frame rate, at most 120, is doubled. */
        videos: components["schemas"]["VideoInput"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "rife/video.interpolate";
      params: {
        /**
         * @description The 0-based frames that start a new shot. The frame before one is repeated; at a cut not listed, one frame blends both shots.
         * @default []
         */
        cuts?: number[];
      };
    };
    Sam21ImageSegmentRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/sam2-gguf/sam2.1-hiera-tiny-video-f16.gguf",
         *       "sha256": "7f620853b299db9be99139600044a11728389be63214840ecfba86374f3abda0",
         *       "url": "https://huggingface.co/shiwano/sam2-gguf/resolve/main/sam2.1-hiera-tiny-video-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        images: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "sam2_1/image.segment";
      params:
        | {
            /** @description The region [x0, x1) × [y0, y1) in the image. Omitted, `points` alone select the subject. */
            box?: components["schemas"]["Box"];
            /** @description Pixels in the image. Omitted, `box` alone selects the subject. */
            points?: components["schemas"]["Point"][];
          }
        | unknown
        | unknown;
    };
    Sam21VideoSegmentRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/sam2-gguf/sam2.1-hiera-tiny-video-f16.gguf",
         *       "sha256": "7f620853b299db9be99139600044a11728389be63214840ecfba86374f3abda0",
         *       "url": "https://huggingface.co/shiwano/sam2-gguf/resolve/main/sam2.1-hiera-tiny-video-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats: the key of one output, the first by default. */
      formats?:
        | {
            /** @description The 0-based frames to also return, as PNG and in this order. A negative one counts from the end: -1 is the last. */
            frames?: number[];
            /**
             * @default webm
             * @enum {string}
             */
            video?: "webm";
          }
        | {
            /**
             * @default png
             * @enum {string}
             */
            images: "png";
          }
        | {
            /** @description The 0-based frame to return. A negative one counts from the end: -1 is the last. */
            frame: number;
            /**
             * @default png
             * @enum {string}
             */
            image: "png";
          };
      inputs: {
        /** @description One subject is followed. Each output frame is its mask, white on black, and black where it is not visible. `images` keeps the two values exact; `video` is lossy. */
        videos: components["schemas"]["VideoInput"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "sam2_1/video.segment";
      params:
        | {
            /** @description The region [x0, x1) × [y0, y1) in the first frame. Omitted, `points` alone select the subject. */
            box?: components["schemas"]["Box"];
            /** @description Pixels in the first frame. Omitted, `box` alone selects the subject. */
            points?: components["schemas"]["Point"][];
          }
        | unknown
        | unknown;
    };
    Sam31ImageSegmentRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/sam3-gguf/sam3.1-video-f16.gguf",
         *       "sha256": "ff1fcd523ead29fce33480cbf019767c16256092664b1cd6510bfc283337b035",
         *       "url": "https://huggingface.co/shiwano/sam3-gguf/resolve/main/sam3.1-video-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default json
         * @enum {string}
         */
        detections?: "json";
      };
      inputs: {
        images: components["schemas"]["MediaRef"][];
        /** @description The objects to find, as one English noun phrase of up to 30 CLIP tokens. */
        prompt: string;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "sam3_1/image.segment";
      params: {
        /**
         * @description Only detections with a higher score are returned, up to 200, with their masks in the same order.
         * @default 0.5
         */
        scoreThreshold?: number;
      };
    };
    Sam31VideoSegmentRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/sam3-gguf/sam3.1-video-f16.gguf",
         *       "sha256": "ff1fcd523ead29fce33480cbf019767c16256092664b1cd6510bfc283337b035",
         *       "url": "https://huggingface.co/shiwano/sam3-gguf/resolve/main/sam3.1-video-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats: the key of one output, the first by default. */
      formats?:
        | {
            /** @description The 0-based frames to also return, as PNG and in this order. A negative one counts from the end: -1 is the last. */
            frames?: number[];
            /**
             * @default webm
             * @enum {string}
             */
            video?: "webm";
          }
        | {
            /**
             * @default png
             * @enum {string}
             */
            images: "png";
          }
        | {
            /** @description The 0-based frame to return. A negative one counts from the end: -1 is the last. */
            frame: number;
            /**
             * @default png
             * @enum {string}
             */
            image: "png";
          };
      inputs: {
        /** @description The objects to follow, as one English noun phrase of up to 30 CLIP tokens. It is their `label`. */
        prompt: string;
        /** @description Up to 32 objects are followed at a time, in a video of up to 2147483648 pixels in all its frames: about 1035 at 1920x1080. Only an object found in three consecutive frames is returned, so none is in a shorter video. `images` and `image` hold the `id` of the object in `tracks` at every pixel, and 0 where there is none, for up to 255 objects in all; `video` is white where there is an object and black elsewhere. The `score` of an object is the same in every frame. */
        videos: components["schemas"]["VideoInput"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "sam3_1/video.segment";
      params: {
        /**
         * @description Recent frames whose masks guide the tracking, at most pointerHistory.
         * @default 7
         */
        memoryHistory?: number;
        /**
         * @description Recent frames whose object features guide the tracking.
         * @default 16
         */
        pointerHistory?: number;
        /**
         * @description Only detections with a higher score are followed. A new object also needs a score of at least 0.65.
         * @default 0.4
         */
        scoreThreshold?: number;
      };
    };
    Sam3ImageSegmentRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/sam3-gguf/sam3-f16.gguf",
         *       "sha256": "f963ece78fb5e150f62d8026708b05feae687d408f3bc1c269cd61d6f2ceeb1a",
         *       "url": "https://huggingface.co/shiwano/sam3-gguf/resolve/main/sam3-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default json
         * @enum {string}
         */
        detections?: "json";
      };
      inputs: {
        images: components["schemas"]["MediaRef"][];
        /** @description The objects to find, as one English noun phrase of up to 30 CLIP tokens. */
        prompt: string;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "sam3/image.segment";
      params: {
        /**
         * @description Only detections with a higher score are returned, up to 200, with their masks in the same order.
         * @default 0.5
         */
        scoreThreshold?: number;
      };
    };
    SamImageSegmentRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/sam-gguf/sam-vit-base-f16.gguf",
         *       "sha256": "1ed5b999751021f4b582e9fb6e7804659d9813a3993c983194453626b008dd89",
         *       "url": "https://huggingface.co/shiwano/sam-gguf/resolve/main/sam-vit-base-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        images: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "sam/image.segment";
      params:
        | {
            /** @description The region [x0, x1) × [y0, y1) in the image. Omitted, `points` alone select the subject. */
            box?: components["schemas"]["Box"];
            /** @description Pixels in the image. Omitted, `box` alone selects the subject. */
            points?: components["schemas"]["Point"][];
          }
        | unknown
        | unknown;
    };
    Seedvr2VideoUpscaleRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/SeedVR2/diffusion_models/seedvr2_3b_fp8_e4m3fn.safetensors",
         *       "sha256": "a0226eaa2c3e6f47ae5ce83225120f16479da890ced1a3bc32b1a14619787914",
         *       "url": "https://huggingface.co/Comfy-Org/SeedVR2/resolve/main/diffusion_models/seedvr2_3b_fp8_e4m3fn.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/numz/SeedVR2_comfyUI/ema_vae_fp16.safetensors",
         *       "sha256": "20678548f420d98d26f11442d3528f8b8c94e57ee046ef93dbb7633da8612ca1",
         *       "url": "https://huggingface.co/numz/SeedVR2_comfyUI/resolve/main/ema_vae_fp16.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats: the key of one output, the first by default. */
      formats?:
        | {
            /** @description The 0-based frames to also return, as PNG and in this order. A negative one counts from the end: -1 is the last. */
            frames?: number[];
            /**
             * @default webm
             * @enum {string}
             */
            video?: "webm";
          }
        | {
            /**
             * @default png
             * @enum {string}
             */
            images: "png";
          }
        | {
            /** @description The 0-based frame to return. A negative one counts from the end: -1 is the last. */
            frame: number;
            /**
             * @default png
             * @enum {string}
             */
            image: "png";
          }
        | {
            /**
             * @default wav
             * @enum {string}
             */
            audio: "wav" | "ogg";
          };
      inputs: {
        videos: components["schemas"]["VideoInput"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "seedvr2/video.upscale";
      params: {
        /** @default 1080 */
        resolution?: number;
        /** Format: int64 */
        seed?: number;
        /**
         * @description Must be 4n + 1.
         * @default 5
         */
        temporalChunkSize?: number;
      };
    };
    SessionAudioOutput: {
      channels: number;
      /** @description Absolute path of the output file. */
      file: string;
      /** @enum {string} */
      mediaType: "audio/wav" | "audio/ogg";
      name: string;
      sampleRate: number;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "audio";
    };
    /** @description `Beats` as JSON. */
    SessionBeatsOutput: {
      /** @description Absolute path of the output file. */
      file: string;
      /** @enum {string} */
      mediaType: "application/json";
      name: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "beats";
    };
    /** @description Cancel a job. */
    SessionCancel: {
      /** @description Job ID. */
      id: string;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "cancel";
    };
    /** @description The job was cancelled. */
    SessionCancelled: {
      /** @description Job ID. */
      id: string;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "cancelled";
    };
    SessionCommand:
      | components["schemas"]["SessionSubmit"]
      | components["schemas"]["SessionCancel"]
      | components["schemas"]["SessionHealthRequest"];
    /** @description `Detections` as JSON. */
    SessionDetectionsOutput: {
      /** @description Absolute path of the output file. */
      file: string;
      /** @enum {string} */
      mediaType: "application/json";
      name: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "detections";
    };
    /** @description `Embedding` as JSON. */
    SessionEmbeddingOutput: {
      /** @description Absolute path of the output file. */
      file: string;
      /** @enum {string} */
      mediaType: "application/json";
      name: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "embedding";
    };
    /** @description A line was not accepted, or startup failed. */
    SessionError: {
      error: components["schemas"]["ErrorDetail"];
      /** @description Absent when the line holds no string `id`, is not valid JSON, or exceeds `--max-job-bytes`. */
      id?: string;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "error";
    };
    SessionEvent:
      | components["schemas"]["SessionProvision"]
      | components["schemas"]["SessionReady"]
      | components["schemas"]["SessionHealth"]
      | components["schemas"]["SessionStatus"]
      | components["schemas"]["SessionLog"]
      | components["schemas"]["SessionSucceeded"]
      | components["schemas"]["SessionFailed"]
      | components["schemas"]["SessionCancelled"]
      | components["schemas"]["SessionError"];
    /** @description The job failed. */
    SessionFailed: {
      error: components["schemas"]["JobError"];
      /** @description Job ID. */
      id: string;
      /** @description The whole job log. */
      log: components["schemas"]["LogRecord"][];
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "failed";
    };
    /** @description The server state a `health` command requested. */
    SessionHealth: {
      health: components["schemas"]["Health"];
      /** @description Request ID. */
      id: string;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "health";
    };
    /** @description Request the server state. */
    SessionHealthRequest: {
      /** @description Request ID, echoed by its `health` or `error` event. */
      id: string;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "health";
    };
    SessionImageOutput: {
      /** @description Absolute path of the output file. */
      file: string;
      height: number;
      /** @enum {string} */
      mediaType: "image/png";
      name: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "image";
      width: number;
    };
    SessionImagesOutput: {
      count: number;
      /** @description Present for all frames of a video. */
      fps?: number;
      /** @description Shared by all items. */
      height: number;
      items: {
        /** @description Absolute path of the output file. */
        file: string;
        sha256: string;
        /** Format: int64 */
        size: number;
      }[];
      /** @enum {string} */
      mediaType: "image/png";
      name: string;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "images";
      /** @description Shared by all items. */
      width: number;
    };
    /** @description `Intrinsics` as JSON. */
    SessionIntrinsicsOutput: {
      /** @description Absolute path of the output file. */
      file: string;
      /** @enum {string} */
      mediaType: "application/json";
      name: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "intrinsics";
    };
    /** @description A line was added to the job log. */
    SessionLog: {
      /** @description Job ID. */
      id: string;
      record: components["schemas"]["LogRecord"];
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "log";
    };
    SessionOutput:
      | components["schemas"]["SessionAudioOutput"]
      | components["schemas"]["SessionBeatsOutput"]
      | components["schemas"]["SessionDetectionsOutput"]
      | components["schemas"]["SessionEmbeddingOutput"]
      | components["schemas"]["SessionImageOutput"]
      | components["schemas"]["SessionImagesOutput"]
      | components["schemas"]["SessionIntrinsicsOutput"]
      | components["schemas"]["SessionRasterOutput"]
      | components["schemas"]["SessionShotsOutput"]
      | components["schemas"]["SessionTracksOutput"]
      | components["schemas"]["SessionTranscriptOutput"]
      | components["schemas"]["SessionVideoOutput"];
    /** @description Before `ready`, while the instance of `--runpod-gpu` starts. */
    SessionProvision: {
      /** @description Since the session started. */
      elapsedMs: number;
      /** @description `--runpod-name`. */
      name: string;
      /**
       * @description `creating` the instance, `starting` its container, or `waiting` for its server.
       * @enum {string}
       */
      status: "creating" | "starting" | "waiting";
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "provision";
    };
    /** @description Float32 values without a header, `channels` per pixel, row by row from the top left; for video, frame after frame. */
    SessionRasterOutput: {
      /** @enum {string} */
      byteOrder: "little";
      channels: number;
      /** @description The number of frames. Present for video. */
      count?: number;
      /** @enum {string} */
      dtype: "float32";
      /** @description Absolute path of the output file. */
      file: string;
      /** @description Present for video. */
      fps?: number;
      height: number;
      /** @enum {string} */
      layout: "hwc";
      /** @enum {string} */
      mediaType: "application/octet-stream";
      name: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "raster";
      width: number;
    };
    /** @description First line after startup. */
    SessionReady: {
      health: components["schemas"]["Health"];
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "ready";
    };
    /** @description `Shots` as JSON. */
    SessionShotsOutput: {
      /** @description Absolute path of the output file. */
      file: string;
      /** @enum {string} */
      mediaType: "application/json";
      name: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "shots";
    };
    /** @description The status before completion, its queue position or its fraction changed. */
    SessionStatus: {
      /** @description Progress of the current status, from 0 to 1; null while unknown. Never decreases until the status changes. */
      fraction: number | null;
      /** @description Job ID. */
      id: string;
      queuePosition: number | null;
      status: components["schemas"]["JobStatus"];
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "status";
    };
    /** @description Submit a job. */
    SessionSubmit: {
      /** @description Job ID. */
      id: string;
      request: components["schemas"]["JobRequest"];
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "submit";
    };
    /** @description The job succeeded. */
    SessionSucceeded: {
      /** @description Job ID. */
      id: string;
      outputs: components["schemas"]["SessionOutput"][];
      /** @description The validated request with defaults and `seed` filled in. */
      request: components["schemas"]["JobRequest"];
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "succeeded";
    };
    /** @description `Tracks` as JSON. */
    SessionTracksOutput: {
      /** @description Absolute path of the output file. */
      file: string;
      /** @enum {string} */
      mediaType: "application/json";
      name: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "tracks";
    };
    /** @description A `Transcript` as JSON. */
    SessionTranscriptOutput: {
      /** @description Absolute path of the output file. */
      file: string;
      /** @enum {string} */
      mediaType: "application/json";
      name: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "transcript";
    };
    SessionVideoOutput: {
      audio?: {
        channels: number;
        sampleRate: number;
      };
      /** @description Number of frames. */
      count: number;
      /** @description Absolute path of the output file. */
      file: string;
      fps: number;
      height: number;
      /** @enum {string} */
      mediaType: "video/webm";
      name: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "video";
      width: number;
    };
    /** @description The frames [start, end) of a video. */
    Shot: {
      end: number;
      start: number;
    };
    Shots: {
      /** @description The frame rate of the video. */
      fps: number;
      /** @description The shots, in order. */
      shots: components["schemas"]["Shot"][];
    };
    /** @description `Shots` as JSON. */
    ShotsOutput: {
      /** @enum {string} */
      mediaType: "application/json";
      name: string;
      path: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "shots";
    };
    SidonAudioEnhanceRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/audio.cpp-gguf/Sidon-GGUF/sidon-v0.1-f32.gguf",
         *       "sha256": "5af689683a8142764dd69c956a87455c34f8b685cce90ac4bcb722037bc8e360",
         *       "url": "https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/main/Sidon-GGUF/sidon-v0.1-f32.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default wav
         * @enum {string}
         */
        audio?: "wav" | "ogg";
      };
      inputs: {
        /** @description One speaker's speech, resynthesized to remove noise and reverberation and restore bandwidth; the output is 48 kHz mono. */
        audios: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "sidon/audio.enhance";
      params: Record<string, unknown>;
    };
    Siglip2ImageEmbedRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/siglip-gguf/siglip2-base-patch16-256-f16.gguf",
         *       "sha256": "de4be959cdd188bf5955c27c5a18c9a3fc62a8c8e8dd71029d4d7a228c1bd457",
         *       "url": "https://huggingface.co/shiwano/siglip-gguf/resolve/main/siglip2-base-patch16-256-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default json
         * @enum {string}
         */
        embedding?: "json";
      };
      inputs: {
        images: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "siglip2/image.embed";
      params: Record<string, unknown>;
    };
    Siglip2TextEmbedRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/siglip-gguf/siglip2-base-patch16-256-f16.gguf",
         *       "sha256": "de4be959cdd188bf5955c27c5a18c9a3fc62a8c8e8dd71029d4d7a228c1bd457",
         *       "url": "https://huggingface.co/shiwano/siglip-gguf/resolve/main/siglip2-base-patch16-256-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default json
         * @enum {string}
         */
        embedding?: "json";
      };
      inputs: {
        /** @description Lowercased; tokens past the 63rd are ignored. */
        prompt: string;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "siglip2/text.embed";
      params: Record<string, unknown>;
    };
    StableAudioAudioGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/audio.cpp-gguf/Stable-Audio-3-Medium-GGUF/stable-audio-3-medium-q8_0.gguf",
         *       "sha256": "d239eba564bd049b6fc0b103ee51cf179dc1a836ac7904c0d50088c6d45018a3",
         *       "url": "https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/main/Stable-Audio-3-Medium-GGUF/stable-audio-3-medium-q8_0.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default wav
         * @enum {string}
         */
        audio?: "wav" | "ogg";
      };
      inputs: {
        /**
         * @description Must not contain `|`.
         * @default
         */
        negativePrompt?: string;
        /** @description Must not contain `|`. */
        prompt: string;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "stable_audio/audio.generate";
      params: {
        /**
         * @description Has no effect at a cfgScale of 1.
         * @default 1
         */
        apgScale?: number;
        /** @default 1 */
        cfgScale?: number;
        /** @default 150 */
        duration?: number;
        /**
         * @default pingpong
         * @enum {string}
         */
        sampler?: "pingpong" | "euler";
        /** Format: int64 */
        seed?: number;
        /** @default 8 */
        steps?: number;
      };
    };
    Take: {
      audio: components["schemas"]["MediaRef"];
      text: string;
    };
    /** @description Where an object is in a frame of a video. */
    TrackedBox: {
      box: components["schemas"]["Box"];
      /** @description 0-based. */
      frame: number;
      /** @description From 0 to 1. */
      score: number;
    };
    Tracks: {
      /** @description The frame rate of the video. */
      fps: number;
      /** @description The objects, by `id`. */
      tracks: components["schemas"]["ObjectTrack"][];
    };
    /** @description `Tracks` as JSON. */
    TracksOutput: {
      /** @enum {string} */
      mediaType: "application/json";
      name: string;
      path: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "tracks";
    };
    Transcript: {
      /** @description The language's code, null when no speech was heard or the family did not identify it. */
      language: string | null;
      /** @description The transcript's parts in order, each a word, a character, a tokenizer piece or a speaker's turn by the family and the language. */
      spans: components["schemas"]["TranscriptSpan"][];
      text: string;
    };
    /** @description A `Transcript` as JSON. */
    TranscriptOutput: {
      /** @enum {string} */
      mediaType: "application/json";
      name: string;
      path: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "transcript";
    };
    TranscriptSpan: {
      /** @description Seconds from the start of the audio. */
      end: number;
      /** @description The speaker's label, null when the family does not tell speakers apart. */
      speaker: string | null;
      /** @description Seconds from the start of the audio. */
      start: number;
      text: string;
    };
    Transnet2VideoShotsRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/transnetv2-gguf/transnetv2-f32.gguf",
         *       "sha256": "c98467f82aa8fdf184034b1597f3d2c26d5e42f83b99e695fe2b07e44d16fd27",
         *       "url": "https://huggingface.co/shiwano/transnetv2-gguf/resolve/main/transnetv2-f32.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default json
         * @enum {string}
         */
        shots?: "json";
      };
      inputs: {
        videos: components["schemas"]["VideoInput"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "transnet2/video.shots";
      params: {
        /**
         * @description A frame with a higher score is part of a transition between two shots.
         * @default 0.5
         */
        scoreThreshold?: number;
      };
    };
    Upload: {
      /** Format: date-time */
      createdAt: string;
      /** @enum {string} */
      mediaType: "image/png" | "audio/wav" | "video/webm";
      /** Format: int64 */
      size: number;
      upload: components["schemas"]["UploadId"];
    };
    UploadId: string;
    VideoDepthAnythingVideoGeometryRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/video-depth-anything-gguf/video-depth-anything-small-f32.gguf",
         *       "sha256": "aa30812cf5e4ad003bd590c07199a8e8745a5051e075a65d61f4382b97915d1b",
         *       "url": "https://huggingface.co/shiwano/video-depth-anything-gguf/resolve/main/video-depth-anything-small-f32.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats: the key of one output, the first by default. */
      formats?:
        | {
            /** @description The 0-based frames to also return, as PNG and in this order. A negative one counts from the end: -1 is the last. */
            frames?: number[];
            /**
             * @default webm
             * @enum {string}
             */
            video?: "webm";
          }
        | {
            /**
             * @default png
             * @enum {string}
             */
            images: "png";
          }
        | {
            /** @description The 0-based frame to return. A negative one counts from the end: -1 is the last. */
            frame: number;
            /**
             * @default png
             * @enum {string}
             */
            image: "png";
          }
        | {
            /**
             * @default f32
             * @enum {string}
             */
            raster: "f32";
          };
      inputs: {
        /** @description One shot, of up to 1227133513 pixels in all its frames: about 590 at 1920x1080. `raster` holds the relative inverse depth of every frame, larger where nearer, on a scale of its own in every video. The other formats are gray, from black at the smallest value in the video to white at the largest. */
        videos: components["schemas"]["VideoInput"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "video_depth_anything/video.geometry";
      params: {
        /**
         * @description The short side the frames are resized to for the model, reduced for a video wider or taller than 16:9.
         * @default 518
         */
        inputSize?: number;
      };
    };
    VideoInput:
      | components["schemas"]["MediaRef"]
      | {
          audio?: components["schemas"]["MediaRef"];
          fps: number;
          frames: components["schemas"]["MediaRef"][];
        };
    VideoOutput: {
      audio?: {
        channels: number;
        sampleRate: number;
      };
      /** @description Number of frames. */
      count: number;
      fps: number;
      height: number;
      /** @enum {string} */
      mediaType: "video/webm";
      name: string;
      path: string;
      sha256: string;
      /** Format: int64 */
      size: number;
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      type: "video";
      width: number;
    };
    VitmatteImageMatteRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/shiwano/vitmatte-gguf/vitmatte-small-composition-1k-f16.gguf",
         *       "sha256": "957981ea2d4dfb8843c453473466b40f69eaebdd64d091e2fdb338db6bdf627c",
         *       "url": "https://huggingface.co/shiwano/vitmatte-gguf/resolve/main/vitmatte-small-composition-1k-f16.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        images: components["schemas"]["MediaRef"][];
        /** @description A grayscale trimap at the size of `images`: 0 for background, 128 for unknown and 255 for foreground. Only unknown pixels receive predicted alpha. With `trimapRadius`, a binary mask of 0 and 255. */
        masks: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "vitmatte/image.matte";
      params: {
        /**
         * @description The edge of the square the image is resized to for the model.
         * @default 1024
         */
        inputSize?: number;
        /** @description Turns the binary mask into a trimap: a pixel whose square neighborhood of this radius is all 255 is foreground, all 0 is background, and mixed is unknown. Omitted, `masks` is the trimap. */
        trimapRadius?: number;
      };
    };
    VoiceIsolatorAudioEnhanceRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Etherll/voice-isolator-GGUF/voice-isolator-offline-f32.gguf",
         *       "sha256": "2ad7c614f2a1b8258f314167a62e124683c2a28511b0c5b17cda4625fde9ca54",
         *       "url": "https://huggingface.co/Etherll/voice-isolator-GGUF/resolve/main/voice-isolator-offline-f32.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default wav
         * @enum {string}
         */
        audio?: "wav" | "ogg";
      };
      inputs: {
        /** @description The foreground voice is kept as it is and other sound removed; the output is 48 kHz mono. */
        audios: components["schemas"]["MediaRef"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "voice_isolator/audio.enhance";
      params: Record<string, unknown>;
    };
    VoiceReference: {
      audio: components["schemas"]["MediaRef"];
      /** @description What `audio` says, without speaker tags. */
      text?: string;
    };
    Voxcpm2AudioSpeechRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/audio.cpp-gguf/VoxCPM2-GGUF/voxcpm2-q8_0.gguf",
         *       "sha256": "8df1faf274e1bdeedef1fd9ddd6aba6632536f66f2e080991d2352af35ceef72",
         *       "url": "https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/main/VoxCPM2-GGUF/voxcpm2-q8_0.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default wav
         * @enum {string}
         */
        audio?: "wav" | "ogg";
      };
      inputs: {
        /** @description Natural-language description of the voice. */
        instruct?: string;
        prompt: string;
        /**
         * @description The voice. With `text`, the speech continues the recording.
         * @default []
         */
        references?: components["schemas"]["VoiceReference"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "voxcpm2/audio.speech";
      params: {
        /** @default 2 */
        cfgScale?: number;
        /** @default 4096 */
        maxTokens?: number;
        /** Format: int64 */
        seed?: number;
        /** @default 10 */
        steps?: number;
      };
    };
    Yue2AudioGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/Yue2-3B-GGUF/sidecars/yue2-generation-config.json",
         *       "sha256": "203830cebde6e3644eb291925362990d198e66c3b6006cd11f1aaa21904bcc61",
         *       "url": "https://huggingface.co/audio-cpp/Yue2-3B-GGUF/resolve/main/sidecars/yue2-generation-config.json"
         *     }
         */
        generationConfig?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/Yue2-3B-GGUF/yue2-3b-q8_0.gguf",
         *       "sha256": "52be345b5155bf9ef0b2411e7df8d1d2b8e13b6d977a2f70c35612ec69b1f591",
         *       "url": "https://huggingface.co/audio-cpp/Yue2-3B-GGUF/resolve/main/yue2-3b-q8_0.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/Yue2-3B-GGUF/sidecars/yue2-model-config.json",
         *       "sha256": "ad3477bbef890bf98ae196c1e4b44779494a6231c4ab66f32708eabadf265329",
         *       "url": "https://huggingface.co/audio-cpp/Yue2-3B-GGUF/resolve/main/sidecars/yue2-model-config.json"
         *     }
         */
        modelConfig?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/Yue2-3B-GGUF/sidecars/yue2-qwen.tiktoken",
         *       "sha256": "b2b1b8dfb5cc5f024bafc373121c6aba3f66f9a5a0269e243470a1de16a33186",
         *       "url": "https://huggingface.co/audio-cpp/Yue2-3B-GGUF/resolve/main/sidecars/yue2-qwen.tiktoken"
         *     }
         */
        tokenizer?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/Yue2-3B-GGUF/yue2-vae-f16.gguf",
         *       "sha256": "d4f4a05d8f291ae820cd1e43609da3fa91b56465810091a2b08c3350b751719d",
         *       "url": "https://huggingface.co/audio-cpp/Yue2-3B-GGUF/resolve/main/yue2-vae-f16.gguf"
         *     }
         */
        vae?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/audio-cpp/Yue2-3B-GGUF/sidecars/yue2-vae-config.json",
         *       "sha256": "f0191bb9694009956de44e0c361a6f1334760be4c8f848e599bde242a54a0970",
         *       "url": "https://huggingface.co/audio-cpp/Yue2-3B-GGUF/resolve/main/sidecars/yue2-vae-config.json"
         *     }
         */
        vaeConfig?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default wav
         * @enum {string}
         */
        audio?: "wav" | "ogg";
      };
      inputs: {
        lyrics: string;
        prompt: string;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "yue2/audio.generate";
      params: {
        /** @description Omitted uses the value in components.generationConfig. */
        abcRepetitionPenalty?: number;
        /** @description Omitted uses the value in components.generationConfig. */
        abcTemperature?: number;
        /** @description Omitted uses the value in components.generationConfig. */
        abcTopK?: number;
        /** @description Omitted uses the value in components.generationConfig. */
        abcTopP?: number;
        /** @default 120 */
        bpm?: number;
        /** @default 1 */
        cfgScale?: number;
        /** @description Guidance of the lyrics apart from the style. Omitted uses cfgScale. */
        lyricsCfgScale?: number;
        /**
         * @description Seconds. A longer song is cut after it is generated, so a lower value does not shorten the job.
         * @default 360
         */
        maxDuration?: number;
        /**
         * @default full
         * @enum {string}
         */
        mode?: "full" | "melody";
        /** Format: int64 */
        seed?: number;
        /** @description Omitted uses the value in components.generationConfig. */
        semanticRepetitionPenalty?: number;
        /** @description Omitted uses the value in components.generationConfig. */
        semanticTemperature?: number;
        /** @description Omitted uses the value in components.generationConfig. */
        semanticTopK?: number;
        /** @description Omitted uses the value in components.generationConfig. */
        semanticTopP?: number;
        /** @default 8 */
        steps?: number;
      };
    };
    ZImageImageGenerateRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Z-Image-Turbo/split_files/diffusion_models/z_image_turbo_int8_convrot.safetensors",
         *       "sha256": "be517ebd47c912a5626a588e1aeea43e6be4a43c0cdcd2b48a2a780d9f358635",
         *       "url": "https://huggingface.co/Comfy-Org/Z-Image-Turbo/resolve/main/split_files/diffusion_models/z_image_turbo_int8_convrot.safetensors"
         *     }
         */
        diffusionModel?: components["schemas"]["ComponentWithLoras"];
        /**
         * @default {
         *       "file": "huggingface.co/Qwen/Qwen3-4B-GGUF/Qwen3-4B-Q8_0.gguf",
         *       "sha256": "8c2f07f26af9747e41988551106f149b03eb9b5cb6df636027b6bf6278473300",
         *       "url": "https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/main/Qwen3-4B-Q8_0.gguf"
         *     }
         */
        llm?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Comfy-Org/Z-Image-Turbo/split_files/vae/ae.safetensors",
         *       "sha256": "afc8e28272cd15db3919bacdb6918ce9c1ed22e96cb12c4d5ed0fba823529e38",
         *       "url": "https://huggingface.co/Comfy-Org/Z-Image-Turbo/resolve/main/split_files/vae/ae.safetensors"
         *     }
         */
        vae?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default png
         * @enum {string}
         */
        image?: "png";
      };
      inputs: {
        height: number;
        prompt: string;
        width: number;
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "z_image/image.generate";
      params: {
        /** @default 1 */
        cfgScale?: number;
        /** @description How much noise the sampler adds at each step. Only ddim_trailing, dpm++2s_a, er_sde, euler_a, euler_ge, res_2s, res_multistep and tcd use it, and er_sde adds either none at 0 or all of it. Omitted uses 1 for dpm++2s_a, er_sde and euler_a, and 0 for the others. */
        eta?: number;
        /**
         * @default res_multistep
         * @enum {string}
         */
        sampler?:
          | "euler"
          | "euler_a"
          | "heun"
          | "dpm2"
          | "dpm++2s_a"
          | "dpm++2m"
          | "dpm++2mv2"
          | "ipndm"
          | "ipndm_v"
          | "lcm"
          | "ddim_trailing"
          | "tcd"
          | "res_multistep"
          | "res_2s"
          | "er_sde"
          | "euler_cfg_pp"
          | "euler_ge"
          | "lms";
        /**
         * @default simple
         * @enum {string}
         */
        scheduler?:
          | "discrete"
          | "karras"
          | "exponential"
          | "sgm_uniform"
          | "simple"
          | "smoothstep"
          | "kl_optimal"
          | "lcm"
          | "bong_tangent"
          | "ltx2"
          | "logit_normal"
          | "flux2"
          | "flux"
          | "beta"
          | "llada_image";
        /** Format: int64 */
        seed?: number;
        /** @description Omitted uses the model's. The flux, flux2, llada_image, logit_normal and ltx2 schedulers ignore it. */
        shift?: number;
        /** @default 8 */
        steps?: number;
      };
    };
    Zonos2AudioSpeechRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Zyphra/ZONOS2-GGUF/dac.gguf",
         *       "sha256": "b5330fc112cfac5e7bae511a5083915ce5028899de4d7a4193dcc5874063532c",
         *       "url": "https://huggingface.co/Zyphra/ZONOS2-GGUF/resolve/main/dac.gguf"
         *     }
         */
        dac?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Zyphra/ZONOS2-GGUF/zonos2-q8_0.gguf",
         *       "sha256": "42dbdc642936bee4c9b0ed3045eadd815aba2166038d41b9abd04d683e911fb4",
         *       "url": "https://huggingface.co/Zyphra/ZONOS2-GGUF/resolve/main/zonos2-q8_0.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Zyphra/ZONOS2-GGUF/spk-encoder.gguf",
         *       "sha256": "284849980047a811e2c2a13ce7527c8a6a286021df152e5325533d783240eb6d",
         *       "url": "https://huggingface.co/Zyphra/ZONOS2-GGUF/resolve/main/spk-encoder.gguf"
         *     }
         */
        speakerEncoder?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default wav
         * @enum {string}
         */
        audio?: "wav" | "ogg";
      };
      inputs: {
        prompt: string;
        /** @description The voice, without `text`. */
        references: components["schemas"]["VoiceReference"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "zonos2/audio.speech";
      params: {
        /** @default true */
        accurateMode?: boolean;
        /** @default false */
        cleanSpeakerBackground?: boolean;
        /** @default 1024 */
        maxTokens?: number;
        /**
         * @description Drops candidates less likely than this fraction of the most likely one.
         * @default 0.18
         */
        minP?: number;
        /**
         * @description How many of the leading codebooks repetitionPenalty applies to.
         * @default 8
         */
        repetitionCodebooks?: number;
        /** @default 1.2 */
        repetitionPenalty?: number;
        /**
         * @description Frames of history that repetitionPenalty looks at. 0 disables the penalty.
         * @default 50
         */
        repetitionWindow?: number;
        /** Format: int64 */
        seed?: number;
        /** @description Speaking rate, from the slowest to the fastest. Omitted leaves it to the model. */
        speakingRateBucket?: number;
        /** @default 1.15 */
        temperature?: number;
        /** @default 106 */
        topK?: number;
        /**
         * @description 0 keeps every candidate.
         * @default 0
         */
        topP?: number;
      };
    };
    Zonos3AudioSpeechRequest: {
      components?: {
        /**
         * @default {
         *       "file": "huggingface.co/Zyphra/ZONOS3-Mini/gguf/zac-keep2.gguf",
         *       "sha256": "834e5b70b88294afc3c702a478487e0664dcc6b574c16fc6167d72444aabeafd",
         *       "url": "https://huggingface.co/Zyphra/ZONOS3-Mini/resolve/main/gguf/zac-keep2.gguf"
         *     }
         */
        decoder?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Zyphra/ZONOS3-Mini/gguf/backbone-ptq.gguf",
         *       "sha256": "66fceb6d73a8c30bde80249e4112bb308380ab7f3384fa11c8e4048115e4ceec",
         *       "url": "https://huggingface.co/Zyphra/ZONOS3-Mini/resolve/main/gguf/backbone-ptq.gguf"
         *     }
         */
        model?: components["schemas"]["Component"];
        /**
         * @default {
         *       "file": "huggingface.co/Zyphra/ZONOS3-Mini/gguf/spk-encoder.gguf",
         *       "sha256": "9539f340b70be246005403b9c254732e180e85e0b3c57fb1973f0d6bc6c59bdc",
         *       "url": "https://huggingface.co/Zyphra/ZONOS3-Mini/resolve/main/gguf/spk-encoder.gguf"
         *     }
         */
        speakerEncoder?: components["schemas"]["Component"];
      };
      /** @description Output formats. */
      formats?: {
        /**
         * @default wav
         * @enum {string}
         */
        audio?: "wav" | "ogg";
      };
      inputs: {
        prompt: string;
        /**
         * @description The voice, without `text`.
         * @default []
         */
        references?: components["schemas"]["VoiceReference"][];
      };
      /**
       * @description discriminator enum property added by openapi-typescript
       * @enum {string}
       */
      kind: "zonos3/audio.speech";
      params: {
        /** @default 1 */
        cfgScale?: number;
        /** @description Target bandwidth in Hz. Omitted leaves it to the model. */
        fmax?: number;
        /**
         * @default en_us
         * @enum {string}
         */
        language?: "en_us" | "en_gb" | "fr_fr" | "de" | "es" | "it" | "pt_br" | "ja" | "cmn" | "ko";
        /** @description Target loudness in LUFS. Omitted leaves it to the model. */
        loudness?: number;
        /** @default 2000 */
        maxTokens?: number;
        /**
         * @description Drops candidates less likely than this fraction of the most likely one.
         * @default 0
         */
        minP?: number;
        /**
         * @description How many of the leading codebooks repetitionPenalty applies to.
         * @default 6
         */
        repetitionCodebooks?: number;
        /** @default 2.4 */
        repetitionPenalty?: number;
        /**
         * @description Frames of history that repetitionPenalty looks at.
         * @default 96
         */
        repetitionWindow?: number;
        /** Format: int64 */
        seed?: number;
        /** @description UTF-8 bytes of text per second. Omitted leaves it to the model. */
        speakingRate?: number;
        /** @default 0.75 */
        temperature?: number;
        /** @default 80 */
        topK?: number;
        /**
         * @description 0 keeps every candidate.
         * @default 0.69
         */
        topP?: number;
      };
    };
  };
  responses: {
    /** @description Deleted. */
    Empty: {
      headers: {
        [name: string]: unknown;
      };
      content: {
        "application/json": Record<string, unknown>;
      };
    };
    /** @description Error. */
    Error: {
      headers: {
        [name: string]: unknown;
      };
      content: {
        "application/json": components["schemas"]["Error"];
      };
    };
    /** @description Server state. */
    Health: {
      headers: {
        [name: string]: unknown;
      };
      content: {
        "application/json": components["schemas"]["Health"];
      };
    };
    /** @description Job state. */
    Job: {
      headers: {
        [name: string]: unknown;
      };
      content: {
        "application/json": components["schemas"]["Job"];
      };
    };
    /** @description Output file. */
    Media: {
      headers: {
        [name: string]: unknown;
      };
      content: {
        "application/json": components["schemas"]["Transcript"] | components["schemas"]["Beats"];
        "audio/ogg": string;
        "audio/wav": string;
        "image/png": string;
        "video/webm": string;
      };
    };
  };
  parameters: {
    JobId: string;
    /** @description `name` of an entry in the job's `outputs`. */
    OutputName: string;
  };
  requestBodies: never;
  headers: never;
  pathItems: never;
}
export type S = components["schemas"];
/**
 * Where `save` moved each session file, and the file's identity there, so a resubmitted job's
 * outputs point to it.
 */
export type Moves = Map<
  string,
  {
    path: string;
    dev: number;
    ino: number;
  }
>;
declare class GGenFile {
  #private;
  readonly name: string;
  readonly mediaType: string;
  readonly size: number;
  readonly sha256: string;
  constructor(
    output: {
      name: string;
      mediaType: string;
      size: number;
      sha256: string;
      file: string;
    },
    moves?: Moves,
  );
  /** Absolute path of the file. Removed at `close` unless saved. */
  get file(): string;
  bytes(): Promise<Uint8Array>;
  stream(): ReadableStream<Uint8Array>;
  /** Moves the file to `path`; `file` is `path` afterwards, also in a resubmitted job's result. */
  save(path: string): Promise<void>;
}
declare class GGenImage extends GGenFile {
  readonly width: number;
  readonly height: number;
  constructor(output: S["SessionImageOutput"], moves?: Moves);
}
declare class GGenAudio extends GGenFile {
  readonly sampleRate: number;
  readonly channels: number;
  constructor(output: S["SessionAudioOutput"], moves?: Moves);
}
declare class GGenVideo extends GGenFile {
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  /** Number of frames. */
  readonly count: number;
  readonly audio:
    | {
        sampleRate: number;
        channels: number;
      }
    | undefined;
  constructor(output: S["SessionVideoOutput"], moves?: Moves);
}
export type GGenTranscriptContent = S["Transcript"];
declare class GGenTranscript extends GGenFile {
  constructor(output: S["SessionTranscriptOutput"], moves?: Moves);
  read(): Promise<GGenTranscriptContent>;
}
export type GGenBeatsContent = S["Beats"];
declare class GGenBeats extends GGenFile {
  constructor(output: S["SessionBeatsOutput"], moves?: Moves);
  read(): Promise<GGenBeatsContent>;
}
declare class GGenRaster extends GGenFile {
  readonly width: number;
  readonly height: number;
  readonly channels: number;
  readonly dtype: "float32";
  readonly byteOrder: "little";
  readonly layout: "hwc";
  /** The number of frames, for video. */
  readonly count: number | undefined;
  /** For video. */
  readonly fps: number | undefined;
  constructor(output: S["SessionRasterOutput"], moves?: Moves);
}
export type GGenIntrinsicsContent = S["Intrinsics"];
declare class GGenIntrinsics extends GGenFile {
  constructor(output: S["SessionIntrinsicsOutput"], moves?: Moves);
  read(): Promise<GGenIntrinsicsContent>;
}
export type GGenEmbeddingContent = S["Embedding"];
declare class GGenEmbedding extends GGenFile {
  constructor(output: S["SessionEmbeddingOutput"], moves?: Moves);
  read(): Promise<GGenEmbeddingContent>;
}
export type GGenDetectionsContent = S["Detections"];
declare class GGenDetections extends GGenFile {
  constructor(output: S["SessionDetectionsOutput"], moves?: Moves);
  read(): Promise<GGenDetectionsContent>;
}
export type GGenShotsContent = S["Shots"];
declare class GGenShots extends GGenFile {
  constructor(output: S["SessionShotsOutput"], moves?: Moves);
  read(): Promise<GGenShotsContent>;
}
export type GGenTracksContent = S["Tracks"];
declare class GGenTracks extends GGenFile {
  constructor(output: S["SessionTracksOutput"], moves?: Moves);
  read(): Promise<GGenTracksContent>;
}
declare class GGenImages {
  readonly name: string;
  readonly mediaType: string;
  readonly count: number;
  readonly width: number;
  readonly height: number;
  readonly fps: number | undefined;
  readonly items: GGenImage[];
  constructor(output: S["SessionImagesOutput"], moves?: Moves);
}
type S$1 = components["schemas"];
export interface GGenKinds {
  "ace_step/audio.generate": {
    request: S$1["AceStepAudioGenerateRequest"];
    outputs: {
      audio: GGenAudio;
    };
    formatOutputs: {};
  };
  "anima/image.generate": {
    request: S$1["AnimaImageGenerateRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "anyline/image.lineart": {
    request: S$1["AnylineImageLineartRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "beat_this/audio.beats": {
    request: S$1["BeatThisAudioBeatsRequest"];
    outputs: {
      beats: GGenBeats;
    };
    formatOutputs: {};
  };
  "ben2/image.matte": {
    request: S$1["Ben2ImageMatteRequest"];
    outputs: {
      image: GGenImage;
      mask: GGenImage;
    };
    formatOutputs: {};
  };
  "birefnet/image.matte": {
    request: S$1["BirefnetImageMatteRequest"];
    outputs: {
      image: GGenImage;
      mask: GGenImage;
    };
    formatOutputs: {};
  };
  "birefnet:matting/image.matte": {
    request: S$1["BirefnetMattingImageMatteRequest"];
    outputs: {
      image: GGenImage;
      mask: GGenImage;
    };
    formatOutputs: {};
  };
  "bs_roformer/audio.separate": {
    request: S$1["BsRoformerAudioSeparateRequest"];
    outputs: {
      instrumental: GGenAudio;
      vocals: GGenAudio;
    };
    formatOutputs: {};
  };
  "cohere_asr2/audio.transcribe": {
    request: S$1["CohereAsr2AudioTranscribeRequest"];
    outputs: {
      transcript: GGenTranscript;
    };
    formatOutputs: {};
  };
  "depth_anything3/image.geometry": {
    request: S$1["DepthAnything3ImageGeometryRequest"];
    outputs: {
      confidence: GGenRaster;
      depth: GGenRaster;
      intrinsics: GGenIntrinsics;
      points: GGenRaster;
    };
    formatOutputs: {};
  };
  "dinov2/image.embed": {
    request: S$1["Dinov2ImageEmbedRequest"];
    outputs: {
      embedding: GGenEmbedding;
    };
    formatOutputs: {};
  };
  "fibo2/image.edit": {
    request: S$1["Fibo2ImageEditRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "fibo2/image.generate": {
    request: S$1["Fibo2ImageGenerateRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "fish_drama3/audio.speech": {
    request: S$1["FishDrama3AudioSpeechRequest"];
    outputs: {
      audio: GGenAudio;
    };
    formatOutputs: {};
  };
  "flux3/image.edit": {
    request: S$1["Flux3ImageEditRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "flux3/image.generate": {
    request: S$1["Flux3ImageGenerateRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "htdemucs/audio.separate": {
    request: S$1["HtdemucsAudioSeparateRequest"];
    outputs: {
      bass: GGenAudio;
      drums: GGenAudio;
      other: GGenAudio;
      vocals: GGenAudio;
    };
    formatOutputs: {};
  };
  "ideogram4/image.generate": {
    request: S$1["Ideogram4ImageGenerateRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "irodori_tts/audio.speech": {
    request: S$1["IrodoriTtsAudioSpeechRequest"];
    outputs: {
      audio: GGenAudio;
    };
    formatOutputs: {};
  };
  "kandinsky_imagesr/image.upscale": {
    request: S$1["KandinskyImagesrImageUpscaleRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "krea2/image.generate": {
    request: S$1["Krea2ImageGenerateRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "lama/image.inpaint": {
    request: S$1["LamaImageInpaintRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "ltx2/video.generate": {
    request: S$1["Ltx2VideoGenerateRequest"];
    outputs: {
      video: GGenVideo;
    };
    formatOutputs: {
      VideoFrames: {
        frames: GGenImages;
        video: GGenVideo;
      };
      Frames: {
        frames: GGenImages;
      };
      Frame: {
        image: GGenImage;
      };
      Audio: {
        audio: GGenAudio;
      };
    };
  };
  "ltx2:base/video.generate": {
    request: S$1["Ltx2BaseVideoGenerateRequest"];
    outputs: {
      video: GGenVideo;
    };
    formatOutputs: {
      VideoFrames: {
        frames: GGenImages;
        video: GGenVideo;
      };
      Frames: {
        frames: GGenImages;
      };
      Frame: {
        image: GGenImage;
      };
      Audio: {
        audio: GGenAudio;
      };
    };
  };
  "minimax_h3/video.generate": {
    request: S$1["MinimaxH3VideoGenerateRequest"];
    outputs: {
      video: GGenVideo;
    };
    formatOutputs: {
      VideoFrames: {
        frames: GGenImages;
        video: GGenVideo;
      };
      Frames: {
        frames: GGenImages;
      };
      Frame: {
        image: GGenImage;
      };
      Audio: {
        audio: GGenAudio;
      };
    };
  };
  "minimax_h3:base/video.generate": {
    request: S$1["MinimaxH3BaseVideoGenerateRequest"];
    outputs: {
      video: GGenVideo;
    };
    formatOutputs: {
      VideoFrames: {
        frames: GGenImages;
        video: GGenVideo;
      };
      Frames: {
        frames: GGenImages;
      };
      Frame: {
        image: GGenImage;
      };
      Audio: {
        audio: GGenAudio;
      };
    };
  };
  "minimax_h3:ref2va/video.generate": {
    request: S$1["MinimaxH3Ref2vaVideoGenerateRequest"];
    outputs: {
      video: GGenVideo;
    };
    formatOutputs: {
      VideoFrames: {
        frames: GGenImages;
        video: GGenVideo;
      };
      Frames: {
        frames: GGenImages;
      };
      Frame: {
        image: GGenImage;
      };
      Audio: {
        audio: GGenAudio;
      };
    };
  };
  "minimax_h3:ref2va_base/video.generate": {
    request: S$1["MinimaxH3Ref2vaBaseVideoGenerateRequest"];
    outputs: {
      video: GGenVideo;
    };
    formatOutputs: {
      VideoFrames: {
        frames: GGenImages;
        video: GGenVideo;
      };
      Frames: {
        frames: GGenImages;
      };
      Frame: {
        image: GGenImage;
      };
      Audio: {
        audio: GGenAudio;
      };
    };
  };
  "minimax_h3_image/image.edit": {
    request: S$1["MinimaxH3ImageImageEditRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "minimax_music3/audio.generate": {
    request: S$1["MinimaxMusic3AudioGenerateRequest"];
    outputs: {
      audio: GGenAudio;
    };
    formatOutputs: {};
  };
  "moge2/image.geometry": {
    request: S$1["Moge2ImageGeometryRequest"];
    outputs: {
      depth: GGenRaster;
      intrinsics: GGenIntrinsics;
      mask: GGenImage;
      normal: GGenRaster;
      points: GGenRaster;
    };
    formatOutputs: {};
  };
  "moge3/image.geometry": {
    request: S$1["Moge3ImageGeometryRequest"];
    outputs: {
      depth: GGenRaster;
      intrinsics: GGenIntrinsics;
      mask: GGenImage;
      normal: GGenRaster;
      points: GGenRaster;
    };
    formatOutputs: {};
  };
  "moss_image/image.generate": {
    request: S$1["MossImageImageGenerateRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "moss_soundeffect/audio.generate": {
    request: S$1["MossSoundeffectAudioGenerateRequest"];
    outputs: {
      audio: GGenAudio;
    };
    formatOutputs: {};
  };
  "moss_transcribe_diarize/audio.transcribe": {
    request: S$1["MossTranscribeDiarizeAudioTranscribeRequest"];
    outputs: {
      transcript: GGenTranscript;
    };
    formatOutputs: {};
  };
  "nafnet/image.enhance": {
    request: S$1["NafnetImageEnhanceRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "nafnet:deblur/image.enhance": {
    request: S$1["NafnetDeblurImageEnhanceRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "qwen3_asr/audio.transcribe": {
    request: S$1["Qwen3AsrAudioTranscribeRequest"];
    outputs: {
      transcript: GGenTranscript;
    };
    formatOutputs: {};
  };
  "qwen3_tts/audio.speech": {
    request: S$1["Qwen3TtsAudioSpeechRequest"];
    outputs: {
      audio: GGenAudio;
    };
    formatOutputs: {};
  };
  "qwen3_tts:voicedesign/audio.speech": {
    request: S$1["Qwen3TtsVoicedesignAudioSpeechRequest"];
    outputs: {
      audio: GGenAudio;
    };
    formatOutputs: {};
  };
  "qwen_image2_1/image.edit": {
    request: S$1["QwenImage21ImageEditRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "qwen_image2_1/image.generate": {
    request: S$1["QwenImage21ImageGenerateRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "real_cugan/image.upscale": {
    request: S$1["RealCuganImageUpscaleRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "realesrgan/image.upscale": {
    request: S$1["RealesrganImageUpscaleRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "realesrgan:animevideov3/image.upscale": {
    request: S$1["RealesrganAnimevideov3ImageUpscaleRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "relay_vsr/video.upscale": {
    request: S$1["RelayVsrVideoUpscaleRequest"];
    outputs: {
      video: GGenVideo;
    };
    formatOutputs: {
      VideoFrames: {
        frames: GGenImages;
        video: GGenVideo;
      };
      Frames: {
        frames: GGenImages;
      };
      Frame: {
        image: GGenImage;
      };
      Audio: {
        audio?: GGenAudio;
      };
    };
  };
  "rf_detr/image.detect": {
    request: S$1["RfDetrImageDetectRequest"];
    outputs: {
      detections: GGenDetections;
    };
    formatOutputs: {};
  };
  "rf_detr/video.track": {
    request: S$1["RfDetrVideoTrackRequest"];
    outputs: {
      tracks: GGenTracks;
    };
    formatOutputs: {};
  };
  "rife/video.interpolate": {
    request: S$1["RifeVideoInterpolateRequest"];
    outputs: {
      video: GGenVideo;
    };
    formatOutputs: {
      VideoFrames: {
        frames: GGenImages;
        video: GGenVideo;
      };
      Frames: {
        frames: GGenImages;
      };
      Frame: {
        image: GGenImage;
      };
      Audio: {
        audio?: GGenAudio;
      };
    };
  };
  "sam/image.segment": {
    request: S$1["SamImageSegmentRequest"];
    outputs: {
      mask: GGenImage;
    };
    formatOutputs: {};
  };
  "sam2_1/image.segment": {
    request: S$1["Sam21ImageSegmentRequest"];
    outputs: {
      mask: GGenImage;
    };
    formatOutputs: {};
  };
  "sam2_1/video.segment": {
    request: S$1["Sam21VideoSegmentRequest"];
    outputs: {
      video: GGenVideo;
    };
    formatOutputs: {
      VideoFrames: {
        frames: GGenImages;
        video: GGenVideo;
      };
      Frames: {
        frames: GGenImages;
      };
      Frame: {
        image: GGenImage;
      };
    };
  };
  "sam3/image.segment": {
    request: S$1["Sam3ImageSegmentRequest"];
    outputs: {
      detections: GGenDetections;
      masks?: GGenImages;
    };
    formatOutputs: {};
  };
  "sam3_1/image.segment": {
    request: S$1["Sam31ImageSegmentRequest"];
    outputs: {
      detections: GGenDetections;
      masks?: GGenImages;
    };
    formatOutputs: {};
  };
  "sam3_1/video.segment": {
    request: S$1["Sam31VideoSegmentRequest"];
    outputs: {
      tracks: GGenTracks;
      video: GGenVideo;
    };
    formatOutputs: {
      VideoFrames: {
        frames: GGenImages;
        tracks: GGenTracks;
        video: GGenVideo;
      };
      Frames: {
        frames: GGenImages;
        tracks: GGenTracks;
      };
      Frame: {
        image: GGenImage;
        tracks: GGenTracks;
      };
    };
  };
  "seedvr2/video.upscale": {
    request: S$1["Seedvr2VideoUpscaleRequest"];
    outputs: {
      video: GGenVideo;
    };
    formatOutputs: {
      VideoFrames: {
        frames: GGenImages;
        video: GGenVideo;
      };
      Frames: {
        frames: GGenImages;
      };
      Frame: {
        image: GGenImage;
      };
      Audio: {
        audio?: GGenAudio;
      };
    };
  };
  "sidon/audio.enhance": {
    request: S$1["SidonAudioEnhanceRequest"];
    outputs: {
      audio: GGenAudio;
    };
    formatOutputs: {};
  };
  "siglip2/image.embed": {
    request: S$1["Siglip2ImageEmbedRequest"];
    outputs: {
      embedding: GGenEmbedding;
    };
    formatOutputs: {};
  };
  "siglip2/text.embed": {
    request: S$1["Siglip2TextEmbedRequest"];
    outputs: {
      embedding: GGenEmbedding;
    };
    formatOutputs: {};
  };
  "stable_audio/audio.generate": {
    request: S$1["StableAudioAudioGenerateRequest"];
    outputs: {
      audio: GGenAudio;
    };
    formatOutputs: {};
  };
  "transnet2/video.shots": {
    request: S$1["Transnet2VideoShotsRequest"];
    outputs: {
      shots: GGenShots;
    };
    formatOutputs: {};
  };
  "video_depth_anything/video.geometry": {
    request: S$1["VideoDepthAnythingVideoGeometryRequest"];
    outputs: {
      video: GGenVideo;
    };
    formatOutputs: {
      VideoFrames: {
        frames: GGenImages;
        video: GGenVideo;
      };
      Frames: {
        frames: GGenImages;
      };
      Frame: {
        image: GGenImage;
      };
      Raster: {
        depth: GGenRaster;
      };
    };
  };
  "vitmatte/image.matte": {
    request: S$1["VitmatteImageMatteRequest"];
    outputs: {
      image: GGenImage;
      mask: GGenImage;
    };
    formatOutputs: {};
  };
  "voice_isolator/audio.enhance": {
    request: S$1["VoiceIsolatorAudioEnhanceRequest"];
    outputs: {
      audio: GGenAudio;
    };
    formatOutputs: {};
  };
  "voxcpm2/audio.speech": {
    request: S$1["Voxcpm2AudioSpeechRequest"];
    outputs: {
      audio: GGenAudio;
    };
    formatOutputs: {};
  };
  "yue2/audio.generate": {
    request: S$1["Yue2AudioGenerateRequest"];
    outputs: {
      audio: GGenAudio;
    };
    formatOutputs: {};
  };
  "z_image/image.generate": {
    request: S$1["ZImageImageGenerateRequest"];
    outputs: {
      image: GGenImage;
    };
    formatOutputs: {};
  };
  "zonos2/audio.speech": {
    request: S$1["Zonos2AudioSpeechRequest"];
    outputs: {
      audio: GGenAudio;
    };
    formatOutputs: {};
  };
  "zonos3/audio.speech": {
    request: S$1["Zonos3AudioSpeechRequest"];
    outputs: {
      audio: GGenAudio;
    };
    formatOutputs: {};
  };
}
export type GGenKind = keyof GGenKinds;
export type GGenRequest<K extends GGenKind> = GGenKinds[K]["request"];
export type ReadonlyFrames<F> = F extends unknown
  ? {
      [P in keyof F]: F[P] extends number[] | undefined ? readonly number[] : F[P];
    }
  : never;
export type GGenFormats<K extends GGenKind> =
  GGenRequest<K> extends {
    formats?: infer F;
  }
    ? ReadonlyFrames<F>
    : undefined;
export type FormatOutputs<K extends GGenKind, Name extends string> =
  GGenKinds[K]["formatOutputs"] extends Record<Name, infer O> ? O : GGenKinds[K]["outputs"];
/** Optional `frames` give either shape. */
export type VideoResult<K extends GGenKind, F> = F extends {
  frames: readonly number[];
}
  ? FormatOutputs<K, "VideoFrames">
  : "frames" extends keyof F
    ? FormatOutputs<K, "VideoFrames"> | GGenKinds[K]["outputs"]
    : GGenKinds[K]["outputs"];
export type FormatResult<K extends GGenKind, F> = F extends {
  images: string;
}
  ? FormatOutputs<K, "Frames">
  : F extends {
        image: string;
      }
    ? FormatOutputs<K, "Frame">
    : F extends {
          audio: string;
        }
      ? FormatOutputs<K, "Audio">
      : F extends {
            raster: string;
          }
        ? FormatOutputs<K, "Raster">
        : VideoResult<K, F>;
export type GGenOutputs<K extends GGenKind, F> = F extends unknown ? FormatResult<K, F> : never;
/** With `formats` that may take more than one shape, the union of their outputs. */
export type GGenResult<K extends GGenKind, F = undefined> = GGenOutputs<K, F> & {
  /** The request as run, with defaults and `seed` filled in. */
  request: GGenRequest<K>;
};
export type Vec3 = [number, number, number];
/** A row-major 3×3 rotation. */
export type Mat3 = [number, number, number, number, number, number, number, number, number];
/** Two opposite corners, in metres of the room frame. */
export type Box = {
  min: Vec3;
  max: Vec3;
};
/** A box of one colour (`#rrggbb`), turned `yaw` degrees about its own centre. */
export type Block = Box & {
  color: string;
  yaw?: number;
};
export type Build = {
  hip: number;
  hipWidth: number;
  shoulder: number;
  shoulderWidth: number;
  neck: number;
  head: number;
  arm: [number, number];
  leg: [number, number];
  ankle: number;
  hand: number;
  stoop: number;
  girth: number;
};
declare const BODY: {
  adult: Build;
  child: {
    hip: number;
    hipWidth: number;
    shoulder: number;
    shoulderWidth: number;
    neck: number;
    head: number;
    arm: [number, number];
    leg: [number, number];
    ankle: number;
    hand: number;
    stoop: number;
    girth: number;
  };
  elderly: {
    stoop: number;
    girth: number;
    hip: number;
    hipWidth: number;
    shoulder: number;
    shoulderWidth: number;
    neck: number;
    head: number;
    arm: [number, number];
    leg: [number, number];
    ankle: number;
    hand: number;
  };
  stocky: {
    hipWidth: number;
    shoulderWidth: number;
    neck: number;
    girth: number;
    hip: number;
    shoulder: number;
    head: number;
    arm: [number, number];
    leg: [number, number];
    ankle: number;
    hand: number;
    stoop: number;
  };
};
export type Side = "L" | "R";
export type HeldThing = {
  /** Width, height and depth in metres. */
  size: Vec3;
  color: string;
  at: "chest" | "face";
};
export type Footing = {
  at: Vec3;
  knee?: Vec3;
  pitch?: number;
  toe?: number;
  off?: "seat";
};
export type Stance = Record<Side, Footing> & {
  lift?: number;
};
declare const STAND: {
  together: {
    L: {
      at: [number, number, number];
    };
    R: {
      at: [number, number, number];
    };
  };
  apart: Stance;
  stepL: {
    L: {
      at: [number, number, number];
      knee?: Vec3;
      pitch?: number;
      toe?: number;
      off?: "seat";
    };
    R: Footing;
  };
  stepR: {
    L: Footing;
    R: {
      at: [number, number, number];
      knee?: Vec3;
      pitch?: number;
      toe?: number;
      off?: "seat";
    };
  };
};
declare const SIT: {
  together: Stance;
  apart: Stance;
  crossedL: {
    L: Footing;
    R: Footing;
  };
  crossedR: {
    L: Footing;
    R: Footing;
  };
  stretched: Stance;
  tucked: Stance;
  crossLegged: {
    L: {
      at: [number, number, number];
      knee: [number, number, number];
      toe: number;
      off: "seat";
    };
    R: {
      at: [number, number, number];
      knee: [number, number, number];
      toe: number;
      off: "seat";
    };
  };
  kneeling: {
    lift: number;
    L: Footing;
    R: Footing;
  };
  kneesUp: Stance;
};
export type StandLegs = keyof typeof STAND;
export type SitLegs = keyof typeof SIT;
export type Shift = {
  out?: number;
  up?: number;
  forward?: number;
};
export type BodyShift = {
  left?: number;
  up?: number;
  forward?: number;
};
/**
 * What a figure does beyond its named pose, each added to what the pose gives. Shifts are metres
 * and turns degrees, left and right its own. `hips` moves the body over feet that stay; `elbows` and
 * `knees` swing the joint outward while the hand or foot stays; `toes` turns them out. A `lean` is
 * forward, a `nod` down, a `turn` and a `tilt` to its left.
 */
export type FigureAdjust = {
  hips?: BodyShift;
  torso?: {
    lean?: number;
    turn?: number;
    tilt?: number;
  };
  head?: {
    nod?: number;
    turn?: number;
    tilt?: number;
  };
  held?: BodyShift;
  hands?: Partial<Record<Side, Shift>>;
  elbows?: Partial<Record<Side, number>>;
  feet?: Partial<Record<Side, Shift>>;
  knees?: Partial<Record<Side, number>>;
  toes?: Partial<Record<Side, number>>;
};
export type Limb = {
  root: Vec3;
  bend: Vec3;
  end: Vec3;
};
export type Spine = (t: number) => {
  p: Vec3;
  turn: Mat3;
};
export type Reach = `${"hands" | "feet"}.${Side}`;
export type Joints = {
  build: Build;
  height: number;
  seated: boolean;
  hip: Vec3;
  spine: Spine;
  head: Vec3;
  headRotation: Mat3;
  chestRotation: Mat3;
  arms: Record<
    Side,
    Limb & {
      tip: Vec3;
    }
  >;
  legs: Record<
    Side,
    Limb & {
      foot: Mat3;
    }
  >;
  grip: Vec3 | null;
  misses: Partial<Record<Reach, number>>;
};
export type Surface = {
  positions: Vec3[];
  normals: Vec3[];
  indices: number[];
  color: string;
};
export type Profile = readonly (readonly [number, number, number?, number?])[];
declare class Dresser {
  readonly joints: Joints;
  readonly surfaces: Surface[];
  private readonly m;
  constructor(joints: Joints);
  private tube;
  ellipsoid(centre: Vec3, radii: Vec3, color: string, turn?: Mat3): void;
  bone(a: Vec3, b: Vec3, profile: Profile, color: string): void;
  torso(profile: Profile, color: string, open?: number): void;
  hang(profile: Profile, color: string, open?: number): void;
  limb({ root, bend, end }: Limb, upper: string, lower: string, r: number, ends: number): void;
  hand(side: Side, color: string): void;
  shoe(side: Side, color: string): void;
  head(at: Vec3, radii: Vec3, color: string): void;
  headRound(profile: readonly (readonly [number, number])[], back: number, color: string): void;
  headHoop(at: Vec3, radius: number, thickness: number, color: string): void;
  strip(points: readonly (readonly [number, number])[], half: number, color: string): void;
  held({ size, color, at }: HeldThing): void;
}
export type Draw = (d: Dresser, color: string) => void;
declare const HAIR: {
  short: Draw;
  balding: (d: Dresser, color: string) => void;
  bob: Draw;
  long: (d: Dresser, color: string) => void;
  bun: (d: Dresser, color: string) => void;
};
declare const TOP: {
  shirt: (d: Dresser, color: string) => void;
  hoodie: (d: Dresser, color: string) => void;
  jacket: (d: Dresser, color: string, inner: string) => void;
  longCoat: (d: Dresser, color: string, inner: string) => void;
};
declare const BOTTOM: {
  trousers: (d: Dresser, color: string) => void;
  skirt: (d: Dresser, color: string, skin: string, shins: string) => void;
  longSkirt: (d: Dresser, color: string, skin: string, shins: string) => void;
};
declare const EXTRA: {
  roundGlasses: {
    color: string;
    draw: (d: Dresser, color: string) => void;
  };
  hat: {
    color: string;
    draw: (d: Dresser, color: string) => void;
  };
  beard: {
    color: string;
    draw: (d: Dresser, color: string) => void;
  };
  tie: {
    color: string;
    draw: (d: Dresser, color: string) => void;
  };
};
/**
 * How a character reads as an outline and rough colours, one per character. Every colour is
 * `#rrggbb` and `height` is metres. A `top`'s third entry is what shows under a jacket or coat;
 * `legs` colours the legs under a skirt, `skin` when absent. `attach` adds an ellipsoid to the head
 * for an outline no part gives, `at` and `size` in radii of the head from its centre: +x its left,
 * +y up, +z where it faces.
 */
export type FigureLook = {
  body: keyof typeof BODY;
  height: number;
  skin: string;
  hair: readonly [keyof typeof HAIR, string];
  top: readonly [keyof typeof TOP, string, string?];
  bottom: readonly [keyof typeof BOTTOM, string];
  legs?: string;
  shoes?: string;
  extras?: readonly (readonly [keyof typeof EXTRA, string?])[];
  attach?: readonly {
    at: Vec3;
    size: Vec3;
    color: string;
  }[];
};
/** A pixel of the picture. */
export type PicturePoint = [x: number, y: number];
/**
 * One real height, which sets the room's scale: `from` a pixel on the floor, `to` one straight above
 * it on the same thing, `metres` the height between them.
 */
export type LayoutMeasure = {
  from: PicturePoint;
  to: PicturePoint;
  metres: number;
};
/** What a location's picture does not say about its room, in metres of the room's frame. */
export type LayoutSet = {
  measure?: LayoutMeasure;
  drop?: Box[];
  blocks?: Block[];
};
/** A pixel of the picture, standing for what it shows, or a place in the room in metres. */
export type LayoutPoint = PicturePoint | Vec3;
/**
 * A person in the room. `standAt` is the floor under a standing one, `seatAt` a place on the seat of
 * a seated one. `facing` is degrees from the picture's camera: 0 toward it, positive toward the
 * picture's right. `legs` names how they are placed, `together` when absent — `crossedL` the left
 * over the right, `stepL` the left ahead; `crossLegged`, `kneeling` and `kneesUp` rest on the seat
 * itself, the floor or a couch. `hands` puts its own left or right hand on a thing, over what `arms`
 * and `holds` say, the body leaning as far as that needs; `feet` stands a foot on one, over `legs`.
 * `looksAt` turns the head. `adjust` moves what all of these give.
 */
export type LayoutFigure = {
  look: FigureLook;
  facing: number;
  holds?: HeldThing;
  hands?: {
    L?: LayoutPoint;
    R?: LayoutPoint;
  };
  feet?: {
    L?: LayoutPoint;
    R?: LayoutPoint;
  };
  looksAt?: LayoutPoint;
  adjust?: FigureAdjust;
} & (
  | {
      pose: "stand";
      standAt: LayoutPoint;
      legs?: StandLegs;
      arms?: "down";
    }
  | {
      pose: "sit";
      seatAt: LayoutPoint;
      legs?: SitLegs;
      arms?: "down" | "lap";
    }
);
/**
 * `about` is the point the camera turns around and looks at — a pixel of the picture, or a place in
 * the room in metres — and `aim` the height it looks at there instead. `yaw` turns it from the
 * picture's camera in degrees, rightward; `distance` is how far off it stands on the floor, `eye`
 * how high (the picture camera's height when absent). What is nearer than `near` is not drawn.
 */
export type LayoutCamera = {
  about: PicturePoint | Vec3;
  yaw: number;
  distance: number;
  eye?: number;
  aim?: number;
  fovY: number;
  near?: number;
};
/** A window of the picture, in its pixels, from the picture's own camera; people stand in it. */
export type LayoutCrop = {
  crop: [x: number, y: number, width: number, height: number];
};
export type OrbitCamera = Omit<LayoutCamera, "fovY"> & {
  fovY?: number;
};
export type MeasuredSet = LayoutSet & {
  measure: LayoutMeasure;
};
/** A setup's frame, which its plate's layout and its keyframes' share. */
export type LayoutFrame = {
  picture: MediaAsset<"image">;
  camera: OrbitCamera | LayoutCrop;
  set: MeasuredSet;
};
export type ImageLayoutInputs = {
  picture: MediaAsset<"image">;
  width?: number;
  height?: number;
} & (
  | {
      camera: LayoutCrop;
      set?: LayoutSet;
      figures?: undefined;
    }
  | {
      camera: OrbitCamera | LayoutCrop;
      set: MeasuredSet;
      figures?: LayoutFigure[];
    }
);
export declare const imageLayout: AssetAdapter<ImageLayoutInputs, "image">;
declare const ScriptLineSchema: z.ZodUnion<
  [
    z.ZodObject<
      {
        character: z.ZodString;
        text: z.ZodString;
        acting: z.ZodOptional<z.ZodString>;
      },
      "strip",
      z.ZodTypeAny,
      {
        text: string;
        character: string;
        acting?: string | undefined;
      },
      {
        text: string;
        character: string;
        acting?: string | undefined;
      }
    >,
    z.ZodObject<
      {
        speaker: z.ZodString;
        text: z.ZodString;
        acting: z.ZodOptional<z.ZodNever>;
      },
      "strip",
      z.ZodTypeAny,
      {
        text: string;
        speaker: string;
        acting?: undefined;
      },
      {
        text: string;
        speaker: string;
        acting?: undefined;
      }
    >,
    z.ZodObject<
      {
        narration: z.ZodString;
        acting: z.ZodOptional<z.ZodNever>;
      },
      "strip",
      z.ZodTypeAny,
      {
        narration: string;
        acting?: undefined;
      },
      {
        narration: string;
        acting?: undefined;
      }
    >,
  ]
>;
export type ScriptLine = z.infer<typeof ScriptLineSchema>;
export type WhoOf<L> = L extends {
  character: infer C extends string;
}
  ? C
  : L extends {
        speaker: string;
      }
    ? "speaker"
    : "narration";
export type TextOf<L> = L extends {
  narration: infer N extends string;
}
  ? N
  : L extends {
        text: infer T extends string;
      }
    ? T
    : string;
export type SpeakerOf<S extends readonly unknown[]> = WhoOf<S[number]>;
export type TextsBy<
  S extends readonly unknown[],
  W extends string,
  Acc extends readonly string[] = [],
> = S extends readonly [infer H, ...infer T]
  ? TextsBy<T, W, WhoOf<H> extends W ? [...Acc, TextOf<H>] : Acc>
  : S extends readonly []
    ? Acc
    : readonly string[];
/**
 * What a stage's `build`/`animatic` receives as `script`: the shot's words keyed by who says them
 * (`script.cat[0]`, `script.narration[0]`).
 */
export type ShotScript<S extends readonly ScriptLine[] = readonly ScriptLine[]> = {
  readonly [W in SpeakerOf<S>]: TextsBy<S, W>;
};
export interface ShotOptions {
  duration: number;
}
export interface VideoShotOptions extends ShotOptions {
  action: string;
}
/**
 * One developed shot of either stage: its id, the closure that builds its `<Composition>`, and the
 * shot facts the direction injected.
 */
export interface ShotInput<TId extends string = string> {
  __shotInput: true;
  __graphicShot?: true;
  id: TId;
  fn: ShotFunction;
  options: VideoShotOptions;
}
/**
 * An "undeveloped shot" marker that carries no composition/asset/job and nothing of its own; the shot
 * it stands for is the direction's `action`. It lets a stage file mirror the whole direction before
 * every shot is built; preview renders it as a black tile, and export refuses while any remain.
 */
export interface PendingShotInput<TId extends string = string> {
  __shotInput: true;
  __pendingShot: true;
  id: TId;
  options: VideoShotOptions;
}
/**
 * A shot that occupies the clock without being part of the arc (see `AsideShot`). The video
 * authors it like any other shot (`fn` builds the picture, usually a `file`); the animatic never
 * boards it and carries it with no `fn` at all, konte filling that span with a labelled slug.
 */
export interface AsideShotInput<TId extends string = string> {
  __shotInput: true;
  __asideShot: true;
  id: TId;
  fn?: ShotFunction;
  options: AsideShotOptions;
}
export interface AsideShotOptions extends ShotOptions {
  label: string;
}
export type AnyShotInput<TId extends string = string> =
  | ShotInput<TId>
  | PendingShotInput<TId>
  | AsideShotInput<TId>;
/**
 * One animatic shot as `video.tsx` reaches it: its takes by name and kind, plus the `stem` konte
 * mixes from the shot's cues, which an audio-driven motion model takes, the `narrationStem` and
 * `offFrameStem` it mixes apart from the narration and from the lines of a character the frame does
 * not hold, which only `<Audio>` places, and on a song the `songStem` a motion model hears of the
 * shot's span of it.
 *
 * The board shot's own rendering is not reachable; a V2V route wants `#composition` rendered to video
 * first.
 *
 * Each accessor names the media kind it expects and is checked against what the shot actually
 * declared: an unknown name, a kind mismatch, or an undeveloped (pendingShot) target throws while the
 * definition loads.
 */
export interface AnimaticShotRef extends ShotHandle {
  readonly stem: MediaAsset<"audio">;
  readonly narrationStem: HeardStem;
  readonly offFrameStem: HeardStem;
  readonly songStem: MediaAsset<"audio">;
}
export interface AnimaticRef {
  shot(id: string): AnimaticShotRef;
}
/** A finding's message as its dictionary key and parts. */
export type FindingText = {
  key: string;
  params: unknown;
};
export type SpendCommand = "generate" | "reroll" | "patch" | "export";
export type SpendReach = "stage" | "stage+downstream" | "downstream" | "edge";
export type FindingTraits = {
  reads: "definition" | "take";
  clears: "fix" | "waive" | "vouch" | "accept";
  holds: {
    spend?: {
      reach: SpendReach;
      commands?: readonly SpendCommand[];
      named?: true;
    };
    accept?: true;
    preview?: true;
  };
  onset: "always" | "after-direction-accepted" | "after-take";
  signsOff: boolean;
};
export type DirectionFindingClass =
  | "arc"
  | "pacing"
  | "characters"
  | "props"
  | "locations"
  | "setups"
  | "staging"
  | "typesetting"
  | "song";
export type DirectionFindingSpec<Clears extends "fix" | "waive", SignsOff extends boolean> = {
  traits: FindingTraits & {
    clears: Clears;
    signsOff: SignsOff;
  };
  class: DirectionFindingClass;
  waiverScope: "shot" | "setup" | null;
  fixStage: "direction" | "reference" | "animatic" | "video";
  remedy: string;
  nodeScoped?: true;
  awaitsShots?: true;
  part?: (subject: string) => string;
};
declare const DIRECTION_FINDINGS: {
  "missing-role": DirectionFindingSpec<"waive", false>;
  "no-payoff": DirectionFindingSpec<"waive", false>;
  "role-out-of-order": DirectionFindingSpec<"waive", false>;
  "lens-role-mismatch": DirectionFindingSpec<"fix", false>;
  "too-few-consecutive": DirectionFindingSpec<"waive", false>;
  "empty-synopsis": DirectionFindingSpec<"fix", false>;
  "unearned-payoff": DirectionFindingSpec<"waive", false>;
  "role-overweight": DirectionFindingSpec<"waive", false>;
  "role-underweight": DirectionFindingSpec<"waive", false>;
  "character-unreferenced": DirectionFindingSpec<"waive", false>;
  "unused-character": DirectionFindingSpec<"fix", false>;
  "character-voice-missing": DirectionFindingSpec<"waive", false>;
  "character-voice-unreferenced": DirectionFindingSpec<"waive", false>;
  "unused-character-voice": DirectionFindingSpec<"fix", false>;
  "narrator-missing": DirectionFindingSpec<"waive", false>;
  "narrator-unreferenced": DirectionFindingSpec<"waive", false>;
  "unused-narrator": DirectionFindingSpec<"fix", false>;
  "prop-unreferenced": DirectionFindingSpec<"waive", false>;
  "unused-prop": DirectionFindingSpec<"fix", false>;
  "location-unreferenced": DirectionFindingSpec<"waive", false>;
  "unused-location": DirectionFindingSpec<"fix", false>;
  "setup-unrealized": DirectionFindingSpec<"waive", true>;
  "plate-unanchored": DirectionFindingSpec<"waive", false>;
  "plate-unnested": DirectionFindingSpec<"waive", false>;
  "axis-unrealized": DirectionFindingSpec<"waive", true>;
  "plate-unowed": DirectionFindingSpec<"waive", false>;
  "setup-unconsumed": DirectionFindingSpec<"waive", true>;
  "unused-setup": DirectionFindingSpec<"fix", false>;
  "setup-atomized": DirectionFindingSpec<"waive", true>;
  "view-unrealized": DirectionFindingSpec<"waive", false>;
  "plate-unviewed": DirectionFindingSpec<"waive", false>;
  "plate-unlaid": DirectionFindingSpec<"waive", true>;
  "view-unanchored": DirectionFindingSpec<"waive", false>;
  "view-unnamed": DirectionFindingSpec<"waive", true>;
  "multi-sentence-action": DirectionFindingSpec<"waive", false>;
  "off-grid-duration": DirectionFindingSpec<"fix", false>;
  "off-beat-cut": DirectionFindingSpec<"waive", false>;
  "fonts-undeclared": DirectionFindingSpec<"waive", false>;
  "lineup-flipped": DirectionFindingSpec<"waive", false>;
  "lineup-gap": DirectionFindingSpec<"waive", false>;
  "lineup-vacuous": DirectionFindingSpec<"fix", false>;
  "lineup-inconsistent": DirectionFindingSpec<"waive", false>;
  "location-backtrack": DirectionFindingSpec<"waive", false>;
  "character-unconsumed": DirectionFindingSpec<"waive", true>;
  "panel-unposed": DirectionFindingSpec<"waive", true>;
  "slot-order-mismatch": DirectionFindingSpec<"waive", true>;
  "plate-recropped": DirectionFindingSpec<"waive", true>;
  "landmark-flipped": DirectionFindingSpec<"waive", false>;
  "subject-unnamed": DirectionFindingSpec<"waive", true>;
  "prop-unnamed": DirectionFindingSpec<"waive", true>;
  "passer-unconsumed": DirectionFindingSpec<"waive", true>;
  "passer-unnamed": DirectionFindingSpec<"waive", true>;
  "plate-unnamed": DirectionFindingSpec<"waive", true>;
  "landmark-unnamed": DirectionFindingSpec<"waive", true>;
  "join-lineup-mismatch": DirectionFindingSpec<"fix", false>;
  "join-unpinned": DirectionFindingSpec<"waive", true>;
  "join-unshown": DirectionFindingSpec<"waive", true>;
  "opening-key": DirectionFindingSpec<"waive", true>;
  "song-unreferenced": DirectionFindingSpec<"fix", false>;
  "lyric-unplaced": DirectionFindingSpec<"waive", false>;
  "song-overrun": DirectionFindingSpec<"waive", false>;
};
export type DirectionFindings = typeof DIRECTION_FINDINGS;
export type DirectionFindingCode = keyof DirectionFindings;
export type WaivableCode = {
  [K in DirectionFindingCode]: DirectionFindings[K]["traits"]["clears"] extends "waive" ? K : never;
}[DirectionFindingCode];
export type DirectionJudgedCode = {
  [K in DirectionFindingCode]: DirectionFindings[K]["traits"]["signsOff"] extends true ? K : never;
}[DirectionFindingCode];
/**
 * The code this check reports.
 *   - pin-unanchored: the pinned image is a reference sheet or a plate.
 */
export type PinFindingCode = "pin-unanchored";
export type PinSubject = "sheet" | "plate";
export type PinFinding = {
  code: PinFindingCode;
  source: string;
  subject: PinSubject;
  sites: readonly {
    address: string;
    input: string;
    pin: "start" | "end";
  }[];
};
declare const PROMPT_FINDING_CODES: readonly [
  "prompt-negation",
  "prompt-not-yet",
  "prompt-double-negative",
];
export type PromptFindingCode = (typeof PROMPT_FINDING_CODES)[number];
export type PromptFinding = {
  code: PromptFindingCode;
  phrase: string;
  addresses: readonly string[];
};
export type OtherJudgedCode =
  | "prompt-negation"
  | "prompt-not-yet"
  | "prompt-double-negative"
  | "landmark-unheld"
  | "stem-unmouthed";
export type AcceptJudgedCode = DirectionJudgedCode | OtherJudgedCode;
/**
 * The dramatic function a role performs — the five-stage skeleton the classical arc schemas share
 * (Freytag's pyramid, three-act, kishōtenketsu): ground establishes a state, turn breaks it, build
 * escalates it, payoff lands the climax, settle lets it ring.
 */
export type RoleFunction = "ground" | "turn" | "build" | "payoff" | "settle";
export type ArcItem<Role extends string> = {
  id: string;
  role: Role;
  synopsis: string;
  duration?: number;
};
export type LensRole<Role extends string> = {
  role: Role;
  fn?: RoleFunction;
  required?: boolean;
  minConsecutive?: number;
  minShare?: number;
  maxShare?: number;
};
export type LensSpec<Role extends string> = {
  name: string;
  roles: LensRole<Role>[];
  payoff: Role;
};
export type DirectionFindingFields = {
  subject?: string;
  path?: readonly string[];
  covers?: readonly string[];
  message: string;
  text?: FindingText;
};
export type DirectionFinding =
  | (DirectionFindingFields & {
      code: Extract<DirectionFindingCode, AcceptJudgedCode>;
      judgedBy: readonly string[];
    })
  | (DirectionFindingFields & {
      code: Exclude<DirectionFindingCode, AcceptJudgedCode>;
      judgedBy?: never;
    });
export type CheckArcOptions = {
  noun?: string;
  textLabel?: string;
};
export declare function checkArc<Role extends string>(
  lens: LensSpec<Role>,
  items: ArcItem<Role>[],
  options?: CheckArcOptions,
): DirectionFinding[];
/**
 * The emotional reward a video aims for — orthogonal to the lens (structure): a `mini-drama` can be
 * `cute` or `scary`. Every node names one, root and child alike.
 */
export type Pleasure =
  | "cute"
  | "funny"
  | "cool"
  | "beautiful"
  | "scary"
  | "satisfying"
  | "surprising"
  | "emotional"
  | "mysterious"
  | "awe";
/**
 * The built-in lenses. Each names its `roles` and the dramatic `fn` each performs in this lens, so
 * the engine checks theory ("a climax must be earned") off the role itself. A role with no `fn` is a
 * container, exempt from the function checks — no built-in declares one; a project opts out of the
 * arc engine in its own `defineLens`. Share budgets are act-ratio guards — a grounding role past ~40%
 * of the runtime is front-loaded, a settling role past ~25% outstays the climax it is meant to let
 * ring. Both are waivable pacing findings, never targets. A lens over shots and a lens over sequences
 * live in one registry: any node names any lens, and the checker only flags a role its lens does not
 * declare (a waivable `lens-role-mismatch`).
 */
export declare const BUILTIN_LENSES: readonly [
  {
    readonly name: "mini-drama";
    readonly payoff: "hero";
    readonly roles: [
      {
        readonly role: "ordinary";
        readonly fn: "ground";
        readonly maxShare: 0.4;
      },
      {
        readonly role: "disruption";
        readonly fn: "turn";
      },
      {
        readonly role: "pressure";
        readonly fn: "build";
      },
      {
        readonly role: "hero";
        readonly fn: "payoff";
      },
      {
        readonly role: "release";
        readonly fn: "settle";
        readonly required: false;
        readonly maxShare: 0.25;
      },
    ];
  },
  {
    readonly name: "comedy";
    readonly payoff: "button";
    readonly roles: [
      {
        readonly role: "setup";
        readonly fn: "ground";
      },
      {
        readonly role: "violation";
        readonly fn: "turn";
      },
      {
        readonly role: "escalation";
        readonly fn: "build";
        readonly required: false;
      },
      {
        readonly role: "button";
        readonly fn: "payoff";
      },
    ];
  },
  {
    readonly name: "satisfying-process";
    readonly payoff: "completion";
    readonly roles: [
      {
        readonly role: "before";
        readonly fn: "ground";
        readonly maxShare: 0.4;
      },
      {
        readonly role: "method";
        readonly fn: "build";
      },
      {
        readonly role: "rhythm";
        readonly fn: "build";
        readonly minConsecutive: 2;
      },
      {
        readonly role: "completion";
        readonly fn: "payoff";
      },
      {
        readonly role: "after-glow";
        readonly fn: "settle";
        readonly required: false;
        readonly maxShare: 0.25;
      },
    ];
  },
  {
    readonly name: "mood-piece";
    readonly payoff: "peak";
    readonly roles: [
      {
        readonly role: "atmosphere";
        readonly fn: "ground";
      },
      {
        readonly role: "motif";
        readonly fn: "build";
      },
      {
        readonly role: "variation";
        readonly fn: "build";
      },
      {
        readonly role: "peak";
        readonly fn: "payoff";
      },
      {
        readonly role: "fade";
        readonly fn: "settle";
        readonly required: false;
        readonly maxShare: 0.25;
      },
    ];
  },
  {
    readonly name: "transformation";
    readonly payoff: "reveal";
    readonly roles: [
      {
        readonly role: "before";
        readonly fn: "ground";
        readonly maxShare: 0.4;
      },
      {
        readonly role: "process";
        readonly fn: "build";
        readonly minConsecutive: 2;
      },
      {
        readonly role: "reveal";
        readonly fn: "payoff";
      },
      {
        readonly role: "after-glow";
        readonly fn: "settle";
        readonly required: false;
        readonly maxShare: 0.25;
      },
    ];
  },
  {
    readonly name: "product-demo";
    readonly payoff: "result";
    readonly roles: [
      {
        readonly role: "problem";
        readonly fn: "ground";
        readonly maxShare: 0.4;
      },
      {
        readonly role: "solution";
        readonly fn: "turn";
      },
      {
        readonly role: "demonstration";
        readonly fn: "build";
      },
      {
        readonly role: "result";
        readonly fn: "payoff";
      },
      {
        readonly role: "call-to-action";
        readonly fn: "settle";
        readonly required: false;
        readonly maxShare: 0.2;
      },
    ];
  },
  {
    readonly name: "kishotenketsu";
    readonly payoff: "ketsu";
    readonly roles: [
      {
        readonly role: "ki";
        readonly fn: "ground";
        readonly maxShare: 0.4;
      },
      {
        readonly role: "sho";
        readonly fn: "build";
      },
      {
        readonly role: "ten";
        readonly fn: "turn";
      },
      {
        readonly role: "ketsu";
        readonly fn: "payoff";
      },
    ];
  },
  {
    readonly name: "three-act";
    readonly payoff: "climax-act";
    readonly roles: [
      {
        readonly role: "setup-act";
        readonly fn: "ground";
        readonly maxShare: 0.4;
      },
      {
        readonly role: "confrontation-act";
        readonly fn: "build";
      },
      {
        readonly role: "climax-act";
        readonly fn: "payoff";
        readonly minShare: 0.15;
      },
      {
        readonly role: "resolution-act";
        readonly fn: "settle";
        readonly required: false;
      },
    ];
  },
];
/**
 * One built-in lens, with its name and role literals intact — what the type layer reads to pin a
 * node's `role` to the lens it names. A `defineLens` spec widens to `LensSpec<string>`, so a custom
 * lens is not in this union and its roles fall through to `lens-role-mismatch`.
 */
export type BuiltinLens = (typeof BUILTIN_LENSES)[number];
export declare function findBuiltinLens(name: string): LensSpec<string> | undefined;
export type LensSpecInput = {
  name: string;
  payoff: string;
  roles: readonly LensRole<string>[];
};
export declare function defineLens(spec: LensSpecInput): LensSpec<string>;
export type CanvasSize = {
  width: number;
  height: number;
};
/**
 * The authored half of `policy.format.size`: what ships, and what it may cost to get there.
 */
export type CanvasBudget = {
  megapixels: number;
  delivery: CanvasSize;
};
/**
 * A reference sheet's shape: a character is portrait, a location is a master, and a prop is squared,
 * as is anything outside the rosters.
 */
export type ReferenceShape = "portrait" | "square" | "master";
export type NarrativeShotShape = {
  id: string;
  kind?: "shot";
  role: string;
  action: string;
  setup: string;
  duration?: number;
  beats?: number;
  script?: readonly ScriptLine[];
  telop?: readonly string[];
  lineup: readonly string[];
  lineupTo?: readonly string[];
  passing?: readonly string[];
  props?: readonly string[];
  join?: ShotJoin;
  cutin?: CutinShape;
  coverage?: true;
};
export type CutinShape = {
  setup: string;
  lineup: readonly string[];
  lineupTo?: readonly string[];
  passing?: readonly string[];
  props?: readonly string[];
  join?: ShotJoin;
};
export type GraphicShotShape = {
  id: string;
  kind: "graphic";
  role: string;
  action: string;
  duration?: number;
  beats?: number;
  script?: readonly ScriptLine[];
  telop?: readonly string[];
  cutin?: CutinShape;
  setup?: never;
  lineup?: never;
  lineupTo?: never;
  passing?: never;
  props?: never;
  join?: never;
  coverage?: never;
};
export type AsideShotShape = {
  id: string;
  kind: "aside";
  label: string;
  duration?: number;
  beats?: number;
  telop?: readonly string[];
  cutin?: never;
};
export type ShotShape = NarrativeShotShape | GraphicShotShape | AsideShotShape;
export type NodeBodyShape =
  | {
      shots: readonly ShotShape[];
    }
  | {
      sequences: readonly ChildNodeShape[];
    };
export type NodeCommonShape = {
  lens: string;
  pleasure: Pleasure;
  waivers?: DirectionViolation<"konte: a waiver belongs in the direction's top-level `waivers`, not on a sequence">;
};
export type ChildNodeShape = NodeCommonShape & {
  id: string;
  role: string;
  synopsis: string;
} & NodeBodyShape;
export type RootNodeShape = NodeCommonShape & NodeBodyShape;
export type DirectionInput = {
  brief: DirectionBrief;
  characters: Record<string, Character>;
  props?: Record<string, Prop>;
  locations: Record<string, Location$1>;
  setups: Record<string, Setup>;
  narrator?: Voice;
  lenses?: readonly LensSpec<string>[];
  policy: DirectionPolicy;
  lyrics?: DirectionLyrics;
  waivers?: Record<string, string>;
  sequence: RootNodeShape;
};
export type ConstrainRosterIds<R> = R & {
  [K in keyof R & string as ValidatedIdentifier<K> extends string
    ? never
    : K]: ValidatedIdentifier<K>;
};
export type SubjectIdOf<D extends DirectionInput> = Extract<keyof D["characters"], string>;
export type LineupSubjectViolation<T extends string> = {
  [P in `konte: lineup id "${T}" is not a declared character id`]: never;
};
export type ConstrainLineup<L, Subjects extends string> = {
  [K in keyof L]: string extends L[K]
    ? L[K]
    : L[K] extends Subjects
      ? L[K]
      : L[K] extends string
        ? LineupSubjectViolation<L[K]>
        : never;
};
export type DeclaredLensNameOf<D> = D extends {
  lenses: readonly (infer L)[];
}
  ? L extends {
      name: infer N;
    }
    ? N
    : never
  : never;
export type LensRolesOf<Name, Declared> = string extends Name
  ? string
  : [Declared] extends [never]
    ? BuiltinLensRolesOf<Name>
    : [Name] extends [Declared]
      ? string
      : BuiltinLensRolesOf<Name>;
export type BuiltinLensRolesOf<Name> =
  Extract<
    BuiltinLens,
    {
      name: Name;
    }
  > extends infer L
    ? [L] extends [never]
      ? string
      : L extends {
            roles: infer B extends readonly {
              role: string;
            }[];
          }
        ? B[number]["role"]
        : string
    : string;
export type ConstrainRole<Item, Roles extends string> = Item extends {
  role: infer R;
}
  ? string extends R
    ? unknown
    : string extends Roles
      ? unknown
      : [R] extends [Roles]
        ? unknown
        : {
            role: DirectionViolation<`konte: "${R & string}" is not a role this node's lens declares`>;
          }
  : unknown;
export type IsWidenedArray<A> = A extends readonly unknown[]
  ? number extends A["length"]
    ? true
    : false
  : false;
export type DirectionViolation<M extends string> = {
  [P in M]: never;
};
export type ConstrainKnownFields<V, S> =
  HasUnknownField<V, S> extends true
    ? V extends readonly unknown[]
      ? {
          [I in keyof V]: ConstrainKnownFields<V[I], ElementShapeOf<S>>;
        }
      : {
          [K in keyof V as K extends ShapeKeyOf<NonNullable<S>>
            ? HasUnknownField<V[K], ShapeValueOf<NonNullable<S>, K>> extends true
              ? K
              : never
            : K]: K extends ShapeKeyOf<NonNullable<S>>
            ? ConstrainKnownFields<V[K], ShapeValueOf<NonNullable<S>, K>>
            : DirectionViolation<`konte: "${K & string}" is not a field konte reads here`>;
        }
    : unknown;
export type HasUnknownField<V, S> = V extends
  | string
  | number
  | boolean
  | bigint
  | symbol
  | null
  | undefined
  ? false
  : [NonNullable<S>] extends [V]
    ? false
    : V extends readonly unknown[]
      ? true extends {
          [I in keyof V]: HasUnknownField<V[I], ElementShapeOf<S>>;
        }[number]
        ? true
        : false
      : V extends object
        ? NonNullable<S> extends readonly unknown[] | string | number | boolean
          ? false
          : true extends {
                [K in keyof V]-?: K extends ShapeKeyOf<NonNullable<S>>
                  ? HasUnknownField<V[K], ShapeValueOf<NonNullable<S>, K>>
                  : true;
              }[keyof V]
            ? true
            : false
        : false;
export type ElementShapeOf<S> = NonNullable<S> extends readonly (infer E)[] ? E : unknown;
export type ShapeKeyOf<S> = S extends unknown ? keyof S : never;
export type ShapeValueOf<S, K> = S extends unknown ? (K extends keyof S ? S[K] : never) : never;
export type ConstrainLineupTo<F, LT> = F extends {
  lineup: infer L extends readonly string[];
}
  ? IsWidenedArray<L> extends true
    ? unknown
    : IsWidenedArray<LT> extends true
      ? unknown
      : [L] extends [LT]
        ? [LT] extends [L]
          ? {
              lineupTo: DirectionViolation<"konte: this `lineupTo` is the `lineup` again \u2014 write the order the shot leaves behind, or drop it">;
            }
          : unknown
        : unknown
  : unknown;
export type FrameEndpointIds<F> =
  | (F extends {
      lineup: readonly (infer I extends string)[];
    }
      ? I
      : never)
  | (F extends {
      lineupTo: readonly (infer I extends string)[];
    }
      ? I
      : never);
export type ConstrainPassing<F, P, Subjects extends string> = {
  [K in keyof P]: P[K] extends string
    ? string extends P[K]
      ? P[K]
      : P[K] extends Subjects
        ? string extends FrameEndpointIds<F>
          ? P[K]
          : P[K] extends FrameEndpointIds<F>
            ? DirectionViolation<"konte: a passing character is absent from both `lineup` and `lineupTo`">
            : P[K]
        : DirectionViolation<`konte: "${P[K]}" is not a declared character`>
    : P[K];
};
export type ConstrainFrameLineups<F, Subjects extends string> = (F extends {
  lineup: infer L extends readonly string[];
}
  ? {
      lineup: ConstrainLineup<L, Subjects>;
    }
  : unknown) &
  (F extends {
    lineupTo: infer L extends readonly string[];
  }
    ? {
        lineupTo: ConstrainLineup<L, Subjects>;
      } & ConstrainLineupTo<F, L>
    : unknown) &
  (F extends {
    passing: infer P;
  }
    ? {
        passing: ConstrainPassing<F, P, Subjects>;
      }
    : unknown);
export type PropIdOf<D extends DirectionInput> = D extends {
  props: infer P;
}
  ? Extract<keyof P, string>
  : never;
export type PropsViolation<T extends string> = {
  [P in `konte: props id "${T}" is not a declared prop id`]: never;
};
export type ConstrainProps<P, Ids extends string> = {
  [K in keyof P]: string extends P[K]
    ? P[K]
    : P[K] extends Ids
      ? P[K]
      : P[K] extends string
        ? PropsViolation<P[K]>
        : never;
};
export type ConstrainFrameProps<F, Ids extends string> = F extends {
  props: infer P;
}
  ? {
      props: ConstrainProps<P, Ids>;
    }
  : [Ids] extends [never]
    ? unknown
    : string extends Ids
      ? unknown
      : {
          props: DirectionViolation<"konte: this direction declares props, so every frame states the ones it shows in `props` \u2014 `[]` where none">;
        };
export type ConstrainDuration<B> = B extends {
  kind: "aside";
}
  ? unknown
  : B extends {
        duration: infer N;
      }
    ? number extends N
      ? unknown
      : `${N & number}` extends `${string}.${infer Decimals}`
        ? Decimals extends "5"
          ? unknown
          : {
              duration: DirectionViolation<"konte: a shot's duration is a multiple of 0.5s, so it lands a whole frame at every fps">;
            }
        : [N] extends [0]
          ? {
              duration: DirectionViolation<"konte: a shot's duration is a multiple of 0.5s, so it lands a whole frame at every fps">;
            }
          : unknown
    : unknown;
export type ConstrainSpan<B, Clocked extends boolean> = boolean extends Clocked
  ? ConstrainDuration<B>
  : Clocked extends true
    ? (B extends {
        duration: number;
      }
        ? {
            duration: DirectionViolation<"konte: this direction is cut to policy.song, so a shot's span is `beats`, not `duration`">;
          }
        : unknown) &
        (B extends {
          beats: number;
        }
          ? unknown
          : {
              beats: DirectionViolation<"konte: this direction is cut to policy.song, so every shot declares its span in `beats`">;
            })
    : (B extends {
        beats: number;
      }
        ? {
            beats: DirectionViolation<"konte: `beats` counts on policy.song, which this direction does not declare \u2014 a shot's span is `duration` in seconds">;
          }
        : unknown) &
        (B extends {
          duration: number;
        }
          ? ConstrainDuration<B>
          : {
              duration: DirectionViolation<"konte: every shot declares its span \u2014 `duration` in seconds">;
            });
export type ConstrainAction<B> = B extends {
  action: infer A;
}
  ? [A] extends [""]
    ? {
        action: DirectionViolation<"konte: `action` is the one thing this shot lands \u2014 it cannot be empty">;
      }
    : unknown
  : unknown;
export type ConstrainSynopsis<N> = N extends {
  synopsis: infer S;
}
  ? [S] extends [""]
    ? {
        synopsis: DirectionViolation<"konte: `synopsis` is what this act of the arc IS \u2014 it cannot be empty">;
      }
    : unknown
  : unknown;
export type ShotBefore<Shots, Id extends string, Prev = null> = Shots extends readonly [
  infer H extends {
    id: string;
  },
  ...infer T extends readonly {
    id: string;
  }[],
]
  ? H extends {
      id: Id;
    }
    ? Prev
    : ShotBefore<T, Id, H>
  : never;
export type SameSetup<PS, S> = string extends PS
  ? true
  : string extends S
    ? true
    : [PS] extends [S]
      ? [S] extends [PS]
        ? true
        : false
      : false;
export type RunsOnFrom<P, S> = [P] extends [never]
  ? true
  : P extends null
    ? false
    : P extends {
          kind: "aside" | "graphic";
        }
      ? false
      : P extends {
            setup: infer PS;
          }
        ? SameSetup<PS, S>
        : false;
export type CutinRunsOnFrom<P, S> = [P] extends [never]
  ? true
  : P extends {
        cutin: {
          setup: infer PS;
        };
      }
    ? SameSetup<PS, S>
    : false;
export type IsCoverage<P> = [P] extends [never]
  ? false
  : P extends {
        coverage: true;
      }
    ? true
    : false;
export type ConstrainJoin<B, Shots> = B extends {
  join: "continuous";
  id: infer Id extends string;
  setup: infer S;
}
  ? IsCoverage<ShotBefore<Shots, Id>> extends true
    ? {
        join: DirectionViolation<"konte: the shot before is a coverage shot, whose camera ends wherever the model cut to, so no take runs on from it \u2014 drop the join, or declare a jump">;
      }
    : RunsOnFrom<ShotBefore<Shots, Id>, S> extends true
      ? unknown
      : {
          join: DirectionViolation<"konte: `continuous` is one unbroken take with the shot before it on the clock, so that shot is a narrative shot on this same setup \u2014 declare a jump, or drop the join">;
        }
  : unknown;
export type ConstrainCoverage<B> = B extends {
  coverage: true;
}
  ? (B extends {
      lineupTo: readonly string[];
    }
      ? {
          lineupTo: DirectionViolation<"konte: a coverage shot's frame after the opening is the model's cut, so it declares no `lineupTo`">;
        }
      : unknown) &
      (B extends {
        cutin: object;
      }
        ? {
            cutin: DirectionViolation<"konte: a coverage shot cuts inside its own take, so it carries no `cutin`">;
          }
        : unknown)
  : unknown;
export type ConstrainCutinJoin<B, Shots> = B extends {
  id: infer Id extends string;
  cutin: {
    join: "continuous";
    setup: infer S;
  };
}
  ? CutinRunsOnFrom<ShotBefore<Shots, Id>, S> extends true
    ? unknown
    : {
        cutin: {
          join: DirectionViolation<"konte: a `continuous` cutin runs on from the cutin over the shot before it on the clock, so that shot carries a cutin on this same setup \u2014 declare a jump, or drop the join">;
        };
      }
  : unknown;
export type ConstrainShotIds<
  Arr,
  Subjects extends string,
  PropIds extends string,
  Roles extends string,
  Shots,
  Clocked extends boolean,
> = {
  [K in keyof Arr]: Omit<Arr[K], "id" | "lineup" | "lineupTo" | "passing" | "props" | "cutin"> & {
    id: ValidatedIdentifier<
      Arr[K] extends {
        id: infer I extends string;
      }
        ? I
        : never
    >;
  } & ConstrainFrameLineups<Arr[K], Subjects> &
    (Arr[K] extends {
      kind: "graphic" | "aside";
    }
      ? unknown
      : ConstrainFrameProps<Arr[K], PropIds>) &
    ConstrainSpan<Arr[K], Clocked> &
    ConstrainAction<Arr[K]> &
    ConstrainRole<Arr[K], Roles> &
    ConstrainJoin<Arr[K], Shots> &
    ConstrainCutinJoin<Arr[K], Shots> &
    ConstrainCoverage<Arr[K]> &
    (Arr[K] extends {
      cutin: infer C;
    }
      ? {
          cutin: Omit<C, "lineup" | "lineupTo" | "passing" | "props"> &
            ConstrainFrameLineups<C, Subjects> &
            ConstrainFrameProps<C, PropIds>;
        }
      : unknown);
};
export type ConstrainNodeIds<
  N,
  Subjects extends string,
  PropIds extends string,
  Lenses,
  Shots,
  Clocked extends boolean,
> = N &
  (N extends {
    id: infer I extends string;
  }
    ? {
        id: ValidatedIdentifier<I>;
      }
    : unknown) &
  ConstrainSynopsis<N> &
  (N extends {
    shots: infer S;
  }
    ? {
        shots: ConstrainShotIds<
          S,
          Subjects,
          PropIds,
          LensRolesOf<LensNameOf<N>, Lenses>,
          Shots,
          Clocked
        >;
      }
    : unknown) &
  (N extends {
    sequences: infer Q;
  }
    ? {
        sequences: ConstrainSequenceIds<
          Q,
          Subjects,
          PropIds,
          Lenses,
          LensRolesOf<LensNameOf<N>, Lenses>,
          Shots,
          Clocked
        >;
      }
    : unknown);
export type LensNameOf<N> = N extends {
  lens: infer L;
}
  ? L
  : string;
export type ConstrainSequenceIds<
  Arr,
  Subjects extends string,
  PropIds extends string,
  Lenses,
  ParentRoles extends string,
  Shots,
  Clocked extends boolean,
> = {
  [K in keyof Arr]: ConstrainNodeIds<Arr[K], Subjects, PropIds, Lenses, Shots, Clocked> &
    ConstrainRole<Arr[K], ParentRoles>;
};
export type ConstrainVoiceId<V> = V extends {
  id: infer I extends string;
}
  ? {
      id: ValidatedIdentifier<I>;
    }
  : unknown;
export type ConstrainCastVoiceIds<R> = {
  [K in keyof R]: R[K] &
    (R[K] extends {
      voice: infer V;
    }
      ? {
          voice: ConstrainVoiceId<V>;
        }
      : unknown);
};
export type ConstrainLandmarkIds<R> = {
  [K in keyof R]: R[K] &
    (R[K] extends {
      landmarks: infer L;
    }
      ? {
          landmarks: ConstrainRosterIds<L>;
        }
      : unknown) &
    (R[K] extends {
      landmarks: infer L;
      views: infer V;
    }
      ? string extends keyof L
        ? unknown
        : {
            views: {
              [W in keyof V]: V[W] extends {
                holds: infer H;
              }
                ? {
                    holds: ConstrainHolds<H, Extract<keyof L, string>, Extract<keyof L, string>, W>;
                  }
                : unknown;
            };
          }
      : unknown);
};
export type LandmarkIdOf<D extends DirectionInput, S> = S extends {
  location: infer L;
}
  ? L extends keyof D["locations"]
    ? D["locations"][L] extends {
        landmarks: infer M;
      }
      ? Extract<keyof M, string>
      : string
    : string
  : string;
export type SetupViewOf<Setups, S, Depth extends unknown[] = []> = Depth["length"] extends 3
  ? View
  : S extends {
        view: infer V extends View;
      }
    ? V
    : S extends {
          within: infer W extends keyof Setups;
        }
      ? SetupViewOf<Setups, Setups[W], [...Depth, unknown]>
      : View;
export type SeenIdOf<D extends DirectionInput, S, V> = S extends {
  location: infer L;
}
  ? L extends keyof D["locations"]
    ? D["locations"][L] extends {
        views: infer VS;
      }
      ? [V] extends [keyof VS]
        ? VS[V] extends {
            holds: infer H extends readonly string[];
          }
          ? H[number]
          : LandmarkIdOf<D, S>
        : LandmarkIdOf<D, S>
      : LandmarkIdOf<D, S>
    : string
  : string;
export type HoldsLandmarkViolation<T extends string> = {
  [P in `konte: holds id "${T}" is not a landmark of this location`]: never;
};
export type HoldsViewViolation<T extends string, V> = {
  [P in `konte: holds id "${T}" is not in the location's views.${V & string}.holds`]: never;
};
export type ConstrainHolds<H, Landmarks extends string, Seen extends string, V> = {
  [K in keyof H]: string extends H[K]
    ? H[K]
    : H[K] extends Seen
      ? H[K]
      : H[K] extends Landmarks
        ? HoldsViewViolation<H[K], V>
        : H[K] extends string
          ? HoldsLandmarkViolation<H[K]>
          : never;
};
export type HoldsRequired = {
  "konte: this setup is not an insert, so `holds` must name at least one landmark": never;
};
export type ConstrainSetupHolds<S, Landmarks extends string, Seen extends string, V> = S extends {
  holds: infer H;
}
  ? {
      holds: ConstrainHolds<H, Landmarks, Seen, V>;
    } & (S extends {
      framing: infer F;
    }
      ? "insert" extends F
        ? unknown
        : H extends readonly []
          ? {
              holds: readonly [HoldsRequired];
            }
          : unknown
      : unknown)
  : unknown;
export type WiderThan<F> = F extends "close"
  ? "wide" | "medium"
  : F extends "medium"
    ? "wide"
    : never;
export type WithinViolation<M extends string> = {
  [P in M]: never;
};
export type ConstrainWithinTarget<S, T, W extends string, F> = T extends {
  location: infer TL;
  framing: infer TF;
}
  ? S extends {
      location: infer SL;
    }
    ? string extends SL
      ? unknown
      : string extends TL
        ? unknown
        : [SL] extends [TL]
          ? Framing extends TF
            ? unknown
            : [TF] extends [WiderThan<F>]
              ? unknown
              : {
                  within: WithinViolation<`konte: within "${W}" is ${TF & string}, not wider than this ${F & string}`>;
                }
          : {
              within: WithinViolation<`konte: within "${W}" is set in another location`>;
            }
    : unknown
  : unknown;
export type ConstrainSetupWithin<S, Setups> = S extends {
  within: infer W;
}
  ? [W] extends [null | undefined]
    ? unknown
    : string extends W
      ? unknown
      : S extends {
            framing: infer F;
          }
        ? Framing extends F
          ? unknown
          : [F] extends ["insert"]
            ? {
                within: WithinViolation<"konte: an insert holds nothing, so it is no window">;
              }
            : W extends keyof Setups & string
              ? ConstrainWithinTarget<S, Setups[W], W, F>
              : W extends string
                ? {
                    within: WithinViolation<`konte: within id "${W}" is not a declared setup`>;
                  }
                : unknown
        : unknown
  : unknown;
export type ConstrainSetupView<D extends DirectionInput, S> = S extends {
  view: infer V extends string;
  location: infer L;
}
  ? View extends V
    ? unknown
    : L extends keyof D["locations"]
      ? D["locations"][L] extends {
          views: infer VS;
        }
        ? [V] extends [keyof VS]
          ? unknown
          : {
              view: DirectionViolation<`konte: view "${V}" is not one location "${L & string}" declares in \`views\``>;
            }
        : unknown
      : unknown
  : unknown;
export type ConstrainSetupIds<D extends DirectionInput> = ConstrainRosterIds<D["setups"]> & {
  [K in keyof D["setups"]]: ConstrainSetupHolds<
    D["setups"][K],
    LandmarkIdOf<D, D["setups"][K]>,
    SeenIdOf<D, D["setups"][K], SetupViewOf<D["setups"], D["setups"][K]>>,
    SetupViewOf<D["setups"], D["setups"][K]>
  > &
    ConstrainSetupWithin<D["setups"][K], D["setups"]> &
    ConstrainSetupView<D, D["setups"][K]>;
};
export type ClockedOf<D extends DirectionInput> = D["policy"] extends {
  song: string;
}
  ? true
  : "song" extends keyof D["policy"]
    ? boolean
    : false;
export type WaiverKey = WaivableCode | `${WaivableCode}_${string}`;
export type ConstrainWaiverKeys<W> = {
  [K in keyof W & string as string extends K
    ? never
    : K extends WaiverKey
      ? never
      : K]: DirectionViolation<`konte: "${K}" names no code a waiver cancels — key it \`<code>\` or \`<code>_<subject>\` as the finding reads`>;
};
export type ConstrainIds<D extends DirectionInput> = {
  characters: ConstrainRosterIds<D["characters"]> & ConstrainCastVoiceIds<D["characters"]>;
  locations: ConstrainRosterIds<D["locations"]> & ConstrainLandmarkIds<D["locations"]>;
  setups: ConstrainSetupIds<D>;
  sequence: ConstrainNodeIds<
    D["sequence"],
    SubjectIdOf<D>,
    PropIdOf<D>,
    DeclaredLensNameOf<D>,
    DirectionShotTuple<D>,
    ClockedOf<D>
  >;
} & (D extends {
  waivers: infer W;
}
  ? {
      waivers: ConstrainWaiverKeys<W>;
    }
  : unknown) &
  (D extends {
    props: infer P;
  }
    ? {
        props: ConstrainRosterIds<P>;
      }
    : unknown) &
  (D extends {
    narrator: infer N;
  }
    ? {
        narrator: ConstrainVoiceId<N>;
      }
    : unknown) &
  (D["policy"] extends {
    song: infer S extends string;
  }
    ? {
        policy: {
          song: ValidatedIdentifier<S>;
        };
      }
    : unknown) &
  (D extends {
    lyrics: infer L;
  }
    ? ClockedOf<D> extends false
      ? {
          lyrics: DirectionViolation<"konte: `lyrics` are sung on the song policy.song names, which this direction does not declare">;
        }
      : string extends LyricSingerIdsOf<L>
        ? unknown
        : [Exclude<LyricSingerIdsOf<L>, SubjectIdOf<D>>] extends [never]
          ? unknown
          : {
              lyrics: DirectionViolation<`konte: singer "${Exclude<LyricSingerIdsOf<L>, SubjectIdOf<D>> & string}" is not a declared character id`>;
            }
    : unknown);
export type SingerIdsOf<G> = G extends readonly (infer X)[] ? X : G;
export type LyricSingerIdsOf<L> = L extends readonly (infer S)[]
  ? S extends {
      singer: infer G;
      lines: infer Lines;
    }
    ?
        | SingerIdsOf<G>
        | (Lines extends readonly (infer Line)[]
            ? Line extends {
                singer: infer G2;
              }
              ? SingerIdsOf<G2>
              : never
            : never)
    : never
  : never;
export declare function lyricText(line: LyricLine): string;
export type TimedShotTiming = {
  start: number;
  duration: number;
  startBeat?: number;
  beats?: number;
};
export type BeatShotTiming = {
  start: null;
  duration: null;
  startBeat: number;
  beats: number;
};
export type ShotTiming = TimedShotTiming | BeatShotTiming;
export type DirectionTimeline = {
  fps: number;
  song: string | null;
  songGrid: {
    beatSec: (beat: number) => number;
    beatAt: (sec: number) => number;
    beatsPerBar: number;
  } | null;
  leadFrames: number;
  timings: Map<string, ShotTiming>;
};
export type LyricPlacementEntry = {
  key: string;
  section: string;
  text: string;
  singer: readonly string[];
} & (
  | {
      start: number;
      end: number;
      set: boolean;
    }
  | {
      start: null;
      end: null;
      set: false;
    }
);
export type Voice = {
  id: string;
  description: string;
};
export type Character = {
  name: string;
  promptDepiction: string;
  description: string;
  voice?: Voice;
  figure?: false;
};
export type Prop = {
  name: string;
  promptDepiction: string;
  description: string;
};
type Location$1 = {
  name: string;
  description: string;
  landmarks: Record<string, Landmark>;
  views: LocationViews;
};
export type LocationViews = {
  front: LocationView;
} & {
  [V in ImagedView]?: LocationView;
};
export type LocationView = {
  holds: readonly string[];
};
export type Landmark = {
  name: string;
  promptDepiction: string;
  description: string;
};
export type Framing = "wide" | "medium" | "close" | "insert";
export type Setup = {
  name: string;
  description: string;
  location: string;
  framing: Framing;
  holds: readonly string[];
} & (
  | {
      within: string;
      view?: never;
    }
  | {
      within?: null;
      view: View;
    }
);
export type LocationIdOf<D> = D extends {
  locations: infer L;
}
  ? Extract<keyof L, string>
  : string;
export type ViewsOf<D, L> = D extends {
  locations: infer M;
}
  ? L extends keyof M
    ? M[L] extends {
        views: infer V;
      }
      ? Extract<keyof V, View>
      : View
    : View
  : View;
export type BriefSource = {
  span: string;
  keep?: readonly string[];
  drop?: readonly string[];
};
export type DirectionBrief = {
  logline: string;
  hook?: string;
  audience?: string;
  tone?: string;
  look?: string;
  outOfScope?: readonly string[];
  tolerances?: readonly string[];
  source?: BriefSource;
};
export type DirectionFormat = {
  fps: number;
  size: CanvasBudget;
};
export type ResolvedDirectionFormat = {
  fps: number;
  size: CanvasBudget & {
    base: CanvasSize;
  };
};
export type DirectionPolicy = {
  format: DirectionFormat;
  lang: LanguageTag;
  fonts?: readonly string[];
  song?: string;
};
export type NarrativeShot = Omit<ArcItem<string>, "synopsis" | "duration"> & {
  kind?: "shot";
  action: string;
  setup: string;
  duration?: number;
  beats?: number;
  script?: readonly ScriptLine[];
  telop?: readonly string[];
  lineup: readonly string[];
  lineupTo?: readonly string[];
  passing?: readonly string[];
  props?: readonly string[];
  join?: ShotJoin;
  cutin?: Cutin;
  coverage?: true;
};
export type Cutin = {
  setup: string;
  lineup: readonly string[];
  lineupTo?: readonly string[];
  passing?: readonly string[];
  props?: readonly string[];
  join?: ShotJoin;
};
export type GraphicShot = Omit<
  NarrativeShot,
  "kind" | "setup" | "lineup" | "lineupTo" | "passing" | "props" | "join" | "coverage"
> & {
  kind: "graphic";
  cutin?: Cutin;
};
export type AsideShot = {
  kind: "aside";
  id: string;
  label: string;
  duration?: number;
  beats?: number;
  telop?: readonly string[];
};
export type Shot = NarrativeShot | GraphicShot | AsideShot;
export type DirectionNode = {
  id?: string;
  role?: string;
  synopsis?: string;
  lens: string;
  pleasure: Pleasure;
  shots?: Shot[];
  sequences?: DirectionNode[];
};
export type Singer = string | readonly [string, ...string[]];
export type LyricLine =
  | string
  | {
      text: string;
      singer: Singer;
    };
export type LyricSection = {
  label: string;
  singer: Singer;
  lines: readonly LyricLine[];
};
export type DirectionLyrics = readonly LyricSection[];
export type Direction = {
  brief: DirectionBrief;
  characters: Record<string, Character>;
  props?: Record<string, Prop>;
  locations: Record<string, Location$1>;
  setups: Record<string, Setup>;
  narrator?: Voice;
  lenses?: LensSpec<string>[];
  policy: DirectionPolicy;
  lyrics?: DirectionLyrics;
  waivers?: Record<string, string>;
  sequence: DirectionNode;
};
export type ShotIdOf<D> = DirectionIdTuple<D>[number];
export declare function deriveShotHinges(
  direction: Direction,
  action: string,
  setupId: string,
  propIds: readonly string[],
): {
  name: string;
  notInSet: boolean;
}[];
export interface DirectionIndex {
  format: ResolvedDirectionFormat;
  typography: Typography;
  timeline: DirectionTimeline;
  lyrics: LyricPlacementEntry[] | null;
  durationById: Map<string, number | null>;
  actionById: Map<string, string>;
  hingeById: Map<string, ReturnType<typeof deriveShotHinges>>;
  setupById: Map<string, string>;
  framingById: Map<string, Framing>;
  locationById: Map<string, string>;
  scriptById: Map<string, readonly ScriptLine[]>;
  lineupById: Map<string, readonly string[]>;
  lineupToById: Map<string, readonly string[]>;
  passingById: Map<string, readonly string[]>;
  continuedById: Map<
    string,
    {
      main?: string;
      cutin?: string;
    }
  >;
  timeJumpIds: Set<string>;
  graphicIds: Set<string>;
  coverageIds: Set<string>;
  cutinById: Map<string, Cutin>;
  cutinFrameById: Map<
    string,
    {
      framing: Framing;
      location: string;
    }
  >;
  asideIds: Set<string>;
  labelById: Map<string, string>;
  referenceShapeById: Map<string, ReferenceShape>;
}
declare const DIRECTION_KEY: unique symbol;
export type DirectionHandle<D> = DirectionIndex & {
  readonly __direction?: D;
};
export type DirectionEntry<D> = D & {
  readonly [DIRECTION_KEY]: DirectionHandle<D>;
};
export declare function defineDirection<const D extends DirectionInput>(
  direction: D & ConstrainIds<D> & NoInfer<ConstrainKnownFields<D, DirectionInput>>,
): DirectionEntry<D>;
export type StageShotStarter<D, TStage extends ShotStage> = <TId extends string>(
  id: StepId<D, DirectionIdTuple<D>, TId, "shot", true>,
  build: (
    ctx: StageShotContext<ScriptOf<D, TId>, LineupOf<D, TId>, LineupToOf<D, TId>, CutinOf<D, TId>> &
      ShotSongOf<D> & {
        shot: StageShots<never>;
      },
  ) => ReturnType<ShotFunction>,
) => StartChain<D, TId, TStage>;
export type StageGraphicShotStarter<D, TStage extends ShotStage> = <TId extends string>(
  id: StepId<D, DirectionIdTuple<D>, TId, "graphicShot", true>,
  build: (
    ctx: GraphicShotContext<ScriptOf<D, TId>, CutinOf<D, TId>> &
      ShotSongOf<D> & {
        shot: StageShots<never>;
      },
  ) => ReturnType<ShotFunction>,
) => StartChain<D, TId, TStage>;
export type StagePendingShotStarter<D, TStage extends ShotStage> = <TId extends string>(
  id: StepId<D, DirectionIdTuple<D>, TId, "pendingShot", true>,
) => StartChain<D, TId, TStage>;
export type StageAsideShotStarter<D> = <TId extends string>(
  id: StepId<D, DirectionIdTuple<D>, TId, "asideShot", true>,
) => StartChain<D, TId, "animatic">;
export type VideoAsideShotStarter<D> = <TId extends string>(
  id: StepId<D, DirectionIdTuple<D>, TId, "asideShot", true>,
  build: (ctx: AsideShotContext & ShotSongOf<D>) => ReturnType<ShotFunction>,
) => StartChain<D, TId, "video">;
export type StartChain<D, TId extends string, TStage extends ShotStage> = StageChain<
  D,
  StepRest<DirectionIdTuple<D>, TId>,
  StepIds<DirectionIdTuple<D>, TId>,
  TStage
>;
export type MapIds<
  S extends readonly {
    id: string;
  }[],
> = {
  [K in keyof S]: S[K]["id"];
};
export type NodeIdTuple<N> = N extends {
  shots: infer S extends readonly {
    id: string;
  }[];
}
  ? MapIds<S>
  : N extends {
        sequences: infer Q extends readonly unknown[];
      }
    ? FlattenNodeIds<Q>
    : [];
export type FlattenNodeIds<
  Q extends readonly unknown[],
  Acc extends string[] = [],
> = Q extends readonly [infer H, ...infer T extends readonly unknown[]]
  ? FlattenNodeIds<T, [...Acc, ...NodeIdTuple<H>]>
  : Acc;
export type DirectionIdTuple<D> = D extends {
  sequence: infer Root;
}
  ? NodeIdTuple<Root>
  : never;
export type NodeShotTuple<N> = N extends {
  shots: infer S extends readonly {
    id: string;
  }[];
}
  ? S
  : N extends {
        sequences: infer Q extends readonly unknown[];
      }
    ? FlattenNodeShots<Q>
    : [];
export type FlattenNodeShots<
  Q extends readonly unknown[],
  Acc extends readonly {
    id: string;
  }[] = [],
> = Q extends readonly [infer H, ...infer T extends readonly unknown[]]
  ? FlattenNodeShots<T, [...Acc, ...NodeShotTuple<H>]>
  : Acc;
export type DirectionShotTuple<D> = D extends {
  sequence: infer Root;
}
  ? NodeShotTuple<Root>
  : never;
export type ShotOf<D, TId extends string> = Extract<
  DirectionShotTuple<D>[number],
  {
    id: TId;
  }
>;
export type ScriptOf<D, TId extends string> = [ShotOf<D, TId>] extends [never]
  ? readonly ScriptLine[]
  : ShotOf<D, TId> extends {
        script: infer S extends readonly ScriptLine[];
      }
    ? S
    : readonly [];
export type LineupOf<D, TId extends string> = [ShotOf<D, TId>] extends [never]
  ? readonly string[]
  : ShotOf<D, TId> extends {
        lineup: infer L extends readonly string[];
      }
    ? L
    : readonly [];
export type LineupToOf<D, TId extends string> = [ShotOf<D, TId>] extends [never]
  ? readonly string[] | null
  : ShotOf<D, TId> extends {
        lineupTo: infer L extends readonly string[];
      }
    ? L
    : null;
export type CutinOf<D, TId extends string> = [ShotOf<D, TId>] extends [never]
  ? StageCutinContext | null
  : ShotOf<D, TId> extends {
        cutin: infer C;
      }
    ? StageCutinContext<
        C extends {
          lineup: infer L extends readonly string[];
        }
          ? L
          : readonly [],
        C extends {
          lineupTo: infer L extends readonly string[];
        }
          ? L
          : null
      >
    : null;
export type Head<Ids extends readonly string[]> = Ids extends readonly [
  infer A extends string,
  ...string[],
]
  ? A
  : never;
export type Tail<Ids extends readonly string[]> = Ids extends readonly [
  string,
  ...infer R extends string[],
]
  ? R
  : [];
/**
 * The shot values a stage `build` receives, injected from the direction. `framing` and `location` are
 * read through the shot's `setup`.
 */
export type StageShotContext<
  S extends readonly ScriptLine[],
  L extends readonly string[] | null = readonly string[] | null,
  LT extends readonly string[] | null = readonly string[] | null,
  C extends StageCutinContext | null = StageCutinContext | null,
> = {
  duration: number;
  setup: string;
  framing: Framing;
  location: string;
  script: ShotScript<S>;
  lineup: L;
  lineupTo: LT;
  cutin: C;
};
/**
 * The second camera frame over a shot, as a build receives it: the direction's `cutin` with its
 * `framing` and `location` read through its setup, and its lineup pair handed over unchanged.
 */
export type StageCutinContext<
  L extends readonly string[] = readonly string[],
  LT extends readonly string[] | null = readonly string[] | null,
> = {
  setup: string;
  framing: Framing;
  location: string;
  lineup: L;
  lineupTo: LT;
};
/**
 * The shot values a GRAPHIC build receives.
 */
export type GraphicShotContext<
  S extends readonly ScriptLine[],
  C extends StageCutinContext | null = StageCutinContext | null,
> = {
  duration: number;
  script: ShotScript<S>;
  cutin: C;
};
/**
 * `beat(n)`: the second, from the shot's head, of its `n`th beat — read off the song's own grid, so a
 * beat lands on the same frame whichever shot counts to it. Only a direction with `policy.song` has
 * one.
 */
export type ShotClockContext = {
  beat: (n: number) => number;
};
export type ShotClockOf<D> = D extends {
  policy: {
    song: string;
  };
}
  ? ShotClockContext
  : {};
/**
 * `lyrics`: the lyric lines the shot hears, each with the `characters` ids singing it and its
 * seconds from the shot's head — where the song take sings it. A line sung from before the shot
 * starts at 0; one sung past its end runs past it. Only a direction with `lyrics` has them.
 */
export type ShotLyricsContext = {
  lyrics: readonly {
    text: string;
    singer: readonly string[];
    start: number;
    end: number;
  }[];
};
export type ShotLyricsOf<D> = D extends {
  lyrics: object;
}
  ? ShotLyricsContext
  : {};
export type ShotSongOf<D> = ShotClockOf<D> & ShotLyricsOf<D>;
/**
 * The shot values an ASIDE build receives. The four fields describing a camera view are absent, not
 * blank. Only the video builds an aside.
 */
export type AsideShotContext = {
  duration: number;
  label: string;
};
export type IsAsideShot<D, Id extends string> =
  ShotOf<D, Id> extends {
    kind: "aside";
  }
    ? true
    : false;
export type IsGraphicShot<D, Id extends string> =
  ShotOf<D, Id> extends {
    kind: "graphic";
  }
    ? true
    : false;
export type NarrativeIdOf<D, Id extends string> = [ShotOf<D, Id>] extends [never]
  ? Id
  : IsAsideShot<D, Id> extends true
    ? never
    : IsGraphicShot<D, Id> extends true
      ? never
      : Id;
export type GraphicIdOf<D, Id extends string> = [ShotOf<D, Id>] extends [never]
  ? Id
  : IsGraphicShot<D, Id> extends true
    ? Id
    : never;
export type ArcIdOf<D, Id extends string> = [ShotOf<D, Id>] extends [never]
  ? Id
  : IsAsideShot<D, Id> extends true
    ? never
    : Id;
export type AsideIdOf<D, Id extends string> = [ShotOf<D, Id>] extends [never]
  ? Id
  : IsAsideShot<D, Id> extends true
    ? Id
    : never;
/**
 * A chain that has not yet reached the final direction shot carries this branded string as `__complete`
 * instead of `true`, so returning it from `timeline` fails with a message naming the first gap.
 */
export type ChainIncomplete<Missing extends string> =
  `konte: shot chain is missing shot "${Missing}" — keep calling .nextShot until every direction shot is covered`;
export type ChainComplete<TRest extends readonly string[]> = TRest extends readonly []
  ? true
  : ChainIncomplete<Head<TRest>>;
export type StepKind = "shot" | "graphicShot" | "pendingShot" | "asideShot";
export type FitsKind<D, TId extends string, K extends StepKind> = K extends "shot"
  ? NarrativeIdOf<D, TId>
  : K extends "graphicShot"
    ? GraphicIdOf<D, TId>
    : K extends "pendingShot"
      ? ArcIdOf<D, TId>
      : AsideIdOf<D, TId>;
export type StepCall<TStart extends boolean, K extends StepKind> = TStart extends true
  ? K
  : `.next${Capitalize<K>}`;
export type KindOf<D, TId extends string> =
  IsAsideShot<D, TId> extends true
    ? ["an aside", "asideShot"]
    : IsGraphicShot<D, TId> extends true
      ? ["a graphic", "graphicShot"]
      : ["a narrative", "shot"];
export type HoldCall<
  TStart extends boolean,
  D,
  TId extends string,
> = `${StepCall<TStart, IsAsideShot<D, TId> extends true ? "asideShot" : "pendingShot">}("${TId}")`;
/**
 * The `id` a step takes: `TId` itself when it is the direction's next shot and of the step's kind,
 * else a message naming the fix, so the type error reads as the instruction.
 */
export type StepId<
  D,
  TRest extends readonly string[],
  TId extends string,
  K extends StepKind,
  TStart extends boolean,
> =
  TId extends Head<TRest>
    ? [FitsKind<D, TId, K>] extends [never]
      ? `konte: shot "${TId}" is ${KindOf<D, TId>[0]} shot — place it with ${StepCall<TStart, KindOf<D, TId>[1]>}("${TId}")`
      : TId
    : TId extends TRest[number]
      ? `konte: direction.ts places shot "${Head<TRest>}" before "${TId}" — add ${HoldCall<TStart, D, Head<TRest>>} ahead of this step`
      : TId extends DirectionIdTuple<D>[number]
        ? `konte: direction.ts places shot "${TId}" earlier — move this step up to its place`
        : `konte: shot "${TId}" is not in direction.ts — remove this step`;
export type StepRest<TRest extends readonly string[], TId extends string> =
  TId extends Head<TRest> ? Tail<TRest> : TId extends TRest[number] ? After<TRest, TId> : TRest;
export type After<TRest extends readonly string[], TId extends string> = TRest extends readonly [
  infer A extends string,
  ...infer R extends string[],
]
  ? A extends TId
    ? R
    : After<R, TId>
  : [];
export type StepIds<TRest extends readonly string[], TId extends string> = TId extends TRest[number]
  ? TId
  : never;
/**
 * A stage's shot list, built by walking the direction with `.nextShot` / `.nextPendingShot`. The
 * injected `shot(firstId, …)` or `pendingShot(firstId)` starts it (id pinned to the first shot); each
 * step mints the *successor* shot — its id is computed from the direction, never passed — and hands
 * every shot placed so far to the build as `shot`. `timeline` must return a chain whose `__complete` is
 * `true`, which only holds once the last shot is reached, so order and full coverage are both
 * enforced by the type. `__shotIds` accumulates the covered ids so timeline soundtrack anchors are
 * checked against them. No terminal call: the engine reads `__shots` directly.
 */
export interface StageChain<
  D,
  TRest extends readonly string[],
  TIds extends string,
  TStage extends ShotStage,
> {
  readonly __complete: ChainComplete<TRest>;
  readonly __shots: readonly AnyShotInput[];
  readonly __shotIds: TIds;
  nextShot<TId extends string>(
    id: StepId<D, TRest, TId, "shot", false>,
    build: (
      ctx: StageShotContext<
        ScriptOf<D, TId>,
        LineupOf<D, TId>,
        LineupToOf<D, TId>,
        CutinOf<D, TId>
      > &
        ShotSongOf<D> & {
          shot: StageShots<TIds>;
        },
    ) => ReturnType<ShotFunction>,
  ): StageChain<D, StepRest<TRest, TId>, TIds | StepIds<TRest, TId>, TStage>;
  nextGraphicShot<TId extends string>(
    id: StepId<D, TRest, TId, "graphicShot", false>,
    build: (
      ctx: GraphicShotContext<ScriptOf<D, TId>, CutinOf<D, TId>> &
        ShotSongOf<D> & {
          shot: StageShots<TIds>;
        },
    ) => ReturnType<ShotFunction>,
  ): StageChain<D, StepRest<TRest, TId>, TIds | StepIds<TRest, TId>, TStage>;
  nextPendingShot<TId extends string>(
    id: StepId<D, TRest, TId, "pendingShot", false>,
  ): StageChain<D, StepRest<TRest, TId>, TIds | StepIds<TRest, TId>, TStage>;
  nextAsideShot<TId extends string>(
    id: StepId<D, TRest, TId, "asideShot", false>,
    ...build: TStage extends "video"
      ? [build: (ctx: AsideShotContext & ShotSongOf<D>) => ReturnType<ShotFunction>]
      : []
  ): StageChain<D, StepRest<TRest, TId>, TIds | StepIds<TRest, TId>, TStage>;
}
/**
 * The structural witness a stage's `timeline.shots` requires: a chain that reached the end.
 */
export type StageTerminal<TIds extends string = string> = {
  readonly __complete: true;
  readonly __shots: readonly AnyShotInput[];
  readonly __shotIds: TIds;
};
/**
 * A stage `timeline` always returns an object: the completed shot chain under `shots` (a bare `[]`
 * for an empty or not-yet-authored stage), plus optional timeline-spanning `soundtracks` whose
 * anchors are checked against the shots' ids.
 */
export type StageTimelineReturn<Ids extends string = string, D = unknown> = {
  shots: StageTerminal<Ids> | readonly never[];
  soundtracks?: ReadonlyArray<SoundtrackEntry<NoInfer<Ids>>>;
  overlay?: (ctx: OverlayContext<D>) => React.ReactElement;
};
/**
 * The `setups` roster ids this direction declares — the only keys a plate may be filed under.
 */
export type SetupIdOf<D> = D extends {
  setups: infer S;
}
  ? Extract<keyof S, string>
  : string;
/**
 * One plate as `plates` returns it: the picture of that frame with nobody in it.
 */
export type AnimaticPlate = MediaAsset<"image">;
/**
 * The plates a `plates` callback may return: one per shared camera position, keyed by its `setups`
 * roster id. Partial — a setup only one shot names has nothing to hold together and owes none.
 */
export type AnimaticPlates<D> = Partial<Record<SetupIdOf<D>, AnimaticPlate>>;
export interface DefineAnimaticOptions<
  D = unknown,
  Ids extends string = string,
  TPlates extends AnimaticPlates<D> = AnimaticPlates<D>,
> {
  plates?: (args: { format: VideoFormat }) => TPlates;
  timeline: (args: {
    format: VideoFormat;
    shot: StageShotStarter<D, "animatic">;
    graphicShot: StageGraphicShotStarter<D, "animatic">;
    pendingShot: StagePendingShotStarter<D, "animatic">;
    asideShot: StageAsideShotStarter<D>;
    plates: TPlates;
  }) => StageTimelineReturn<Ids, D>;
}
/**
 * The animatic: the storyboard laid on the direction's clock, with the shot's lines sounding over
 * it. Each shot returns a `<Composition>` whose keyframes are `<Panel>`s and whose spoken lines are
 * `<Audio>`; konte derives the shot's mixed-down `#stem` from those cues, clamped to the shot, and
 * the video stage takes both the keyframes and the stem as its inputs.
 */
export declare function defineAnimatic<
  const D,
  Ids extends string = string,
  TPlates extends AnimaticPlates<D> = AnimaticPlates<D>,
>(
  direction: DirectionEntry<D>,
  opts: DefineAnimaticOptions<D, Ids, TPlates>,
): AnimaticDefinition & AnimaticRef;
/**
 * A board shot's mix of lines no mouth in its frame speaks — `animatic.shot(id).narrationStem`, or
 * `.offFrameStem` for a character the frame does not hold. Only `<Audio>` takes it.
 */
export interface HeardStem {
  readonly src: string;
  readonly __kind?: "heardStem";
}
/**
 * A timeline-spanning audio bed / music track. Placed in the `soundtracks` array of the
 * `timeline()` return — not inside a shot composition. `from`/`until` anchor the span to shot
 * positions (shot-internal seconds, resolved to absolute time at render via accumulated actual
 * durations). Beds loop to fill their span and may overlap (each is its own muxed track).
 */
export declare function soundtrack<const TId extends string = never>(
  id: string,
  src: MediaAsset<"audio">,
  options: SoundtrackOptions<TId>,
): SoundtrackEntry<TId>;
/**
 * What a stage's `overlay` build receives, on the timeline's clock: `duration` is the timeline's; on
 * a direction with `policy.song`, `beat(n)` is the second of the song's `n`th beat, and on one with
 * `lyrics`, `lyrics` every placed line.
 *
 * The overlay is the one picture layer a timeline lays over every shot — lyrics sung across a cut,
 * a title, a credit — the picture twin of `soundtracks`. Its build returns a `<Composition>` of text,
 * images and animation (no `<Video>`, no `<Audio>`), so an entrance that starts in one shot carries
 * on through the cut. The shot accepts sign it off; once they all stand, an overlay changed after
 * them is reviewed on its own, at `<stage>:timeline#overlay`.
 */
export type OverlayContext<D = unknown> = {
  duration: number;
} & ShotSongOf<D>;
/**
 * One already-placed shot's assets by name. Each accessor names the media kind it expects and checks
 * it against what that shot declared: an unknown name, a kind mismatch, or an undeveloped
 * (pendingShot) target throws while the definition loads.
 */
export interface ShotHandle {
  video(assetName: string): MediaAsset<"video">;
  image(assetName: string): MediaAsset<"image">;
  audio(assetName: string): MediaAsset<"audio">;
}
/**
 * The `shot` accessor every stage build receives — any shot the chain has ALREADY placed, by id.
 * `TIds` is the chain's covered-id cursor, so a later shot, an unknown id, and the shot being built
 * are all type errors. A video shot normally references the animatic, not a prior video shot; to
 * share an asset with a shot that is not downstream of it, hoist it to a timeline or reference asset
 * (which stays in scope).
 */
export type StageShots<TIds extends string = string> = (shotId: TIds) => ShotHandle;
/**
 * What the video's `thumbnail.compose` receives: the working canvas, `shot`, every shot the timeline
 * placed, by id, and `frame`, the cut at `thumbnail.at`.
 */
export interface ThumbnailContext<TIds extends string = string> {
  format: VideoFormat;
  shot: StageShots<TIds>;
  frame: MediaAsset<"image">;
}
/** The video's thumbnail: `at`, `compose`, or both. */
export interface ThumbnailSpec<TIds extends string = string> {
  at?: number;
  compose?: (ctx: ThumbnailContext<TIds>) => React.ReactElement;
}
/**
 * The video's export wiring. It carries no delivery `size` — the delivery resolution is
 * `direction.policy.format.size.delivery`; here the author only wires HOW to reach it (the upscaler).
 * Provide `delivery.upscale` iff the direction declares a `size.delivery`.
 */
export interface DefineVideoExport {
  delivery?: {
    upscale: DeliveryUpscaleFn;
  };
  renditions?: readonly Rendition[];
}
export interface DefineVideoOptions<D = unknown, Ids extends string = string> {
  export?: DefineVideoExport;
  timeline: (args: {
    format: VideoFormat;
    shot: StageShotStarter<D, "video">;
    graphicShot: StageGraphicShotStarter<D, "video">;
    pendingShot: StagePendingShotStarter<D, "video">;
    asideShot: VideoAsideShotStarter<D>;
  }) => StageTimelineReturn<Ids, D>;
  thumbnail?: ThumbnailSpec<NoInfer<Ids>> | false;
}
export declare function defineVideo<const D, Ids extends string = string>(
  direction: DirectionEntry<D>,
  opts: DefineVideoOptions<D, Ids>,
): VideoDefinition;
/**
 * The line as one model has to be spelled it: `respell(script.ane[0], "かあちゃん、飴玉ちょうだい。")`
 * returns the second string and files it as standing for the first.
 *
 * The respelling is written at the take that needs it: two takes of one line may spell it
 * differently, and swapping a speech model never touches `direction.ts`, which keeps the words a
 * subtitle and every review surface show. The voiced check then accepts either spelling, the mix
 * reads the cue as that line's voice, and the prompt check skips it as the line quoted verbatim.
 * No hash reads it.
 */
export declare function respell(line: string, as: string): string;
export declare function isAsideShot(shot: Shot): shot is AsideShot;
export declare function isGraphicShot(shot: Shot): shot is GraphicShot;
/**
 * Apply an upscale adapter to its inputs, returning the definition (AssetDefinition). Used
 * inside `export.delivery.upscale` to wire konte's injected inputs into the chosen adapter:
 *
 *   upscale: ({ video }) => upscale(adapters.ggenRelayVsrUpscale, { video }),
 *
 * The adapter's input names drive completion, so you only pass what that upscaler takes.
 *
 * An adapter whose `allowedIn` lacks `upscale` is refused.
 */
export declare function upscale<A extends AnyAssetAdapter>(
  adapter: A,
  given: AdapterInputs<A>,
): AssetDefinition;
/**
 * The adapter assigned to each production step, one member per use the workspace's
 * `konte.config.json` assigns. The workspace's generated `.konte/assigned.ts` declares them.
 */
export interface AssignedAdapters {}
/** `assigned.imageDesign` is the adapter `konte adapter assign` gave `image.design`. */
export declare const assigned: AssignedAdapters;
/**
 * A cross-input constraint the adapter's schema cannot express (H3's `<Picture N>` ordinals). It is
 * handed the resolved inputs keyed by input name — caller value, default or format-derived, with an
 * omitted one absent — and returns why it rejects them, or nothing when they pass. Must be pure and
 * deterministic: a media value is a `__konte:…__` placeholder during discovery and a file path
 * during a render, and only its presence is the same in both.
 */
export type AdapterValidator = ((
  inputs: Readonly<Record<string, unknown>>,
  context?: AdapterValidatorContext,
) => string | undefined) & {
  inputs?: readonly string[];
};
/**
 * The adapter's own shape: `promptInput` is the name of its one `"prompt"` input, undefined when it
 * declares none or several.
 */
export type AdapterValidatorContext = {
  promptInput?: string;
};
/**
 * The value (or values) an input carries when it is not set — an empty string, a `"Auto"` menu
 * entry, the space a workflow leaves in a negative prompt. An absent input is always unset.
 */
export type UnsetValue = string | number | boolean | readonly (string | number | boolean)[];
/**
 * An equality match over other resolved inputs. It holds when every entry does.
 */
export type InputMatch = Readonly<Record<string, string | number | boolean>>;
export interface InertInputsSpec {
  inputs: Readonly<Record<string, UnsetValue>>;
  when?: InputMatch;
  whenNot?: InputMatch;
  whenUnset?: Readonly<Record<string, UnsetValue>>;
  reason: string;
  fix: string;
}
/**
 * Rejects an input the model will not read in the configuration it was given: a negative prompt
 * under a sampler running at CFG 1, a preset menu overridden by a prose description. Nothing fails
 * at generation time — the take comes back as if the input had never been written.
 */
export declare function inertInputs(spec: InertInputsSpec): AdapterValidator;
export interface RequireOneOfSpec {
  inputs: Readonly<Record<string, UnsetValue>>;
  reason: string;
}
/**
 * Rejects a combination in which nothing supplies something the model requires. Each input alone is
 * optional — it is their all being unset that the model rejects.
 */
export declare function requireOneOf(spec: RequireOneOfSpec): AdapterValidator;
/**
 * The slots one prompt tag numbers, in the order the model numbers them. A plain array is
 * exhaustive: every wired slot has to be named. `exhaustive: false` drops that half — either because
 * naming a reference is the author's call (Qwen Image Edit's `image 1` need not appear in a
 * local-edit delta), or because the count is only a ceiling (a silent reference clip carries no
 * `<Audio N>`).
 */
export type PromptTagSlots =
  | readonly string[]
  | {
      slots: readonly string[];
      exhaustive: false;
    };
export interface PromptReferenceTagsSpec {
  prompt?: string;
  form?: "bracketed" | "bare";
  tags: Readonly<Record<string, PromptTagSlots>>;
}
/**
 * Rejects a prompt whose reference ordinals do not match the references actually wired.
 *
 * A model that tags its references by ordinal (`<Picture N>`) numbers them by the order the wired
 * ones survive, not by slot — so an ordinal with nothing behind it silently lands on another
 * reference. Slots of one numbered family must also fill upward, since a gap renumbers everything
 * above it.
 */
export declare function promptReferenceTags(spec: PromptReferenceTagsSpec): AdapterValidator;
/** Which decode the adapter runs. */
export type MinimaxH3Mode = "r2i" | "r2v";
export interface MinimaxH3PromptSpec {
  mode: MinimaxH3Mode;
  prompt?: string;
  length?: string;
}
/**
 * The model reads six named fields and everything else as prose. Written for
 * a prompt the adapter's `structure` assembles: the section headers, the task-type brackets, the
 * `[Shot N]` numbering and the cut-time format are rendered, so what is checked here is what the
 * author writes inside them, and what spans sections.
 */
export declare function minimaxH3Prompt(spec: MinimaxH3PromptSpec): AdapterValidator;
export declare const minimaxH3Dialogue: RegExp;
export type SourceScene = {
  at: string;
  place: string;
  present: readonly string[];
  change: string;
  interior?: boolean;
  continues?: boolean;
};
export type SourceLook = {
  of: string;
  at: string;
  text: string;
};
export type SourcePanelText =
  | {
      kind: "balloon" | "thought";
      by: string | null;
      text: string;
    }
  | {
      kind: "caption" | "sfx" | "sign";
      text: string;
    };
export type SourcePanel = {
  picture: string;
  text: readonly SourcePanelText[];
};
export type SourceChunk<C extends string = string, S extends string = string> = {
  readonly chunk: C;
  readonly scenes: Readonly<Record<S, SourceScene>>;
  readonly looks: readonly SourceLook[];
  readonly pages?: Readonly<Record<string, readonly SourcePanel[]>>;
  readonly notes?: string;
};
export type PagesOf<C extends string> = C extends `${infer V}.b${number}`
  ? {
      pages: Readonly<Record<`${V}.p${number}`, readonly SourcePanel[]>>;
    }
  : {
      pages?: never;
    };
export type SceneKeys<C extends string, S> = {
  [K in keyof S]: K extends `${C}.s${number}` ? SourceScene : never;
};
export declare function defineSourceChunk<
  const C extends string,
  const S extends Record<string, SourceScene>,
>(
  digest: {
    chunk: C;
    scenes: S & SceneKeys<C, S>;
    looks?: readonly SourceLook[];
    notes?: string;
  } & PagesOf<C>,
): SourceChunk<C, Extract<keyof S, string>>;
export type ReferenceAssetMap = Record<string, MediaAsset<MediaKind>>;
/**
 * The ref surface: `reference.character` / `reference.bgm`, each a MediaAsset placeholder
 * typed to the media kind its asset() produced.
 */
export type ReferenceRef<TAssets extends ReferenceAssetMap> = {
  readonly [K in keyof TAssets]: TAssets[K];
};
/**
 * `reference.view.<locationId>.<view>`: per location, the image of each view it declares other than
 * `front`, which is `reference.<locationId>` itself.
 */
export type ReferenceViewRef<D> = {
  readonly [L in LocationIdOf<D>]: {
    readonly [V in Exclude<ViewsOf<D, L>, "front">]: MediaAsset<"image">;
  };
};
/**
 * The view images a `views` callback may return: per location, one image per view it declares other
 * than `front`, which is the location's own `reference:<id>`.
 */
export type ReferenceViews<D> = {
  [L in LocationIdOf<D>]?: {
    [V in Exclude<ViewsOf<D, L>, "front">]?: MediaAsset<"image">;
  };
};
export interface DefineReferenceOptions<TAssets extends ReferenceAssetMap, D = unknown> {
  references: (args: { format: VideoFormat }) => TAssets;
  views?: (args: { format: VideoFormat; reference: ReferenceRef<TAssets> }) => ReferenceViews<D>;
}
/**
 * Declares the reference stage: the direction, then `references` (a flat callback returning a named
 * map of asset()s) and `views`. The returned object IS both the ReferenceDefinition (loaded by konte)
 * and the ref used by animatic/video to fabricate `reference:<name>` placeholders, with
 * `reference.view` holding the view images the direction's locations declare.
 *
 * The direction is taken for its typesetting (`policy.lang` + `policy.fonts`) and for the canvas
 * each sheet is sized off: its long edge, at the shape the asset's roster asks for
 * (`deriveReferenceSize`); a view image takes its location's. An adapter's `width`/`height` are
 * therefore filled in like a stage's; passing them overrides.
 */
export declare function defineReference<const D, TAssets extends ReferenceAssetMap>(
  direction: DirectionEntry<D>,
  opts: DefineReferenceOptions<TAssets, D>,
): ReferenceDefinition &
  ReferenceRef<TAssets> & {
    readonly view: ReferenceViewRef<D>;
  };
/**
 * What a patch file's callback receives. `source` is the variant being patched, as a MediaAsset
 * whose placeholder is the variant's own address, so the adapter sees exactly the take named by the
 * file, never whatever currently resolves. Its kind is the type argument, so the take can be fed to a
 * typed adapter input.
 */
export interface PatchContext<TKind extends MediaKind> {
  source: MediaAsset<TKind>;
}
/**
 * The steps a patch declared, and which one is its output. `assets` are addressed
 * `<stage>:patch.<sourceVariantId>.<name>`; the output's definition is what lands as a new variant
 * at the source's own address.
 */
export interface PatchBuild {
  assets: Record<string, AssetDefinition>;
  outputName: string;
  prompts?: readonly PromptOccurrence[];
  pins?: readonly PinOccurrence[];
}
export interface PatchDefinition {
  build(ctx: PatchBuildContext): PatchBuild;
}
export interface PatchBuildContext {
  stage: AssetStage;
  sourceAddress: string;
  sourceVariantId: string;
  format?: BuildFormat;
}
/**
 * Declares a correction to one generated variant, authored in `patches/<variantId>.ts`. The
 * callback runs like a stage's `timeline()`: it declares steps with `asset(...)` and returns the
 * one that is the correction's output. A step is a real generated asset with its own address, so a
 * multi-step fix (resize, then edit) is ordinary graph work.
 *
 * The type argument pins the source's media kind and holds the output to that same kind.
 */
export declare function definePatch<TKind extends MediaKind>(
  fn: (ctx: PatchContext<TKind>) => MediaAsset<TKind>,
): PatchDefinition;
export type AdapterInputType =
  | "string"
  | "prompt"
  | "negativePrompt"
  | "spokenText"
  | "number"
  | "boolean"
  | "seed"
  | "width"
  | "height"
  | "fps"
  | "frames"
  | "seconds"
  | "image"
  | "video"
  | "audio";
/**
 * A `default` may be a value or a pure function of the active build format. The function must be
 * deterministic: its result lands in the hashed AssetDefinition. `format` is undefined outside a
 * discovery pass (a delivery upscale) and `format.duration` is set only inside a video shot, so
 * guard for both and return a static fallback.
 */
export type AdapterInputDefault =
  | string
  | number
  | boolean
  | ((format: BuildFormat | undefined) => string | number | boolean);
/**
 * The arithmetic grid a model accepts a number on: `step * k + offset` for a whole `k >= 0`, so
 * the offset is also the floor. `{ step: 32 }` is a plain multiple (H3's 32-pixel size grid),
 * `{ step: 17, offset: 5 }` an offset one (H3's 5, 22, 39, … frame counts).
 */
export interface AdapterInputGrid {
  step: number;
  offset?: number;
}
export type AdapterInputDef = AdapterInputDefBase &
  (
    | {
        type: Exclude<AdapterInputType, "prompt">;
        structure?: never;
      }
    | {
        type: "prompt";
        structure?: PromptStructure;
      }
  );
export interface AdapterInputDefBase {
  nodeId: string;
  field: string;
  default?: AdapterInputDefault;
  grid?: AdapterInputGrid;
  max?: number;
  clock?: number;
  fill?: "speech";
  pin?: DeclaredPin;
  stem?: true;
  turbo?: true;
  values?: readonly string[];
  required?: boolean;
  also?: readonly {
    nodeId: string;
    field: string;
  }[];
  branch?: readonly (
    | string
    | {
        nodeId: string;
        passThrough: string;
      }
  )[];
  description?: string;
}
export interface AdapterOutputDef {
  nodeId: string;
  type: MediaKind;
}
export interface ComfyAssetConfig<
  TInputs extends Record<string, AdapterInputDef>,
  TOutputs extends Record<string, AdapterOutputDef>,
> {
  workflow: string;
  description: string;
  inputs: TInputs;
  outputs: TOutputs;
  primary?: keyof TOutputs & string;
  models?: readonly ComfyModelDeclaration[];
  nodes?: readonly ComfyNodeDeclaration[];
  deterministic?: boolean;
  guide?: string | readonly string[];
  validators?: AdapterValidator | readonly AdapterValidator[];
  promptExemptions?: readonly RegExp[];
  spokenTextPattern?: RegExp;
  spokenCuePattern?: RegExp;
  allowedIn: AllowedSites;
  minPixels?: number;
  uses?: readonly AdapterUse[];
  recommendedFor?: readonly AdapterUse[];
}
export type ComfyDerive<
  TInputs extends Record<string, AdapterInputDef>,
  TKeys extends keyof TInputs,
> = {
  [K in TKeys]: (inputs: Omit<ComfyResolvedInputs<TInputs>, TKeys>) => InputTSType<TInputs[K]>;
};
export type ComfyScalarKey<TInputs extends Record<string, AdapterInputDef>> = {
  [K in keyof TInputs]: TInputs[K] extends {
    type: "string" | "number" | "boolean";
  }
    ? K
    : never;
}[keyof TInputs];
export type ResolvedTSType<T extends AdapterInputDef> = T extends {
  type: "image" | "video" | "audio" | "prompt";
}
  ? string
  : InputTSType<T>;
export type ComfyResolvedInputs<TInputs extends Record<string, AdapterInputDef>> = {
  [K in keyof TInputs]: TInputs[K] extends
    | {
        required: true;
      }
    | {
        default: {};
      }
    | {
        type: "seed";
      }
    ? ResolvedTSType<TInputs[K]>
    : ResolvedTSType<TInputs[K]> | undefined;
};
export type InputTSType<T extends AdapterInputDef> = T extends {
  type: "string";
  values: readonly (infer V)[];
}
  ? V
  : T extends {
        type: "prompt";
        structure: infer S extends PromptStructure;
      }
    ? PromptStructureValue<S>
    : T extends {
          type: "string" | "prompt" | "negativePrompt" | "spokenText";
        }
      ? string
      : T extends {
            type: "number" | "width" | "height" | "fps" | "frames" | "seconds";
          }
        ? number
        : T extends {
              type: "boolean";
            }
          ? boolean
          : T extends {
                type: "seed";
              }
            ? number | string
            : T extends {
                  type: "image";
                }
              ? MediaAsset<"image">
              : T extends {
                    type: "video";
                  }
                ? MediaAsset<"video">
                : T extends {
                      type: "audio";
                    }
                  ? MediaAsset<"audio">
                  : never;
export type ComfyRequiredKeys<T extends Record<string, AdapterInputDef>> = {
  [K in keyof T]: T[K] extends {
    required: true;
  }
    ? K
    : never;
}[keyof T];
export type ComfyOptionalKeys<T extends Record<string, AdapterInputDef>> = Exclude<
  keyof T,
  ComfyRequiredKeys<T>
>;
export type ComfyCallOptions<
  TInputs extends Record<string, AdapterInputDef>,
  TDerivedKey extends PropertyKey = never,
> = {
  [K in Exclude<ComfyRequiredKeys<TInputs>, TDerivedKey>]: InputTSType<TInputs[K]>;
} & {
  [K in Exclude<ComfyOptionalKeys<TInputs>, TDerivedKey>]?: InputTSType<TInputs[K]>;
};
export type PrimaryOutputKind<
  TOutputs extends Record<string, AdapterOutputDef>,
  TPrimary extends (keyof TOutputs & string) | undefined,
> = TPrimary extends string
  ? TOutputs[TPrimary]["type"]
  : TOutputs[keyof TOutputs & string]["type"];
export declare function defineComfyAsset<
  const TInputs extends Record<string, AdapterInputDef>,
  const TOutputs extends Record<string, AdapterOutputDef>,
  TPrimary extends (keyof TOutputs & string) | undefined = undefined,
  TDerived extends ComfyScalarKey<TInputs> = never,
>(
  config: ComfyAssetConfig<TInputs, TOutputs> & {
    primary?: TPrimary;
    derive?: ComfyDerive<TInputs, TDerived>;
  },
): AssetAdapter<ComfyCallOptions<TInputs, TDerived>, PrimaryOutputKind<TOutputs, TPrimary>>;
/**
 * `"prompt"` and `"negativePrompt"` are the two halves of the conditioning the prompt check reads,
 * each on its own polarity; see AdapterInputType.
 */
export type FalInputType =
  | "string"
  | "prompt"
  | "negativePrompt"
  | "spokenText"
  | "number"
  | "boolean"
  | "seed"
  | "seconds"
  | "image"
  | "video"
  | "audio";
export type FalInputDef = FalInputDefBase &
  (
    | {
        type: Exclude<FalInputType, "prompt">;
        structure?: never;
      }
    | {
        type: "prompt";
        structure?: PromptStructure;
      }
  );
export interface FalInputDefBase {
  field: string;
  fixed?: true;
  default?: string | number | boolean;
  pin?: "start" | "end";
  stem?: true;
  turbo?: true;
  values?: readonly string[];
  min?: number;
  max?: number;
  required?: boolean;
  array?: boolean;
  description?: string;
}
export interface FalAssetConfig<
  TInputs extends Record<string, FalInputDef>,
  TMedia extends MediaKind = MediaKind,
> {
  endpointId: string;
  endpoints?: Readonly<Record<string, readonly (keyof TInputs & string)[]>>;
  description: string;
  mediaType: TMedia;
  inputs: TInputs;
  deterministic?: boolean;
  guide?: string | readonly string[];
  validators?: AdapterValidator | readonly AdapterValidator[];
  promptExemptions?: readonly RegExp[];
  spokenTextPattern?: RegExp;
  spokenCuePattern?: RegExp;
  allowedIn: AllowedSites;
  uses?: readonly AdapterUse[];
  recommendedFor?: readonly AdapterUse[];
}
export type FalInputTSType<T extends FalInputDef> = T extends {
  type: "string" | "seconds";
  values: readonly (infer V)[];
}
  ? V
  : T extends {
        type: "prompt";
        structure: infer S extends PromptStructure;
      }
    ? PromptStructureValue<S>
    : T extends {
          type: "string" | "prompt" | "negativePrompt" | "spokenText";
        }
      ? string
      : T extends {
            type: "number" | "seconds";
          }
        ? number
        : T extends {
              type: "boolean";
            }
          ? boolean
          : T extends {
                type: "seed";
              }
            ? number | string
            : T extends {
                  type: "image";
                }
              ? T extends {
                  array: true;
                }
                ? MediaAsset<"image">[]
                : MediaAsset<"image">
              : T extends {
                    type: "video";
                  }
                ? T extends {
                    array: true;
                  }
                  ? MediaAsset<"video">[]
                  : MediaAsset<"video">
                : T extends {
                      type: "audio";
                    }
                  ? T extends {
                      array: true;
                    }
                    ? MediaAsset<"audio">[]
                    : MediaAsset<"audio">
                  : never;
export type FalFixedKeys<T extends Record<string, FalInputDef>> = {
  [K in keyof T]: T[K] extends {
    fixed: true;
  }
    ? K
    : never;
}[keyof T];
export type FalRequiredKeys<T extends Record<string, FalInputDef>> = {
  [K in keyof T]: T[K] extends {
    fixed: true;
  }
    ? never
    : T[K] extends {
          required: true;
        }
      ? K
      : never;
}[keyof T];
export type FalOptionalKeys<T extends Record<string, FalInputDef>> = Exclude<
  keyof T,
  FalRequiredKeys<T> | FalFixedKeys<T>
>;
export type FalCallOptions<TInputs extends Record<string, FalInputDef>> = {
  [K in FalRequiredKeys<TInputs>]: FalInputTSType<TInputs[K]>;
} & {
  [K in FalOptionalKeys<TInputs>]?: FalInputTSType<TInputs[K]>;
};
export declare function defineFalAsset<
  const TInputs extends Record<string, FalInputDef>,
  const TMedia extends MediaKind,
>(config: FalAssetConfig<TInputs, TMedia>): AssetAdapter<FalCallOptions<TInputs>, TMedia>;
/** An operation whose output konte keeps: one image, video or audio. */
export type GGenAssetKind = {
  [K in GGenKind]: Extract<keyof GGenResult<K>, MediaKind> extends never ? never : K;
}[GGenKind];
export type FormatKeys<K extends GGenKind> =
  Exclude<GGenFormats<K>, undefined> extends infer F
    ? F extends unknown
      ? keyof F & string
      : never
    : never;
/** The output format of operation `K` an adapter fixes; an input may write the rest. */
export type GGenOutputFormats<K extends GGenKind> =
  Exclude<GGenFormats<K>, undefined> extends infer F
    ? F extends unknown
      ? Partial<F>
      : never
    : never;
/** Where an input's value goes in the request of operation `K`. */
export type GGenField<K extends GGenKind> =
  | `inputs.${keyof GGenRequest<K>["inputs"] & string}`
  | `params.${keyof NonNullable<GGenRequest<K>["params"]> & string}`
  | `formats.${FormatKeys<K>}`;
export type GGenInputDef<TField extends string = string> = GGenInputDefBase<TField> &
  (
    | {
        type: Exclude<AdapterInputType, "prompt">;
        structure?: never;
      }
    | {
        type: "prompt";
        structure?: PromptStructure;
      }
  );
export interface GGenInputDefBase<TField extends string> {
  field?: TField;
  default?: AdapterInputDefault;
  grid?: AdapterInputGrid;
  max?: number;
  clock?: number;
  fill?: "speech";
  stem?: true;
  turbo?: true;
  pin?: "start" | "end";
  values?: readonly string[];
  required?: boolean;
  array?: boolean;
  list?: true;
  itemKey?: string;
  sceneTakes?: true;
  itemText?: {
    key: string;
    from: TField;
  };
  frame?: "start" | "end";
  soundtrack?: string;
  description?: string;
}
export type MediaOf<K extends string, F> = F extends {
  image: string;
}
  ? "image"
  : F extends {
        audio: string;
      }
    ? "audio"
    : K extends `${string}/image.${string}`
      ? "image"
      : K extends `${string}/video.${string}`
        ? "video"
        : "audio";
export type Listed<T, D> = D extends {
  array: true;
}
  ? T[]
  : T;
type InputTSType$1<T extends GGenInputDef> = T extends {
  type: "string";
  values: readonly (infer V)[];
}
  ? V
  : T extends {
        type: "prompt";
        structure: infer S extends PromptStructure;
      }
    ? PromptStructureValue<S>
    : T extends {
          type: "string" | "prompt" | "negativePrompt" | "spokenText";
        }
      ? string
      : T extends {
            type: "number" | "width" | "height" | "fps" | "frames" | "seconds";
          }
        ? number
        : T extends {
              type: "boolean";
            }
          ? boolean
          : T extends {
                type: "seed";
              }
            ? number | string
            : T extends {
                  type: "image";
                }
              ? Listed<MediaAsset<"image">, T>
              : T extends {
                    type: "video";
                  }
                ? Listed<MediaAsset<"video">, T>
                : T extends {
                      type: "audio";
                    }
                  ? Listed<MediaAsset<"audio">, T>
                  : never;
type ResolvedTSType$1<T extends GGenInputDef> = T extends {
  type: "image" | "video" | "audio";
}
  ? Listed<string, T>
  : T extends {
        type: "prompt";
      }
    ? string
    : InputTSType$1<T>;
export type GGenResolvedInputs<TInputs extends Record<string, GGenInputDef>> = {
  [K in keyof TInputs]: TInputs[K] extends
    | {
        required: true;
      }
    | {
        default: {};
      }
    | {
        type: "seed";
      }
    ? ResolvedTSType$1<TInputs[K]>
    : ResolvedTSType$1<TInputs[K]> | undefined;
};
export type GGenScalarKey<TInputs extends Record<string, GGenInputDef>> = {
  [K in keyof TInputs]: TInputs[K] extends {
    type: "string" | "number" | "boolean";
  }
    ? K
    : never;
}[keyof TInputs];
export type GGenDerive<
  TInputs extends Record<string, GGenInputDef>,
  TKeys extends keyof TInputs,
> = {
  [K in TKeys]: (
    inputs: Omit<GGenResolvedInputs<TInputs>, TKeys>,
  ) => InputTSType$1<TInputs[K]> | undefined;
};
export type RequiredKeys<T extends Record<string, GGenInputDef>> = {
  [K in keyof T]: T[K] extends {
    required: true;
  }
    ? K
    : never;
}[keyof T];
export type SceneTakeKeys<T extends Record<string, GGenInputDef>> = {
  [K in keyof T]: T[K] extends {
    sceneTakes: true;
  }
    ? K
    : never;
}[keyof T];
export type GGenCallOptions<
  TInputs extends Record<string, GGenInputDef>,
  TDerivedKey extends PropertyKey = never,
> = {
  [K in Exclude<RequiredKeys<TInputs>, TDerivedKey | SceneTakeKeys<TInputs>>]: InputTSType$1<
    TInputs[K]
  >;
} & {
  [K in Exclude<
    keyof TInputs,
    RequiredKeys<TInputs> | TDerivedKey | SceneTakeKeys<TInputs>
  >]?: InputTSType$1<TInputs[K]>;
};
export interface GGenAssetConfig<
  K extends GGenAssetKind,
  TInputs extends Record<string, GGenInputDef<GGenField<K>>>,
> {
  operation: K;
  formats?: GGenOutputFormats<K>;
  description: string;
  inputs: TInputs;
  components?: (inputs: GGenResolvedInputs<TInputs>) => GGenRequest<K>["components"] | undefined;
  deterministic?: boolean;
  guide?: string | readonly string[];
  validators?: AdapterValidator | readonly AdapterValidator[];
  promptExemptions?: readonly RegExp[];
  spokenTextPattern?: RegExp;
  spokenCuePattern?: RegExp;
  allowedIn: AllowedSites;
  minPixels?: number;
  uses?: readonly AdapterUse[];
  recommendedFor?: readonly AdapterUse[];
}
export declare function defineGGenAsset<
  const K extends GGenAssetKind,
  const TInputs extends Record<string, GGenInputDef<GGenField<K>>>,
  TDerived extends GGenScalarKey<TInputs> = never,
  const F extends GGenOutputFormats<K> | undefined = undefined,
>(
  config: GGenAssetConfig<K, TInputs> & {
    formats?: F;
    derive?: GGenDerive<TInputs, TDerived>;
  },
): AssetAdapter<GGenCallOptions<TInputs, TDerived>, MediaOf<K, F>>;
declare const GSAP_TARGETS: unique symbol;
export interface GsapTargets {
  readonly [GSAP_TARGETS]: true;
}
export type GsapTarget = string | GsapTargets;
export interface GsapTimeline {
  to(target: GsapTarget, vars: Record<string, unknown>, position?: number | string): GsapTimeline;
  from(target: GsapTarget, vars: Record<string, unknown>, position?: number | string): GsapTimeline;
  fromTo(
    target: GsapTarget,
    fromVars: Record<string, unknown>,
    toVars: Record<string, unknown>,
    position?: number | string,
  ): GsapTimeline;
  set(target: GsapTarget, vars: Record<string, unknown>, position?: number | string): GsapTimeline;
  add(child: unknown, position?: number | string): GsapTimeline;
  addLabel(label: string, position?: number | string): GsapTimeline;
  call(fn: () => void, position?: number | string): GsapTimeline;
}
export interface GsapSplitOptions {
  type: "chars" | "words" | "words,chars";
  mask?: "chars" | "words";
}
export interface GsapSplit {
  chars: GsapTargets;
  words: GsapTargets;
}
export type AnimateData =
  | string
  | number
  | boolean
  | null
  | readonly AnimateData[]
  | {
      readonly [key: string]: AnimateData;
    };
export interface AnimateContext<D extends AnimateData | undefined = undefined> {
  timeline: GsapTimeline;
  split: (selector: string, options: GsapSplitOptions) => GsapSplit;
  data: D;
}
export declare function Animate<D extends AnimateData | undefined = undefined>({
  data,
  script,
}: {
  data?: D;
  script?: (ctx: AnimateContext<D>) => void;
}): React.ReactElement;
export type AudioElementProps = React.ComponentPropsWithoutRef<"audio">;
export type AudioProps = Omit<AudioElementProps, "src" | "id"> & {
  src: MediaAsset<"audio"> | HeardStem;
  /**
   * Stable cue id, local to the shot (data-konte-cue) — a display label for the review timeline and
   * `konte probe`. Not an address: `#` is konte's reserved namespace (see address.ts), and a cue id
   * is authored, so a cue is never addressed `…#<id>`. Accept and focus route through the shot.
   */
  id?: string;
  /** Timeline start in seconds, local to the shot it is placed in (data-start). Defaults to 0. */
  start?: number;
  /** Clip duration in seconds (data-duration). Defaults to the source length. */
  duration?: number;
  /**
   * Offset into the source media in seconds (data-media-start). Omitted on a sound effect, the
   * silence its take leads with is skipped, so `start` is where the sound lands.
   */
  mediaStart?: number;
  /** Gain 0–MAX_AUDIO_GAIN (+12 dB), 1 = unity (data-volume). */
  volume?: number;
  /** Fade-in seconds (data-fade-in). */
  fadeIn?: number;
  /** Fade-out seconds (data-fade-out). */
  fadeOut?: number;
};
/**
 * A one-shot sound placed in a shot's composition (dialogue, SFX, narration). Plays once at full
 * length from `start`, extending past the shot boundary if longer than the shot. Muxed onto the
 * final timeline, never baked per shot. For a timeline-spanning bed/music, use the `soundtrack()`
 * entries in the timeline return's `soundtracks` array.
 */
declare function Audio$1({
  src,
  children,
  id,
  start,
  duration,
  mediaStart,
  volume,
  fadeIn,
  fadeOut,
  ...rest
}: AudioProps): React.ReactElement;
export declare function Composition({
  children,
}: {
  children?: React.ReactNode;
}): React.ReactElement;
type Cutin$1 = Cutin;
export type CutinCorner = "top-left" | "top-right" | "bottom-left" | "bottom-right";
export type CutinProps = {
  /** The corner the frame sits in. Defaults to `"bottom-right"`. */
  at?: CutinCorner;
  /** The frame's width as a fraction of the canvas width, `0 < size ≤ 1`; it keeps the canvas aspect. Defaults to 0.3. */
  size?: number;
  /** The gap to the two edges it sits against, as a fraction of the canvas width, `0 ≤ inset < 0.5`. Defaults to 0.03. */
  inset?: number;
  className?: string;
  style?: React.ComponentPropsWithoutRef<"div">["style"];
  children?: React.ReactNode;
};
/**
 * A second camera frame laid over the shot for its whole duration — the wipe the direction declares
 * as the shot's `cutin`. On the animatic its children are that frame's `<Panel>`s, on the video its
 * `<Video>`; a keyframe inside it keys the cutin. Where it sits and how
 * big it is are this component's alone: the direction declares only who the frame holds.
 */
declare function Cutin$1({
  at,
  size,
  inset,
  className,
  style,
  children,
}: CutinProps): React.ReactElement;
export type ImgElementProps = React.ComponentPropsWithoutRef<"img">;
export type ImageProps = Omit<ImgElementProps, "src" | "children"> & {
  src: MediaAsset<"image">;
  /** Timeline start in seconds, local to the shot it is placed in (data-start). Defaults to 0. */
  start?: number;
  /** How long the image shows in seconds (data-duration). Defaults to the shot duration. */
  duration?: number;
  /** A full-stage, cover-fit layer (`konte-clip`); Tailwind utilities in `className` override it. */
  fill?: boolean;
};
/**
 * A still image placed in a shot's composition (a reference logo/character/product, a background
 * plate, an overlay). Render a generated or `file` image asset by its `src`. Defaults to the whole
 * shot; `start`/`duration` window it. `fill` makes it a full-frame layer — without it, position it
 * with Tailwind/inline styles like any `<img>`.
 */
declare function Image$1({
  src,
  start,
  duration,
  fill,
  className,
  alt,
  ...rest
}: ImageProps): React.ReactElement;
type ImgElementProps$1 = React.ComponentPropsWithoutRef<"img">;
export type PanelProps = Omit<ImgElementProps$1, "src" | "children" | "start"> & {
  src: MediaAsset<"image">;
  /**
   * When this keyframe takes over, in shot-local seconds. Omitted, the panel takes its share of
   * whatever the PINNED panels around it leave — with nothing pinned, the shot's panels divide its
   * duration equally in document order. Each panel holds until the next one's `start` (the last
   * until the shot's end) and then CUTS — konte never interpolates between two frames; write a
   * dissolve with `<Animate>`.
   */
  start?: number;
  /**
   * The subject movement carrying this keyframe to the next one — or, on a shot's only panel, its
   * key, the shot's whole movement: into the moment the panel holds and on to the shot's end.
   */
  blocking?: string;
  /** The camera's behaviour over that same transit. */
  camera?: string;
};
/**
 * A keyframe of an animatic shot: a part name (the leaf of its `src` address — what
 * `animatic.shot("01").image("key")` reaches from `video.tsx`), a slot on the shot's clock, the
 * movement it carries, and a frame in the contact sheet. A plain `<Image>` in the same composition
 * is a layer, not a keyframe — use it for a background plate or a title card.
 */
export declare function Panel({
  src,
  start,
  blocking,
  camera,
  className,
  alt,
  ...rest
}: PanelProps): React.ReactElement;
/** A point as fractions of the canvas: `[x, y]`, `[0, 0]` the top-left corner, `[1, 1]` the bottom-right. */
export type ScreenPoint = readonly [x: number, y: number];
export type ScreenProps = {
  /** The surface's corners in the frame — top-left, top-right, bottom-right, bottom-left of what it shows — as canvas fractions. */
  corners: readonly [ScreenPoint, ScreenPoint, ScreenPoint, ScreenPoint];
  /** The width in px of the box its children lay out in. Defaults to the mean length of the top and bottom edges. */
  width?: number;
  /** The height in px of that box. Defaults to the mean length of the left and right edges. */
  height?: number;
  className?: string;
  style?: React.ComponentPropsWithoutRef<"div">["style"];
  children?: React.ReactNode;
};
/**
 * A flat surface in the frame seen at an angle — a monitor, a phone, a sign. Its children lay out
 * in an upright `width`×`height` box, which is warped so the box's corners land on `corners`.
 */
declare function Screen$1({
  corners,
  width,
  height,
  className,
  style,
  children,
}: ScreenProps): React.ReactElement;
/** A `<Subtitle>` entry naming a script line: what is shown while it is said. */
export type SubtitleLineEntry = {
  shot: string;
  line: number;
  start?: never;
  end?: never;
} & (
  | {
      text: string;
      parts?: never;
      take?: never;
      pauses?: never;
    }
  | {
      parts: readonly (readonly [said: string, text: string])[];
      text?: never;
      take?: never;
      pauses?: never;
    }
  | {
      take: string;
      pauses: readonly number[];
      text: readonly string[];
      parts?: never;
    }
);
export type DivElementProps = React.ComponentPropsWithoutRef<"div">;
export type SpanElementProps = React.ComponentPropsWithoutRef<"span">;
export interface TimedEntry {
  start: number;
  end: number;
  text: string;
}
/**
 * Shown from `start` to `end`, seconds on the composition's clock; or a script line (`shot`,
 * `line`), timed off where the reel says it.
 */
export type SubtitleEntry =
  | (TimedEntry & {
      shot?: never;
      line?: never;
    })
  | SubtitleLineEntry;
export type SubtitleProps = DivElementProps & {
  entries: readonly SubtitleEntry[];
  /** On the `<span>` holding each line's text. */
  lineClassName?: string;
  lineStyle?: SpanElementProps["style"];
};
export declare function Subtitle({
  entries,
  lineClassName,
  lineStyle,
  ...rest
}: SubtitleProps): React.ReactElement | null;
export type VideoElementProps = React.ComponentPropsWithoutRef<"video">;
export type VideoProps = Omit<VideoElementProps, "src"> & {
  src: MediaAsset<"video">;
  /** Timeline start in seconds (data-start). Defaults to 0. */
  start?: number;
  /** Clip duration in seconds (data-duration). Defaults to the shot duration. */
  duration?: number;
  /**
   * Offset into the source media in seconds (data-media-start). konte fills it for a take cut to
   * the song, and refuses one written there.
   */
  mediaStart?: number;
  /**
   * Source seconds played per timeline second (data-playback-rate), 0.1–10: 1.625 fits a 1.625 s
   * take into a 1 s clip; a hasAudio track plays at the same rate, its pitch kept. Refused on a take
   * cut to the song.
   */
  playbackRate?: number;
  /** Include the video's audio in the mix (data-has-audio). Refused on a take cut to the song. */
  hasAudio?: boolean;
  /** Audio gain 0–MAX_AUDIO_GAIN (+12 dB), 1 = unity (data-volume). Only applies when hasAudio is true. */
  volume?: number;
  /** Appended to `konte-clip` — a full-stage, cover-fit layer; Tailwind utilities here override it. */
  className?: string;
  /**
   * Keys out the take's flat backdrop — green, or the hex colour given — leaving the subject on a
   * transparent layer over what is under it. `id`, `className` and `style` land on that layer.
   */
  chromaKey?: boolean | ColorString;
};
export declare function Video({
  src,
  children,
  muted,
  playsInline,
  start,
  duration,
  mediaStart,
  playbackRate,
  hasAudio,
  volume,
  className,
  chromaKey,
  ...rest
}: VideoProps): React.ReactElement;
export declare const adapters: {
  ggenAceStep: AssetAdapter<
    GGenCallOptions<
      {
        readonly tags: {
          readonly field: "inputs.prompt";
          readonly type: "prompt";
          readonly required: true;
        };
        readonly lyrics: {
          readonly field: "inputs.lyrics";
          readonly type: "spokenText";
          readonly default: "";
        };
        readonly bpm: {
          readonly field: "params.bpm";
          readonly type: "number";
          readonly default: 95;
        };
        readonly timeSignature: {
          readonly field: "params.timesignature";
          readonly type: "string";
          readonly default: "4";
        };
        readonly language: {
          readonly field: "params.language";
          readonly type: "string";
          readonly default: "en";
        };
        readonly keyScale: {
          readonly field: "params.keyscale";
          readonly type: "string";
          readonly default: "E minor";
        };
        readonly steps: {
          readonly field: "params.steps";
          readonly type: "number";
          readonly default: 8;
        };
        readonly cfg: {
          readonly field: "params.cfgScale";
          readonly type: "number";
          readonly default: 1;
        };
        readonly duration: {
          readonly field: "params.duration";
          readonly type: "seconds";
          readonly default: 120;
          readonly grid: {
            readonly step: 1;
          };
          readonly description: "Clip length in whole seconds, rounded up; follows the shot's duration where one is in scope, and the default stands in on the timeline.";
        };
        readonly seed: {
          readonly field: "params.seed";
          readonly type: "seed";
        };
      },
      never
    >,
    "audio"
  >;
  ggenBirefnetMatte: AssetAdapter<
    GGenCallOptions<
      {
        readonly image: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
          readonly required: true;
        };
      },
      never
    >,
    "image"
  >;
  ggenDrama3: AssetAdapter<
    GGenCallOptions<
      {
        readonly referenceAudio: {
          readonly field: "inputs.references";
          readonly type: "audio";
          readonly list: true;
          readonly itemKey: "audio";
          readonly description: "The voice to clone. Omitted, the model invents one, a different person on every seed.";
        };
        readonly script: {
          readonly field: "inputs.prompt";
          readonly type: "spokenText";
          readonly required: true;
        };
        readonly previousTakes: {
          readonly field: "inputs.previousTakes";
          readonly type: "audio";
          readonly sceneTakes: true;
          readonly itemKey: "audio";
          readonly itemText: {
            readonly key: "text";
            readonly from: "inputs.prompt";
          };
          readonly description: "Set by konte: the takes of the scene's last lines before this one, which the line carries the performance on from.";
        };
        readonly seed: {
          readonly field: "params.seed";
          readonly type: "seed";
        };
        readonly maxFrames: {
          readonly field: "params.maxFrames";
          readonly type: "number";
          readonly default: 0;
          readonly max: 8192;
          readonly description: "A ceiling in frames, 21.5 per second; the take ends earlier at the end of speech, and a take that reaches it fails. 0 sizes it from the script.";
        };
        readonly shortenLongPauses: {
          readonly field: "params.shortenLongPauses";
          readonly type: "boolean";
          readonly default: true;
          readonly description: "Cuts every pause over 0.75s to 0.75s and the silence before the first sound.";
        };
      },
      never
    >,
    "audio"
  >;
  ggenKrea2: AssetAdapter<
    GGenCallOptions<
      {
        readonly prompt: {
          readonly field: "inputs.prompt";
          readonly type: "prompt";
          readonly required: true;
        };
        readonly width: {
          readonly field: "inputs.width";
          readonly type: "width";
          readonly default: 1280;
          readonly grid: {
            readonly step: 16;
          };
        };
        readonly height: {
          readonly field: "inputs.height";
          readonly type: "height";
          readonly default: 720;
          readonly grid: {
            readonly step: 16;
          };
        };
        readonly seed: {
          readonly field: "params.seed";
          readonly type: "seed";
        };
        readonly steps: {
          readonly field: "params.steps";
          readonly type: "number";
          readonly default: 8;
          readonly description: "The checkpoint is distilled for 8; raising it costs time and changes little.";
        };
      },
      never
    >,
    "image"
  >;
  ggenMinimaxH3ImageEdit: AssetAdapter<
    GGenCallOptions<
      {
        readonly image1: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
          readonly required: true;
          readonly description: "the picture edited \u2014 the plate, or the take's previous frame";
        };
        readonly image2: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image3: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image4: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image5: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image6: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image7: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image8: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image9: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly prompt: {
          readonly field: "inputs.prompt";
          readonly type: "prompt";
          readonly required: true;
          readonly structure: {
            readonly join: " ";
            readonly fields: {
              readonly references: {
                readonly required: true;
                readonly description: "subjects: one { definition, relation } per <Subject N>, numbered from 1; target: the overview after `The target image`";
                readonly render: (r: {
                  subjects: readonly [
                    {
                      definition: string;
                      relation:
                        | {
                            partially: string;
                          }
                        | {
                            transfers: string;
                          }
                        | {
                            weakly: string;
                          }
                        | "fully preserved";
                    },
                    ...{
                      definition: string;
                      relation:
                        | {
                            partially: string;
                          }
                        | {
                            transfers: string;
                          }
                        | {
                            weakly: string;
                          }
                        | "fully preserved";
                    }[],
                  ];
                  target: string;
                }) => string;
              };
              readonly details: {
                readonly required: true;
                readonly description: "what changes and what is new, nothing a fully preserved subject keeps";
                readonly render: (text: string) => string;
              };
              readonly style: {
                readonly render: (text: string) => string;
              };
            };
          };
        };
        readonly width: {
          readonly field: "inputs.width";
          readonly type: "width";
          readonly default: 2048;
          readonly grid: {
            readonly step: 32;
          };
        };
        readonly height: {
          readonly field: "inputs.height";
          readonly type: "height";
          readonly default: 2048;
          readonly grid: {
            readonly step: 32;
          };
        };
        readonly seed: {
          readonly field: "params.seed";
          readonly type: "seed";
        };
      },
      never
    >,
    "image"
  >;
  ggenMinimaxH3R2i: AssetAdapter<
    GGenCallOptions<
      {
        readonly image1: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
          readonly required: true;
        };
        readonly image2: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image3: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image4: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image5: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image6: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image7: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image8: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image9: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly prompt: {
          readonly field: "inputs.prompt";
          readonly type: "prompt";
          readonly required: true;
          readonly structure: {
            readonly join: "\n\n";
            readonly fields: {
              readonly subjectDefinitions: {
                readonly required: true;
                readonly description: "one line per label, label written in the line";
                readonly render: (lines: readonly string[]) => string;
              };
              readonly summary: {
                readonly required: true;
                readonly render: (s: {
                  tasks: readonly [
                    "keyframe completion" | "reference generation",
                    ...("keyframe completion" | "reference generation")[],
                  ];
                  text: string;
                }) => string;
              };
              readonly retentionAnalysis: {
                readonly required: true;
                readonly description: "one line per label";
                readonly render: (lines: readonly string[]) => string;
              };
              readonly detailedDescription: {
                readonly required: true;
                readonly description: "shots: [Shot 1], its text alone";
                readonly render: (d: { style: string; shots: readonly [string] }) => string;
              };
              readonly overallSoundscape: {
                readonly render: () => string;
              };
              readonly nonDiegeticMusic: {
                readonly render: () => string;
              };
            };
          };
        };
        readonly width: {
          readonly field: "inputs.width";
          readonly type: "width";
          readonly default: 1344;
          readonly grid: {
            readonly step: 32;
          };
        };
        readonly height: {
          readonly field: "inputs.height";
          readonly type: "height";
          readonly default: 768;
          readonly grid: {
            readonly step: 32;
          };
        };
        readonly refImageSize: {
          readonly field: "params.refImageSize";
          readonly type: "string";
          readonly default: "max";
          readonly values: readonly ["match", "max"];
          readonly description: '"match" scales each reference to the generation\'s pixel area; "max" holds a 2048px short edge \u2014 stronger identity, several times the cost.';
        };
        readonly seed: {
          readonly field: "params.seed";
          readonly type: "seed";
        };
        readonly steps: {
          readonly field: "params.steps";
          readonly type: "number";
          readonly default: 14;
        };
        readonly length: {
          readonly field: "params.length";
          readonly type: "number";
        };
        readonly frameIndex: {
          readonly field: "formats.frame";
          readonly type: "number";
        };
      },
      "length" | "frameIndex"
    >,
    "image"
  >;
  ggenMinimaxH3R2v: AssetAdapter<
    GGenCallOptions<
      {
        readonly image1: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
          readonly required: true;
        };
        readonly image2: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image3: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image4: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image5: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image6: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image7: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image8: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly image9: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
        };
        readonly video1: {
          readonly field: "inputs.videos";
          readonly type: "video";
          readonly list: true;
          readonly soundtrack: "video1Audio";
        };
        readonly video2: {
          readonly field: "inputs.videos";
          readonly type: "video";
          readonly list: true;
          readonly soundtrack: "video2Audio";
        };
        readonly video3: {
          readonly field: "inputs.videos";
          readonly type: "video";
          readonly list: true;
          readonly soundtrack: "video3Audio";
        };
        readonly video1Audio: {
          readonly type: "video";
          readonly description: string;
        };
        readonly video2Audio: {
          readonly type: "video";
          readonly description: string;
        };
        readonly video3Audio: {
          readonly type: "video";
          readonly description: string;
        };
        readonly audio1: {
          readonly field: "inputs.audios";
          readonly type: "audio";
          readonly list: true;
        };
        readonly audio2: {
          readonly field: "inputs.audios";
          readonly type: "audio";
          readonly list: true;
        };
        readonly audio3: {
          readonly field: "inputs.audios";
          readonly type: "audio";
          readonly list: true;
        };
        readonly audioStem: {
          readonly field: "inputs.guideAudios";
          readonly type: "audio";
          readonly stem: true;
          readonly frame: "start";
          readonly description: "The take's own soundtrack, anchored at frame 0 so the lips follow it \u2014 the shot's `animatic.stem`; on a piece cut to its song konte fills it with `.songStem`. It takes no `<Audio N>` tag. Cropped to the take's length.";
        };
        readonly startImage: {
          readonly field: "inputs.guideImages";
          readonly type: "image";
          readonly pin: "start";
          readonly frame: "start";
          readonly description: "Pins the first frame to this image pixel for pixel, with or without a reference \u2014 an opening panel or a seam frame; a shot's key goes to `image1` alone. It takes no `<Picture N>` tag \u2014 pass the same panel as `image1` to name it in the prompt (keyframe completion).";
        };
        readonly endImage: {
          readonly field: "inputs.guideImages";
          readonly type: "image";
          readonly pin: "end";
          readonly frame: "end";
          readonly description: "Pins the shot's last frame to this image \u2014 at a continuous seam, the frame just past it, which the next shot opens on; the take lands on it instead of wherever the prompt takes it.";
        };
        readonly prompt: {
          readonly field: "inputs.prompt";
          readonly type: "prompt";
          readonly required: true;
          readonly structure: {
            readonly join: "\n\n";
            readonly fields: {
              readonly subjectDefinitions: {
                readonly required: true;
                readonly description: "one line per label, label written in the line";
                readonly render: (lines: readonly string[]) => string;
              };
              readonly summary: {
                readonly required: true;
                readonly render: (s: {
                  tasks: readonly [
                    (
                      | "audio reuse"
                      | "audio reference"
                      | "keyframe completion"
                      | "reference generation"
                      | "video editing"
                      | "video continuation"
                    ),
                    ...(
                      | "audio reuse"
                      | "audio reference"
                      | "keyframe completion"
                      | "reference generation"
                      | "video editing"
                      | "video continuation"
                    )[],
                  ];
                  text: string;
                }) => string;
              };
              readonly retentionAnalysis: {
                readonly required: true;
                readonly description: "one line per label";
                readonly render: (lines: readonly string[]) => string;
              };
              readonly detailedDescription: {
                readonly required: true;
                readonly description: "shots: [Shot 1] as a string, each later one as { at: seconds, text }";
                readonly render: (d: {
                  style: string;
                  shots: readonly [
                    string,
                    ...{
                      at: number;
                      text: string;
                    }[],
                  ];
                }) => string;
              };
              readonly overallSoundscape: {
                readonly required: true;
                readonly render: (text: string) => string;
              };
              readonly nonDiegeticMusic: {
                readonly required: true;
                readonly render: (text: string) => string;
              };
            };
          };
        };
        readonly width: {
          readonly field: "inputs.width";
          readonly type: "width";
          readonly default: 1344;
          readonly grid: {
            readonly step: 32;
          };
        };
        readonly height: {
          readonly field: "inputs.height";
          readonly type: "height";
          readonly default: 768;
          readonly grid: {
            readonly step: 32;
          };
        };
        readonly length: {
          readonly field: "params.length";
          readonly type: "frames";
          readonly clock: 24;
          readonly default: 124;
          readonly grid: {
            readonly step: 17;
            readonly offset: 5;
          };
          readonly max: 362;
          readonly description: "Follows the shot's duration on a 24fps clock; the default stands in where none is in scope. Trained to 362 (~15s); a longer shot is rejected at load.";
        };
        readonly refImageSize: {
          readonly field: "params.refImageSize";
          readonly type: "string";
          readonly default: "max";
          readonly values: readonly ["match", "max"];
          readonly description: '"match" scales each reference to the generation\'s pixel area; "max" holds a 2048px short edge \u2014 stronger identity, several times the cost.';
        };
        readonly seed: {
          readonly field: "params.seed";
          readonly type: "seed";
        };
        readonly steps: {
          readonly type: "number";
          readonly default: 20;
          readonly description: "Not read under `useTurbo`, which samples through the 8-step turbo LoRA.";
        };
        readonly useTurbo: {
          readonly type: "boolean";
          readonly default: false;
          readonly turbo: true;
          readonly description: "Samples through the 8-step turbo LoRA on its own euler/simple schedule instead of the base weights; `steps` is not read.";
        };
        readonly sampledSteps: {
          readonly field: "params.steps";
          readonly type: "number";
        };
        readonly sampler: {
          readonly field: "params.sampler";
          readonly type: "string";
          readonly values: readonly ["res_multistep", "euler"];
        };
        readonly scheduler: {
          readonly field: "params.scheduler";
          readonly type: "string";
          readonly values: readonly ["beta", "simple"];
        };
        readonly shift: {
          readonly field: "params.shift";
          readonly type: "number";
        };
      },
      "shift" | "sampler" | "scheduler" | "sampledSteps"
    >,
    "video"
  >;
  ggenMossImage: AssetAdapter<
    GGenCallOptions<
      {
        readonly prompt: {
          readonly field: "inputs.prompt";
          readonly type: "prompt";
          readonly required: true;
        };
        readonly negativePrompt: {
          readonly field: "inputs.negativePrompt";
          readonly type: "negativePrompt";
          readonly default: "nsfw, worst quality, bad anatomy, watermark, jpeg artifact";
        };
        readonly width: {
          readonly field: "inputs.width";
          readonly type: "width";
          readonly default: 1280;
          readonly grid: {
            readonly step: 16;
          };
        };
        readonly height: {
          readonly field: "inputs.height";
          readonly type: "height";
          readonly default: 720;
          readonly grid: {
            readonly step: 16;
          };
        };
        readonly seed: {
          readonly field: "params.seed";
          readonly type: "seed";
        };
        readonly steps: {
          readonly field: "params.steps";
          readonly type: "number";
          readonly default: 25;
        };
        readonly cfg: {
          readonly field: "params.cfgScale";
          readonly type: "number";
          readonly default: 2.5;
        };
      },
      never
    >,
    "image"
  >;
  ggenQwenImageEdit: AssetAdapter<
    GGenCallOptions<
      {
        readonly image1: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
          readonly required: true;
          readonly description: "Source image: the image to convert, the subject to redraw in a new pose or view, or the keyframe before on the same camera.";
        };
        readonly image2: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
          readonly description: "Optional style or character reference, addressed as <image2>.";
        };
        readonly image3: {
          readonly field: "inputs.images";
          readonly type: "image";
          readonly list: true;
          readonly description: "Optional reference after image2, addressed as <image3>.";
        };
        readonly width: {
          readonly field: "inputs.width";
          readonly type: "width";
          readonly default: 1280;
          readonly grid: {
            readonly step: 32;
          };
        };
        readonly height: {
          readonly field: "inputs.height";
          readonly type: "height";
          readonly default: 736;
          readonly grid: {
            readonly step: 32;
          };
        };
        readonly prompt: {
          readonly field: "inputs.prompt";
          readonly type: "prompt";
          readonly required: true;
        };
        readonly negativePrompt: {
          readonly field: "inputs.negativePrompt";
          readonly type: "negativePrompt";
          readonly default: "";
          readonly description: "Artifact terms; only effective with cfg above 1.";
        };
        readonly seed: {
          readonly field: "params.seed";
          readonly type: "seed";
        };
        readonly steps: {
          readonly field: "params.steps";
          readonly type: "number";
          readonly default: 40;
        };
        readonly cfg: {
          readonly field: "params.cfgScale";
          readonly type: "number";
          readonly default: 4;
          readonly description: "Above 1 enables negativePrompt.";
        };
      },
      never
    >,
    "image"
  >;
  ggenRelayVsrUpscale: AssetAdapter<
    GGenCallOptions<
      {
        readonly video: {
          readonly field: "inputs.videos";
          readonly type: "video";
          readonly list: true;
          readonly required: true;
        };
        readonly scale: {
          readonly field: "params.scale";
          readonly type: "number";
          readonly default: 2;
          readonly description: "2 or 4; must match the weights `ggen.components.relay_vsr` loads.";
        };
        readonly seed: {
          readonly field: "params.seed";
          readonly type: "seed";
        };
      },
      never
    >,
    "video"
  >;
  ggenSeedvr2Upscale: AssetAdapter<
    GGenCallOptions<
      {
        readonly video: {
          readonly field: "inputs.videos";
          readonly type: "video";
          readonly list: true;
          readonly required: true;
        };
        readonly resolution: {
          readonly field: "params.resolution";
          readonly type: "number";
          readonly default: 1080;
          readonly description: "Target shortest edge in pixels; preserves aspect ratio. Use 720 for a 720\u00D71280 portrait target.";
        };
        readonly seed: {
          readonly field: "params.seed";
          readonly type: "seed";
        };
      },
      never
    >,
    "video"
  >;
  ggenStableAudio: AssetAdapter<
    GGenCallOptions<
      {
        readonly prompt: {
          readonly field: "inputs.prompt";
          readonly type: "prompt";
          readonly required: true;
        };
        readonly negativePrompt: {
          readonly field: "inputs.negativePrompt";
          readonly type: "negativePrompt";
          readonly default: "";
        };
        readonly duration: {
          readonly field: "params.duration";
          readonly type: "seconds";
          readonly default: 150;
          readonly description: "Clip length in seconds; follows the shot's duration where one is in scope, and the default stands in on the timeline.";
        };
        readonly seed: {
          readonly field: "params.seed";
          readonly type: "seed";
        };
        readonly steps: {
          readonly field: "params.steps";
          readonly type: "number";
          readonly default: 8;
        };
        readonly cfg: {
          readonly field: "params.cfgScale";
          readonly type: "number";
          readonly default: 1;
        };
      },
      never
    >,
    "audio"
  >;
  ggenYue2: AssetAdapter<
    GGenCallOptions<
      {
        readonly style: {
          readonly field: "inputs.prompt";
          readonly type: "prompt";
          readonly default: "";
        };
        readonly lyrics: {
          readonly field: "inputs.lyrics";
          readonly type: "spokenText";
          readonly default: "";
        };
        readonly bpm: {
          readonly field: "params.bpm";
          readonly type: "number";
          readonly default: 120;
          readonly description: "Quarter-note tempo, a whole number, written into the planned score's Q: line, which the take plays at.";
        };
        readonly mode: {
          readonly field: "params.mode";
          readonly type: "string";
          readonly default: "full";
          readonly values: readonly ["full", "melody"];
          readonly description: "full plans melody and chords; melody plans the melody alone and leaves the accompaniment freer.";
        };
        readonly maxDuration: {
          readonly field: "params.maxDuration";
          readonly type: "seconds";
          readonly default: 360;
          readonly description: "Ceiling in seconds: a longer song is cut there mid-phrase; follows the shot's duration where one is in scope.";
        };
        readonly seed: {
          readonly field: "params.seed";
          readonly type: "seed";
        };
      },
      never
    >,
    "audio"
  >;
  ggenZonos2: AssetAdapter<
    GGenCallOptions<
      {
        readonly referenceAudio: {
          readonly field: "inputs.references";
          readonly type: "audio";
          readonly list: true;
          readonly itemKey: "audio";
          readonly required: true;
        };
        readonly script: {
          readonly field: "inputs.prompt";
          readonly type: "spokenText";
          readonly required: true;
        };
        readonly cleanSpeakerBackground: {
          readonly field: "params.cleanSpeakerBackground";
          readonly type: "boolean";
          readonly default: false;
        };
        readonly maxTokens: {
          readonly field: "params.maxTokens";
          readonly type: "number";
          readonly default: 1024;
        };
        readonly repetitionPenalty: {
          readonly field: "params.repetitionPenalty";
          readonly type: "number";
          readonly default: 1.2;
        };
        readonly seed: {
          readonly field: "params.seed";
          readonly type: "seed";
        };
      },
      never
    >,
    "audio"
  >;
  falKling45: AssetAdapter<
    FalCallOptions<{
      readonly prompt: {
        readonly field: "prompt";
        readonly type: "prompt";
        readonly required: true;
      };
      readonly startImage: {
        readonly field: "start_image_url";
        readonly type: "image";
        readonly pin: "start";
        readonly description: "Keyframe the shot starts from, addressed @image_1. The output ratio follows this frame. At least 300px a side, ratio between 2:5 and 5:2.";
      };
      readonly endImage: {
        readonly field: "end_image_url";
        readonly type: "image";
        readonly pin: "end";
        readonly description: "Frame the shot lands on, addressed @image_2. Sets the output ratio when there is no `startImage`. Same limits as `startImage`.";
      };
      readonly duration: {
        readonly field: "duration";
        readonly type: "seconds";
        readonly default: 10;
        readonly min: 3;
        readonly max: 45;
      };
      readonly resolution: {
        readonly field: "resolution";
        readonly type: "string";
        readonly default: "1080p";
        readonly values: readonly ["480p", "1080p"];
        readonly description: "480p is the model's draft tier, at about a quarter of the 1080p price.";
      };
    }>,
    "video"
  >;
  falNanoBanana2: AssetAdapter<
    FalCallOptions<{
      readonly prompt: {
        readonly field: "prompt";
        readonly type: "prompt";
        readonly required: true;
      };
      readonly aspectRatio: {
        readonly field: "aspect_ratio";
        readonly type: "string";
        readonly default: "16:9";
        readonly values: readonly [
          "auto",
          "21:9",
          "16:9",
          "3:2",
          "4:3",
          "5:4",
          "1:1",
          "4:5",
          "3:4",
          "2:3",
          "9:16",
          "4:1",
          "1:4",
          "8:1",
          "1:8",
        ];
      };
      readonly resolution: {
        readonly field: "resolution";
        readonly type: "string";
        readonly default: "1K";
        readonly values: readonly ["0.5K", "1K", "2K", "4K"];
      };
      readonly enableWebSearch: {
        readonly field: "enable_web_search";
        readonly type: "boolean";
        readonly description: "Improves accuracy for brands, landmarks, and real-world subjects.";
      };
      readonly safetyTolerance: {
        readonly field: "safety_tolerance";
        readonly type: "number";
        readonly description: "Content-filtering level; higher tolerates more for creative requests.";
      };
      readonly systemPrompt: {
        readonly field: "system_prompt";
        readonly type: "prompt";
        readonly description: "Persistent instructions (e.g. style directives) kept separate from the main prompt.";
      };
      readonly thinkingLevel: {
        readonly field: "thinking_level";
        readonly type: "string";
        readonly values: readonly ["minimal", "high"];
        readonly description: "Reasoning depth applied before generating.";
      };
      readonly seed: {
        readonly field: "seed";
        readonly type: "seed";
      };
      readonly outputFormat: {
        readonly field: "output_format";
        readonly type: "string";
        readonly default: "png";
        readonly values: readonly ["jpeg", "png", "webp"];
      };
    }>,
    "image"
  >;
  falNanoBanana2Edit: AssetAdapter<
    FalCallOptions<{
      readonly prompt: {
        readonly field: "prompt";
        readonly type: "prompt";
        readonly required: true;
      };
      readonly inputImage: {
        readonly field: "image_urls";
        readonly type: "image";
        readonly required: true;
        readonly array: true;
        readonly description: "Reference frame(s) to edit \u2014 prompt for the delta, don't re-describe the whole scene.";
      };
      readonly aspectRatio: {
        readonly field: "aspect_ratio";
        readonly type: "string";
        readonly default: "auto";
        readonly values: readonly [
          "auto",
          "21:9",
          "16:9",
          "3:2",
          "4:3",
          "5:4",
          "1:1",
          "4:5",
          "3:4",
          "2:3",
          "9:16",
          "4:1",
          "1:4",
          "8:1",
          "1:8",
        ];
      };
      readonly resolution: {
        readonly field: "resolution";
        readonly type: "string";
        readonly default: "1K";
        readonly values: readonly ["0.5K", "1K", "2K", "4K"];
      };
      readonly enableWebSearch: {
        readonly field: "enable_web_search";
        readonly type: "boolean";
        readonly description: "Improves accuracy for brands, landmarks, and real-world subjects.";
      };
      readonly safetyTolerance: {
        readonly field: "safety_tolerance";
        readonly type: "number";
        readonly description: "Content-filtering level; higher tolerates more for creative requests.";
      };
      readonly systemPrompt: {
        readonly field: "system_prompt";
        readonly type: "prompt";
        readonly description: "Persistent instructions (e.g. style directives) kept separate from the main prompt.";
      };
      readonly thinkingLevel: {
        readonly field: "thinking_level";
        readonly type: "string";
        readonly values: readonly ["minimal", "high"];
        readonly description: "Reasoning depth applied before generating.";
      };
      readonly seed: {
        readonly field: "seed";
        readonly type: "seed";
      };
      readonly outputFormat: {
        readonly field: "output_format";
        readonly type: "string";
        readonly default: "png";
        readonly values: readonly ["jpeg", "png", "webp"];
      };
    }>,
    "image"
  >;
  falSeedance25: AssetAdapter<
    FalCallOptions<{
      readonly prompt: {
        readonly field: "prompt";
        readonly type: "prompt";
        readonly required: true;
      };
      readonly startImage: {
        readonly field: "image_url";
        readonly type: "image";
        readonly pin: "start";
        readonly description: "Keyframe the shot starts from \u2014 don't re-describe it; repeat only a few identity anchors and describe the motion. The output ratio follows this frame. Takes no references.";
      };
      readonly endImage: {
        readonly field: "end_image_url";
        readonly type: "image";
        readonly pin: "end";
        readonly description: "Frame the shot lands on, with `startImage` \u2014 describe the movement towards it, not the state it already fixes.";
      };
      readonly referenceImages: {
        readonly field: "image_urls";
        readonly type: "image";
        readonly array: true;
        readonly description: "Identity, style and composition references, addressed @Image1, @Image2, \u2026 by array position. Up to 30. Takes no pinned frame.";
      };
      readonly referenceVideos: {
        readonly field: "video_urls";
        readonly type: "video";
        readonly array: true;
        readonly description: "Motion and editing references, addressed @Video1, @Video2, \u2026 by array position. Up to 10, each 1.8-30.2s, 30.2s combined.";
      };
      readonly referenceAudios: {
        readonly field: "audio_urls";
        readonly type: "audio";
        readonly array: true;
        readonly description: "Rhythm, timing and voice references driving lip-sync, addressed @Audio1, @Audio2, \u2026 by array position. Up to 10, each 1.8-30.2s, 30.2s combined.";
      };
      readonly duration: {
        readonly field: "duration";
        readonly type: "seconds";
        readonly default: "auto";
        readonly values: readonly [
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
        ];
      };
      readonly aspectRatio: {
        readonly field: "aspect_ratio";
        readonly type: "string";
        readonly default: "auto";
        readonly values: readonly ["auto", "21:9", "16:9", "4:3", "1:1", "3:4", "9:16"];
        readonly description: "With references only; a pinned frame sets the ratio itself.";
      };
      readonly resolution: {
        readonly field: "resolution";
        readonly type: "string";
        readonly default: "720p";
        readonly values: readonly ["480p", "720p", "1080p"];
        readonly description: "Higher = better quality but slower and more costly.";
      };
      readonly generateAudio: {
        readonly field: "generate_audio";
        readonly type: "boolean";
        readonly default: true;
        readonly description: "Native sound effects, ambience and lip-synced speech; the take costs the same either way. With it on, the prompt's audio cues and its double-quoted lines drive the soundtrack.";
      };
      readonly bitrateMode: {
        readonly field: "bitrate_mode";
        readonly type: "string";
        readonly default: "standard";
        readonly values: readonly ["standard", "high"];
        readonly description: "'high' asks for a larger-file, higher-quality encode of the same take.";
      };
    }>,
    "video"
  >;
  imageFile: AssetAdapter<FileAdapterInputs, "image">;
  videoFile: AssetAdapter<FileAdapterInputs, "video">;
  audioFile: AssetAdapter<FileAdapterInputs, "audio">;
  imageResize: AssetAdapter<ImageResizeInputs, "image">;
  imageCrop: AssetAdapter<ImageCropInputs, "image">;
  videoTrim: AssetAdapter<TrimInputs<"video">, "video">;
  audioTrim: AssetAdapter<TrimInputs<"audio">, "audio">;
  audioRetime: AssetAdapter<AudioRetimeInputs, "audio">;
  audioConcat: AssetAdapter<AudioConcatInputs, "audio">;
  videoFrame: AssetAdapter<VideoFrameInputs, "image">;
  jsxImage: AssetAdapter<JsxImageInputs, "image">;
  jsxVideo: AssetAdapter<JsxVideoInputs, "video">;
  imageLayout: AssetAdapter<ImageLayoutInputs, "image">;
};
export type KontePlaceholder = string & {
  readonly __brand: "KontePlaceholder";
};
export declare function seed(): KontePlaceholder;

export { Audio$1 as Audio, Image$1 as Image, Screen$1 as Screen };

export type { Location$1 as Location };
export declare const Cutin: typeof Cutin$1;
