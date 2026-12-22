import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadReferenceDefinition } from "../../../core/loader.js";
import { initWorkspace, run, runCapture } from "../../__tests__/harness.js";

let tmpDir: string;
let workspaceDir: string;
let videoDir: string;

beforeEach(async () => {
  vi.stubEnv("FAL_KEY", "");
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "konte-adapter-assign-"));
  ({ workspace: workspaceDir, video: videoDir } = await initWorkspace(path.join(tmpDir, "ws"), {
    template: "blank",
  }));
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await fs.rm(tmpDir, { recursive: true, force: true });
});

async function assignments(): Promise<Record<string, string> | undefined> {
  const config = JSON.parse(
    await fs.readFile(path.join(workspaceDir, "konte.config.json"), "utf-8"),
  );
  return config.assignedAdapters;
}

const REFERENCE = `import { asset, assigned, defineReference } from "konte";
import direction from "./direction";

export default defineReference(direction, {
  references: () => ({ fox: asset("fox", assigned.imageDesign, { prompt: "A red fox." }) }),
});
`;

describe("adapter assign command", () => {
  it("lists every use with the adapters it can take, and offers --recommended", async () => {
    const { stdout } = await run(["adapter", "assign"], workspaceDir);

    expect(stdout).toMatch(
      /^image\.design\s+-\s+assigned\.imageDesign\s+adapters\.ggenKrea2 \(recommended\), adapters\.ggenMossImage$/m,
    );
    expect(stdout).toContain("konte adapter assign --recommended");
  });

  it("assigns every unassigned use its recommended adapter, a local one over a vendor's", async () => {
    vi.stubEnv("FAL_KEY", "test-key");

    const { stdout } = await run(["adapter", "assign", "--recommended"], workspaceDir);

    expect(await assignments()).toMatchObject({
      "image.design": "adapters.ggenKrea2",
      "video.shot": "adapters.ggenMinimaxH3R2v",
      "upscale.video": "adapters.ggenRelayVsrUpscale",
    });
    expect(stdout).toMatch(
      /^video\.shot\s+adapters\.ggenMinimaxH3R2v\s+\S+\s+adapters\.falSeedance25, adapters\.falKling45$/m,
    );
    expect(stdout).toContain("(tell the human)");
    const generated = await fs.readFile(path.join(workspaceDir, ".konte", "assigned.ts"), "utf-8");
    expect(generated).toContain("imageDesign: typeof adapters.ggenKrea2;");
  });

  it("keeps an existing assignment when filling the rest", async () => {
    await run(["adapter", "assign", "image.design", "ggenMossImage"], workspaceDir);
    await run(["adapter", "assign", "--recommended"], workspaceDir);

    expect((await assignments())?.["image.design"]).toBe("adapters.ggenMossImage");
  });

  it("refuses an adapter that does not serve the use, or runs on an unconfigured backend", async () => {
    const offUse = await runCapture(
      ["adapter", "assign", "image.design", "adapters.ggenDrama3"],
      workspaceDir,
    );
    expect(offUse.stderr).toContain("does not declare image.design");
    expect(offUse.stderr).toContain(
      "image.design takes: adapters.ggenKrea2, adapters.ggenMossImage",
    );

    const unconfigured = await runCapture(
      ["adapter", "assign", "video.shot", "adapters.falSeedance25"],
      workspaceDir,
    );
    expect(unconfigured.stderr).toContain("runs on fal, which this workspace has not configured");
    expect(await assignments()).toBeUndefined();
  });

  it("asks before replacing an assignment, since its takes re-generate", async () => {
    await run(["adapter", "assign", "image.design", "ggenKrea2"], workspaceDir);

    const refused = await runCapture(
      ["adapter", "assign", "image.design", "ggenMossImage"],
      workspaceDir,
    );
    expect(refused.stderr).toContain("CONFIRMATION_REQUIRED");
    expect((await assignments())?.["image.design"]).toBe("adapters.ggenKrea2");

    await run(["adapter", "assign", "image.design", "ggenMossImage", "--yes"], workspaceDir);
    expect((await assignments())?.["image.design"]).toBe("adapters.ggenMossImage");
  });

  it("resolves assigned.<use> in a definition to the adapter assigned", async () => {
    await fs.writeFile(path.join(videoDir, "reference.tsx"), REFERENCE);

    const unassigned = await runCapture(["inspect", "reference:fox"], videoDir);
    expect(unassigned.stderr).toContain("konte adapter assign --recommended");

    await run(["adapter", "assign", "image.design", "ggenKrea2"], workspaceDir);
    const krea = await run(["inspect", "reference:fox"], videoDir);
    expect(krea.stdout).toContain("Kind: ggen");
    expect(krea.stdout).toContain("steps (params.steps): 8");

    await run(["adapter", "assign", "image.design", "ggenMossImage", "--yes"], workspaceDir);
    const moss = await run(["inspect", "reference:fox"], videoDir);
    expect(moss.stdout).not.toContain("steps (params.steps): 8");
  });

  it("lists an assigned adapter first, naming its use, and leaves out one whose every use is assigned to another", async () => {
    await run(["adapter", "assign", "image.design", "ggenKrea2"], workspaceDir);

    const { stdout } = await run(["adapter", "list"], workspaceDir);
    expect(stdout).toContain("adapters.ggenKrea2");
    expect(stdout).not.toContain("adapters.ggenMossImage");
    expect(stdout).toContain("whose every use is assigned to another adapter");
    const rows = stdout.split("\n").filter((line) => line.startsWith("adapters."));
    expect(rows[0]).toMatch(/^adapters\.ggenKrea2\s+ggen\s+image\s+imageDesign\s/);
    expect((await run(["adapter", "list", "--all"], workspaceDir)).stdout).toContain(
      "adapters.ggenMossImage",
    );
  });

  it("offers the assignment in status until every use is assigned", async () => {
    const before = await run(["status"], videoDir);
    expect(before.stdout).toContain("konte adapter assign --recommended");

    await run(["adapter", "assign", "--recommended"], workspaceDir);
    const after = await run(["status"], videoDir);
    expect(after.stdout).not.toContain("konte adapter assign");
  });

  it("refuses a use konte.config.local.json assigns, which it would not override", async () => {
    await fs.writeFile(
      path.join(workspaceDir, "konte.config.local.json"),
      JSON.stringify({ assignedAdapters: { "image.design": "adapters.ggenKrea2" } }),
    );

    const { stderr } = await runCapture(
      ["adapter", "assign", "image.design", "ggenMossImage", "--yes"],
      workspaceDir,
    );
    expect(stderr).toContain("konte.config.local.json assigns image.design");
    expect(await assignments()).toBeUndefined();
  });

  it("re-reads an assigned workspace adapter edited since the last load", async () => {
    const config = JSON.parse(
      await fs.readFile(path.join(workspaceDir, "konte.config.json"), "utf-8"),
    );
    await fs.writeFile(
      path.join(workspaceDir, "konte.config.json"),
      JSON.stringify({ ...config, comfy: { comfyui: { url: "http://127.0.0.1:8188" } } }),
    );
    const adapterFile = path.join(workspaceDir, "adapters", "comfy", "fox.ts");
    const writeAdapter = (steps: number) =>
      fs.writeFile(
        adapterFile,
        `import { defineComfyAsset } from "konte";
export const foxImage = defineComfyAsset({
  workflow: "fox.json",
  description: "test",
  allowedIn: ["reference"],
  uses: ["image.design"],
  inputs: {
    prompt: { nodeId: "1", field: "text", type: "prompt" },
    steps: { nodeId: "2", field: "steps", type: "number", default: ${steps} },
  },
  outputs: { image: { nodeId: "3", type: "image" } },
});
`,
      );
    await fs.mkdir(path.dirname(adapterFile), { recursive: true });
    await writeAdapter(5);
    await fs.writeFile(path.join(videoDir, "reference.tsx"), REFERENCE);
    await run(["adapter", "assign", "image.design", "foxImage"], workspaceDir);

    expect((await run(["inspect", "reference:fox"], videoDir)).stdout).toContain(
      "steps (2.steps): 5",
    );
    await writeAdapter(7);
    // A long-lived process (preview, the worker) reloads the definition after an edit.
    const reloaded = await loadReferenceDefinition(path.join(videoDir, "reference.tsx"), {
      reload: true,
    });
    const fox = reloaded.topLevelAssets?.fox as { inputs: Record<string, unknown> } | undefined;
    expect(JSON.stringify(fox?.inputs)).toContain('"2.steps":7');
  });

  it("shows the adapter assigned.<use> resolves to", async () => {
    const before = await runCapture(["adapter", "show", "assigned.imageDesign"], workspaceDir);
    expect(before.stderr).toContain("image.design has no adapter assigned");

    await run(["adapter", "assign", "image.design", "ggenKrea2"], workspaceDir);
    const { stdout } = await run(["adapter", "show", "assigned.imageDesign"], workspaceDir);
    expect(stdout).toContain("adapters.ggenKrea2");
  });

  it("names in inspect the adapter an asset is built on, and the one its use is assigned", async () => {
    await run(["adapter", "assign", "image.design", "ggenKrea2"], workspaceDir);
    await fs.writeFile(
      path.join(videoDir, "reference.tsx"),
      `import { adapters, asset, assigned, defineReference } from "konte";
import direction from "./direction";

export default defineReference(direction, {
  references: () => ({
    fox: asset("fox", assigned.imageDesign, { prompt: "A red fox." }),
    moss: asset("moss", adapters.ggenMossImage, { prompt: "A red fox." }),
    krea: asset("krea", adapters.ggenKrea2, { prompt: "A red fox." }),
  }),
});
`,
    );

    expect((await run(["inspect", "reference:fox"], videoDir)).stdout).toContain(
      "Adapter: adapters.ggenKrea2 (assigned.imageDesign)",
    );
    expect((await run(["inspect", "reference:krea"], videoDir)).stdout).toContain(
      "Adapter: adapters.ggenKrea2 (imported directly: image.design is assigned the same)",
    );
    expect((await run(["inspect", "reference:moss"], videoDir)).stdout).toContain(
      "Adapter: adapters.ggenMossImage (imported directly: image.design is adapters.ggenKrea2)",
    );
  });

  it("follows an assigned workspace adapter moved to another file", async () => {
    const config = JSON.parse(
      await fs.readFile(path.join(workspaceDir, "konte.config.json"), "utf-8"),
    );
    await fs.writeFile(
      path.join(workspaceDir, "konte.config.json"),
      JSON.stringify({ ...config, comfy: { comfyui: { url: "http://127.0.0.1:8188" } } }),
    );
    const source = `import { defineComfyAsset } from "konte";
export const adapters = defineComfyAsset({
  workflow: "fox.json",
  description: "test",
  allowedIn: ["reference"],
  uses: ["image.design"],
  inputs: { prompt: { nodeId: "1", field: "text", type: "prompt" } },
  outputs: { image: { nodeId: "3", type: "image" } },
});
`;
    const before = path.join(workspaceDir, "adapters", "comfy", "fox.ts");
    const after = path.join(workspaceDir, "adapters", "comfy", "moved", "fox.ts");
    await fs.mkdir(path.dirname(after), { recursive: true });
    await fs.writeFile(before, source);
    await fs.writeFile(path.join(videoDir, "reference.tsx"), REFERENCE);
    // An export named like the built-ins' object, beside a built-in on another use.
    await run(["adapter", "assign", "image.design", "adapters"], workspaceDir);
    await run(["adapter", "assign", "audio.speech", "ggenDrama3"], workspaceDir);
    expect((await run(["inspect", "reference:fox"], videoDir)).stdout).toContain("Kind: comfy");

    await fs.rename(before, after);
    expect((await run(["inspect", "reference:fox"], videoDir)).stdout).toContain("Kind: comfy");
  });

  it("refuses a use konte.config.local.json unassigns, and leaves it out of --recommended", async () => {
    await fs.writeFile(
      path.join(workspaceDir, "konte.config.local.json"),
      JSON.stringify({ assignedAdapters: { "image.design": null } }),
    );

    const { stderr } = await runCapture(
      ["adapter", "assign", "image.design", "ggenKrea2"],
      workspaceDir,
    );
    expect(stderr).toContain("konte.config.local.json unassigns image.design");
    await run(["adapter", "assign", "--recommended"], workspaceDir);
    expect((await assignments())?.["image.design"]).toBeUndefined();
  });
});
