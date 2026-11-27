import type { MediaKind, MediaAsset } from "../types/media.js";
import type { FalAssetDefinition } from "../types/index.js";
import { KonteError } from "../errors.js";
import { getActiveFormat, getShotContext, seed } from "./shot-context.js";
import { panelInputs } from "./panel-collect.js";
import { setFieldPath } from "./set-field-path.js";
import {
  assertAllowedIn,
  assertFixedInputs,
  assertPinInputs,
  assertStemInputs,
  assertTurboInputs,
  buildMetaInputs,
  type AssetAdapter,
  type AllowedSites,
} from "./adapter.js";
import {
  assertValidatorInputs,
  promptInputName,
  runValidators,
  validatorsReadPrevPanel,
  type AdapterValidator,
} from "./validators/index.js";
import type { PromptStructure, PromptStructureValue } from "./prompt-structure.js";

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
  // The clip's length in seconds, derived from the shot it plays in when the caller passes none. With
  // `values` the provider takes one of a set of lengths: the shortest numeric one that holds the shot
  // is sent, and the take plays windowed to the shot. Without them it is whole seconds, raised to
  // `min`. Outside a shot `default` stands.
  | "seconds"
  | "image"
  | "video"
  | "audio";

export type FalInputDef = FalInputDefBase &
  (
    | { type: Exclude<FalInputType, "prompt">; structure?: never }
    | { type: "prompt"; structure?: PromptStructure }
  );

interface FalInputDefBase {
  field: string;
  // A provider field this adapter pins: `default` is always sent, the key is absent from the call
  // options, and a runtime value for it is never read. Scalar types only, and `default` is required.
  fixed?: true;
  default?: string | number | boolean;
  // See `AdapterInputDef.pin`.
  pin?: "start" | "end";
  // See `AdapterInputDef.stem`.
  stem?: true;
  // See `AdapterInputDef.turbo`.
  turbo?: true;
  values?: readonly string[];
  // The shortest and longest `"seconds"` the model takes. A derived length is raised to `min`; one
  // past `max` is refused at load.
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
}

type FalInputTSType<T extends FalInputDef> = T extends {
  type: "string" | "seconds";
  values: readonly (infer V)[];
}
  ? V
  : T extends { type: "prompt"; structure: infer S extends PromptStructure }
    ? PromptStructureValue<S>
    : T extends { type: "string" | "prompt" | "negativePrompt" | "spokenText" }
      ? string
      : T extends { type: "number" | "seconds" }
        ? number
        : T extends { type: "boolean" }
          ? boolean
          : T extends { type: "seed" }
            ? number | string
            : T extends { type: "image" }
              ? T extends { array: true }
                ? MediaAsset<"image">[]
                : MediaAsset<"image">
              : T extends { type: "video" }
                ? T extends { array: true }
                  ? MediaAsset<"video">[]
                  : MediaAsset<"video">
                : T extends { type: "audio" }
                  ? T extends { array: true }
                    ? MediaAsset<"audio">[]
                    : MediaAsset<"audio">
                  : never;

type FalFixedKeys<T extends Record<string, FalInputDef>> = {
  [K in keyof T]: T[K] extends { fixed: true } ? K : never;
}[keyof T];

type FalRequiredKeys<T extends Record<string, FalInputDef>> = {
  [K in keyof T]: T[K] extends { fixed: true }
    ? never
    : T[K] extends { required: true }
      ? K
      : never;
}[keyof T];

type FalOptionalKeys<T extends Record<string, FalInputDef>> = Exclude<
  keyof T,
  FalRequiredKeys<T> | FalFixedKeys<T>
>;

export type FalCallOptions<TInputs extends Record<string, FalInputDef>> = {
  [K in FalRequiredKeys<TInputs>]: FalInputTSType<TInputs[K]>;
} & {
  [K in FalOptionalKeys<TInputs>]?: FalInputTSType<TInputs[K]>;
};

function missingRequiredInput(key: string, def: FalInputDef): KonteError {
  return new KonteError(
    "MISSING_REQUIRED_INPUT",
    `Required input "${key}" (${def.type}, field "${def.field}") was not provided`,
  );
}

// A frame-aligned span can sit a hair under the whole second it was written as.
const SPAN_EPSILON = 1e-6;

// The length a shot of `duration` seconds asks a `"seconds"` input for, in the form the provider
// takes it; undefined outside a shot.
function shotSeconds(
  key: string,
  def: FalInputDef,
  duration: number | undefined,
): string | number | undefined {
  if (duration === undefined) return undefined;
  if (def.values) {
    const lengths = def.values
      .map((value) => ({ value, seconds: Number(value) }))
      .filter((c) => Number.isFinite(c.seconds))
      .sort((a, b) => a.seconds - b.seconds);
    const fit = lengths.find((c) => c.seconds >= duration - SPAN_EPSILON);
    if (!fit) {
      throw new KonteError(
        "INVALID_ADAPTER_INPUT",
        `Input "${key}" has no length that holds the ${duration}s shot — the longest this model ` +
          `takes is ${lengths.at(-1)?.seconds ?? 0}s. Shorten the shot, or split it into segments.`,
      );
    }
    return fit.value;
  }
  const whole = Math.max(def.min ?? 0, Math.ceil(duration - SPAN_EPSILON));
  if (def.max !== undefined && whole > def.max) {
    throw new KonteError(
      "INVALID_ADAPTER_INPUT",
      `Input "${key}" resolves to ${whole}s for the ${duration}s shot, past this model's maximum ` +
        `of ${def.max}s. Shorten the shot, or split it into segments.`,
    );
  }
  return whole;
}

export function defineFalAsset<
  const TInputs extends Record<string, FalInputDef>,
  const TMedia extends MediaKind,
>(config: FalAssetConfig<TInputs, TMedia>): AssetAdapter<FalCallOptions<TInputs>, TMedia> {
  assertAllowedIn(config.allowedIn);
  assertFixedInputs(config.inputs);
  assertPinInputs(config.inputs);
  assertStemInputs(config.inputs);
  const turboInput = assertTurboInputs(config.inputs);
  assertValidatorInputs(config.validators, config.inputs);
  const promptInput = promptInputName(config.inputs);

  return {
    type: config.mediaType,
    meta: {
      backend: "fal",
      mediaType: config.mediaType,
      description: config.description,
      ref: config.endpointId,
      inputs: buildMetaInputs(config.inputs),
      ...(config.guide ? { guide: config.guide } : {}),
      ...(config.promptExemptions ? { promptExemptions: config.promptExemptions } : {}),
      ...(config.spokenTextPattern ? { spokenTextPattern: config.spokenTextPattern } : {}),
      ...(config.spokenCuePattern ? { spokenCuePattern: config.spokenCuePattern } : {}),
      allowedIn: config.allowedIn,
      ...(validatorsReadPrevPanel(config.validators) ? { readsPrevPanel: true } : {}),
    },
    createDefinition(userInputs: FalCallOptions<TInputs>): FalAssetDefinition {
      const inputs: Record<string, unknown> = {};
      const inputLabels: Record<string, string> = {};
      // The same values keyed by input name rather than provider field — what `validators` read.
      const resolved: Record<string, unknown> = {};
      const supplied = new Set<string>();
      const put = (key: string, field: string, value: unknown): void => {
        resolved[key] = value;
        inputLabels[field] = key;
        setFieldPath(inputs, field, value);
      };

      for (const [key, def] of Object.entries(config.inputs) as [string, FalInputDef][]) {
        if (def.fixed) {
          if (def.default !== undefined) put(key, def.field, def.default);
          supplied.add(key);
          continue;
        }

        const userValue = (userInputs as Record<string, unknown>)[key];

        if (def.type === "seed") {
          put(key, def.field, userValue !== undefined ? userValue : seed());
        } else if (def.type === "seconds") {
          const fromShot =
            userValue === undefined
              ? shotSeconds(key, def, getActiveFormat()?.duration)
              : undefined;
          const value = userValue !== undefined ? userValue : (fromShot ?? def.default);
          if (userValue === undefined && fromShot === undefined) supplied.add(key);
          if (value !== undefined) {
            put(key, def.field, value);
          } else if (def.required) {
            throw missingRequiredInput(key, def);
          }
        } else if (def.type === "image" || def.type === "video" || def.type === "audio") {
          if (userValue !== undefined) {
            if (def.array) {
              put(
                key,
                def.field,
                (userValue as MediaAsset[]).map((asset) => asset.src),
              );
            } else {
              put(key, def.field, (userValue as MediaAsset).src);
            }
          } else if (def.required) {
            throw missingRequiredInput(key, def);
          }
        } else {
          const value = userValue !== undefined ? userValue : def.default;
          if (userValue === undefined) supplied.add(key);
          if (value !== undefined) {
            put(key, def.field, value);
          } else if (def.required) {
            throw missingRequiredInput(key, def);
          }
        }
      }

      runValidators(config.validators, resolved, {
        promptInput,
        shotId: getShotContext()?.shotId,
        panels: panelInputs(userInputs),
      });

      const adapterSuppliedInputs = Object.keys(inputLabels).filter((k) =>
        supplied.has(inputLabels[k]!),
      );
      const turbo = turboInput === undefined ? undefined : resolved[turboInput];
      return {
        kind: "fal",
        endpointId: config.endpointId,
        mediaType: config.mediaType,
        inputs,
        inputLabels,
        adapterSuppliedInputs,
        ...(typeof turbo === "boolean" ? { turbo } : {}),
        ...(config.deterministic ? { deterministic: true } : {}),
      };
    },
  };
}
