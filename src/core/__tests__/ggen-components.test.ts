import * as fs from "node:fs/promises";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ASSET_SITES } from "../dsl/adapter.js";
import { defineGGenAsset, markBuiltInGGenAdapters } from "../dsl/ggen-asset.js";
import {
  ggenComponentsFor,
  mergeGGenComponents,
  unusedGGenComponents,
} from "../ggen-components.js";
import { KonteConfigSchema } from "../types/config.js";
import { setWorkspaceRoot } from "../workspace-context.js";
import { makeWorkspace, type Workspace } from "./helpers/workspace.js";

const BASE_SHA = "a".repeat(64);
const STYLE = { file: "style.safetensors", url: "https://example.com/style.safetensors" };

const still = defineGGenAsset({
  operation: "krea2/image.generate",
  description: "still",
  allowedIn: ASSET_SITES,
  inputs: { prompt: { field: "inputs.prompt", type: "prompt", required: true } },
});

const turbo = defineGGenAsset({
  operation: "minimax_h3:ref2va/video.generate",
  description: "clip",
  allowedIn: ASSET_SITES,
  inputs: { prompt: { field: "inputs.prompt", type: "prompt", required: true } },
  components: () => ({ diffusionModel: { loras: [{ file: "turbo.safetensors" }] } }),
});

const workspaceStill = defineGGenAsset({
  operation: "krea2/image.generate",
  description: "a workspace's own still",
  allowedIn: ASSET_SITES,
  inputs: { prompt: { field: "inputs.prompt", type: "prompt", required: true } },
});

markBuiltInGGenAdapters([still, turbo]);

describe("mergeGGenComponents", () => {
  it("appends the override's LoRAs after the adapter's", () => {
    expect(
      mergeGGenComponents(
        { diffusionModel: { loras: [{ file: "turbo.safetensors" }] } },
        { diffusionModel: { loras: [{ ...STYLE, strength: 0.8 }] } },
      ),
    ).toEqual({
      diffusionModel: {
        loras: [{ file: "turbo.safetensors" }, { ...STYLE, strength: 0.8 }],
      },
    });
  });

  it("replaces a slot's weight whole when the override names one", () => {
    expect(
      mergeGGenComponents(
        { diffusionModel: { file: "base.safetensors", sha256: BASE_SHA, loras: [{ file: "t" }] } },
        { diffusionModel: { file: "tuned.safetensors" } },
      ),
    ).toEqual({ diffusionModel: { file: "tuned.safetensors", loras: [{ file: "t" }] } });
  });

  it("keeps the slots the override leaves alone", () => {
    expect(
      mergeGGenComponents(
        { vae: { file: "vae.safetensors" } },
        { diffusionModel: { file: "tuned.safetensors" } },
      ),
    ).toEqual({ vae: { file: "vae.safetensors" }, diffusionModel: { file: "tuned.safetensors" } });
  });

  it("returns the adapter's own when there is no override", () => {
    expect(mergeGGenComponents(undefined, undefined)).toBeUndefined();
    expect(mergeGGenComponents(undefined, {})).toBeUndefined();
  });
});

describe("ggenComponentsFor", () => {
  const model = { asr: { file: "asr.safetensors" } };

  it("applies the model's to its variants unless the variant has its own", () => {
    expect(ggenComponentsFor({ qwen3_tts: model }, "qwen3_tts:voicedesign/audio.speech")).toEqual({
      key: "qwen3_tts",
      components: model,
    });
    expect(
      ggenComponentsFor(
        { qwen3_tts: model, "qwen3_tts:voicedesign": {} },
        "qwen3_tts:voicedesign/audio.speech",
      ),
    ).toEqual({ key: "qwen3_tts:voicedesign", components: {} });
    expect(
      ggenComponentsFor({ "qwen3_tts:voicedesign": {} }, "qwen3_tts/audio.speech"),
    ).toBeUndefined();
  });
});

describe("unusedGGenComponents", () => {
  const ops = ["krea2/image.generate", "qwen3_tts:voicedesign/audio.speech"];

  it("takes a model or a variant some operation runs", () => {
    expect(
      unusedGGenComponents({ krea2: {}, qwen3_tts: {}, "qwen3_tts:voicedesign": {} }, ops),
    ).toBeNull();
  });

  it("names a key no operation runs, with the keys it takes", () => {
    expect(unusedGGenComponents({ krea_2: {}, "krea2:edit": {} }, ops)).toEqual({
      keys: ["krea_2", "krea2:edit"],
      message: expect.stringContaining(
        "rename it to the one the user meant: krea2, qwen3_tts, qwen3_tts:voicedesign",
      ),
    });
  });
});

describe("ggen.components in a definition", () => {
  let ws: Workspace;

  const writeConfig = (ggen: unknown) =>
    fs.writeFile(path.join(ws.root, "konte.config.json"), JSON.stringify({ ggen }));

  beforeEach(async () => {
    ws = await makeWorkspace();
    setWorkspaceRoot(ws.root);
  });

  afterEach(async () => {
    setWorkspaceRoot(null);
    await ws.cleanup();
  });

  it("lays the model's override over every operation of it", async () => {
    await writeConfig({
      components: {
        krea2: { diffusionModel: { loras: [STYLE] } },
        minimax_h3: { diffusionModel: { loras: [STYLE] } },
      },
    });

    expect(still.createDefinition({ prompt: "p" })).toMatchObject({
      inputs: { components: { diffusionModel: { loras: [STYLE] } } },
    });
    expect(turbo.createDefinition({ prompt: "p" })).toMatchObject({
      inputs: {
        components: { diffusionModel: { loras: [{ file: "turbo.safetensors" }, STYLE] } },
      },
    });
  });

  it("follows an edit to the config", async () => {
    await writeConfig({ components: { krea2: { diffusionModel: { loras: [STYLE] } } } });
    const styled = still.createDefinition({ prompt: "p" });
    await writeConfig({});
    const plain = still.createDefinition({ prompt: "p" });

    expect(styled.kind === "ggen" && "components" in styled.inputs).toBe(true);
    expect(plain.kind === "ggen" && "components" in plain.inputs).toBe(false);
  });

  it("follows konte.config.local.json appearing and going", async () => {
    const localPath = path.join(ws.root, "konte.config.local.json");
    await writeConfig({ components: { krea2: { diffusionModel: { file: "a.safetensors" } } } });
    still.createDefinition({ prompt: "p" });
    await fs.writeFile(
      localPath,
      JSON.stringify({
        ggen: { components: { krea2: { diffusionModel: { file: "b.safetensors" } } } },
      }),
    );
    expect(still.createDefinition({ prompt: "p" })).toMatchObject({
      inputs: { components: { diffusionModel: { file: "b.safetensors" } } },
    });
    await fs.rm(localPath);
    expect(still.createDefinition({ prompt: "p" })).toMatchObject({
      inputs: { components: { diffusionModel: { file: "a.safetensors" } } },
    });
  });

  it("follows an edit that keeps the file's size and mtime", async () => {
    const configPath = path.join(ws.root, "konte.config.json");
    await writeConfig({ components: { krea2: { diffusionModel: { file: "a.safetensors" } } } });
    const { atime, mtime } = await fs.stat(configPath);
    still.createDefinition({ prompt: "p" });
    await writeConfig({ components: { krea2: { diffusionModel: { file: "b.safetensors" } } } });
    await fs.utimes(configPath, atime, mtime);

    expect(still.createDefinition({ prompt: "p" })).toMatchObject({
      inputs: { components: { diffusionModel: { file: "b.safetensors" } } },
    });
  });

  it("leaves an adapter konte does not ship alone", async () => {
    await writeConfig({ components: { krea2: { diffusionModel: { loras: [STYLE] } } } });
    const def = workspaceStill.createDefinition({ prompt: "p" });
    expect(def.kind === "ggen" && "components" in def.inputs).toBe(false);
  });

  it("leaves another model's request alone", async () => {
    await writeConfig({ components: { minimax_h3: { diffusionModel: { loras: [STYLE] } } } });
    const def = still.createDefinition({ prompt: "p" });
    expect(def.kind === "ggen" && "components" in def.inputs).toBe(false);
  });
});

describe("ggen.components schema", () => {
  const parse = (components: unknown) => KonteConfigSchema.safeParse({ ggen: { components } });

  it("refuses a URL carrying a credential", () => {
    const result = parse({
      krea2: { diffusionModel: { loras: [{ file: "s", url: "https://x.com/s?token=abc" }] } },
    });
    expect(result.success).toBe(false);
    expect(result.error?.message).toContain("carries a credential");
  });

  it("refuses a LoRA without a file and a key ggen does not take", () => {
    expect(parse({ krea2: { diffusionModel: { loras: [{ url: STYLE.url }] } } }).success).toBe(
      false,
    );
    expect(parse({ krea2: { diffusionModel: { lora: [STYLE] } } }).success).toBe(false);
    expect(parse({ "*": { diffusionModel: { file: "x" } } }).success).toBe(false);
  });

  it("refuses a url or sha256 with no file to name", () => {
    const result = parse({ krea2: { diffusionModel: { url: STYLE.url } } });
    expect(result.success).toBe(false);
    expect(result.error?.message).toContain("needs file");
    expect(parse({ krea2: { vae: { sha256: BASE_SHA } } }).success).toBe(false);
  });

  it("refuses an empty slot, and takes an empty variant as its opt-out", () => {
    expect(parse({ krea2: { diffusionModel: {} } }).success).toBe(false);
    expect(parse({ "qwen3_tts:voicedesign": {} }).success).toBe(true);
  });
});
