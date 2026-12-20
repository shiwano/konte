import * as path from "node:path";
import { GGen, GGenError, type GGenOptions, type GGenProvision } from "@shiwano/ggen";
import { loadKonteConfig } from "../core/config.js";
import { sha256Hex } from "../core/content-hash.js";
import { KonteError } from "../core/errors.js";
import { ggenCacheDir, toolCacheShared } from "../core/tool-cache.js";
import type { GGenConfig, GGenTarget } from "../core/types/config.js";

export const GGEN_API_KEY_ENV = "GGEN_API_KEY";
export const RUNPOD_API_KEY_ENV = "RUNPOD_API_KEY";

export const REMOTE_GGEN_HINT =
  'route it to "runpod" or "url" in ggen.adapters of konte.config.json (config-guide)';

export function ggenBinaryOptions(): { binaryDir: string; pruneBinaries: boolean } {
  return { binaryDir: path.join(ggenCacheDir(), "bin"), pruneBinaries: !toolCacheShared() };
}

// A relative `modelDir` is the workspace's, and an unnamed Runpod Pod is too, so every session
// of this workspace reuses one Pod.
export async function workspaceGGenConfig(workspaceRoot: string): Promise<GGenConfig | undefined> {
  const config = (await loadKonteConfig(workspaceRoot)).ggen;
  if (config === undefined) return undefined;
  const { runpod, modelDir } = config;
  return {
    ...config,
    ...(runpod !== undefined && runpod.name === undefined
      ? {
          runpod: {
            ...runpod,
            name: `konte-${sha256Hex(path.resolve(workspaceRoot)).slice(0, 12)}`,
          },
        }
      : {}),
    ...(modelDir !== undefined ? { modelDir: path.resolve(workspaceRoot, modelDir) } : {}),
  };
}

function openOptions(config: GGenConfig | undefined, target: GGenTarget): GGenOptions {
  const { binaryDir, pruneBinaries } = ggenBinaryOptions();
  if (target === "runpod" && config?.runpod !== undefined) {
    return { runpod: config.runpod, binaryDir, pruneBinaries };
  }
  if (target === "url" && config?.url !== undefined) {
    return {
      url: config.url,
      apiKey: process.env[GGEN_API_KEY_ENV] || undefined,
      binaryDir,
      pruneBinaries,
    };
  }
  return {
    modelDir: config?.modelDir ?? path.join(ggenCacheDir(), "models"),
    backend: config?.backend,
    device: config?.device,
    binaryDir,
    pruneBinaries,
  };
}

// One `ggen session` per target for the life of this process: every job of every video routed
// there queues on it, and the model a job loaded stays loaded for the next.
const sessions = new Map<string, Promise<GGen>>();

export function ggenSession(
  config: GGenConfig | undefined,
  target: GGenTarget,
  onLog?: (line: string) => void,
): Promise<GGen> {
  const options = openOptions(config, target);
  const key = JSON.stringify(options);
  const open = sessions.get(key);
  if (open) return open;
  let announced = false;
  const onDownload = (): void => {
    if (announced) return;
    announced = true;
    onLog?.("Downloading the ggen binary");
  };
  let provisioned: string | undefined;
  const onProvision = ({ name, status }: GGenProvision): void => {
    if (status === provisioned) return;
    provisioned = status;
    onLog?.(`Runpod Pod ggen-${name}: ${status}`);
  };
  const opening = GGen.open(
    options.runpod !== undefined
      ? { ...options, onDownload, onProvision }
      : { ...options, onDownload },
  ).catch((error: unknown) => {
    sessions.delete(key);
    throw ggenFailure(error, target);
  });
  sessions.set(key, opening);
  return opening;
}

// A session whose process exited takes no further job; the next one opens another.
export function forgetGGenSession(config: GGenConfig | undefined, target: GGenTarget): void {
  sessions.delete(JSON.stringify(openOptions(config, target)));
}

const MEMORY_ADVICE: Record<GGenTarget, string> = {
  local: `run it on a GPU with more memory: ${REMOTE_GGEN_HINT}`,
  runpod: "name a GPU with more memory in ggen.runpod.gpu (config-guide)",
  url: "the ggen serve at ggen.url needs a GPU with more memory (config-guide)",
};

const RELAY_VSR_TOO_LARGE_ADVICE =
  "upscale with adapters.ggenSeedvr2Upscale, resolution: Math.min(width, height), " +
  "in export.delivery.upscale (konte/guides/relay-vsr.md)";

function relayVsrTooLarge(error: GGenError, kind: string | undefined): boolean {
  return (
    kind?.startsWith("relay_vsr/") === true &&
    error.code === "INPUT_INVALID" &&
    (error.field === "inputs.videos[0].frames" || error.field === "params.windowSize")
  );
}

export function ggenFailure(error: unknown, target?: GGenTarget, kind?: string): unknown {
  if (!(error instanceof GGenError)) return error;
  const stderr = error.stderr?.trim();
  const advice =
    error.code === "OUT_OF_MEMORY" && target !== undefined
      ? ` — ${MEMORY_ADVICE[target]}`
      : relayVsrTooLarge(error, kind)
        ? ` — ${RELAY_VSR_TOO_LARGE_ADVICE}`
        : "";
  return new KonteError(
    "GGEN_ERROR",
    `ggen ${error.code}${error.field ? ` (${error.field})` : ""}: ${error.message}${advice}`,
    stderr ? stderr.split("\n").slice(-10) : [],
  );
}
