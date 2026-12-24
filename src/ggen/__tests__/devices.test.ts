import type { GGenDevice } from "@shiwano/ggen";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GGenTarget } from "../../core/types/config.js";
import { ggenHost, ggenLocalAdvice, runningDevice } from "../devices.js";

const GB = 2 ** 30;
const cpu: GGenDevice = { backend: "cpu", index: 0, name: "CPU", memoryTotal: 64 * GB };
const vulkan: GGenDevice = { backend: "vulkan", index: 0, name: "RTX 4090", memoryTotal: 24 * GB };
// A 24 GB card reports a little under 24 GiB.
const cuda0: GGenDevice = { backend: "cuda", index: 0, name: "RTX 4090", memoryTotal: 23.65 * GB };
const cuda16: GGenDevice = { backend: "cuda", index: 0, name: "RTX 5080", memoryTotal: 15.9 * GB };
const cuda1: GGenDevice = { backend: "cuda", index: 1, name: "RTX 4060", memoryTotal: 8 * GB };

const video = { operation: "minimax_h3:ref2va/video.generate", mediaType: "video" };
const image = { operation: "krea2/image.generate", mediaType: "image" };
const LINUX = "linux-x64";

async function onMac<T>(run: () => Promise<T>): Promise<T> {
  ggenHost.platform = "darwin-arm64";
  try {
    return await run();
  } finally {
    ggenHost.platform = LINUX;
  }
}

const host = { ...ggenHost };
beforeEach(() => {
  ggenHost.platform = LINUX;
});
afterEach(() => {
  Object.assign(ggenHost, host);
});

describe("runningDevice", () => {
  it("takes the first of cuda, rocm, vulkan and cpu, at ggen.device", () => {
    const devices = [cpu, vulkan, cuda0, cuda1];
    expect(runningDevice(devices, undefined)).toBe(cuda0);
    expect(runningDevice(devices, { device: 1 })).toBe(cuda1);
    expect(runningDevice(devices, { backend: "vulkan" })).toBe(vulkan);
    expect(runningDevice([cpu], undefined)).toBe(cpu);
    expect(runningDevice(devices, { device: 2 })).toBeUndefined();
  });

  it("takes Metal on macOS arm64", () => {
    const metal: GGenDevice = { backend: "metal", index: 0, name: "M3", memoryTotal: 36 * GB };
    expect(runningDevice([cpu, metal], undefined, "darwin-arm64")).toBe(metal);
  });
});

describe("ggenLocalAdvice", () => {
  it("passes a 16 GB card", async () => {
    ggenHost.list = async () => [cpu, cuda16];
    expect(await ggenLocalAdvice(undefined, [video, image])).toBeNull();
  });

  it("names a smaller card and the video models running on it by default", async () => {
    ggenHost.list = async () => [cpu, cuda0, cuda1];
    expect(await ggenLocalAdvice({ device: 1 }, [video, image])).toBe(
      "ggen runs minimax_h3 on this machine's RTX 4060 (8 GB), short of the 16 GB video " +
        'generation needs — route it to "runpod" or "url" in ggen.adapters of konte.config.json ' +
        "(config-guide)",
    );
  });

  it("names a machine with no GPU", async () => {
    ggenHost.list = async () => [cpu];
    expect(await ggenLocalAdvice(undefined, [video])).toContain(
      "ggen runs minimax_h3 on this machine, which has no GPU, video generation needs a GPU with 16 GB",
    );
  });

  it("names a Mac without asking ggen", async () => {
    ggenHost.list = () => Promise.reject(new Error("must not be asked"));
    expect(await onMac(() => ggenLocalAdvice(undefined, [video]))).toMatch(
      /^ggen runs minimax_h3 on this Mac \(.+\), far slower than a CUDA GPU at video generation/,
    );
  });

  it("leaves a model ggen.adapters routes, to local or away", async () => {
    ggenHost.list = async () => [cpu];
    const routes: Record<string, GGenTarget>[] = [
      { minimax_h3: "local" },
      { "*": "local" },
      { minimax_h3: "runpod" },
    ];
    for (const adapters of routes) {
      const config = { adapters, runpod: { gpu: "NVIDIA A40" } };
      expect(await ggenLocalAdvice(config, [video, image])).toBeNull();
      expect(await onMac(() => ggenLocalAdvice(config, [video]))).toBeNull();
    }
    expect(await ggenLocalAdvice({ runpod: { gpu: "NVIDIA A40" } }, [video])).toBeNull();
  });

  it("names the devices there are when ggen.backend / ggen.device name none of them", async () => {
    ggenHost.list = async () => [cpu, cuda0];
    expect(await ggenLocalAdvice({ device: 1 }, [image])).toBe(
      "ggen.backend / ggen.device name cuda 1, which this machine does not have — name one of: " +
        "cpu 0 (CPU), cuda 0 (RTX 4090)",
    );
    ggenHost.list = async () => [cpu];
    expect(await ggenLocalAdvice({ backend: "cuda" }, [image])).toContain("name cuda 0");
  });

  it("says nothing of devices it could not list", async () => {
    ggenHost.list = () => Promise.reject(new Error("offline"));
    expect(await ggenLocalAdvice(undefined, [video])).toBeNull();
  });
});
