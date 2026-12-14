import { readFileSync } from "node:fs";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { writeFileAtomic } from "./atomic-write.js";
import { KonteError, errorMessage } from "./errors.js";
import { applyMergePatch, isJsonObject } from "./merge-patch.js";
import { LOCAL_CONFIG_FILE, WORKSPACE_MARKER } from "./roots.js";
import type { KonteConfig, KonteConfigPatch } from "./types/config.js";
import { KonteConfigSchema } from "./types/config.js";

/** `shared` is konte.config.json; `local`, konte.config.local.json, is merged onto it. */
export type ConfigLayer = "shared" | "local";

export interface KonteConfigLayers {
  shared: KonteConfigPatch;
  /** Null when the file does not exist. */
  local: KonteConfigPatch | null;
}

const DEFAULT_CONFIG: KonteConfig = {
  comfy: {},
};

const LAYER_FILES: Record<ConfigLayer, string> = {
  shared: WORKSPACE_MARKER,
  local: LOCAL_CONFIG_FILE,
};

function layerPath(workspaceRoot: string, layer: ConfigLayer): string {
  return path.join(workspaceRoot, LAYER_FILES[layer]);
}

export async function loadKonteConfig(workspaceRoot: string): Promise<KonteConfig> {
  return resolveConfig(workspaceRoot, await loadLayers(workspaceRoot));
}

/** `loadKonteConfig` for a caller that cannot await. */
export function loadKonteConfigSync(workspaceRoot: string): KonteConfig {
  const read = (layer: ConfigLayer) => {
    const file = layerPath(workspaceRoot, layer);
    return parseLayer(
      readOrNull(file, () => readFileSync(file, "utf-8")),
      file,
    );
  };
  return resolveConfig(workspaceRoot, {
    shared: read("shared") ?? DEFAULT_CONFIG,
    local: read("local"),
  });
}

/** Both files as written, once their merge validates. */
export async function loadKonteConfigLayers(workspaceRoot: string): Promise<KonteConfigLayers> {
  const layers = await loadLayers(workspaceRoot);
  resolveConfig(workspaceRoot, layers);
  return layers;
}

// A save validates against the other layer as read, so two saves of one workspace run one at a time.
const saveQueues = new Map<string, Promise<void>>();

/** Writes one layer once its merge with the other validates; an empty local layer removes the file. */
export function saveKonteConfigLayer(
  workspaceRoot: string,
  layer: ConfigLayer,
  patch: KonteConfigPatch,
): Promise<KonteConfigLayers> {
  const key = path.resolve(workspaceRoot);
  const run = (saveQueues.get(key) ?? Promise.resolve()).then(() =>
    writeLayer(workspaceRoot, layer, patch),
  );
  saveQueues.set(
    key,
    run.then(
      () => {},
      () => {},
    ),
  );
  return run;
}

async function writeLayer(
  workspaceRoot: string,
  layer: ConfigLayer,
  patch: KonteConfigPatch,
): Promise<KonteConfigLayers> {
  const layers = { ...(await loadLayers(workspaceRoot)), [layer]: patch };
  resolveConfig(workspaceRoot, layers);
  const file = layerPath(workspaceRoot, layer);
  if (layer === "local" && Object.keys(patch).length === 0) {
    await fs.rm(file, { force: true });
    return { ...layers, local: null };
  }
  await writeFileAtomic(file, `${JSON.stringify(patch, null, 2)}\n`);
  return layers;
}

async function loadLayers(workspaceRoot: string): Promise<KonteConfigLayers> {
  const read = async (layer: ConfigLayer) => {
    const file = layerPath(workspaceRoot, layer);
    return parseLayer(await readOrNullAsync(file), file);
  };
  return { shared: (await read("shared")) ?? DEFAULT_CONFIG, local: await read("local") };
}

// Only a missing file counts as absent; any other read error is real.
function readOrNull(file: string, read: () => string): string | null {
  try {
    return read();
  } catch (err) {
    return absent(err, file);
  }
}

async function readOrNullAsync(file: string): Promise<string | null> {
  try {
    return await fs.readFile(file, "utf-8");
  } catch (err) {
    return absent(err, file);
  }
}

function absent(err: unknown, file: string): null {
  if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
  throw new KonteError("CONFIG_UNREADABLE", `Cannot read "${file}": ${errorMessage(err)}`);
}

// The file exists, so a typo must not silently revert config to defaults — surface it instead.
function parseLayer(raw: string | null, file: string): KonteConfigPatch | null {
  if (raw === null) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new KonteError("VALIDATION_FAILED", `Invalid JSON in config file "${file}"`);
  }
  if (!isJsonObject(json)) {
    throw new KonteError("VALIDATION_FAILED", `Config file "${file}" must hold a JSON object`);
  }
  return json as KonteConfigPatch;
}

function resolveConfig(workspaceRoot: string, layers: KonteConfigLayers): KonteConfig {
  const merged = applyMergePatch(applyMergePatch({}, layers.shared), layers.local ?? {});
  const result = KonteConfigSchema.safeParse(merged);
  if (!result.success) {
    const files: ConfigLayer[] = layers.local === null ? ["shared"] : ["shared", "local"];
    const named = files.map((l) => `"${layerPath(workspaceRoot, l)}"`).join(" + ");
    throw new KonteError(
      "VALIDATION_FAILED",
      `Config validation failed for ${named}: ${result.error.message}`,
    );
  }
  return result.data;
}
