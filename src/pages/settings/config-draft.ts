import type { ConfigLayer, KonteConfigLayers } from "../../core/config.js";
import { applyMergePatch, isJsonObject, type JsonObject } from "../../core/merge-patch.js";
import {
  allowedHostIssue,
  comfyHeaderIssue,
  comfyUrlIssue,
  GGEN_TARGETS,
  type GGenConfig,
  type GGenTarget,
  ggenUrlIssue,
  type KonteConfig,
  type KonteConfigPatch,
  RUNPOD_MIN_UNUSED_TIMEOUT,
  RUNPOD_NAME_PATTERN,
} from "../../core/types/config.js";
import { t } from "../shared/locale.js";

const m = t.settings.config;

// Rows, not a record: a header being renamed passes through states with a duplicate or empty
// name, which a record would silently collapse mid-keystroke.
export type HeaderRow = { name: string; value: string };

// Rows for the same reason as HeaderRow. `fallback` is the `*` key.
type RouteRow = { model: string; target: GGenTarget | "" };
export interface GGenRoutes {
  fallback: GGenTarget | "";
  rows: RouteRow[];
}

export interface Draft {
  ggenRoutes: GGenRoutes;
  ggenUrl: string;
  runpodGpus: string[];
  runpodName: string;
  runpodContainerDisk: string;
  runpodUnusedTimeout: string;
  ggenBackend: string;
  ggenDevice: string;
  ggenModelDir: string;
  comfyUrl: string;
  comfyHeaders: HeaderRow[];
  autoInstallModels: boolean;
  autoInstallNodes: boolean;
  autoRebootAfterNodeInstall: boolean;
  unreachableTimeoutMinutes: string;
  ffmpegPath: string;
  ffprobePath: string;
  previewHost: string;
  previewAllowedHosts: string;
}

export type FieldKey = keyof Draft;
export type TextKey = { [K in FieldKey]: Draft[K] extends string ? K : never }[FieldKey];

const FIELD_PATHS: Record<FieldKey, string[]> = {
  ggenRoutes: ["ggen", "adapters"],
  ggenUrl: ["ggen", "url"],
  runpodGpus: ["ggen", "runpod", "gpu"],
  runpodName: ["ggen", "runpod", "name"],
  runpodContainerDisk: ["ggen", "runpod", "containerDisk"],
  runpodUnusedTimeout: ["ggen", "runpod", "unusedTimeout"],
  ggenBackend: ["ggen", "backend"],
  ggenDevice: ["ggen", "device"],
  ggenModelDir: ["ggen", "modelDir"],
  comfyUrl: ["comfy", "comfyui", "url"],
  comfyHeaders: ["comfy", "comfyui", "headers"],
  autoInstallModels: ["comfy", "comfyui", "autoInstallModels"],
  autoInstallNodes: ["comfy", "comfyui", "autoInstallNodes"],
  autoRebootAfterNodeInstall: ["comfy", "comfyui", "autoRebootAfterNodeInstall"],
  unreachableTimeoutMinutes: ["comfy", "comfyui", "unreachableTimeoutMinutes"],
  ffmpegPath: ["local", "ffmpegPath"],
  ffprobePath: ["local", "ffprobePath"],
  previewHost: ["preview", "host"],
  previewAllowedHosts: ["preview", "allowedHosts"],
};

const FIELD_KEYS = Object.keys(FIELD_PATHS) as FieldKey[];

export type Overrides = Record<FieldKey, boolean>;

/** The draft a layer shows, field by field. */
export function viewDraft(shown: <K extends FieldKey>(key: K) => Draft[K]): Draft {
  const view: Partial<Record<FieldKey, unknown>> = {};
  for (const key of FIELD_KEYS) view[key] = shown(key);
  return view as Draft;
}

export interface Drafts {
  shared: Draft;
  local: Draft;
  /** The fields konte.config.local.json sets, null included. */
  overrides: Overrides;
}

// Defensive: the shared layer reaches here unvalidated when the local one masks a bad value.
function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function bool(value: unknown): boolean {
  return typeof value === "boolean" ? value : true;
}

function num(value: unknown): string {
  return typeof value === "number" ? String(value) : "";
}

function target(value: unknown): GGenTarget | "" {
  return GGEN_TARGETS.includes(value as GGenTarget) ? (value as GGenTarget) : "";
}

function toRoutes(adapters: unknown): GGenRoutes {
  const entries = Object.entries(isJsonObject(adapters) ? adapters : {});
  return {
    fallback: target(entries.find(([model]) => model === "*")?.[1]),
    rows: entries
      .filter(([model]) => model !== "*")
      .map(([model, value]) => ({ model, target: target(value) })),
  };
}

function toGpus(gpu: unknown): string[] {
  if (typeof gpu === "string") return [gpu];
  return Array.isArray(gpu) ? gpu.filter((g) => typeof g === "string") : [];
}

function toDraft(config: KonteConfig): Draft {
  const comfyui: Record<string, unknown> = isJsonObject(config.comfy?.comfyui)
    ? config.comfy.comfyui
    : {};
  const local: Record<string, unknown> = isJsonObject(config.local) ? config.local : {};
  const preview: Record<string, unknown> = isJsonObject(config.preview) ? config.preview : {};
  const ggen: Record<string, unknown> = isJsonObject(config.ggen) ? config.ggen : {};
  const runpod: Record<string, unknown> = isJsonObject(ggen.runpod) ? ggen.runpod : {};
  const headers = isJsonObject(comfyui.headers) ? comfyui.headers : {};
  const hosts = Array.isArray(preview.allowedHosts) ? preview.allowedHosts : [];
  return {
    ggenRoutes: toRoutes(ggen.adapters),
    ggenUrl: str(ggen.url),
    runpodGpus: toGpus(runpod.gpu),
    runpodName: str(runpod.name),
    runpodContainerDisk: num(runpod.containerDisk),
    runpodUnusedTimeout: num(runpod.unusedTimeout),
    // "auto" is what an unset backend means; the page offers the one choice.
    ggenBackend: ggen.backend === "auto" ? "" : str(ggen.backend),
    ggenDevice: num(ggen.device),
    ggenModelDir: str(ggen.modelDir),
    comfyUrl: str(comfyui.url),
    comfyHeaders: Object.entries(headers).map(([name, value]) => ({ name, value: str(value) })),
    autoInstallModels: bool(comfyui.autoInstallModels),
    autoInstallNodes: bool(comfyui.autoInstallNodes),
    autoRebootAfterNodeInstall: bool(comfyui.autoRebootAfterNodeInstall),
    unreachableTimeoutMinutes:
      typeof comfyui.unreachableTimeoutMinutes === "number"
        ? String(comfyui.unreachableTimeoutMinutes)
        : "",
    ffmpegPath: str(local.ffmpegPath),
    ffprobePath: str(local.ffprobePath),
    previewHost: str(preview.host),
    previewAllowedHosts: hosts.filter((h) => typeof h === "string").join(", "),
  };
}

function sharedConfig(layers: KonteConfigLayers): KonteConfig {
  return applyMergePatch({}, layers.shared) as KonteConfig;
}

function effectiveConfig(layers: KonteConfigLayers): KonteConfig {
  return applyMergePatch(sharedConfig(layers), layers.local ?? {}) as KonteConfig;
}

/** The `ggen.components` a layer's view of the config holds. */
export function ggenComponents(
  layers: KonteConfigLayers,
  layer: ConfigLayer,
): NonNullable<GGenConfig["components"]> {
  const config = layer === "shared" ? sharedConfig(layers) : effectiveConfig(layers);
  const components: unknown = isJsonObject(config.ggen) ? config.ggen.components : undefined;
  return isJsonObject(components) ? (components as NonNullable<GGenConfig["components"]>) : {};
}

function valueAt(node: unknown, keys: string[]): unknown {
  for (const key of keys) node = isJsonObject(node) ? node[key] : undefined;
  return node;
}

/** Whether the local layer sets the field: its own value, or a `null` at it or above it. */
function overridesField(local: unknown, keys: string[]): boolean {
  let node = local;
  for (const key of keys) {
    if (!isJsonObject(node)) return false;
    node = node[key];
    if (node === null) return true;
  }
  return node !== undefined;
}

// The object at `keys` minus its last key, created as needed. A `null` on the way is spelled out as a
// `null` for each key the shared layer has there, so writing one field keeps the rest unset.
function parentOf(patch: JsonObject, keys: string[], shared: unknown): JsonObject {
  let node = patch;
  let sharedNode = shared;
  for (const key of keys.slice(0, -1)) {
    sharedNode = isJsonObject(sharedNode) ? sharedNode[key] : undefined;
    if (node[key] === null) {
      node[key] = Object.fromEntries(
        Object.keys(isJsonObject(sharedNode) ? sharedNode : {}).map((k) => [k, null]),
      );
    } else if (!isJsonObject(node[key])) {
      node[key] = {};
    }
    node = node[key] as JsonObject;
  }
  return node;
}

function setPath(patch: JsonObject, keys: string[], value: unknown, shared: unknown): void {
  parentOf(patch, keys, shared)[keys[keys.length - 1]!] = value;
}

function deletePath(patch: JsonObject, keys: string[], shared: unknown): void {
  delete parentOf(patch, keys, shared)[keys[keys.length - 1]!];
  pruneEmpty(patch, keys.slice(0, -1));
}

// Drops every object along `keys` the delete left empty, deepest first.
function pruneEmpty(patch: JsonObject, keys: string[]): void {
  if (keys.length === 0) return;
  const [head, ...rest] = keys;
  const child = patch[head!];
  if (!isJsonObject(child)) return;
  pruneEmpty(child, rest);
  if (Object.keys(child).length === 0) delete patch[head!];
}

export function toDrafts(layers: KonteConfigLayers): Drafts {
  const overrides = Object.fromEntries(
    FIELD_KEYS.map((key) => [key, overridesField(layers.local, FIELD_PATHS[key])]),
  ) as Overrides;
  return {
    shared: toDraft(sharedConfig(layers)),
    local: toDraft(effectiveConfig(layers)),
    overrides,
  };
}

function blankRow(row: string | HeaderRow | RouteRow): boolean {
  if (typeof row === "string") return row.trim() === "";
  return Object.values(row).every((v) => v.trim() === "");
}

export function isBlank(value: Draft[FieldKey]): boolean {
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.every(blankRow);
  if (typeof value === "object") return value.fallback === "" && value.rows.every(blankRow);
  return false;
}

class DraftError extends Error {}

function integer(label: string, raw: string): number | undefined {
  const trimmed = raw.trim();
  if (trimmed === "") return undefined;
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed)) throw new DraftError(m.wholeNumber(label));
  return parsed;
}

function atLeast(label: string, raw: string, min: number): number | undefined {
  const value = integer(label, raw);
  if (value !== undefined && value < min) throw new DraftError(m.atLeast(label, min));
  return value;
}

function text(raw: string): string | undefined {
  const trimmed = raw.trim();
  return trimmed === "" ? undefined : trimmed;
}

function comfyUrl(raw: string): string | undefined {
  const url = text(raw);
  const issue = url === undefined ? null : comfyUrlIssue(url);
  if (issue) throw new DraftError(issue);
  return url;
}

// Mirrors the schema's own rule (comfyHeaderIssue), so a bad header is caught before the save.
function headers(rows: HeaderRow[]): Record<string, string> | undefined {
  const out: Record<string, string> = {};
  for (const row of rows) {
    const name = row.name.trim();
    const value = row.value.trim();
    if (name === "" && value === "") continue;
    if (name === "") throw new DraftError(m.headerNeedsName);
    // Case-insensitive: two spellings of one field name would be joined into one value.
    if (Object.keys(out).some((k) => k.toLowerCase() === name.toLowerCase())) {
      throw new DraftError(m.headerSetTwice(name));
    }
    const issue = comfyHeaderIssue(name, value);
    if (issue) throw new DraftError(issue);
    out[name] = value;
  }
  return Object.keys(out).length === 0 ? undefined : out;
}

function ggenUrl(raw: string): string | undefined {
  const url = text(raw);
  const issue = url === undefined ? null : ggenUrlIssue(url);
  if (issue) throw new DraftError(issue);
  return url;
}

function routes(draft: GGenRoutes): Record<string, GGenTarget> | undefined {
  const out: Record<string, GGenTarget> = {};
  if (draft.fallback !== "") out["*"] = draft.fallback;
  for (const row of draft.rows) {
    const model = row.model.trim();
    if (model === "" && row.target === "") continue;
    if (model === "") throw new DraftError(m.ggen.routeNeedsModel);
    if (row.target === "") throw new DraftError(m.ggen.routeNeedsTarget(model));
    if (Object.hasOwn(out, model)) throw new DraftError(m.ggen.routeSetTwice(model));
    out[model] = row.target;
  }
  return Object.keys(out).length === 0 ? undefined : out;
}

function gpus(rows: string[]): string | string[] | undefined {
  const ids = rows.map((g) => g.trim()).filter((g) => g !== "");
  if (ids.length === 0) return undefined;
  return ids.length === 1 ? ids[0] : ids;
}

function runpodName(raw: string): string | undefined {
  const name = text(raw);
  if (name !== undefined && !RUNPOD_NAME_PATTERN.test(name)) {
    throw new DraftError(m.ggen.runpod.nameInvalid);
  }
  return name;
}

// Mirrors the schema's own rule (allowedHostIssue), so a bad pattern is caught before the save.
function allowedHosts(raw: string): string[] | undefined {
  const patterns = raw
    .split(/[,\s]+/)
    .map((p) => p.trim())
    .filter((p) => p !== "");
  for (const pattern of patterns) {
    const issue = allowedHostIssue(pattern);
    if (issue) throw new DraftError(issue);
  }
  return patterns.length === 0 ? undefined : patterns;
}

/** A field's value as the config holds it; undefined for a blank one. */
function encode(key: FieldKey, draft: Draft): unknown {
  switch (key) {
    case "ggenRoutes":
      return routes(draft.ggenRoutes);
    case "ggenUrl":
      return ggenUrl(draft.ggenUrl);
    case "runpodGpus":
      return gpus(draft.runpodGpus);
    case "runpodName":
      return runpodName(draft.runpodName);
    case "runpodContainerDisk":
      return atLeast(m.ggen.runpod.containerDisk, draft.runpodContainerDisk, 1);
    case "runpodUnusedTimeout":
      return atLeast(
        m.ggen.runpod.unusedTimeout,
        draft.runpodUnusedTimeout,
        RUNPOD_MIN_UNUSED_TIMEOUT,
      );
    case "ggenDevice":
      return atLeast(m.ggen.local.device, draft.ggenDevice, 0);
    case "ggenBackend":
    case "ggenModelDir":
      return text(draft[key]);
    case "comfyUrl":
      return comfyUrl(draft.comfyUrl);
    case "comfyHeaders":
      return headers(draft.comfyHeaders);
    case "unreachableTimeoutMinutes":
      return integer(m.comfy.unreachableTimeout, draft.unreachableTimeoutMinutes);
    case "ffmpegPath":
    case "ffprobePath":
    case "previewHost":
      return text(draft[key]);
    case "previewAllowedHosts":
      return allowedHosts(draft.previewAllowedHosts);
    default:
      return draft[key];
  }
}

function sameValue(a: Draft[FieldKey], b: Draft[FieldKey]): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** The fields a save writes: those the draft changed, so an untouched one stays as the file has it. */
export function changedFields(drafts: Drafts, saved: Drafts, layer: ConfigLayer): FieldKey[] {
  return FIELD_KEYS.filter((key) =>
    layer === "shared"
      ? !sameValue(drafts.shared[key], saved.shared[key])
      : drafts.overrides[key] !== saved.overrides[key] ||
        (drafts.overrides[key] && !sameValue(drafts.local[key], saved.local[key])),
  );
}

// What this page has no field for — comfy.adapters, ggen, the Comfy API deployments — is kept as it is.
export function sharedPatch(drafts: Drafts, layers: KonteConfigLayers): KonteConfigPatch {
  const patch = structuredClone(layers.shared) as JsonObject;
  for (const key of changedFields(drafts, toDrafts(layers), "shared")) {
    const value = encode(key, drafts.shared);
    if (value === undefined) deletePath(patch, FIELD_PATHS[key], {});
    else setPath(patch, FIELD_PATHS[key], value, {});
  }
  return patch as KonteConfigPatch;
}

// Edited on this machine, these replace the shared record as a whole, so a key the rows drop is unset.
const WHOLE_RECORDS = new Set<FieldKey>(["comfyHeaders", "ggenRoutes"]);

// A field no longer overridden is left to the shared layer; an overridden blank one unsets it.
export function localPatch(drafts: Drafts, layers: KonteConfigLayers): KonteConfigPatch {
  const patch = structuredClone(layers.local ?? {}) as JsonObject;
  const shared = sharedConfig(layers);
  const changed = changedFields(drafts, toDrafts(layers), "local");
  for (const key of changed) {
    if (!drafts.overrides[key]) {
      deletePath(patch, FIELD_PATHS[key], shared);
      continue;
    }
    let value = encode(key, drafts.local) ?? null;
    if (WHOLE_RECORDS.has(key) && value !== null) {
      const sharedRecord = valueAt(shared, FIELD_PATHS[key]);
      const keys = Object.keys(isJsonObject(sharedRecord) ? sharedRecord : {});
      value = { ...Object.fromEntries(keys.map((k) => [k, null])), ...(value as object) };
    }
    setPath(patch, FIELD_PATHS[key], value, shared);
  }
  // Nulling each field would leave the shared block an empty `runpod: {}`, which has no `gpu`.
  if (
    changed.some((key) => RUNPOD_FIELDS.includes(key)) &&
    !runpodSet(drafts.local) &&
    valueAt(shared, ["ggen", "runpod"]) !== undefined
  ) {
    setPath(patch, ["ggen", "runpod"], null, shared);
  }
  return patch as KonteConfigPatch;
}

/** Whether a layer holds edits its file does not. */
export function isDirty(drafts: Drafts, saved: Drafts, layer: ConfigLayer): boolean {
  return changedFields(drafts, saved, layer).length > 0;
}

const RUNPOD_FIELDS: FieldKey[] = [
  "runpodGpus",
  "runpodName",
  "runpodContainerDisk",
  "runpodUnusedTimeout",
];

function runpodSet(draft: Draft): boolean {
  return RUNPOD_FIELDS.some((key) => !isBlank(draft[key]));
}

/** What the schema would refuse across the ggen fields, before a save sends them. */
export function ggenIssues(draft: Draft): string[] {
  const issues: string[] = [];
  const used = new Set([draft.ggenRoutes.fallback, ...draft.ggenRoutes.rows.map((r) => r.target)]);
  if (used.has("url") && isBlank(draft.ggenUrl)) issues.push(m.ggen.needsUrl);
  if (used.has("runpod") && isBlank(draft.runpodGpus)) issues.push(m.ggen.needsRunpod);
  else if (runpodSet(draft) && isBlank(draft.runpodGpus)) issues.push(m.ggen.runpod.needsGpu);
  return issues;
}
