import type { ConfigLayer, KonteConfigLayers } from "../../core/config.js";
import { applyMergePatch, isJsonObject, type JsonObject } from "../../core/merge-patch.js";
import {
  allowedHostIssue,
  comfyHeaderIssue,
  comfyUrlIssue,
  type KonteConfig,
  type KonteConfigPatch,
} from "../../core/types/config.js";
import { t } from "../shared/locale.js";

const m = t.settings.config;

// Rows, not a record: a header being renamed passes through states with a duplicate or empty
// name, which a record would silently collapse mid-keystroke.
export type HeaderRow = { name: string; value: string };

export interface Draft {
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

const FIELD_PATHS: Record<FieldKey, string[]> = {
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

function toDraft(config: KonteConfig): Draft {
  const comfyui: Record<string, unknown> = isJsonObject(config.comfy?.comfyui)
    ? config.comfy.comfyui
    : {};
  const local: Record<string, unknown> = isJsonObject(config.local) ? config.local : {};
  const preview: Record<string, unknown> = isJsonObject(config.preview) ? config.preview : {};
  const headers = isJsonObject(comfyui.headers) ? comfyui.headers : {};
  const hosts = Array.isArray(preview.allowedHosts) ? preview.allowedHosts : [];
  return {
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

export function isBlank(value: Draft[FieldKey]): boolean {
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value))
    return value.every((row) => row.name.trim() === "" && row.value.trim() === "");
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

// A field no longer overridden is left to the shared layer; an overridden blank one unsets it. The
// headers replace the shared ones as a whole, so a shared header the rows drop is unset.
export function localPatch(drafts: Drafts, layers: KonteConfigLayers): KonteConfigPatch {
  const patch = structuredClone(layers.local ?? {}) as JsonObject;
  const shared = sharedConfig(layers);
  for (const key of changedFields(drafts, toDrafts(layers), "local")) {
    if (!drafts.overrides[key]) {
      deletePath(patch, FIELD_PATHS[key], shared);
      continue;
    }
    let value = encode(key, drafts.local) ?? null;
    if (key === "comfyHeaders" && value !== null) {
      const sharedHeaders = shared.comfy?.comfyui?.headers ?? {};
      value = { ...Object.fromEntries(Object.keys(sharedHeaders).map((k) => [k, null])), ...value };
    }
    setPath(patch, FIELD_PATHS[key], value, shared);
  }
  return patch as KonteConfigPatch;
}

/** Whether a layer holds edits its file does not. */
export function isDirty(drafts: Drafts, saved: Drafts, layer: ConfigLayer): boolean {
  return changedFields(drafts, saved, layer).length > 0;
}
