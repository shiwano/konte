import * as fs from "node:fs/promises";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type SpendItem,
  assertSpendAllowed,
  configuredVendorBackends,
  spendGateHooks,
  unconfiguredBackendAssets,
} from "../backend-policy.js";
import type { DeploymentReadiness } from "../../comfy-api/deployment.js";
import { defineComfyAsset } from "../../core/dsl/comfy-asset.js";
import { adapters, defineVideo, asset } from "../../core/dsl/index.js";
import { imageFile } from "../../core/dsl/adapters/index.js";
import { Composition } from "../../core/dsl/composition/composition.js";
import { shot, videoTimeline } from "../../core/__tests__/helpers/shot.js";
import { testDirection } from "../../core/__tests__/helpers/direction.js";
import type { ComfyAssetDefinition, KonteConfig, VideoDefinition } from "../../core/types/index.js";
import { makeWorkspace, type Workspace } from "../../core/__tests__/helpers/workspace.js";
import { ASSET_SITES } from "../../core/dsl/adapter.js";

function el(): React.ReactElement {
  return { type: Composition, props: { children: [] } } as unknown as React.ReactElement;
}

const imageComfy = defineComfyAsset({
  allowedIn: ASSET_SITES,
  workflow: "image.json",
  description: "test adapter",
  inputs: { prompt: { nodeId: "3", field: "text", type: "string" } },
  outputs: { result: { nodeId: "9", type: "image" } },
});

// A comfy shot asset plus the two timeline assets the policy exempts: a `file` (no backend) and a
// `local` (konte's own ffmpeg plumbing).
const video: VideoDefinition = defineVideo(
  testDirection({
    fps: 30,
    size: { megapixels: 0.589824, delivery: { width: 1024, height: 576 } },
  }),
  {
    timeline: () => {
      asset("bg", imageFile, { path: "assets/files/bg.png" });
      asset("canvas", adapters.jsxImage, { width: 1920, height: 1080 });
      return videoTimeline([
        shot("01", {
          duration: 5,
          build: () => {
            asset("motion", imageComfy, { prompt: "cat" });
            return el();
          },
        }),
      ]);
    },
  },
);

const withComfy: KonteConfig = { comfy: { comfyui: { url: "http://127.0.0.1:8188" } } };
const withoutComfy: KonteConfig = {};

describe("unconfiguredBackendAssets", () => {
  it("reports an asset whose vendor this workspace has not configured", () => {
    expect(unconfiguredBackendAssets(video, "video", withoutComfy)).toEqual([
      { address: "video:shot.01.motion", kind: "comfy" },
    ]);
  });

  it("reports nothing once that vendor is configured", () => {
    expect(unconfiguredBackendAssets(video, "video", withComfy)).toEqual([]);
  });

  it("never reports `file` or `local` assets — no vendor policy speaks about them", () => {
    // Nothing is configured; only the comfy asset is flagged.
    expect(unconfiguredBackendAssets(video, "video", withoutComfy)).toEqual([
      { address: "video:shot.01.motion", kind: "comfy" },
    ]);
  });
});

describe("unconfiguredBackendAssets on a layout read by depth", () => {
  const layouts: VideoDefinition = defineVideo(
    testDirection({
      fps: 30,
      size: { megapixels: 0.589824, delivery: { width: 1024, height: 576 } },
    }),
    {
      timeline: () => {
        const picture = asset("room", imageFile, { path: "assets/files/room.png" });
        asset("moved", adapters.imageLayout, {
          picture,
          camera: { about: [10, 10], yaw: 30, distance: 2 },
          set: { measure: { from: [10, 400], to: [10, 300], metres: 0.8 } },
        });
        asset("cropped", adapters.imageLayout, { picture, camera: { crop: [0, 0, 1024, 576] } });
        return videoTimeline([]);
      },
    },
  );
  const toRunpod: KonteConfig = {
    ggen: { runpod: { gpu: "NVIDIA A40" }, adapters: { depth_anything3: "runpod" } },
  };

  it("reports the one that reads depth on a ggen route with no credential", () => {
    vi.stubEnv("RUNPOD_API_KEY", "");
    expect(unconfiguredBackendAssets(layouts, "video", toRunpod)).toEqual([
      { address: "video:timeline.moved", kind: "ggen" },
    ]);
    expect(unconfiguredBackendAssets(layouts, "video", withoutComfy)).toEqual([]);
  });
});

describe("configuredVendorBackends", () => {
  it("reads comfy from its server URL and fal from its credential, and always holds ggen", () => {
    vi.stubEnv("COMFY_API_KEY", "");
    vi.stubEnv("FAL_KEY", "");
    expect(configuredVendorBackends(withComfy)).toEqual(["comfy", "ggen"]);

    vi.stubEnv("FAL_KEY", "key");
    expect(configuredVendorBackends(withoutComfy)).toEqual(["fal", "ggen"]);
    expect(configuredVendorBackends(withComfy)).toEqual(["comfy", "fal", "ggen"]);

    vi.unstubAllEnvs();
  });

  it("holds ggen on Runpod only once RUNPOD_API_KEY is set", () => {
    vi.stubEnv("COMFY_API_KEY", "");
    vi.stubEnv("FAL_KEY", "");
    const onRunpod: KonteConfig = { ggen: { runpod: { gpu: "NVIDIA A40" } } };
    vi.stubEnv("RUNPOD_API_KEY", "");
    expect(configuredVendorBackends(onRunpod)).toEqual([]);
    vi.stubEnv("RUNPOD_API_KEY", "key");
    expect(configuredVendorBackends(onRunpod)).toEqual(["ggen"]);
    vi.unstubAllEnvs();
  });
});

describe("assertSpendAllowed", () => {
  let ws: Workspace;

  beforeEach(async () => {
    ws = await makeWorkspace();
    await fs.mkdir(path.join(ws.root, "adapters", "comfy"), { recursive: true });
    await fs.writeFile(path.join(ws.root, "adapters", "comfy", "image.json"), "{}");
    vi.stubEnv("COMFY_API_KEY", "");
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    await ws.cleanup();
  });

  it("refuses a ggen asset routed to runpod without RUNPOD_API_KEY, and none routed here", async () => {
    vi.stubEnv("RUNPOD_API_KEY", "");
    const ggenDef = (operation: string) =>
      ({
        kind: "ggen",
        operation,
        mediaType: "video",
        inputs: {},
        inputLabels: {},
        adapterSuppliedInputs: [],
      }) as unknown as SpendItem["def"];
    const config: KonteConfig = {
      ggen: { runpod: { gpu: "NVIDIA A40" }, adapters: { "*": "local", minimax_h3: "runpod" } },
    };
    await expect(
      assertSpendAllowed([{ label: "a", def: ggenDef("krea2/image.generate") }], config, ws.root),
    ).resolves.toBeDefined();
    await expect(
      assertSpendAllowed(
        [{ label: "b", def: ggenDef("minimax_h3:ref2va/video.generate") }],
        config,
        ws.root,
      ),
    ).rejects.toThrow("set RUNPOD_API_KEY for what ggen.adapters routes to runpod");
  });

  it("refuses a ggen spend while ggen.components names a key no built-in ggen adapter runs", async () => {
    const def = {
      kind: "ggen",
      operation: "krea2/image.generate",
      mediaType: "image",
      inputs: {},
      inputLabels: {},
      adapterSuppliedInputs: [],
    } as unknown as SpendItem["def"];
    const lora = { diffusionModel: { loras: [{ file: "style.safetensors" }] } };
    const spend = (components: Record<string, typeof lora>) =>
      assertSpendAllowed([{ label: "a", def }], { ggen: { components } }, ws.root);

    await expect(spend({ krea_2: lora })).rejects.toMatchObject({
      code: "GGEN_COMPONENTS_UNUSED",
      message: expect.stringMatching(/"krea_2", which no built-in ggen adapter runs; .*krea2/),
    });
    await expect(spend({ krea2: lora, minimax_h3: lora })).resolves.toBeDefined();
  });

  const comfyDef = (url = "https://example.com/flux.safetensors"): ComfyAssetDefinition => ({
    kind: "comfy",
    workflow: "image.json",
    inputs: {},
    models: [{ filename: "flux.safetensors", type: "diffusion_model", url }],
  });
  const onDeployment: KonteConfig = {
    comfy: {
      adapters: { "*": ["comfyapi:main"] },
      comfyapi: { deployments: { main: { comfyVersion: "v0.39.0" } } },
    },
  };
  const readiness = (value: DeploymentReadiness) =>
    vi.spyOn(spendGateHooks, "deploymentReadiness").mockResolvedValue(value);

  it("routes a comfy asset to comfyui when its url is set", async () => {
    const def = comfyDef();
    const routes = await assertSpendAllowed([{ label: "a", def }], withComfy, ws.root);
    expect(routes.targetOf(def)).toBe("comfyui");
    expect(routes.targetOf({ kind: "file", path: "x.png" })).toBeNull();
    expect(routes.routed).toEqual([{ label: "a", target: "comfyui" }]);
    expect(routes.deployments()).toEqual([]);
  });

  it("refuses a comfy asset no target can run, naming why for each", async () => {
    const err = await assertSpendAllowed([{ label: "a", def: comfyDef() }], {}, ws.root).catch(
      (e: unknown) => e,
    );
    expect(err).toMatchObject({
      code: "BACKEND_NOT_CONFIGURED",
      items: [
        "  a (comfy) — comfyui: comfy.comfyui.url is not set; comfyapi:cloud: COMFY_API_KEY is not set",
      ],
    });
  });

  it.each([
    [{ kind: "unbuilt" }, "its Build is missing or older than its adapters"],
    [
      {
        kind: "deploying",
        deployment: { id: "dep-1", status: "provisioning" },
        releaseId: "rel-1",
      },
      "deployment dep-1 is provisioning",
    ],
    [
      { kind: "undeployed", buildId: "b-1", releaseId: "rel-1" },
      "no ready deployment of release rel-1",
    ],
  ] as const)("refuses a deployment that cannot take jobs (%o)", async (value, reason) => {
    vi.stubEnv("COMFY_API_KEY", "key");
    readiness(value);
    await expect(
      assertSpendAllowed([{ label: "a", def: comfyDef() }], onDeployment, ws.root),
    ).rejects.toMatchObject({
      code: "COMFY_API_DEPLOYMENT_NOT_READY",
      items: [`  comfyapi:main — ${reason}`],
    });
  });

  it("routes to a deployment that is ready", async () => {
    vi.stubEnv("COMFY_API_KEY", "key");
    const spy = readiness({
      kind: "ready",
      deployment: { id: "dep-1", status: "ready" },
      endpointUrl: "https://dep-1",
    });
    const def = comfyDef();
    const routes = await assertSpendAllowed([{ label: "a", def }], onDeployment, ws.root);
    expect(routes.targetOf(def)).toBe("comfyapi:main");
    expect(routes.deployments()).toEqual(["main"]);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("refuses a deployment a model URL with a credential would land on", async () => {
    vi.stubEnv("COMFY_API_KEY", "key");
    await expect(
      assertSpendAllowed(
        [{ label: "a", def: comfyDef("https://hf.co/flux?token=${HF_TOKEN}") }],
        onDeployment,
        ws.root,
      ),
    ).rejects.toMatchObject({ code: "COMFY_API_AUTHENTICATED_MODEL" });
  });
});
