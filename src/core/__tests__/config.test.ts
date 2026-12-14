import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_COMFYUI_UNREACHABLE_TIMEOUT_MINUTES,
  resolveComfyUIConfig,
} from "../../comfyui/config.js";
import {
  loadKonteConfig,
  loadKonteConfigLayers,
  loadKonteConfigSync,
  saveKonteConfigLayer,
} from "../config.js";
import {
  allowedHostIssue,
  ComfyTargetSchema,
  comfyUrlIssue,
  KonteConfigSchema,
} from "../types/config.js";

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "konte-config-test-"));
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true });
});

describe("loadKonteConfig", () => {
  it("fails when the path is not a readable file", async () => {
    await fs.mkdir(path.join(tmpDir, "konte.config.json"));
    await expect(loadKonteConfig(tmpDir)).rejects.toMatchObject({ code: "CONFIG_UNREADABLE" });
  });

  it("returns default when config file does not exist", async () => {
    const config = await loadKonteConfig(tmpDir);
    expect(config).toEqual({
      comfy: {},
    });
  });

  it("parses a valid config.json", async () => {
    const configPath = path.join(tmpDir, "konte.config.json");
    await fs.writeFile(
      configPath,
      JSON.stringify({ comfy: { comfyui: { url: "http://localhost:9000" } } }),
      "utf-8",
    );
    const config = await loadKonteConfig(tmpDir);
    expect(config.comfy?.comfyui?.url).toBe("http://localhost:9000");
  });

  it("throws for invalid JSON", async () => {
    const configPath = path.join(tmpDir, "konte.config.json");
    await fs.writeFile(configPath, "not json", "utf-8");
    await expect(loadKonteConfig(tmpDir)).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("throws for schema-invalid content", async () => {
    const configPath = path.join(tmpDir, "konte.config.json");
    await fs.writeFile(configPath, JSON.stringify({ comfy: { comfyui: { url: 123 } } }), "utf-8");
    await expect(loadKonteConfig(tmpDir)).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("handles empty object config", async () => {
    const configPath = path.join(tmpDir, "konte.config.json");
    await fs.writeFile(configPath, JSON.stringify({}), "utf-8");
    const config = await loadKonteConfig(tmpDir);
    expect(config).toEqual({});
  });

  it("handles partial config with empty comfyui", async () => {
    const configPath = path.join(tmpDir, "konte.config.json");
    await fs.writeFile(configPath, JSON.stringify({ comfy: { comfyui: {} } }), "utf-8");
    const config = await loadKonteConfig(tmpDir);
    expect(config).toEqual({ comfy: { comfyui: {} } });
  });
});

async function writeLayers(shared: unknown, local?: unknown): Promise<void> {
  await fs.writeFile(path.join(tmpDir, "konte.config.json"), JSON.stringify(shared));
  if (local !== undefined) {
    await fs.writeFile(path.join(tmpDir, "konte.config.local.json"), JSON.stringify(local));
  }
}

describe("konte.config.local.json", () => {
  it("merges onto konte.config.json as a JSON Merge Patch", async () => {
    await writeLayers(
      {
        comfy: { comfyui: { url: "http://shared:8188", headers: { A: "a", B: "b" } } },
        ggen: { adapters: { "*": "local" }, modelDir: "models" },
        preview: { allowedHosts: ["a.example.com", "b.example.com"] },
      },
      {
        comfy: { comfyui: { url: null, headers: { B: null, C: "c" } } },
        ggen: { modelDir: "/mnt/ggen" },
        preview: { allowedHosts: ["c.example.com"] },
      },
    );
    const expected = {
      comfy: { comfyui: { headers: { A: "a", C: "c" } } },
      ggen: { adapters: { "*": "local" }, modelDir: "/mnt/ggen" },
      preview: { allowedHosts: ["c.example.com"] },
    };
    await expect(loadKonteConfig(tmpDir)).resolves.toEqual(expected);
    expect(loadKonteConfigSync(tmpDir)).toEqual(expected);
  });

  it("validates the merge, naming both files", async () => {
    await writeLayers({}, { comfy: { comfyui: { url: 123 } } });
    await expect(loadKonteConfig(tmpDir)).rejects.toThrow(
      /konte\.config\.json" \+ ".*konte\.config\.local\.json"/,
    );
  });

  it("refuses a file that is not a JSON object", async () => {
    await writeLayers({}, []);
    await expect(loadKonteConfig(tmpDir)).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("saves one layer, leaving the other as written", async () => {
    await writeLayers({ ggen: { modelDir: "models" } }, { ggen: { device: 1 } });
    await saveKonteConfigLayer(tmpDir, "local", { ggen: { modelDir: null } });

    await expect(loadKonteConfigLayers(tmpDir)).resolves.toEqual({
      shared: { ggen: { modelDir: "models" } },
      local: { ggen: { modelDir: null } },
    });
    await expect(loadKonteConfig(tmpDir)).resolves.toEqual({ ggen: {} });
  });

  it("refuses a layer whose merge is invalid, writing nothing", async () => {
    await writeLayers({ ggen: { url: "http://gpu:8080", adapters: { "*": "url" } } });
    await expect(
      saveKonteConfigLayer(tmpDir, "local", { ggen: { url: null } }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    await expect(fs.access(path.join(tmpDir, "konte.config.local.json"))).rejects.toThrow();
  });

  it("saves one layer at a time, each validated against the other as saved", async () => {
    await writeLayers({ ggen: { url: "http://gpu:8080" } });
    const results = await Promise.allSettled([
      saveKonteConfigLayer(tmpDir, "shared", {}),
      saveKonteConfigLayer(tmpDir, "local", { ggen: { adapters: { "*": "url" } } }),
    ]);
    expect(results.map((r) => r.status)).toEqual(["fulfilled", "rejected"]);
    await expect(loadKonteConfig(tmpDir)).resolves.toEqual({});
  });

  it("removes the local file when the saved layer is empty", async () => {
    await writeLayers({}, { ggen: { device: 1 } });
    await expect(saveKonteConfigLayer(tmpDir, "local", {})).resolves.toMatchObject({ local: null });
    await expect(fs.access(path.join(tmpDir, "konte.config.local.json"))).rejects.toThrow();
  });
});

// The config states patience in minutes — the only granularity anyone sets it at — while the
// waiters take milliseconds, so the conversion happens once, here, at the boundary.
describe("resolveComfyUIConfig unreachable ceiling", () => {
  async function writeConfig(comfyui: Record<string, unknown>): Promise<void> {
    await fs.writeFile(
      path.join(tmpDir, "konte.config.json"),
      JSON.stringify({ comfy: { comfyui } }),
      "utf-8",
    );
  }

  const LOCAL = "http://127.0.0.1:8000";

  it("converts the configured minutes to milliseconds", async () => {
    await writeConfig({ url: LOCAL, unreachableTimeoutMinutes: 3 });
    expect((await resolveComfyUIConfig(tmpDir)).unreachableTimeoutMs).toBe(180_000);
  });

  it("defaults a local ComfyUI to 15 minutes", async () => {
    await writeConfig({ url: LOCAL });
    expect((await resolveComfyUIConfig(tmpDir)).unreachableTimeoutMs).toBe(
      DEFAULT_COMFYUI_UNREACHABLE_TIMEOUT_MINUTES * 60_000,
    );
  });

  // Over a network, silence can be the path breaking rather than the server dying, so the
  // "unreachable therefore restarted" inference does not hold and nothing is failed by default.
  it("gives a remote ComfyUI no ceiling by default", async () => {
    await writeConfig({ url: "http://gpu-box.lan:8000" });
    expect((await resolveComfyUIConfig(tmpDir)).unreachableTimeoutMs).toBe(0);
  });

  it("honours an explicit ceiling on a remote ComfyUI", async () => {
    await writeConfig({ url: "http://gpu-box.lan:8000", unreachableTimeoutMinutes: 5 });
    expect((await resolveComfyUIConfig(tmpDir)).unreachableTimeoutMs).toBe(300_000);
  });

  it("keeps 0 as 0 — the opt-out must survive the default", async () => {
    await writeConfig({ url: LOCAL, unreachableTimeoutMinutes: 0 });
    expect((await resolveComfyUIConfig(tmpDir)).unreachableTimeoutMs).toBe(0);
  });
});

describe("preview.allowedHosts", () => {
  it("takes a host name pattern", () => {
    expect(allowedHostIssue("*.trycloudflare.com")).toBeNull();
    expect(allowedHostIssue("review.example.com")).toBeNull();
    expect(allowedHostIssue("*")).toBeNull();
  });

  it("rejects a pasted URL, naming what to write instead", () => {
    expect(allowedHostIssue("https://review.example.com")).toContain("host name alone");
  });

  it("rejects a port, which is never compared", () => {
    expect(allowedHostIssue("review.example.com:8080")).toContain("port");
  });

  it("rejects an empty entry", () => {
    expect(allowedHostIssue("  ")).not.toBeNull();
  });

  it("fails the schema, so a bad pattern never reaches the server", () => {
    const parsed = KonteConfigSchema.safeParse({
      preview: { allowedHosts: ["https://review.example.com"] },
    });
    expect(parsed.success).toBe(false);
  });

  it("keeps a valid pair of settings", () => {
    const parsed = KonteConfigSchema.safeParse({
      preview: { host: "0.0.0.0", allowedHosts: ["*.trycloudflare.com"] },
    });
    expect(parsed.success).toBe(true);
  });
});

describe("comfy.comfyui.url", () => {
  it("takes an http(s) URL, with or without a path, and the empty string", () => {
    expect(comfyUrlIssue("http://127.0.0.1:8188")).toBeNull();
    expect(comfyUrlIssue("https://comfy.example/prefix/")).toBeNull();
    expect(comfyUrlIssue("")).toBeNull();
  });

  it("refuses a credential in the user info or query without echoing it", () => {
    for (const url of [
      "https://user:hunter2@comfy.example",
      "https://comfy.example/?token=hunter2",
    ]) {
      const issue = comfyUrlIssue(url);
      expect(issue).toContain("comfy.comfyui.headers");
      expect(issue).not.toContain("hunter2");
    }
  });

  it("refuses what is not an http(s) URL", () => {
    expect(comfyUrlIssue("127.0.0.1:8188")).not.toBeNull();
    expect(comfyUrlIssue("ftp://comfy.example")).not.toBeNull();
  });

  it("fails the schema", () => {
    const parsed = KonteConfigSchema.safeParse({
      comfy: { comfyui: { url: "https://user:hunter2@comfy.example" } },
    });
    expect(parsed.success).toBe(false);
  });
});

describe("comfy.adapters", () => {
  const deployments = { main: { comfyVersion: "v0.39.0" } };

  it("takes routes onto a declared deployment", () => {
    const parsed = KonteConfigSchema.safeParse({
      comfy: {
        adapters: { "*": ["comfyui", "comfyapi:cloud"], image: ["comfyapi:main", "comfyui"] },
        comfyapi: { deployments },
      },
    });
    expect(parsed.success).toBe(true);
  });

  it("requires comfyVersion on a deployment", () => {
    const parsed = KonteConfigSchema.safeParse({
      comfy: { comfyapi: { deployments: { main: {} } } },
    });
    expect(parsed.success).toBe(false);
  });

  it("refuses a comfyapi target naming no declared deployment", () => {
    const parsed = KonteConfigSchema.safeParse({
      comfy: { adapters: { image: ["comfyapi:other"] }, comfyapi: { deployments } },
    });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]?.message).toContain('"comfyapi:other" names no deployment');
    expect(parsed.error?.issues[0]?.path).toEqual(["comfy", "adapters", "image"]);
  });

  it("reserves cloud for Comfy Cloud, which needs no declaration", () => {
    expect(
      KonteConfigSchema.safeParse({ comfy: { adapters: { image: ["comfyapi:cloud"] } } }).success,
    ).toBe(true);
    const parsed = KonteConfigSchema.safeParse({
      comfy: { comfyapi: { deployments: { cloud: { comfyVersion: "v0.39.0" } } } },
    });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]?.message).toContain('"cloud" is reserved for Comfy Cloud');
  });

  it("names a target only as comfyui, comfyapi:cloud or comfyapi:<name>", () => {
    expect(ComfyTargetSchema.safeParse("comfyapi:main").success).toBe(true);
    for (const junk of ["comfy", "comfycloud", "comfyapi:", "comfyapi:a/b", "ComfyUI", ""]) {
      expect(ComfyTargetSchema.safeParse(junk).success).toBe(false);
    }
  });
});

describe("ggen", () => {
  it("takes one GPU or a list, with the Pod's own settings", () => {
    for (const runpod of [
      { gpu: "NVIDIA A40" },
      {
        gpu: ["NVIDIA A40", "NVIDIA L40S"],
        name: "my-pod",
        containerDisk: 200,
        unusedTimeout: 600,
      },
    ]) {
      expect(KonteConfigSchema.safeParse({ ggen: { runpod } }).success).toBe(true);
    }
  });

  it("refuses what ggen would refuse", () => {
    for (const runpod of [
      { gpu: [] },
      { gpu: "" },
      { gpu: "NVIDIA A40", name: "My Pod" },
      { gpu: "NVIDIA A40", unusedTimeout: 30 },
      { gpu: "NVIDIA A40", disk: 100 },
    ]) {
      expect(KonteConfigSchema.safeParse({ ggen: { runpod } }).success).toBe(false);
    }
  });

  it("routes a model only to a target that is configured", () => {
    const runpod = { gpu: "NVIDIA A40" };
    expect(
      KonteConfigSchema.safeParse({
        ggen: { runpod, device: 0, adapters: { "*": "local", minimax_h3: "runpod" } },
      }).success,
    ).toBe(true);
    const parsed = KonteConfigSchema.safeParse({ ggen: { adapters: { minimax_h3: "url" } } });
    expect(parsed.error?.issues[0]).toMatchObject({
      message: '"url" needs ggen.url',
      path: ["ggen", "adapters", "minimax_h3"],
    });
    expect(
      KonteConfigSchema.safeParse({ ggen: { adapters: { "Minimax-H3": "local" } } }).success,
    ).toBe(false);
  });

  it("asks for the default when both remotes are configured", () => {
    const parsed = KonteConfigSchema.safeParse({
      ggen: { runpod: { gpu: "NVIDIA A40" }, url: "http://gpu:8080" },
    });
    expect(parsed.error?.issues[0]?.message).toBe(
      'with both ggen.url and ggen.runpod, name the default in ggen.adapters["*"]',
    );
  });
});
