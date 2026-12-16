import { describe, expect, it } from "vitest";
import type { KonteConfigLayers } from "../../../core/config.js";
import {
  type Drafts,
  ggenIssues,
  isDirty,
  localPatch,
  sharedPatch,
  toDrafts,
} from "../config-draft.js";

function edit(layers: KonteConfigLayers, change: (drafts: Drafts) => void): Drafts {
  const drafts = structuredClone(toDrafts(layers));
  change(drafts);
  return drafts;
}

describe("localPatch", () => {
  it("leaves a field it did not edit as the file has it", () => {
    const layers: KonteConfigLayers = {
      shared: { comfy: { comfyui: { headers: { A: "a" } } } },
      local: { comfy: { comfyui: { headers: { B: "b" } } } },
    };
    const drafts = edit(layers, (d) => {
      d.local.ffmpegPath = "/usr/bin/ffmpeg";
      d.overrides.ffmpegPath = true;
    });
    expect(localPatch(drafts, layers)).toEqual({
      comfy: { comfyui: { headers: { B: "b" } } },
      local: { ffmpegPath: "/usr/bin/ffmpeg" },
    });
  });

  it("replaces the shared headers as a whole once they are edited", () => {
    const layers: KonteConfigLayers = {
      shared: { comfy: { comfyui: { headers: { A: "a", B: "b" } } } },
      local: null,
    };
    const drafts = edit(layers, (d) => {
      d.local.comfyHeaders = [{ name: "B", value: "b2" }];
      d.overrides.comfyHeaders = true;
    });
    expect(localPatch(drafts, layers)).toEqual({
      comfy: { comfyui: { headers: { A: null, B: "b2" } } },
    });
  });

  it("writes null for a field cleared on this machine, and drops one reset to shared", () => {
    const layers: KonteConfigLayers = {
      shared: { preview: { host: "0.0.0.0" }, local: { ffmpegPath: "/a" } },
      local: { local: { ffmpegPath: "/b" } },
    };
    const drafts = edit(layers, (d) => {
      d.local.previewHost = "";
      d.overrides.previewHost = true;
      d.overrides.ffmpegPath = false;
    });
    expect(localPatch(drafts, layers)).toEqual({ preview: { host: null } });
  });

  it("keeps the rest of a null parent unset when one field under it is written", () => {
    const layers: KonteConfigLayers = {
      shared: { comfy: { adapters: { x: ["comfyui"] }, comfyui: { url: "http://gpu:8188" } } },
      local: { comfy: null },
    };
    const drafts = edit(layers, (d) => {
      expect(d.overrides.comfyUrl).toBe(true);
      d.local.autoInstallNodes = false;
      d.overrides.autoInstallNodes = true;
    });
    expect(localPatch(drafts, layers)).toEqual({
      comfy: { adapters: null, comfyui: { url: null, autoInstallNodes: false } },
    });
  });

  it("resets a field under a null parent to the shared value alone", () => {
    const layers: KonteConfigLayers = {
      shared: { preview: { host: "0.0.0.0", allowedHosts: ["a.example.com"] } },
      local: { preview: null },
    };
    const drafts = edit(layers, (d) => {
      d.overrides.previewHost = false;
    });
    expect(localPatch(drafts, layers)).toEqual({ preview: { allowedHosts: null } });
  });
});

describe("sharedPatch", () => {
  it("writes only the fields edited, keeping what the page has no field for", () => {
    const layers: KonteConfigLayers = {
      shared: { comfy: { adapters: { x: ["comfyui"] } }, ggen: { modelDir: "m" } },
      local: null,
    };
    const drafts = edit(layers, (d) => {
      d.shared.previewHost = "0.0.0.0";
    });
    expect(sharedPatch(drafts, layers)).toEqual({
      comfy: { adapters: { x: ["comfyui"] } },
      ggen: { modelDir: "m" },
      preview: { host: "0.0.0.0" },
    });
  });
});

describe("toDrafts", () => {
  it("reads a malformed shared value a local one masks as blank", () => {
    const layers = {
      shared: { preview: { allowedHosts: "a.example.com" } },
      local: { preview: { allowedHosts: ["b.example.com"] } },
    } as unknown as KonteConfigLayers;
    const drafts = toDrafts(layers);
    expect(drafts.shared.previewAllowedHosts).toBe("");
    expect(drafts.local.previewAllowedHosts).toBe("b.example.com");
  });
});

describe("isDirty", () => {
  it("ignores inherited values once the shared layer moves", () => {
    const before: KonteConfigLayers = { shared: { preview: { host: "a" } }, local: null };
    const after: KonteConfigLayers = { shared: { preview: { host: "b" } }, local: null };
    expect(isDirty(toDrafts(before), toDrafts(after), "local")).toBe(false);
  });
});

describe("ggen fields", () => {
  it("writes the routes with the default as *, and one GPU as a string", () => {
    const layers: KonteConfigLayers = { shared: {}, local: null };
    const drafts = edit(layers, (d) => {
      d.shared.ggenRoutes = {
        fallback: "runpod",
        rows: [
          { model: "qwen3_tts", target: "local" },
          { model: "", target: "" },
        ],
      };
      d.shared.runpodGpus = ["NVIDIA A40", " "];
      d.shared.runpodUnusedTimeout = "600";
    });
    expect(sharedPatch(drafts, layers)).toEqual({
      ggen: {
        adapters: { "*": "runpod", qwen3_tts: "local" },
        runpod: { gpu: "NVIDIA A40", unusedTimeout: 600 },
      },
    });
  });

  it("keeps the GPUs in order as a list", () => {
    const layers: KonteConfigLayers = { shared: {}, local: null };
    const drafts = edit(layers, (d) => {
      d.shared.runpodGpus = ["NVIDIA L40S", "NVIDIA A40"];
    });
    expect(sharedPatch(drafts, layers)).toEqual({
      ggen: { runpod: { gpu: ["NVIDIA L40S", "NVIDIA A40"] } },
    });
  });

  it("replaces the shared routes as a whole on this machine", () => {
    const layers: KonteConfigLayers = {
      shared: { ggen: { adapters: { "*": "url", krea2: "local" }, url: "http://gpu:8080" } },
      local: null,
    };
    const drafts = edit(layers, (d) => {
      d.local.ggenRoutes = { fallback: "local", rows: [] };
      d.overrides.ggenRoutes = true;
    });
    expect(localPatch(drafts, layers)).toEqual({
      ggen: { adapters: { "*": "local", krea2: null } },
    });
  });

  it("unsets the shared Runpod block once every Runpod field is cleared on this machine", () => {
    const layers: KonteConfigLayers = {
      shared: { ggen: { runpod: { gpu: "NVIDIA A40", unusedTimeout: 600 } } },
      local: null,
    };
    const drafts = edit(layers, (d) => {
      d.local.runpodGpus = [];
      d.overrides.runpodGpus = true;
      d.local.runpodUnusedTimeout = "";
      d.overrides.runpodUnusedTimeout = true;
    });
    expect(localPatch(drafts, layers)).toEqual({ ggen: { runpod: null } });
  });

  it("refuses a model row with no target, and one listed twice", () => {
    const layers: KonteConfigLayers = { shared: {}, local: null };
    const missing = edit(layers, (d) => {
      d.shared.ggenRoutes = { fallback: "", rows: [{ model: "krea2", target: "" }] };
    });
    expect(() => sharedPatch(missing, layers)).toThrow("krea2");
    const twice = edit(layers, (d) => {
      d.shared.ggenRoutes = {
        fallback: "",
        rows: [
          { model: "krea2", target: "local" },
          { model: "krea2", target: "url" },
        ],
      };
    });
    expect(() => sharedPatch(twice, layers)).toThrow("krea2");
  });

  it("refuses a Runpod unused timeout under a minute", () => {
    const layers: KonteConfigLayers = { shared: {}, local: null };
    const drafts = edit(layers, (d) => {
      d.shared.runpodGpus = ["NVIDIA A40"];
      d.shared.runpodUnusedTimeout = "30";
    });
    expect(() => sharedPatch(drafts, layers)).toThrow("60");
  });

  it("reads an explicit auto backend as unset", () => {
    const drafts = toDrafts({ shared: { ggen: { backend: "auto", device: 1 } }, local: null });
    expect(drafts.shared.ggenBackend).toBe("");
    expect(drafts.shared.ggenDevice).toBe("1");
  });

  it("flags a target with nothing configured", () => {
    const of = (ggen: object) => toDrafts({ shared: { ggen }, local: null }).shared;
    expect(ggenIssues(of({ adapters: { krea2: "url" } }))).toHaveLength(1);
    expect(ggenIssues(of({ adapters: { krea2: "runpod" } }))).toHaveLength(1);
    expect(ggenIssues(of({ url: "http://gpu:8080", runpod: { gpu: "NVIDIA A40" } }))).toEqual([]);
  });
});
