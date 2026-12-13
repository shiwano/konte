import * as path from "node:path";
import { GGen, GGenError, type GGenOptions, type GGenProvision } from "@shiwano/ggen";
import { KonteError } from "../core/errors.js";
import { ggenCacheDir, toolCacheShared } from "../core/tool-cache.js";
import type { GGenConfig } from "../core/types/config.js";

export const GGEN_API_KEY_ENV = "GGEN_API_KEY";
export const RUNPOD_API_KEY_ENV = "RUNPOD_API_KEY";

function openOptions(config: GGenConfig | undefined): GGenOptions {
  const binaryDir = path.join(ggenCacheDir(), "bin");
  const pruneBinaries = !toolCacheShared();
  if (config?.runpod !== undefined) {
    return { runpod: config.runpod, binaryDir, pruneBinaries };
  }
  if (config?.url !== undefined) {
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

// One `ggen session` per configuration for the life of this process: every job of every video
// queues on it, and the model a job loaded stays loaded for the next.
const sessions = new Map<string, Promise<GGen>>();

export function ggenSession(
  config: GGenConfig | undefined,
  onLog?: (line: string) => void,
): Promise<GGen> {
  const options = openOptions(config);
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
    throw ggenFailure(error);
  });
  sessions.set(key, opening);
  return opening;
}

// A session whose process exited takes no further job; the next one opens another.
export function forgetGGenSession(config: GGenConfig | undefined): void {
  sessions.delete(JSON.stringify(openOptions(config)));
}

export function ggenFailure(error: unknown): unknown {
  if (!(error instanceof GGenError)) return error;
  const stderr = error.stderr?.trim();
  return new KonteError(
    "GGEN_ERROR",
    `ggen ${error.code}${error.field ? ` (${error.field})` : ""}: ${error.message}`,
    stderr ? stderr.split("\n").slice(-10) : [],
  );
}
