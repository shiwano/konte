import type { GGenFormats, GGenKind, GGenRequest, GGenResult } from "@shiwano/ggen";
import type { MediaAsset, MediaKind } from "../types/media.js";
import type { GGenAssetDefinition } from "../types/index.js";
import { KonteError } from "../errors.js";
import {
  ggenComponentOverrides,
  ggenComponentsFor,
  mergeGGenComponents,
} from "../ggen-components.js";
import {
  assertAllowedIn,
  assertPinInputs,
  assertStemInputs,
  assertTurboInputs,
  buildMetaInputs,
  type AllowedSites,
  type AdapterUse,
  useMeta,
  type AssetAdapter,
} from "./adapter.js";
import { recordClipLength } from "./clip-length-collect.js";
import type { AdapterInputDefault, AdapterInputGrid, AdapterInputType } from "./comfy-asset.js";
import {
  assertDerivedInputs,
  assertMinPixels,
  assertResolvableInputs,
  assertSpeechFill,
  clipUnitsPerSecond,
  deriveSpeechLength,
  overMaxMessage,
  raiseToPixels,
  resolveClipLength,
  snapToGrid,
  spokenWordsOf,
} from "./input-resolve.js";
import type { PromptStructure, PromptStructureValue } from "./prompt-structure.js";
import { recordSceneTakeSlot } from "./scene-take-collect.js";
import { setFieldPath } from "./set-field-path.js";
import {
  getActiveFormat,
  makeAddressPlaceholder,
  seed,
  takeTextPlaceholder,
} from "./shot-context.js";
import {
  assertValidatorInputs,
  promptInputName,
  runValidators,
  type AdapterValidator,
} from "./validators/index.js";

/** An operation whose output konte keeps: one image, video or audio. */
type GGenAssetKind = {
  [K in GGenKind]: Extract<keyof GGenResult<K>, MediaKind> extends never ? never : K;
}[GGenKind];

type FormatKeys<K extends GGenKind> =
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
    | { type: Exclude<AdapterInputType, "prompt">; structure?: never }
    | { type: "prompt"; structure?: PromptStructure }
  );

interface GGenInputDefBase<TField extends string> {
  // Omitted, the value is sent nowhere: only `derive`, `components` and the validators read it.
  field?: TField;
  default?: AdapterInputDefault;
  // See `AdapterInputDef` for these six.
  grid?: AdapterInputGrid;
  max?: number;
  clock?: number;
  fill?: "speech";
  stem?: true;
  turbo?: true;
  // See `AdapterInputDef.pin`. An end the model anchors by frame also sets `frame: "end"`.
  pin?: "start" | "end";
  values?: readonly string[];
  required?: boolean;
  // The call passes a list, written whole — or appended, with `list`.
  array?: boolean;
  // Appended to the list at `field`, after the inputs declared before it.
  list?: true;
  // A listed item is sent as `{ [itemKey]: value }`.
  itemKey?: string;
  // konte lists here, as `{ [itemKey]: take }`, the takes of the lines before the one this asset
  // voices in its scene, read off the direction; a stage file never passes it.
  sceneTakes?: true;
  // With `sceneTakes`, each item also carries under `key` the value at `from` of the request this
  // operation generated that take from, filled at submission.
  itemText?: { key: string; from: TField };
  // Appended to the list at `field` as a guide, `{ path, frame }`: frame 0 for `"start"`; for
  // `"end"` the shot's last played frame, or the first frame past it where the shot ends on a seam.
  frame?: "start" | "end";
  // A listed clip is sent without its soundtrack unless the call also passes the input named here.
  soundtrack?: string;
  description?: string;
}

type MediaOf<K extends string, F> = F extends { image: string }
  ? "image"
  : F extends { audio: string }
    ? "audio"
    : K extends `${string}/image.${string}`
      ? "image"
      : K extends `${string}/video.${string}`
        ? "video"
        : "audio";

type Listed<T, D> = D extends { array: true } ? T[] : T;

type InputTSType<T extends GGenInputDef> = T extends {
  type: "string";
  values: readonly (infer V)[];
}
  ? V
  : T extends { type: "prompt"; structure: infer S extends PromptStructure }
    ? PromptStructureValue<S>
    : T extends { type: "string" | "prompt" | "negativePrompt" | "spokenText" }
      ? string
      : T extends { type: "number" | "width" | "height" | "fps" | "frames" | "seconds" }
        ? number
        : T extends { type: "boolean" }
          ? boolean
          : T extends { type: "seed" }
            ? number | string
            : T extends { type: "image" }
              ? Listed<MediaAsset<"image">, T>
              : T extends { type: "video" }
                ? Listed<MediaAsset<"video">, T>
                : T extends { type: "audio" }
                  ? Listed<MediaAsset<"audio">, T>
                  : never;

// A media input resolves to its src, a structured prompt to the string it assembles into.
type ResolvedTSType<T extends GGenInputDef> = T extends { type: "image" | "video" | "audio" }
  ? Listed<string, T>
  : T extends { type: "prompt" }
    ? string
    : InputTSType<T>;

type GGenResolvedInputs<TInputs extends Record<string, GGenInputDef>> = {
  [K in keyof TInputs]: TInputs[K] extends { required: true } | { default: {} } | { type: "seed" }
    ? ResolvedTSType<TInputs[K]>
    : ResolvedTSType<TInputs[K]> | undefined;
};

type GGenScalarKey<TInputs extends Record<string, GGenInputDef>> = {
  [K in keyof TInputs]: TInputs[K] extends { type: "string" | "number" | "boolean" } ? K : never;
}[keyof TInputs];

// konte fills each named input from the others; a stage file never passes it. An undefined result
// leaves the field out of the request.
export type GGenDerive<
  TInputs extends Record<string, GGenInputDef>,
  TKeys extends keyof TInputs,
> = {
  [K in TKeys]: (
    inputs: Omit<GGenResolvedInputs<TInputs>, TKeys>,
  ) => InputTSType<TInputs[K]> | undefined;
};

type RequiredKeys<T extends Record<string, GGenInputDef>> = {
  [K in keyof T]: T[K] extends { required: true } ? K : never;
}[keyof T];

type SceneTakeKeys<T extends Record<string, GGenInputDef>> = {
  [K in keyof T]: T[K] extends { sceneTakes: true } ? K : never;
}[keyof T];

export type GGenCallOptions<
  TInputs extends Record<string, GGenInputDef>,
  TDerivedKey extends PropertyKey = never,
> = {
  [K in Exclude<RequiredKeys<TInputs>, TDerivedKey | SceneTakeKeys<TInputs>>]: InputTSType<
    TInputs[K]
  >;
} & {
  [K in Exclude<
    keyof TInputs,
    RequiredKeys<TInputs> | TDerivedKey | SceneTakeKeys<TInputs>
  >]?: InputTSType<TInputs[K]>;
};

export interface GGenAssetConfig<
  K extends GGenAssetKind,
  TInputs extends Record<string, GGenInputDef<GGenField<K>>>,
> {
  // `<family>[:<variant>]/<operation>`, as `ggen operations` lists it. What it makes — image, video
  // or audio — is the operation's, or the one `formats` names.
  operation: K;
  formats?: GGenOutputFormats<K>;
  description: string;
  inputs: TInputs;
  // The weights to run in place of the operation's own, from the resolved inputs — a LoRA a switch
  // turns on. Omitted, or returning undefined, the defaults compiled into ggen run. On konte's own
  // adapters, the workspace's `ggen.components` for the model is laid over it.
  components?: (inputs: GGenResolvedInputs<TInputs>) => GGenRequest<K>["components"] | undefined;
  deterministic?: boolean;
  guide?: string | readonly string[];
  validators?: AdapterValidator | readonly AdapterValidator[];
  promptExemptions?: readonly RegExp[];
  spokenTextPattern?: RegExp;
  spokenCuePattern?: RegExp;
  allowedIn: AllowedSites;
  // See `AdapterMeta.minPixels`. Needs one `width` and one `height` input.
  minPixels?: number;
  uses?: readonly AdapterUse[];
  recommendedFor?: readonly AdapterUse[];
}

// Where a definition keeps an input no request field takes, so a call site that moves it moves the
// definition; the backend sends `inputs`, `params`, `formats` and `components` alone.
const CALL_FIELD = "call";

const MEDIA_KINDS: readonly MediaKind[] = ["image", "video", "audio"];

function mediaOf(operation: string, formats: Record<string, unknown> | undefined): MediaKind {
  if (formats !== undefined) {
    const named = MEDIA_KINDS.filter((kind) => kind in formats);
    if (named.length !== 1) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `formats of "${operation}" names one output of image, video or audio`,
      );
    }
    return named[0]!;
  }
  const media = operation.split("/")[1]?.split(".")[0];
  if (!MEDIA_KINDS.includes(media as MediaKind)) {
    throw new KonteError(
      "VALIDATION_FAILED",
      `"${operation}" is not a ggen operation — it reads <family>[:<variant>]/<image|video|audio>.<verb>`,
    );
  }
  return media as MediaKind;
}

function isMedia(def: GGenInputDef): boolean {
  return def.type === "image" || def.type === "video" || def.type === "audio";
}

// Every invalid combination is silent — a value written over another's, a guide at no frame — so
// they are rejected where the adapter is declared.
function assertGGenInputs(inputs: Record<string, GGenInputDef>): void {
  const whole = new Map<string, string>();
  const sceneTakes = Object.keys(inputs).filter((key) => inputs[key]!.sceneTakes);
  if (sceneTakes.length > 1) {
    throw new KonteError(
      "VALIDATION_FAILED",
      `Inputs ${sceneTakes.map((k) => `"${k}"`).join(", ")} are each filled with the scene's takes — declare one`,
    );
  }
  for (const [key, def] of Object.entries(inputs)) {
    if (def.field !== undefined && !/^(?:inputs|params|formats)\.[^.]+/.test(def.field)) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Input "${key}" is written to "${def.field}", and a ggen request takes a value under inputs., params. or formats.`,
      );
    }
    const appended = def.list === true || def.frame !== undefined;
    if (appended && (def.field === undefined || !isMedia(def))) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Input "${key}" is appended to a list, so it is an image, video or audio with a field`,
      );
    }
    if (
      def.itemKey !== undefined &&
      !def.sceneTakes &&
      (def.list !== true || def.frame !== undefined)
    ) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Input "${key}" names an itemKey, so it is appended with \`list\` and no \`frame\``,
      );
    }
    if (def.itemText !== undefined && !def.sceneTakes) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Input "${key}" names an itemText, which only an input filled with the scene's takes carries`,
      );
    }
    if (
      def.sceneTakes &&
      (def.field === undefined ||
        def.type !== "audio" ||
        def.list ||
        def.array ||
        def.itemKey === undefined ||
        def.itemText === undefined ||
        def.itemKey === def.itemText.key)
    ) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Input "${key}" is filled with the scene's takes, so it is an audio with a field, an itemKey ` +
          `and an itemText of another key, and no list`,
      );
    }
    if (def.frame !== undefined && (def.array || def.type === "video")) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Input "${key}" is a guide at one frame, so it is one image or one audio`,
      );
    }
    if (def.frame === "end") {
      const length = Object.values(inputs).find((d) => d.type === "frames");
      if (!length || length.fill !== undefined) {
        throw new KonteError(
          "VALIDATION_FAILED",
          `Input "${key}" anchors its image at a frame, so the adapter needs a "frames" length that follows the shot`,
        );
      }
    }
    if (def.soundtrack !== undefined) {
      const carrier = inputs[def.soundtrack];
      if (def.type !== "video" || !def.list || def.array) {
        throw new KonteError(
          "VALIDATION_FAILED",
          `Input "${key}" names a soundtrack input, so it is one listed video`,
        );
      }
      if (!carrier || carrier.type !== "video" || carrier.field !== undefined) {
        throw new KonteError(
          "VALIDATION_FAILED",
          `Input "${key}" keeps its soundtrack on "${def.soundtrack}", which has to be a video input with no field`,
        );
      }
    }
    if (def.array && !isMedia(def)) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Input "${key}" is typed "${def.type}", so it takes no list — only media do`,
      );
    }
    if (def.field === undefined || appended) continue;
    const other = whole.get(def.field);
    if (other !== undefined) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Inputs "${other}" and "${key}" are both written to ${def.field}`,
      );
    }
    whole.set(def.field, key);
  }
  for (const [key, def] of Object.entries(inputs)) {
    if (def.field === undefined || !(def.list === true || def.frame !== undefined)) continue;
    const other = whole.get(def.field);
    if (other !== undefined) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Input "${key}" appends to ${def.field}, which "${other}" writes whole`,
      );
    }
  }
}

function listAt(body: Record<string, unknown>, field: string): unknown[] {
  const [head, ...rest] = field.split(".");
  let cursor = body;
  for (const part of [head!, ...rest.slice(0, -1)]) {
    cursor[part] ??= {};
    cursor = cursor[part] as Record<string, unknown>;
  }
  const leaf = rest.at(-1)!;
  cursor[leaf] ??= [];
  return cursor[leaf] as unknown[];
}

const BUILT_IN = Symbol("konte.builtInGGen");

/** Marks konte's own adapters, the only ones `ggen.components` reaches. */
export function markBuiltInGGenAdapters(adapters: Iterable<object>): void {
  for (const adapter of adapters) {
    Object.defineProperty(adapter, BUILT_IN, { value: true, enumerable: false });
  }
}

export function defineGGenAsset<
  const K extends GGenAssetKind,
  const TInputs extends Record<string, GGenInputDef<GGenField<K>>>,
  TDerived extends GGenScalarKey<TInputs> = never,
  const F extends GGenOutputFormats<K> | undefined = undefined,
>(
  config: GGenAssetConfig<K, TInputs> & {
    formats?: F;
    derive?: GGenDerive<TInputs, TDerived>;
  },
): AssetAdapter<GGenCallOptions<TInputs, TDerived>, MediaOf<K, F>> {
  const declared = config.inputs as Record<string, GGenInputDef>;
  const derive = (config.derive ?? {}) as Record<
    string,
    (inputs: Record<string, unknown>) => unknown
  >;
  const mediaType = mediaOf(
    config.operation,
    config.formats as Record<string, unknown> | undefined,
  );
  assertAllowedIn(config.allowedIn);
  assertResolvableInputs(declared);
  assertGGenInputs(declared);
  const sizeKeys = assertMinPixels({ inputs: declared, minPixels: config.minPixels });
  assertDerivedInputs(derive, declared);
  assertPinInputs(declared);
  assertStemInputs(declared);
  const turboInput = assertTurboInputs(declared);
  assertSpeechFill({ inputs: declared, spokenTextPattern: config.spokenTextPattern });
  assertValidatorInputs(config.validators, declared);
  const promptInput = promptInputName(declared);

  const adapter: AssetAdapter<GGenCallOptions<TInputs, TDerived>, MediaOf<K, F>> = {
    type: mediaType as MediaOf<K, F>,
    meta: {
      backend: "ggen",
      mediaType,
      description: config.description,
      ref: config.operation,
      inputs: buildMetaInputs(
        Object.fromEntries(Object.entries(declared).filter(([key]) => !(key in derive))),
      ),
      ...(config.guide ? { guide: config.guide } : {}),
      ...(config.promptExemptions ? { promptExemptions: config.promptExemptions } : {}),
      ...(config.spokenTextPattern ? { spokenTextPattern: config.spokenTextPattern } : {}),
      ...(config.spokenCuePattern ? { spokenCuePattern: config.spokenCuePattern } : {}),
      allowedIn: config.allowedIn,
      ...useMeta(config),
      ...(config.minPixels !== undefined ? { minPixels: config.minPixels } : {}),
    },
    createDefinition(userInputs: GGenCallOptions<TInputs, TDerived>): GGenAssetDefinition {
      const given = userInputs as Record<string, unknown>;
      // The same values keyed by input name — what `validators` read.
      const resolved: Record<string, unknown> = {};
      const supplied = new Set<string>(Object.keys(derive));
      const format = getActiveFormat();
      const validatorContext = {
        promptInput,
      };
      const resolveDefault = (
        d: AdapterInputDefault | undefined,
      ): string | number | boolean | undefined => (typeof d === "function" ? d(format) : d);
      const speechWords = Object.values(declared).some((d) => d.fill === "speech")
        ? spokenWordsOf(
            {
              inputs: declared,
              spokenTextPattern: config.spokenTextPattern,
              spokenCuePattern: config.spokenCuePattern,
            },
            given,
            resolveDefault,
          )
        : "";
      const derivedSec: Record<string, number> = {};
      const anchored = Object.entries(declared).some(
        ([key, def]) => def.frame === "end" && given[key] !== undefined,
      );
      // The width and height as resolved, before their grids — what `minPixels` reads the aspect off.
      const unsnapped: Record<string, number> = {};

      for (const [key, def] of Object.entries(declared)) {
        const userValue = given[key];
        if (def.sceneTakes) {
          if (userValue !== undefined) {
            throw new KonteError(
              "INVALID_ADAPTER_INPUT",
              `Input "${key}" is set by konte to the takes of the scene's earlier lines, so it takes no value`,
            );
          }
          continue;
        }
        if (key in derive) {
          if (userValue !== undefined) {
            throw new KonteError(
              "INVALID_ADAPTER_INPUT",
              `Input "${key}" is set by konte from the adapter's other inputs, so it takes no value`,
            );
          }
          continue;
        }

        let value: unknown;
        if (def.type === "seed") {
          value = userValue !== undefined ? userValue : seed();
        } else if (def.type === "width" || def.type === "height" || def.type === "fps") {
          const fromFormat =
            def.type === "width"
              ? format?.size.width
              : def.type === "height"
                ? format?.size.height
                : format?.fps;
          value = userValue !== undefined ? userValue : (fromFormat ?? resolveDefault(def.default));
          if (userValue === undefined && fromFormat === undefined) supplied.add(key);
        } else if (def.type === "frames" || def.type === "seconds") {
          const derived =
            userValue === undefined && def.fill === "speech" && speechWords !== ""
              ? deriveSpeechLength(speechWords, def, format)
              : undefined;
          if (derived) derivedSec[key] = derived.wantSec;
          const fromShot = resolveClipLength(
            clipUnitsPerSecond(def) ?? format?.fps,
            format?.duration,
            def,
          );
          value =
            userValue !== undefined
              ? userValue
              : (derived?.length ??
                (fromShot !== undefined && anchored && format?.endsOnSeam
                  ? fromShot + 1
                  : fromShot) ??
                resolveDefault(def.default));
          if (userValue === undefined && derived === undefined && fromShot === undefined) {
            supplied.add(key);
          }
        } else if (isMedia(def)) {
          value =
            userValue === undefined
              ? undefined
              : def.array
                ? (userValue as MediaAsset[]).map((asset) => asset.src)
                : (userValue as MediaAsset).src;
        } else {
          value = userValue !== undefined ? userValue : resolveDefault(def.default);
          if (userValue === undefined) supplied.add(key);
        }

        if ((def.type === "width" || def.type === "height") && typeof value === "number") {
          unsnapped[key] = value;
        }
        if (def.grid && typeof value === "number") value = snapToGrid(value, def.grid);

        if (value === undefined) {
          if (def.required) {
            throw new KonteError(
              "MISSING_REQUIRED_INPUT",
              `Required input "${key}" (${def.type}${def.field ? `, ${def.field}` : ""}) was not provided`,
            );
          }
          continue;
        }
        resolved[key] = value;
      }

      if (sizeKeys) {
        const [widthKey, heightKey] = sizeKeys;
        const width = unsnapped[widthKey];
        const height = unsnapped[heightKey];
        const raised =
          width !== undefined && height !== undefined
            ? raiseToPixels({ width, height }, config.minPixels!, {
                width: declared[widthKey]!.grid,
                height: declared[heightKey]!.grid,
              })
            : undefined;
        if (raised) {
          resolved[widthKey] = raised.width;
          resolved[heightKey] = raised.height;
        }
      }

      const underived = { ...resolved };
      for (const [key, fill] of Object.entries(derive)) {
        const value = fill(underived);
        if (value !== undefined) resolved[key] = value;
      }

      for (const [key, value] of Object.entries(resolved)) {
        const def = declared[key]!;
        if (typeof value !== "number") continue;
        if ((def.grid || def.max !== undefined) && !Number.isFinite(value)) {
          throw new KonteError(
            "INVALID_ADAPTER_INPUT",
            `Input "${key}" resolved to ${value}, which is not a finite number`,
          );
        }
        if (def.max !== undefined && value > def.max) {
          throw new KonteError("INVALID_ADAPTER_INPUT", overMaxMessage(key, def, value));
        }
      }

      // The frame an end guide lands on: the last one of a clip no longer than the shot.
      const lengthEntry = Object.entries(declared).find(([, d]) => d.type === "frames");
      const clipFrames = lengthEntry ? resolved[lengthEntry[0]] : undefined;
      let endFrame = typeof clipFrames === "number" ? clipFrames - 1 : undefined;
      let anchorFrame: number | undefined;
      if (anchored && format?.duration !== undefined && typeof clipFrames === "number") {
        const perSecond = clipUnitsPerSecond(lengthEntry![1]) ?? format.fps;
        if (perSecond !== undefined) {
          const shown = Math.round(format.duration * perSecond);
          const at = format.endsOnSeam ? shown : shown - 1;
          anchorFrame = clipFrames > at ? at : clipFrames - 1;
          endFrame = anchorFrame;
        }
      }

      const body: Record<string, unknown> = config.formats
        ? { formats: { ...config.formats } }
        : {};
      const inputLabels: Record<string, string> = {};
      for (const [key, def] of Object.entries(declared)) {
        const value = resolved[key];
        if (value === undefined) continue;
        if (def.field === undefined) {
          setFieldPath(body, `${CALL_FIELD}.${key}`, value);
          inputLabels[`${CALL_FIELD}.${key}`] = key;
        } else if (def.frame !== undefined) {
          if (def.frame === "end" && endFrame === undefined) {
            throw new KonteError(
              "INVALID_ADAPTER_INPUT",
              `Input "${key}" pins the last frame, and the clip has no length to find it by`,
            );
          }
          const list = listAt(body, def.field);
          inputLabels[`${def.field}.${list.length}`] = key;
          list.push({ path: value, frame: def.frame === "start" ? 0 : endFrame });
        } else if (def.list) {
          const list = listAt(body, def.field);
          const silent = def.soundtrack !== undefined && resolved[def.soundtrack] === undefined;
          for (const item of Array.isArray(value) ? value : [value]) {
            const media = silent ? { path: item, silent: true } : item;
            if (def.itemKey === undefined) {
              inputLabels[`${def.field}.${list.length}`] = key;
              list.push(media);
            } else {
              inputLabels[`${def.field}.${list.length}.${def.itemKey}`] = key;
              list.push({ [def.itemKey]: media });
            }
          }
        } else {
          setFieldPath(body, def.field, value);
          inputLabels[def.field] = key;
        }
      }

      for (const [key, def] of Object.entries(declared)) {
        if (!def.sceneTakes) continue;
        const { field, itemKey, itemText } = def as Required<GGenInputDef>;
        recordSceneTakeSlot({
          inputs: body,
          operation: config.operation,
          write: (addresses) => {
            const list = listAt(body, field);
            for (const address of addresses) {
              inputLabels[`${field}.${list.length}.${itemKey}`] = key;
              list.push({
                [itemKey]: makeAddressPlaceholder(address),
                [itemText.key]: takeTextPlaceholder(address, itemText.from),
              });
            }
          },
        });
      }

      const components = mergeGGenComponents(
        config.components?.(resolved as GGenResolvedInputs<TInputs>) as
          | Record<string, unknown>
          | undefined,
        BUILT_IN in adapter
          ? ggenComponentsFor(ggenComponentOverrides(), config.operation)?.components
          : undefined,
      );
      if (components !== undefined) body.components = components;

      for (const [key, def] of Object.entries(declared)) {
        const length = resolved[key];
        const perSecond = clipUnitsPerSecond(def);
        if (typeof length !== "number" || perSecond === undefined || def.field === undefined) {
          continue;
        }
        const field = def.field;
        recordClipLength({
          inputs: body,
          write: (corrected: number) => setFieldPath(body, field, corrected),
          unit: def.type === "frames" ? "frames" : "seconds",
          perSecond,
          ...(def.grid ? { grid: def.grid } : {}),
          ...(anchorFrame !== undefined ? { anchorFrame } : {}),
          length,
          ...(derivedSec[key] !== undefined ? { wantSec: derivedSec[key] } : {}),
          revalidate: (corrected: number) =>
            runValidators(config.validators, { ...resolved, [key]: corrected }, validatorContext),
        });
      }

      runValidators(config.validators, resolved, validatorContext);

      const turbo = turboInput === undefined ? undefined : resolved[turboInput];
      return {
        kind: "ggen",
        operation: config.operation,
        mediaType,
        inputs: body,
        inputLabels,
        adapterSuppliedInputs: Object.keys(inputLabels).filter((k) =>
          supplied.has(inputLabels[k]!),
        ),
        ...(typeof turbo === "boolean" ? { turbo } : {}),
        ...(config.deterministic ? { deterministic: true } : {}),
      };
    },
  };
  return adapter;
}
