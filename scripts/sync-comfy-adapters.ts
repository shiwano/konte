import * as fs from "node:fs";
import * as path from "node:path";
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { generateAdapterCode } from "../src/comfyui/adapter-codegen.js";
import {
  analyzeWorkflow,
  collectClassTypes,
  extractHiddenSubgraphInputs,
} from "../src/comfyui/workflow-analyze.js";
import { ComfyUIHttpClient } from "../src/comfyui/http-client.js";
import { ComfyUIManagerClient } from "../src/comfyui/manager-client.js";
import { convertLitegraphToApi } from "../src/comfyui/convert.js";
import type { LitegraphWorkflow } from "../src/comfyui/convert.js";
import type { ComfyUINodeDefinition, ComfyUIWorkflow } from "../src/comfyui/types.js";

const ROOT = path.resolve(import.meta.dirname, "..");
// Every workflow the generator reads, as committed litegraph JSON copied out of its upstream
// clone, one directory per origin. Committing them is what makes an upstream revision reviewable as a diff, and what lets a re-emit run
// without re-fetching.
const WORKFLOW_DIR = path.join(ROOT, "workflows");
// Clones backing the git sources: derived, gitignored, and never read after vendoring.
const CLONE_DIR = path.join(ROOT, "vendor/comfy/.clones");
const OUTPUT_DIR = path.join(ROOT, "src/cli/templates/workspace/adapters/comfy");

const COMFYUI_URL = process.env.COMFYUI_URL ?? "http://127.0.0.1:8000";

type GitSource = {
  // Directory under `WORKFLOW_DIR` the copies (and the upstream LICENSE) land in.
  dir: string;
  // The provenance label (host + path) is derived from `gitUrl`, so the host is explicit for any
  // forge (github.com, gitlab.com, huggingface.co, …), and so is the clone directory.
  gitUrl: string;
  license: string;
  // Path in the repo → output name, which is also the vendored filename. The sparse-checkout is
  // derived from the keys.
  map: Record<string, string>;
};

const GIT_SOURCES: ReadonlyArray<GitSource> = [
  {
    dir: "comfy",
    gitUrl: "https://github.com/Comfy-Org/workflow_templates.git",
    license: "MIT License",
    map: {
      "templates/image_krea2_turbo_t2i_int8.json": "image_krea2_turbo_t2i",
    },
  },
];

function sourceLabel(gitUrl: string): string {
  return gitUrl.replace(/^[a-z]+:\/\//, "").replace(/\.git$/, "");
}

// Mechanical edits to an upstream workflow, applied to the converted API form (a flat
// `Record<id, {class_type, inputs}>`) — far easier to write than the litegraph link
// rewiring, and the API form is what ships. Keyed by output name.
//
// These are generator code, like `generateAdapterCode` — `source-hash` does not cover
// them, so editing one and re-running reports "unchanged, skipping". Delete the target
// `.ts` to force a re-emit.
const PATCHES: Record<string, (workflow: ComfyUIWorkflow) => void> = {
  // The Krea-2 template runs the authored prompt through an LLM expansion and appends a style
  // LoRA's trigger word, each behind a switch, and sizes the latent from a ResolutionSelector.
  // konte's prompts are checked as written and it renders at the video's canvas, so the text and
  // the size become literals and the sampler reads the loader directly.
  image_krea2_turbo_t2i: (workflow) => {
    useLiteralPromptText(workflow);
    useUnswitchedModel(workflow);
    useLiteralLatentSize(workflow, "EmptyLatentImage");
    pruneUnreachable(workflow);
  },
};

// Replace an empty latent's linked width/height with literals, so the size lands as an adapter
// input. Whatever computed them is deleted once nothing else reads it.
function useLiteralLatentSize(
  workflow: ComfyUIWorkflow,
  classType = "EmptySD3LatentImage",
  width = 1280,
  height = 720,
): void {
  const latents = Object.entries(workflow).filter(
    ([, node]) =>
      node.class_type === classType &&
      Array.isArray(node.inputs.width) &&
      Array.isArray(node.inputs.height),
  );
  if (latents.length !== 1) {
    throw new Error(`Expected exactly one linked-size empty latent, found ${latents.length}`);
  }
  const latent = latents[0]![1];
  const sourceIds = new Set([
    (latent.inputs.width as [string, number])[0],
    (latent.inputs.height as [string, number])[0],
  ]);
  latent.inputs.width = width;
  latent.inputs.height = height;

  for (const sourceId of sourceIds) {
    const stillUsed = Object.values(workflow).some((node) =>
      Object.values(node.inputs).some((value) => Array.isArray(value) && value[0] === sourceId),
    );
    if (!stillUsed) delete workflow[sourceId];
  }
}

// Cut the encoder's text loose from whatever computed it, so the prompt lands as an adapter input.
function useLiteralPromptText(
  workflow: ComfyUIWorkflow,
  classType = "CLIPTextEncode",
  field = "text",
): void {
  const encoders = Object.values(workflow).filter(
    (node) => node.class_type === classType && Array.isArray(node.inputs[field]),
  );
  if (encoders.length !== 1) {
    throw new Error(`Expected exactly one linked-${field} ${classType}, found ${encoders.length}`);
  }
  encoders[0]!.inputs[field] = "";
}

// Read the sampler's model from the off branch of the ComfySwitchNode in front of it, leaving
// whatever the on branch adds (a LoRA) out of the graph.
function useUnswitchedModel(workflow: ComfyUIWorkflow): void {
  const samplers = Object.values(workflow).filter(
    (node) => node.class_type === "KSampler" && Array.isArray(node.inputs.model),
  );
  if (samplers.length !== 1) {
    throw new Error(`Expected exactly one KSampler, found ${samplers.length}`);
  }
  const sampler = samplers[0]!;
  const switchId = (sampler.inputs.model as [string, number])[0];
  const switchNode = workflow[switchId];
  if (switchNode?.class_type !== "ComfySwitchNode") {
    throw new Error(
      `Expected a ComfySwitchNode on KSampler.model, found ${switchNode?.class_type}`,
    );
  }
  const offBranch = switchNode.inputs.on_false;
  if (!Array.isArray(offBranch)) {
    throw new Error("Expected the model switch's on_false to be linked");
  }
  sampler.inputs.model = offBranch;
}

// Drop every node no output node reads, directly or transitively — what a literal retype just
// orphaned, plus a template's own dead ends (i2v ships an unwired ImageScaleToTotalPixels →
// GetImageSize pair). Each would otherwise survive as an adapter input that changes nothing.
function pruneUnreachable(workflow: ComfyUIWorkflow): void {
  const reachable = new Set<string>();
  const queue = Object.entries(workflow)
    .filter(([, node]) => node.class_type.startsWith("Save"))
    .map(([id]) => id);
  while (queue.length > 0) {
    const id = queue.pop()!;
    const node = workflow[id];
    if (!node || reachable.has(id)) continue;
    reachable.add(id);
    for (const value of Object.values(node.inputs)) {
      if (Array.isArray(value) && typeof value[0] === "string") queue.push(value[0]);
    }
  }
  for (const id of Object.keys(workflow)) {
    if (!reachable.has(id)) delete workflow[id];
  }
}

// A patch for a workflow this script no longer syncs is dead config: the sync loop never visits it,
// so nothing else would ever say so.
function orphanedConfigEntries(outputNames: ReadonlySet<string>): string[] {
  const maps: Record<string, Record<string, unknown>> = { PATCHES };
  return Object.entries(maps).flatMap(([mapName, map]) =>
    Object.keys(map)
      .filter((outputName) => !outputNames.has(outputName))
      .map((outputName) => `${mapName} has "${outputName}", which is not synced`),
  );
}

const HASH_RE = /^\/\/ source-hash: ([0-9a-f]{64})$/;

function sha256(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

// A workflow's content with its whitespace dropped. Editors and formatters touch a vendored copy's
// trailing newline, which must neither re-vendor it nor re-emit its adapter.
function canonicalJson(content: string): string {
  return JSON.stringify(JSON.parse(content));
}

function ensureRepo(source: GitSource, cloneDir: string): void {
  const label = sourceLabel(source.gitUrl);
  if (fs.existsSync(path.join(cloneDir, ".git"))) {
    console.log(`Updating ${label}...`);
    execSync(`git -C ${cloneDir} fetch --depth 1 origin`, { stdio: "inherit" });
    execSync(`git -C ${cloneDir} reset --hard origin/HEAD`, { stdio: "inherit" });
  } else {
    console.log(`Cloning ${label} (sparse, shallow)...`);
    fs.mkdirSync(path.dirname(cloneDir), { recursive: true });
    execSync(`git clone --depth 1 --filter=blob:none --sparse ${source.gitUrl} ${cloneDir}`, {
      stdio: "inherit",
    });
    const sparsePaths = [
      ...new Set(
        Object.keys(source.map)
          .map((p) => path.dirname(p))
          .filter((d) => d !== "."),
      ),
    ];
    if (sparsePaths.length > 0) {
      execSync(`git -C ${cloneDir} sparse-checkout set ${sparsePaths.join(" ")}`, {
        stdio: "inherit",
      });
    }
  }
}

// A workflow ready to generate from: its committed litegraph JSON (repo-relative), plus the
// provenance line the generated adapter carries.
type VendoredWorkflow = { outputName: string; file: string; provenance: string };

// Copy a git source's mapped workflows into its `WORKFLOW_DIR` subdirectory, byte for byte, after
// refreshing the clone. The copies are what the generator reads and what git records, so an
// upstream revision lands as a reviewable diff ahead of the adapters it regenerates.
function vendorGitSource(source: GitSource): VendoredWorkflow[] {
  const label = sourceLabel(source.gitUrl);
  const cloneDir = path.join(CLONE_DIR, label);
  ensureRepo(source, cloneDir);
  fs.mkdirSync(path.join(WORKFLOW_DIR, source.dir), { recursive: true });
  copyLicense(source, cloneDir, label);

  return Object.entries(source.map).map(([sourcePath, outputName]) => {
    const from = path.join(cloneDir, sourcePath);
    if (!fs.existsSync(from)) {
      console.error(`  Source not found: ${label} / ${sourcePath}`);
      process.exit(1);
    }
    const file = path.join(source.dir, `${outputName}.json`);
    const to = path.join(WORKFLOW_DIR, file);
    const content = fs.readFileSync(from, "utf-8");
    if (
      fs.existsSync(to) &&
      canonicalJson(fs.readFileSync(to, "utf-8")) === canonicalJson(content)
    ) {
      console.log(`  ${file}: unchanged`);
    } else {
      fs.writeFileSync(to, content, "utf-8");
      console.log(`  ${file}: vendored`);
    }
    const provenance = `${label} / ${sourcePath} (${source.license})`;
    return { outputName, file, provenance };
  });
}

// The vendored copies are redistributed, so the upstream notice travels with them.
function copyLicense(source: GitSource, cloneDir: string, label: string): void {
  const from = path.join(cloneDir, "LICENSE");
  if (!fs.existsSync(from)) {
    console.error(`  LICENSE not found in ${label}`);
    process.exit(1);
  }
  fs.copyFileSync(from, path.join(WORKFLOW_DIR, source.dir, "LICENSE"));
}

async function syncWorkflow(
  workflow: VendoredWorkflow,
  objectInfo: Record<string, ComfyUINodeDefinition>,
  managerClient: ComfyUIManagerClient,
): Promise<void> {
  const { outputName, provenance } = workflow;
  const sourceContent = fs.readFileSync(path.join(WORKFLOW_DIR, workflow.file), "utf-8");
  const sourceHash = sha256(canonicalJson(sourceContent));

  const outputJson = path.join(OUTPUT_DIR, `${outputName}.json`);
  const outputTs = path.join(OUTPUT_DIR, `${outputName}.ts`);

  if (fs.existsSync(outputTs)) {
    const firstLine = fs.readFileSync(outputTs, "utf-8").split("\n")[0] ?? "";
    const match = firstLine.match(HASH_RE);
    if (match && match[1] === sourceHash) {
      console.log(`  ${outputName}: unchanged, skipping`);
      return;
    }
  }

  const litegraph = JSON.parse(sourceContent) as LitegraphWorkflow;
  const { workflow: apiWorkflow, subgraphMeta } = convertLitegraphToApi(litegraph, objectInfo);
  PATCHES[outputName]?.(apiWorkflow);
  const apiJson = JSON.stringify(apiWorkflow, null, 2);

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(outputJson, apiJson + "\n", "utf-8");
  console.log(`  ${outputName}.json: updated`);

  const analysis = analyzeWorkflow(apiWorkflow, subgraphMeta);
  const hiddenInputs = extractHiddenSubgraphInputs(analysis, subgraphMeta);

  // Resolve the custom node packs this workflow uses (commented-out `nodes` scaffold),
  // mirroring `konte comfy import`. Best-effort — a Manager lacking the mapping API yields none.
  let nodePacks: string[] = [];
  try {
    const classToPack = await managerClient.resolveClassToPack(
      collectClassTypes(apiWorkflow, objectInfo),
    );
    nodePacks = [...new Set(classToPack.values())].sort();
  } catch {
    // Manager unavailable or no mapping API — skip the nodes scaffold.
  }

  const adapterCode = generateAdapterCode(
    outputName,
    `${outputName}.json`,
    analysis,
    hiddenInputs,
    nodePacks,
  );
  fs.writeFileSync(
    outputTs,
    `// source-hash: ${sourceHash}\n// source: ${provenance}\n${adapterCode}`,
    "utf-8",
  );
  console.log(`  ${outputName}.ts: generated`);
}

async function main(): Promise<void> {
  console.log("Vendoring workflows:");
  const workflows = GIT_SOURCES.flatMap(vendorGitSource);

  console.log(`\nConnecting to ComfyUI at ${COMFYUI_URL}...`);
  const client = new ComfyUIHttpClient(COMFYUI_URL);

  const reachable = await client.ping();
  if (!reachable) {
    console.error(`Error: ComfyUI server is not reachable at ${COMFYUI_URL}`);
    console.error("Please start ComfyUI before running this script.");
    process.exit(1);
  }

  console.log("Fetching /object_info...");
  const objectInfo = await client.getObjectInfo();
  console.log(`  Got ${Object.keys(objectInfo).length} node definitions`);

  const managerClient = new ComfyUIManagerClient(COMFYUI_URL, client);

  console.log("\nSyncing adapters:");
  for (const workflow of workflows) {
    await syncWorkflow(workflow, objectInfo, managerClient);
  }
  const orphaned = orphanedConfigEntries(new Set(workflows.map((w) => w.outputName)));
  if (orphaned.length > 0) {
    console.error("\nDead generator config:");
    for (const problem of orphaned) console.error(`  ${problem}`);
    process.exit(1);
  }
  console.log("\nDone.");
}

await main();
