import * as os from "node:os";
import { GGen, type GGenDevice } from "@shiwano/ggen";
import type { GGenConfig } from "../core/types/config.js";
import { ggenModelOf, ggenRoute } from "./routing.js";
import { REMOTE_GGEN_HINT, ggenBinaryOptions } from "./session.js";

/** The VRAM ggen's video model wants at its default weights, in GB. */
const VIDEO_VRAM_GB = 16;

const AUTO_ORDER = ["cuda", "rocm", "vulkan", "cpu"] as const;

/** This machine as ggen sees it: its platform, and the devices of the backends it can run. */
export const ggenHost: { platform: string; list: () => Promise<GGenDevice[]> } = {
  platform: `${process.platform}-${process.arch}`,
  list: () => GGen.devices(ggenBinaryOptions()),
};

export interface GGenOperation {
  operation: string;
  mediaType: string;
}

export type LocalDevice =
  | { kind: "unknown" }
  // `ggen.backend` / `ggen.device` name a device this machine does not have.
  | { kind: "misnamed"; backend: string; index: number; devices: GGenDevice[] }
  | { kind: "found"; device: GGenDevice | undefined; gb: number; devices: GGenDevice[] };

function chosenBackend(
  devices: readonly GGenDevice[],
  config: GGenConfig | undefined,
  platform: string,
): string | undefined {
  if (config?.backend !== undefined && config.backend !== "auto") return config.backend;
  if (platform === "darwin-arm64") return "metal";
  return AUTO_ORDER.find((b) => devices.some((d) => d.backend === b));
}

/** The device a local ggen session runs on, chosen as ggen chooses it. */
export function runningDevice(
  devices: readonly GGenDevice[],
  config: GGenConfig | undefined,
  platform: string = ggenHost.platform,
): GGenDevice | undefined {
  const backend = chosenBackend(devices, config, platform);
  const index = config?.device ?? 0;
  return devices.find((d) => d.backend === backend && d.index === index);
}

// GiB, rounded: a 24 GB card reports a little under 24 GiB.
function gigabytes(bytes: number): number {
  return Math.round(bytes / 2 ** 30);
}

export async function localDevice(config: GGenConfig | undefined): Promise<LocalDevice> {
  let devices: GGenDevice[];
  try {
    devices = await ggenHost.list();
  } catch {
    return { kind: "unknown" };
  }
  const device = runningDevice(devices, config);
  const named =
    (config?.backend !== undefined && config.backend !== "auto") || config?.device !== undefined;
  if (device === undefined && (named || devices.some((d) => d.backend !== "cpu"))) {
    const backend = chosenBackend(devices, config, ggenHost.platform) ?? "auto";
    return { kind: "misnamed", backend, index: config?.device ?? 0, devices };
  }
  const gpu = device !== undefined && device.backend !== "cpu" ? device : undefined;
  return {
    kind: "found",
    device: gpu,
    gb: gpu === undefined ? 0 : gigabytes(gpu.memoryTotal),
    devices,
  };
}

function listDevices(devices: readonly GGenDevice[]): string {
  return devices.map((d) => `${d.backend} ${d.index} (${d.name})`).join(", ");
}

export function describeLocalDevice(found: LocalDevice & { kind: "found" }): string {
  return found.device === undefined
    ? "this machine, which has no GPU"
    : `this machine's ${found.device.name} (${found.gb} GB)`;
}

/** The GPUs `ggen.backend` / `ggen.device` can pick among, or null when there is no choice. */
export function localGpuChoices(found: LocalDevice & { kind: "found" }): string | null {
  const gpus = found.devices.filter((d) => d.backend !== "cpu");
  return gpus.length > 1 ? `ggen.backend / ggen.device can name: ${listDevices(gpus)}` : null;
}

function misnamedLine(found: LocalDevice & { kind: "misnamed" }): string {
  return (
    `ggen.backend / ggen.device name ${found.backend} ${found.index}, which this machine does ` +
    `not have — name one of: ${listDevices(found.devices)}`
  );
}

/**
 * The line an agent acts on when a video model runs here only by default, on a machine that cannot
 * generate video, or when `ggen.backend` / `ggen.device` name no device; null otherwise. A model
 * `ggen.adapters` routes to `local` is not questioned.
 */
export async function ggenLocalAdvice(
  config: GGenConfig | undefined,
  operations: readonly GGenOperation[],
): Promise<string | null> {
  const local = operations.filter((o) => ggenRoute(config, o.operation).target === "local");
  if (local.length === 0) return null;
  const unrouted = [
    ...new Set(
      local
        .filter((o) => o.mediaType === "video" && !ggenRoute(config, o.operation).explicit)
        .map((o) => ggenModelOf(o.operation)),
    ),
  ];
  const models = unrouted.join(", ");
  if (ggenHost.platform === "darwin-arm64") {
    if (unrouted.length === 0) return null;
    return (
      `ggen runs ${models} on this Mac (${os.cpus()[0]?.model ?? "Apple silicon"}), far slower ` +
      `than a CUDA GPU at video generation — ${REMOTE_GGEN_HINT}`
    );
  }
  const found = await localDevice(config);
  if (found.kind === "misnamed") return misnamedLine(found);
  if (found.kind === "unknown" || unrouted.length === 0 || found.gb >= VIDEO_VRAM_GB) return null;
  const short =
    found.device === undefined
      ? `video generation needs a GPU with ${VIDEO_VRAM_GB} GB`
      : `short of the ${VIDEO_VRAM_GB} GB video generation needs`;
  return `ggen runs ${models} on ${describeLocalDevice(found)}, ${short} — ${REMOTE_GGEN_HINT}`;
}
