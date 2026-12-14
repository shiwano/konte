import { statSync } from "node:fs";
import * as path from "node:path";
import { loadKonteConfigSync } from "./config.js";
import { LOCAL_CONFIG_FILE, WORKSPACE_MARKER } from "./roots.js";
import type { GGenConfig } from "./types/config.js";
import { workspaceRootOrNull } from "./workspace-context.js";

export type GGenComponentOverrides = NonNullable<GGenConfig["components"]>;
export type GGenModelComponents = GGenComponentOverrides[string];
type Slot = GGenModelComponents[string];

/** The model `ggen.adapters` and `ggen.components` key an operation by: `minimax_h3` of `minimax_h3:ref2va/video.generate`. */
export function ggenModelOf(operation: string): string {
  return operation.split(/[:/]/)[0]!;
}

// The stat of each config file, or null for one that does not exist.
type FileKey = [ino: number, size: number, mtimeMs: number, ctimeMs: number] | null;
let cache: { key: string; value: GGenComponentOverrides } | null = null;

function fileKey(file: string): FileKey {
  try {
    const stat = statSync(file);
    return [stat.ino, stat.size, stat.mtimeMs, stat.ctimeMs];
  } catch {
    return null;
  }
}

/** The workspace's `ggen.components`; empty when no workspace is entered or it has no config. */
export function ggenComponentOverrides(): GGenComponentOverrides {
  const root = workspaceRootOrNull();
  if (root === null) return {};
  const shared = fileKey(path.join(root, WORKSPACE_MARKER));
  if (shared === null) return {};
  const key = JSON.stringify([root, shared, fileKey(path.join(root, LOCAL_CONFIG_FILE))]);
  if (cache?.key === key) return cache.value;
  const value = loadKonteConfigSync(root).ggen?.components ?? {};
  cache = { key, value };
  return value;
}

/** The keys of `overrides` no operation of `operations` takes, with what to write instead. */
export function unusedGGenComponents(
  overrides: GGenComponentOverrides,
  operations: Iterable<string>,
): { keys: string[]; message: string } | null {
  const taken = new Set<string>();
  for (const operation of operations) {
    taken.add(operation.split("/")[0]!);
    taken.add(ggenModelOf(operation));
  }
  const keys = Object.keys(overrides).filter((key) => !taken.has(key));
  if (keys.length === 0) return null;
  return {
    keys,
    message:
      `ggen.components names ${keys.map((k) => `"${k}"`).join(", ")}, which no built-in ggen adapter runs; ` +
      `rename it to the one the user meant: ${[...taken].sort().join(", ")}`,
  };
}

/**
 * The key of `overrides` that applies to `operation` and what it holds: the operation's own variant
 * (`qwen3_tts:voicedesign`) when named, else its model (`qwen3_tts`).
 */
export function ggenComponentsFor(
  overrides: GGenComponentOverrides,
  operation: string,
): { key: string; components: GGenModelComponents } | undefined {
  const variant = operation.split("/")[0]!;
  for (const key of [variant, ggenModelOf(operation)]) {
    const components = overrides[key];
    if (components !== undefined) return { key, components };
  }
  return undefined;
}

/**
 * `override` laid over `base`, slot by slot: the override's `file`, `url` and `sha256` replace the
 * base's whole when it names any; its `loras` follow the base's.
 */
export function mergeGGenComponents(
  base: Record<string, unknown> | undefined,
  override: GGenModelComponents | undefined,
): Record<string, unknown> | undefined {
  if (override === undefined || Object.keys(override).length === 0) return base;
  const merged: Record<string, unknown> = { ...base };
  for (const [slot, over] of Object.entries(override)) {
    merged[slot] = mergeSlot(base?.[slot] as Slot | undefined, over);
  }
  return merged;
}

function mergeSlot(base: Slot | undefined, over: Slot): Slot {
  const { loras: baseLoras, ...baseRest } = base ?? {};
  const { loras: overLoras, ...overRest } = over;
  const namesWeight =
    overRest.file !== undefined || overRest.url !== undefined || overRest.sha256 !== undefined;
  const loras = [...(baseLoras ?? []), ...(overLoras ?? [])];
  return {
    ...(namesWeight ? overRest : baseRest),
    ...(loras.length > 0 ? { loras } : {}),
  };
}
