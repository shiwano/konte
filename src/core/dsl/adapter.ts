import type { MediaKind, MediaAsset } from "../types/media.js";
import type {
  AssetDefinition,
  ComfyModelDeclaration,
  ComfyNodeDeclaration,
} from "../types/index.js";
import { KonteError } from "../errors.js";
import { makeMediaAsset } from "./media-asset.js";
import {
  getPatchContext,
  getReferenceContext,
  getPlatePoolContext,
  getThumbnailContext,
  getTimelineContext,
  getShotContext,
  makePatchPlaceholder,
  makePlaceholder,
  makeReferencePlaceholder,
  makePlatePlaceholder,
  makeThumbnailPlaceholder,
  makeTimelinePlaceholder,
  parsePlaceholder,
  type BuildFormat,
} from "./shot-context.js";
import { recordImageInputs } from "./image-input-collect.js";
import { clipLengthOf } from "./clip-length-collect.js";
import { recordPinInputs } from "./pin-collect.js";
import { recordStemInputs } from "./stem-input-collect.js";
import { recordPromptInputs } from "./prompt-collect.js";
import {
  assemblePromptInputs,
  promptStructureMeta,
  type PromptStructure,
  type PromptStructureMeta,
} from "./prompt-structure.js";
import type { Identifier } from "./validate-identifier.js";
import { validateAssetName } from "./validate-identifier.js";
import { shiftSongSpan, songSpanOfInputs, withSongSpan } from "./song-window.js";
import { declaresUngenerated, withUngenerated } from "./ungenerated.js";
import type { PinOccurrence } from "../types/stage-build.js";
import type { AdapterUse } from "../types/adapter-use.js";

export type { AdapterUse };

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

// The sites each use's assets are declared in, which an adapter assigned to it has to allow.
const USE_SITES: Record<AdapterUse, readonly AssetDeclarationSite[]> = {
  "image.design": ["reference"],
  "image.view": ["view", "plate"],
  "image.keyframe": ["shot"],
  "image.edit": ["patch"],
  "video.shot": ["shot"],
  "audio.speech": ["reference", "timeline", "shot"],
  "audio.music": ["reference", "timeline", "shot"],
  "audio.sound": ["reference", "timeline", "shot"],
  "upscale.video": ["upscale"],
};

/** The `uses` / `recommendedFor` of an adapter's config, checked and spread into its meta. */
export function useMeta(config: {
  allowedIn: AllowedSites;
  uses?: readonly AdapterUse[];
  recommendedFor?: readonly AdapterUse[];
}): Pick<AdapterMeta, "uses" | "recommendedFor"> {
  for (const use of config.uses ?? []) {
    const missing = USE_SITES[use].filter((site) => !config.allowedIn.includes(site));
    if (missing.length > 0) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `uses names ${use}, whose assets are declared in ${missing.join(", ")}, which allowedIn does not name`,
      );
    }
  }
  const stray = (config.recommendedFor ?? []).filter((use) => !config.uses?.includes(use));
  if (stray.length > 0) {
    throw new KonteError(
      "VALIDATION_FAILED",
      `recommendedFor names ${stray.join(", ")}, which uses does not`,
    );
  }
  return {
    ...(config.uses?.length ? { uses: config.uses } : {}),
    ...(config.recommendedFor?.length ? { recommendedFor: config.recommendedFor } : {}),
  };
}

// Every `asset()` site, for konte's built-in adapters.
export const ASSET_SITES = [
  "patch",
  "plate",
  "reference",
  "view",
  "timeline",
  "thumbnail",
  "shot",
] as const satisfies AllowedSites;

export interface AdapterMetaInput {
  type: string;
  required: boolean;
  default?: string | number | boolean;
  // The default is a function of the build format, so it has no static value to report. A JSON
  // schema consumer reads this instead of a missing default.
  computed?: boolean;
  // The `step * k + offset` grid this number lands on — konte raises whatever it resolves to onto it.
  grid?: { step: number; offset?: number };
  // The floor and ceiling declared on the input, reported by `adapter show`. Enforced where they
  // are declared — see `AdapterInputDef.max` and `FalInputDef.min`.
  min?: number;
  max?: number;
  // Frames per second a `"frames"` input counts on, when the model samples on its own clock.
  clock?: number;
  // Which end of the clip this image is pinned to — see `AdapterInputDef.pin`. Read by the pin
  // check, and reported by `adapter show`.
  pin?: "start" | "end";
  // The take's own soundtrack, which the model times its picture to — see `AdapterInputDef.stem`.
  stem?: true;
  // The switch trading motion fidelity for speed and cost — see `AdapterInputDef.turbo`.
  turbo?: true;
  values?: readonly string[];
  array?: boolean;
  // Optional per-input prose, surfaced by `konte adapter show`. Reserved for what
  // type/values/default can't already convey (units, interactions, gotchas) — omit it
  // where the name and structured fields already say everything.
  description?: string;
  structure?: PromptStructureMeta;
}

// The specifier a `guide` takes: a konte-managed craft doc under the workspace's `.konte/guides/`.
export const GUIDE_SPECIFIER_PREFIX = "konte/guides/";

export function adapterGuides(meta: Pick<AdapterMeta, "guide">): readonly string[] {
  return meta.guide === undefined ? [] : typeof meta.guide === "string" ? [meta.guide] : meta.guide;
}

/**
 * What `konte adapter list`/`show` reports about an adapter without calling it: enough
 * to pick one (backend, media kind, required inputs, prose) and to write the asset()
 * call. `ref` is the backend's own identifier — a workflow filename, an endpoint id,
 * a model slug, an ffmpeg operation.
 */
export interface AdapterMeta {
  // The key konte's `adapters` registers a built-in under (see `nameBuiltInAdapters`); a
  // workspace adapter has none.
  id?: string;
  backend: AdapterBackendKind;
  mediaType: MediaKind;
  description: string;
  ref: string;
  inputs: Record<string, AdapterMetaInput>;
  // Where the adapter's craft doc lives — prompt-craft for a model, usage for a local op — as
  // `konte/guides/<name>.md` for a konte-managed one or a `./`-relative path beside the adapter
  // file. A list is read in order: the grammar a model's decodes share first, this decode's own
  // last. `adapter show` resolves each to an absolute path and prints that, never the body.
  guide?: string | readonly string[];
  // Where this adapter may be declared. Enforced in `registerAsset` and `upscale()`.
  allowedIn: AllowedSites;
  // The production steps it can be assigned to, and those of them konte recommends it for.
  uses?: readonly AdapterUse[];
  recommendedFor?: readonly AdapterUse[];
  // The negations this model reads as an instruction rather than as an exclusion. A span one of
  // these matches is cut out of a `prompt` or `negativePrompt` value before the prompt check reads
  // it.
  promptExemptions?: readonly RegExp[];
  // Where the spoken words sit inside a `"prompt"` value, for a model whose lines are written
  // into its conditioning instead of into a `"spokenText"` input (H3's `<d>[Japanese] …</d>`).
  // Capture group 1 is the words. Without it konte cannot say which line a take carries: the
  // per-line `script-unvoiced` rule falls back to the whole-shot one, and the prompt check reads a
  // quoted line as prompt text.
  spokenTextPattern?: RegExp;
  // The directions a model takes inline with its lines (Drama 3's `[sighs]`, `<whisper>`), wherever
  // the words are written — a `"spokenText"` value or a `spokenTextPattern` span. Every span it
  // matches is cut before the words are read as the line a take says or timed as speech.
  spokenCuePattern?: RegExp;
  // The fewest pixels the model draws well. A `width` × `height` that resolves under it is raised,
  // aspect kept, until it reaches it.
  minPixels?: number;
  // A comfy adapter's declarations whatever branch a call prunes — what a Comfy API Build installs.
  models?: readonly ComfyModelDeclaration[];
  nodes?: readonly ComfyNodeDeclaration[];
}

export interface AssetAdapter<TInputs extends Record<string, unknown>, TOutput extends MediaKind> {
  type: TOutput;
  meta: AdapterMeta;
  createDefinition(inputs: TInputs): AssetDefinition;
  // For an output that does not start where its input does: the seconds of the input played
  // before the output's first sample, or null when the output keeps no place on the input's clock.
  // Omitted, a take cut to the song starts where the input it was made from does.
  timeOffset?(inputs: TInputs): number | null;
  // Set on the adapter `assigned.<use>` hands out: the use it was reached through.
  assignedAs?: AdapterUse;
}

export type AnyAssetAdapter = AssetAdapter<Record<string, unknown>, MediaKind>;

// See `AdapterInputDef.pin`.
export type DeclaredPin = "start" | "end" | { end: { nodeId: string; field: string } };

function pinnedEnd(pin: DeclaredPin | undefined): "start" | "end" | undefined {
  return typeof pin === "object" ? "end" : pin;
}

interface DeclaredInput {
  type: string;
  fixed?: boolean;
  default?:
    | string
    | number
    | boolean
    | ((format: BuildFormat | undefined) => string | number | boolean);
  grid?: { step: number; offset?: number };
  min?: number;
  max?: number;
  clock?: number;
  pin?: DeclaredPin;
  stem?: true;
  turbo?: true;
  values?: readonly string[];
  required?: boolean;
  array?: boolean;
  description?: string;
  structure?: PromptStructure;
}

export function buildMetaInputs(
  inputs: Record<string, DeclaredInput>,
): Record<string, AdapterMetaInput> {
  return Object.fromEntries(
    Object.entries(inputs)
      .filter(([, def]) => !def.fixed)
      .map(([name, def]) => [
        name,
        {
          type: def.type,
          required: def.required === true,
          ...(typeof def.default === "function"
            ? { computed: true }
            : def.default !== undefined
              ? { default: def.default }
              : {}),
          ...(def.grid ? { grid: def.grid } : {}),
          ...(def.min !== undefined ? { min: def.min } : {}),
          ...(def.max !== undefined ? { max: def.max } : {}),
          ...(def.clock ? { clock: def.clock } : {}),
          ...(def.pin ? { pin: pinnedEnd(def.pin) } : {}),
          ...(def.stem ? { stem: true as const } : {}),
          ...(def.turbo ? { turbo: true as const } : {}),
          ...(def.values ? { values: [...def.values] } : {}),
          ...(def.array ? { array: true } : {}),
          ...(def.description ? { description: def.description } : {}),
          ...(def.structure ? { structure: structureMeta(name, def) } : {}),
        },
      ]),
  );
}

function structureMeta(name: string, def: DeclaredInput): PromptStructureMeta {
  if (def.type !== "prompt") {
    throw new KonteError(
      "VALIDATION_FAILED",
      `Input "${name}" is typed "${def.type}", so it takes no structure — only a "prompt" does`,
    );
  }
  return promptStructureMeta(name, def.structure!);
}

// `fixed` has one coherent shape — a scalar with a literal default, and none of the flags that only
// mean something for a caller-supplied value. Every invalid combination is silent (an unsent field, a
// media field carrying a raw string, an ignored `required`), so they are rejected where the adapter is
// declared: at module load for a prebuilt one, per file for a workspace's own.
export function assertFixedInputs(inputs: Record<string, DeclaredInput>): void {
  for (const [key, def] of Object.entries(inputs)) {
    if (!def.fixed) continue;
    if (def.default === undefined || typeof def.default === "function") {
      throw new KonteError("VALIDATION_FAILED", `Fixed input "${key}" needs a literal default`);
    }
    if (def.type !== "string" && def.type !== "number" && def.type !== "boolean") {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Fixed input "${key}" must be a string, number or boolean, not "${def.type}"`,
      );
    }
    if (def.required || def.array || def.values) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Fixed input "${key}" cannot also set required, array or values`,
      );
    }
    if (typeof def.default !== def.type) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Fixed input "${key}" is typed "${def.type}" but defaults to ${typeof def.default}`,
      );
    }
  }
}

// A pin names one frame of one clip, so the shape is narrow: an image, singular, one input per end.
// Every invalid combination is silent (a pin the check never reads, two images fighting over the
// same frame), so they are rejected where the adapter is declared, as `fixed` inputs are.
export function assertPinInputs(inputs: Record<string, DeclaredInput>): void {
  const byEnd = new Map<string, string>();
  for (const [key, def] of Object.entries(inputs)) {
    const end = pinnedEnd(def.pin);
    if (!end) continue;
    if (def.type !== "image") {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Input "${key}" is typed "${def.type}", so it pins no frame — only an image is reproduced as one`,
      );
    }
    if (def.array) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Input "${key}" pins one frame, so it cannot also take an array`,
      );
    }
    const taken = byEnd.get(end);
    if (taken) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Inputs "${taken}" and "${key}" both pin the clip's ${end}, and a clip has one frame there`,
      );
    }
    byEnd.set(end, key);
  }
}

// A stem is the one track a take is timed to: an audio, singular, one input per adapter. Every
// invalid combination is silent (a slot konte never fills, two tracks fighting over one take), so
// they are rejected where the adapter is declared, as `fixed` inputs are.
export function assertStemInputs(inputs: Record<string, DeclaredInput>): void {
  const stems = Object.entries(inputs).filter(([, def]) => def.stem);
  for (const [key, def] of stems) {
    if (def.type !== "audio" || def.array || def.fixed || def.required) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Input "${key}" is a stem, so it takes one audio konte fills — not "${def.type}", an ` +
          `array, fixed or required`,
      );
    }
  }
  if (stems.length > 1) {
    throw new KonteError(
      "VALIDATION_FAILED",
      `Inputs ${stems.map(([key]) => `"${key}"`).join(" and ")} are all stems, and a take has one`,
    );
  }
}

// A turbo switch is one boolean a call may flip, resolving to a value whether or not the call sets
// it. Every invalid combination is silent (a switch no definition records, two switches with no one
// meaning), so they are rejected where the adapter is declared, as `fixed` inputs are. Returns the
// switch's name.
export function assertTurboInputs(inputs: Record<string, DeclaredInput>): string | undefined {
  const turbos = Object.entries(inputs).filter(([, def]) => def.turbo);
  for (const [key, def] of turbos) {
    if (def.type !== "boolean" || typeof def.default !== "boolean" || def.fixed) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Input "${key}" is a turbo switch, so it takes a boolean with a literal default, not fixed`,
      );
    }
  }
  if (turbos.length > 1) {
    throw new KonteError(
      "VALIDATION_FAILED",
      `Inputs ${turbos.map(([key]) => `"${key}"`).join(" and ")} are all turbo switches, and an ` +
        `adapter has one`,
    );
  }
  return turbos[0]?.[0];
}

// On a video shot of a piece cut to its song, an adapter's `stem` input takes the board's
// `#songStem` of that shot: konte fills it, and refuses anything else written there.
function fillSongStem<T>(adapter: AnyAssetAdapter, given: T, name: string): T {
  const stem = declarationSite() === "shot" ? getShotContext()?.songStem : undefined;
  if (!stem) return given;
  const key = Object.keys(adapter.meta.inputs).find((k) => adapter.meta.inputs[k]!.stem);
  if (!key) return given;
  const value = (given as Record<string, unknown>)[key];
  if (value === undefined) return { ...given, [key]: stem };
  if ((value as { src?: unknown } | null)?.src === stem.src) return given;
  throw new KonteError(
    "SONG_STEM_OVERRIDDEN",
    `Asset "${name}" in ${assetLocation()}: "${key}" is the take's soundtrack, which on a piece ` +
      `cut to its song konte fills with the shot's song stem. Leave "${key}" unset.`,
  );
}

export function isAssetAdapter(value: unknown): value is AssetAdapter<never, MediaKind> {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<AssetAdapter<never, MediaKind>>;
  return typeof candidate.createDefinition === "function" && typeof candidate.meta === "object";
}

export type AdapterInputs<T> = T extends AssetAdapter<infer I, MediaKind> ? I : never;
export type AdapterOutput<T> = T extends AssetAdapter<Record<string, unknown>, infer O> ? O : never;

// A second asset() with an existing name would silently overwrite the first in the
// context Map, so reject it at declaration time (where the loader's post-parse
// duplicate check can't — it only sees the already-deduped record).
function assertUniqueAsset(
  assets: ReadonlyMap<string, unknown>,
  name: string,
  where: string,
): void {
  if (assets.has(name)) {
    throw new KonteError("VALIDATION_FAILED", `Duplicate asset "${name}" declared in ${where}`);
  }
}

type BrandedMediaAsset<TName extends string, TAdapter extends AnyAssetAdapter> = MediaAsset<
  AdapterOutput<TAdapter>
> & { readonly __partName: TName };

/**
 * Declares an asset in the active context: a stage asset inside a `timeline()`/`shot()`, or a
 * shared asset inside `defineReference()` (addressed `reference:<name>`).
 */
/** Names each built-in by its key, which a definition built on it records (`AdapterIdentity`). */
export function nameBuiltInAdapters<T extends Record<string, AnyAssetAdapter>>(registry: T): T {
  for (const [id, adapter] of Object.entries(registry)) adapter.meta.id = id;
  return registry;
}

export function asset<TName extends string, TAdapter extends AnyAssetAdapter>(
  name: TName & Identifier<TName>,
  adapter: TAdapter,
  inputs: AdapterInputs<TAdapter>,
): BrandedMediaAsset<TName, TAdapter> {
  inputs = fillSongStem(adapter, inputs, name);
  // A take built on a stem holding the song is cut to it, and carries where.
  const span = shiftSongSpan(
    songSpanOfInputs(inputs),
    adapter.timeOffset ? adapter.timeOffset(inputs) : 0,
  );
  const registered = registerAsset(name, adapter, inputs);
  if (span && declarationSite() === "shot") getShotContext()?.songSpans.set(name, span);
  const ungenerated = declaresUngenerated(adapter.meta, inputs);
  if (ungenerated && declarationSite() === "shot") getShotContext()?.ungenerated.add(name);
  return withUngenerated(withSongSpan(registered, span), ungenerated);
}

// What moving a refused declaration to each site entails.
const SITE_REACH: Record<AssetDeclarationSite, string> = {
  reference:
    "upstream of every stage, so it takes no plate, timeline or shot asset: what it is built from moves there with it",
  timeline: "at the top of a stage's timeline, reached by every shot of that stage",
  thumbnail: "in defineVideo's thumbnail callback, the video's thumbnail",
  shot: 'one shot\'s own, reached by a later shot with shot("<id>")',
  plate: "in defineAnimatic's plates callback, one setup's frame",
  view: "in reference.tsx's views, one location's view",
  patch: "a correction of one take, in patches/<variantId>.ts",
  upscale: "in defineVideo's export.delivery.upscale, a delivery's upscale()",
};

function declarationSite(): AssetDeclarationSite | undefined {
  if (getPatchContext()) return "patch";
  if (getPlatePoolContext()) return "plate";
  const referenceCtx = getReferenceContext();
  if (referenceCtx) return referenceCtx.site;
  if (getTimelineContext()) return "timeline";
  if (getThumbnailContext()) return "thumbnail";
  if (getShotContext()) return "shot";
  return undefined;
}

export function assertAllowedIn(allowedIn: readonly AssetDeclarationSite[] | undefined): void {
  if (!allowedIn || allowedIn.length === 0) {
    throw new KonteError(
      "VALIDATION_FAILED",
      `allowedIn needs at least one of ${(Object.keys(SITE_REACH) as AssetDeclarationSite[]).join(", ")}`,
    );
  }
}

export function outOfScope(meta: AdapterMeta, subject: string): KonteError {
  return new KonteError(
    "ADAPTER_OUT_OF_SCOPE",
    `${subject}: ${meta.ref} may only be declared in ${meta.allowedIn.join(" or ")}`,
    meta.allowedIn.map((allowed) => `${allowed} — ${SITE_REACH[allowed]}`),
  );
}

// Where the active declaration is, for an error the adapter raises about the inputs — sibling shots
// reuse asset names, so the name alone does not locate the one to fix.
function assetLocation(): string {
  const patchCtx = getPatchContext();
  if (patchCtx) return `patch "${patchCtx.sourceVariantId}"`;
  if (getPlatePoolContext()) return "the animatic's plates";
  const referenceCtx = getReferenceContext();
  if (referenceCtx)
    return referenceCtx.site === "view" ? "the reference views" : "the reference stage";
  const timelineCtx = getTimelineContext();
  if (timelineCtx) return `the ${timelineCtx.stage} timeline`;
  if (getThumbnailContext()) return "the video's thumbnail";
  const shotCtx = getShotContext();
  return shotCtx ? `${shotCtx.stage} shot "${shotCtx.shotId}"` : "an unknown context";
}

// A length said in seconds has no frames of its own, so one frame of the model's output is assumed.
const SECONDS_FRAME_SEC = 1 / 24;

function clipOf(def: AssetDefinition): PinOccurrence["clip"] {
  const clip = "inputs" in def ? clipLengthOf(def.inputs as Record<string, unknown>) : undefined;
  if (!clip) return undefined;
  const sec = clip.length / clip.perSecond;
  const frameSec = clip.unit === "frames" ? 1 / clip.perSecond : SECONDS_FRAME_SEC;
  const landsAt =
    clip.anchorFrame !== undefined ? clip.anchorFrame / clip.perSecond : sec - frameSec;
  return { sec, frameSec, landsAt };
}

function registerAsset<TName extends string, TAdapter extends AnyAssetAdapter>(
  name: TName,
  adapter: TAdapter,
  given: AdapterInputs<TAdapter>,
): BrandedMediaAsset<TName, TAdapter> {
  validateAssetName(name);
  const site = declarationSite();
  if (site && !adapter.meta.allowedIn.includes(site)) {
    throw outOfScope(adapter.meta, `Asset "${name}" in ${assetLocation()}`);
  }
  const rendered = renderedAsset(name, adapter);
  if (rendered) return rendered as BrandedMediaAsset<TName, TAdapter>;

  let inputs: AdapterInputs<TAdapter>;
  try {
    inputs = assemblePromptInputs(adapter.meta.inputs, given);
  } catch (error) {
    if (!(error instanceof KonteError)) throw error;
    throw new KonteError(
      error.code,
      `Asset "${name}" in ${assetLocation()}: ${error.headline}`,
      error.items,
    );
  }
  // The prompt values, pin wiring and image inputs of this declaration, addressed by the
  // placeholder the discovery branch below hands back (see prompt-collect, pin-collect,
  // image-input-collect).
  const record = (placeholder: string): void => {
    const address = parsePlaceholder(placeholder) ?? placeholder;
    recordPromptInputs(address, adapter.meta, inputs);
    recordPinInputs(address, adapter.meta, inputs, clipOf(def));
    recordImageInputs(address, adapter.meta, inputs, def.deterministic !== true);
    recordStemInputs(address, adapter.meta, inputs);
  };
  let def: AssetDefinition;
  // The name a reference canvas resolves against (see ReferenceContext) has to stand while the
  // adapter builds, under the same site precedence the branches below register by. Restored rather
  // than cleared: an adapter may declare assets of its own while building — a `jsxImage` whose
  // `build` calls `asset()` — and the outer name has to survive that.
  const referenceCtx = site === "reference" || site === "view" ? getReferenceContext() : null;
  const outerAssetName = referenceCtx?.activeAssetName;
  if (referenceCtx) referenceCtx.activeAssetName = name;
  try {
    def = adapter.createDefinition(inputs);
  } catch (error) {
    if (!(error instanceof KonteError)) throw error;
    throw new KonteError(
      error.code,
      `Asset "${name}" in ${assetLocation()}: ${error.headline}`,
      error.items,
    );
  } finally {
    if (referenceCtx) referenceCtx.activeAssetName = outerAssetName;
  }
  if (adapter.meta.id !== undefined || adapter.assignedAs !== undefined) {
    def = {
      ...def,
      adapter: {
        ...(adapter.meta.id !== undefined && { id: adapter.meta.id }),
        ...(adapter.assignedAs !== undefined && { assignedAs: adapter.assignedAs }),
      },
    };
  }

  // A patch build declares the steps of one correction. They are addressed off the source variant,
  // not the stage's shot/timeline axis, so this is checked before every other context.
  const patchCtx = getPatchContext();
  if (patchCtx) {
    assertUniqueAsset(patchCtx.assets, name, `patch "${patchCtx.sourceVariantId}"`);
    patchCtx.assets.set(name, def);
    const placeholder = makePatchPlaceholder(patchCtx.stage, patchCtx.sourceVariantId, name);
    record(placeholder);
    return makeMediaAsset(placeholder) as BrandedMediaAsset<TName, TAdapter>;
  }

  // Registered like any other take. A plate is ordinary review work: the frame it
  // fixes is delivered inside every panel on that setup. What spares the author a click is the
  // cascade, the plate being what those keyframes were built from, so accepting the first panel on it
  // signs it off (see `cascadeAcceptConsumedDeps`).
  const poolCtx = getPlatePoolContext();
  if (poolCtx) {
    assertUniqueAsset(poolCtx.assets, name, assetLocation());
    poolCtx.assets.set(name, def);
    const placeholder = makePlatePlaceholder(name);
    record(placeholder);
    return makeMediaAsset(placeholder) as BrandedMediaAsset<TName, TAdapter>;
  }

  if (referenceCtx) {
    assertUniqueAsset(referenceCtx.assets, name, "reference");
    referenceCtx.assets.set(name, def);
    const placeholder = makeReferencePlaceholder(name);
    record(placeholder);
    return makeMediaAsset(placeholder) as BrandedMediaAsset<TName, TAdapter>;
  }

  const timelineCtx = getTimelineContext();
  if (timelineCtx) {
    assertUniqueAsset(timelineCtx.assets, name, `${timelineCtx.stage} timeline`);
    timelineCtx.assets.set(name, def);
    const placeholder = makeTimelinePlaceholder(timelineCtx.stage, name);
    record(placeholder);
    return makeMediaAsset(placeholder) as BrandedMediaAsset<TName, TAdapter>;
  }

  const thumbnailCtx = getThumbnailContext();
  if (thumbnailCtx) {
    assertUniqueAsset(thumbnailCtx.assets, name, "the video's thumbnail");
    thumbnailCtx.assets.set(name, def);
    const placeholder = makeThumbnailPlaceholder(name);
    record(placeholder);
    return makeMediaAsset(placeholder) as BrandedMediaAsset<TName, TAdapter>;
  }

  const ctx = getShotContext();
  if (!ctx) {
    throw new KonteError(
      "VALIDATION_FAILED",
      "asset() must be called inside a timeline() or shot() function",
    );
  }

  ctx.assetKinds.set(name, adapter.type);
  assertUniqueAsset(ctx.assets, name, `shot "${ctx.shotId}"`);
  ctx.assets.set(name, def);
  const placeholder = makePlaceholder(ctx.stage, ctx.shotId, name);
  record(placeholder);
  return makeMediaAsset(placeholder) as BrandedMediaAsset<TName, TAdapter>;
}

// A render pass resolves the name to its file and builds no definition: a render context carries no
// canvas for an adapter to derive its inputs from.
function renderedAsset(name: string, adapter: AnyAssetAdapter): MediaAsset<MediaKind> | undefined {
  const site = declarationSite();
  if (site === "timeline") {
    const ctx = getTimelineContext();
    if (ctx?.mode !== "render") return undefined;
    return makeMediaAsset(ctx.resolvedFiles.get(name) ?? makeTimelinePlaceholder(ctx.stage, name));
  }
  if (site === "thumbnail") {
    if (getThumbnailContext()?.mode !== "render") return undefined;
    return makeMediaAsset(makeThumbnailPlaceholder(name));
  }
  if (site === "shot") {
    const ctx = getShotContext();
    if (ctx?.mode !== "render") return undefined;
    ctx.assetKinds.set(name, adapter.type);
    return makeMediaAsset(
      ctx.resolvedFiles.get(name) ?? makePlaceholder(ctx.stage, ctx.shotId, name),
    );
  }
  return undefined;
}
