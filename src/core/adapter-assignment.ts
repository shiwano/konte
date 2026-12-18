import * as fs from "node:fs/promises";
import * as path from "node:path";
import { catalogName, loadAdapterCatalog, type AdapterCatalogEntry } from "./adapter-catalog.js";
import { writeFileAtomic } from "./atomic-write.js";
import { loadKonteConfig } from "./config.js";
import { HEADER_PREFIX, assignedModulePath, recordedAssignments } from "./assigned-binding.js";
import type { AdapterBackendKind, AdapterMeta } from "./dsl/adapter.js";
import { KonteError } from "./errors.js";
import { ADAPTER_USES, assignedKey, type AdapterUse } from "./types/adapter-use.js";
import type { KonteConfig } from "./types/config.js";
import type { AssetDefinition } from "./types/index.js";

type Assignments = Partial<Record<AdapterUse, string>>;

/** Whether `generate` would take an adapter's assets — the backend policy's `isAdapterConfigured`. */
export type IsConfigured = (meta: AdapterMeta) => boolean;

// A recommendation prefers what runs on hardware the workspace already has over a vendor's.
const BACKEND_ORDER: readonly AdapterBackendKind[] = ["ggen", "comfy", "fal"];

function backendRank(entry: AdapterCatalogEntry): number {
  const rank = BACKEND_ORDER.indexOf(entry.meta.backend);
  return rank === -1 ? BACKEND_ORDER.length : rank;
}

/** The adapters the workspace can assign to `use`, by backend, then recommended ones first. */
function candidatesFor(
  use: AdapterUse,
  entries: readonly AdapterCatalogEntry[],
  configured: IsConfigured,
): AdapterCatalogEntry[] {
  const recommended = (e: AdapterCatalogEntry) => (e.meta.recommendedFor?.includes(use) ? 0 : 1);
  return entries
    .filter((e) => e.meta.uses?.includes(use) && configured(e.meta))
    .sort(
      (a, b) =>
        backendRank(a) - backendRank(b) ||
        recommended(a) - recommended(b) ||
        a.name.localeCompare(b.name),
    );
}

export interface UseRow {
  use: AdapterUse;
  assigned: string | null;
  recommended: AdapterCatalogEntry | null;
  candidates: AdapterCatalogEntry[];
}

export function useRows(
  entries: readonly AdapterCatalogEntry[],
  config: KonteConfig,
  configured: IsConfigured,
): UseRow[] {
  return ADAPTER_USES.map((use) => {
    const candidates = candidatesFor(use, entries, configured);
    return {
      use,
      assigned: config.assignedAdapters?.[use] ?? null,
      recommended: candidates[0] ?? null,
      candidates,
    };
  });
}

// The adapter `name` names: a workspace export, or a built-in with or without `adapters.`. Two
// workspace files exporting one name leave it naming neither.
function findAssignable(
  name: string,
  entries: readonly AdapterCatalogEntry[],
): AdapterCatalogEntry | undefined {
  const bare = name.replace(/^adapters\./, "");
  const matches = entries.filter(
    (e) => catalogName(e) === name || (e.importFrom === "konte" && e.name === bare),
  );
  if (matches.length > 1) {
    throw new KonteError(
      "VALIDATION_FAILED",
      `"${name}" is exported by ${matches.length} adapter files; rename one so an assignment names one adapter`,
      matches.map((e) => e.importFrom),
    );
  }
  return matches[0];
}

/** The catalog entry `name` (as `konte adapter list` writes it) names, checked against `use`. */
export function assignableEntry(
  use: AdapterUse,
  name: string,
  entries: readonly AdapterCatalogEntry[],
  configured: IsConfigured,
): AdapterCatalogEntry {
  const entry = findAssignable(name, entries);
  const options = candidatesFor(use, entries, configured).map(catalogName);
  const choices = options.length > 0 ? [`${use} takes: ${options.join(", ")}`] : [];
  if (!entry) {
    throw new KonteError(
      "ADAPTER_NOT_FOUND",
      `"${name}" is not an adapter \`konte adapter list\` names`,
      choices,
    );
  }
  if (!entry.meta.uses?.includes(use)) {
    throw new KonteError(
      "VALIDATION_FAILED",
      `${catalogName(entry)} does not declare ${use} among its uses (${entry.meta.uses?.join(", ") || "none"})`,
      choices,
    );
  }
  if (!configured(entry.meta)) {
    throw new KonteError(
      "VALIDATION_FAILED",
      `${catalogName(entry)} runs on ${entry.meta.backend}, which this workspace has not configured`,
      choices,
    );
  }
  return entry;
}

// What the generated module records of an assignment: a workspace adapter with the file it is
// imported from, so moving the file regenerates the module.
function recordOf(
  assignments: Assignments,
  entries?: ReadonlyMap<AdapterUse, AdapterCatalogEntry>,
): string {
  return JSON.stringify(
    Object.fromEntries(
      Object.entries(assignments).map(([use, name]) => {
        const entry = entries?.get(use as AdapterUse);
        return [
          use,
          entry && entry.importFrom !== "konte" ? `${name} from ${entry.importFrom}` : name,
        ];
      }),
    ),
  );
}

function assignedModuleSource(
  assignments: Assignments,
  entries: ReadonlyMap<AdapterUse, AdapterCatalogEntry>,
): string {
  // A workspace adapter is imported under a name of konte's, so no export name can collide.
  const imports = new Map<string, Map<string, string>>();
  const members: [string, string][] = [];
  let builtIn = false;
  for (const use of ADAPTER_USES) {
    const entry = entries.get(use);
    if (!entry) continue;
    if (entry.importFrom === "konte") {
      builtIn = true;
      members.push([assignedKey(use), `adapters.${entry.name}`]);
      continue;
    }
    const names = imports.get(entry.importFrom) ?? new Map<string, string>();
    const local = names.get(entry.name) ?? `workspaceAdapter${members.length}`;
    names.set(entry.name, local);
    imports.set(entry.importFrom, names);
    members.push([assignedKey(use), local]);
  }
  const lines = [
    "// Generated by konte from konte.config.json — `konte adapter assign` changes it.",
    `${HEADER_PREFIX}${recordOf(assignments, entries)}`,
    ...(builtIn ? ['import { adapters } from "konte";'] : []),
    ...[...imports].map(
      ([from, names]) =>
        `import { ${[...names].map(([name, local]) => `${name} as ${local}`).join(", ")} } from "${from}";`,
    ),
    "",
    "export const assignedAdapters = {",
    ...members.map(([key, ref]) => `  ${key}: ${ref},`),
    "};",
    "",
    'declare module "konte" {',
    "  interface AssignedAdapters {",
    ...members.map(([key, ref]) => `    ${key}: typeof ${ref};`),
    "  }",
    "}",
    "",
  ];
  return lines.join("\n");
}

/**
 * Brings `.konte/assigned.ts` in line with `assignedAdapters`, writing it only when it changes.
 * An assignment naming an adapter that is gone is refused.
 */
export async function syncAssignedModule(
  workspaceRoot: string,
  config?: KonteConfig,
): Promise<void> {
  const assignments = (config ?? (await loadKonteConfig(workspaceRoot))).assignedAdapters ?? {};
  const file = assignedModulePath(workspaceRoot);
  const builtInOnly = Object.values(assignments).every((name) => name?.startsWith("adapters."));
  if (builtInOnly && recordedAssignments(file) === recordOf(assignments)) return;

  const named = Object.entries(assignments) as [AdapterUse, string][];
  const entries = new Map<AdapterUse, AdapterCatalogEntry>();
  if (named.length > 0) {
    const catalog = await loadAdapterCatalog(workspaceRoot);
    for (const [use, name] of named) {
      const entry = findAssignable(name, catalog.entries);
      if (!entry) {
        throw new KonteError(
          "ADAPTER_NOT_FOUND",
          `konte.config.json assigns ${use} to "${name}", which \`konte adapter list\` does not name`,
          [`konte adapter assign ${use} <adapter>`],
        );
      }
      entries.set(use, entry);
    }
  }
  const source = assignedModuleSource(assignments, entries);
  if ((await fs.readFile(file, "utf-8").catch(() => null)) === source) return;
  await fs.mkdir(path.dirname(file), { recursive: true });
  await writeFileAtomic(file, source);
}

/** The uses an adapter could be assigned to that have none. A config that fails to load has none. */
export async function unassignedUses(
  workspaceRoot: string,
  configured: (config: KonteConfig) => IsConfigured,
): Promise<AdapterUse[]> {
  const config = await loadKonteConfig(workspaceRoot).catch(() => null);
  if (!config) return [];
  const { entries } = await loadAdapterCatalog(workspaceRoot);
  return useRows(entries, config, configured(config))
    .filter((row) => row.assigned === null && row.candidates.length > 0)
    .map((row) => row.use);
}

// A workspace adapter's definition carries no name, only what its adapter wraps: the catalog
// entries on that backend wrapping it, for that media. A routed fal call names an endpoint under
// its adapter's.
function adaptersOf(
  def: AssetDefinition,
  entries: readonly AdapterCatalogEntry[],
): AdapterCatalogEntry[] {
  if (def.adapter?.id !== undefined) {
    return entries.filter((e) => e.importFrom === "konte" && e.name === def.adapter!.id);
  }
  if (def.kind === "file") return [];
  const ref =
    def.kind === "comfy" ? def.workflow : def.kind === "fal" ? def.endpointId : def.operation;
  const candidates = entries.filter(
    (e) =>
      e.meta.backend === def.kind && (def.kind === "comfy" || e.meta.mediaType === def.mediaType),
  );
  const exact = candidates.filter((e) => e.meta.ref === ref);
  if (exact.length > 0 || def.kind !== "fal") return exact;
  return candidates.filter((e) => ref.startsWith(`${e.meta.ref}/`));
}

/**
 * The adapter a definition was declared with, as `konte inspect` prints it: the `assigned.<use>`
 * it was reached through, else, for one serving a use, that use's assignment.
 */
export function definitionAdapterLine(
  def: AssetDefinition,
  entries: readonly AdapterCatalogEntry[],
  assignments: KonteConfig["assignedAdapters"],
): string | null {
  const matches = adaptersOf(def, entries);
  if (matches.length === 0) return null;
  const via = def.adapter?.assignedAs;
  return matches
    .map((entry) => {
      const name = catalogName(entry);
      if (via !== undefined) return `${name} (assigned.${assignedKey(via)})`;
      const notes = (entry.meta.uses ?? []).flatMap((use) => {
        const assigned = assignments?.[use];
        if (!assigned) return [];
        return [assigned === name ? `${use} is assigned the same` : `${use} is ${assigned}`];
      });
      return notes.length > 0 ? `${name} (imported directly: ${notes.join(", ")})` : name;
    })
    .join(" | ");
}
