import { existsSync, readFileSync } from "node:fs";
import * as path from "node:path";
import { pathToFileURL } from "node:url";
import type { AnyAssetAdapter } from "./dsl/adapter.js";
import { bindAssignedAdapters } from "./dsl/assigned.js";

const ASSIGNED_MODULE = "assigned.ts";

export function assignedModulePath(workspaceRoot: string): string {
  return path.join(workspaceRoot, ".konte", ASSIGNED_MODULE);
}

export const HEADER_PREFIX = "// assignedAdapters: ";

export function recordedAssignments(file: string): string | null {
  if (!existsSync(file)) return null;
  const header = readFileSync(file, "utf-8").split("\n")[1] ?? "";
  return header.startsWith(HEADER_PREFIX) ? header.slice(HEADER_PREFIX.length) : null;
}

let boundVersion: string | null = null;

function versionOf(workspaceRoot: string): string {
  const file = assignedModulePath(workspaceRoot);
  return `${file}\n${recordedAssignments(file) ?? ""}`;
}

/** After the project's modules are evicted: the bound adapters are the evicted instances. */
export function invalidateAssignmentBinding(): void {
  boundVersion = null;
}

/**
 * `unbound` before the first binding or after an eviction, `stale` once the generated `.konte/assigned.ts` records
 * another assignment than the one bound — a definition built on the bound one is stale.
 */
export function assignmentBinding(workspaceRoot: string): "unbound" | "bound" | "stale" {
  if (boundVersion === null) return "unbound";
  return versionOf(workspaceRoot) === boundVersion ? "bound" : "stale";
}

/**
 * Binds `assigned` to the workspace's generated `.konte/assigned.ts`, which the type-check and
 * `konte adapter assign` write. Run after the project's modules are evicted, it re-evaluates the
 * workspace adapters it imports, as the definitions do.
 */
// Bun keeps a module whose evaluation failed under its URL, so a retry is imported under another.
let failedImports = 0;

export async function bindWorkspaceAssignments(workspaceRoot: string): Promise<void> {
  const file = assignedModulePath(workspaceRoot);
  const recorded = recordedAssignments(file);
  if (recorded === null) {
    bindAssignedAdapters({});
  } else {
    // A changed assignment is a new module: the query keys it apart from the one already imported.
    const url = `${pathToFileURL(file).href}?v=${encodeURIComponent(recorded)}&retry=${failedImports}`;
    let mod: Record<string, unknown>;
    try {
      mod = (await import(url)) as Record<string, unknown>;
    } catch (error) {
      failedImports++;
      throw error;
    }
    bindAssignedAdapters((mod.assignedAdapters ?? {}) as Partial<Record<string, AnyAssetAdapter>>);
  }
  boundVersion = versionOf(workspaceRoot);
}
