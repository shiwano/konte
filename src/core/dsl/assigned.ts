import { KonteError } from "../errors.js";
import {
  ADAPTER_USES,
  assignedKey,
  type AdapterUse,
  type AssignedKey,
} from "../types/adapter-use.js";
import type { AnyAssetAdapter } from "./adapter.js";

/**
 * The adapter assigned to each production step, one member per use the workspace's
 * `konte.config.json` assigns. The workspace's generated `.konte/assigned.ts` declares them.
 */
export interface AssignedAdapters {}

const USE_OF_KEY: ReadonlyMap<string, AdapterUse> = new Map(
  ADAPTER_USES.map((use) => [assignedKey(use), use]),
);

// The workspace's assignment, bound by the loader before it imports a definition. A process
// serves one workspace, and a shot is built after its file is imported, so the binding outlives
// the import.
let bound: Partial<Record<AssignedKey, AnyAssetAdapter>> = {};

// Each assigned adapter as `assigned` hands it out: inheriting everything from it, and carrying the
// use it was reached through, which a definition built on it records.
export function bindAssignedAdapters(
  adapters: Partial<Record<AssignedKey, AnyAssetAdapter>>,
): void {
  bound = Object.fromEntries(
    Object.entries(adapters).flatMap(([key, adapter]) => {
      const use = USE_OF_KEY.get(key);
      if (!adapter || use === undefined) return [];
      const reached: AnyAssetAdapter = Object.create(adapter, { assignedAs: { value: use } });
      return [[key, reached]];
    }),
  );
}

/** `assigned.imageDesign` is the adapter `konte adapter assign` gave `image.design`. */
export const assigned: AssignedAdapters = new Proxy(
  {},
  {
    get(_target, key) {
      if (typeof key !== "string") return undefined;
      const use = USE_OF_KEY.get(key);
      if (use === undefined) return undefined;
      const adapter = bound[key as AssignedKey];
      if (adapter) return adapter;
      throw new KonteError(
        "ADAPTER_NOT_ASSIGNED",
        `assigned.${key}: no adapter is assigned to ${use}`,
        ["konte adapter assign --recommended"],
      );
    },
  },
) as AssignedAdapters;
