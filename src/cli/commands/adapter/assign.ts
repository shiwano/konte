import type { Command } from "commander";
import {
  assignableEntry,
  syncAssignedModule,
  useRows,
  type UseRow,
} from "../../../core/adapter-assignment.js";
import { isAdapterConfigured } from "../../../backends/backend-policy.js";
import { catalogName, loadAdapterCatalog } from "../../../core/adapter-catalog.js";
import {
  loadKonteConfig,
  loadKonteConfigLayers,
  saveKonteConfigLayer,
} from "../../../core/config.js";
import { KonteError } from "../../../core/errors.js";
import {
  ADAPTER_USES,
  assignedKey,
  isAdapterUse,
  type AdapterUse,
} from "../../../core/types/adapter-use.js";
import { NO_FLAG_DESCRIPTION, confirmAction } from "../../confirm.js";
import { requireWorkspaceRoot } from "../../context.js";
import { declareScope } from "../../scope.js";
import { renderTable } from "../../table.js";

function parseUse(value: string): AdapterUse {
  if (!isAdapterUse(value)) {
    throw new KonteError(
      "VALIDATION_FAILED",
      `Invalid use "${value}": expected one of ${ADAPTER_USES.join(", ")}`,
    );
  }
  return value;
}

function printTable(rows: readonly UseRow[]): void {
  console.log(
    renderTable(
      rows.map((row) => ({
        USE: row.use,
        ASSIGNED: row.assigned ?? (row.candidates.length === 0 ? "(no adapter)" : "-"),
        DSL: `assigned.${assignedKey(row.use)}`,
        ALSO:
          row.candidates
            .map(catalogName)
            .filter((name) => name !== row.assigned)
            .map((name, i) => (i === 0 && row.assigned === null ? `${name} (recommended)` : name))
            .join(", ") || "-",
      })),
    ),
  );
}

async function saveAssignments(
  workspaceRoot: string,
  changes: Partial<Record<AdapterUse, string>>,
): Promise<void> {
  const { shared } = await loadKonteConfigLayers(workspaceRoot);
  await saveKonteConfigLayer(workspaceRoot, "shared", {
    ...shared,
    assignedAdapters: { ...shared.assignedAdapters, ...changes },
  });
  await syncAssignedModule(workspaceRoot);
}

export function registerAdapterAssignCommand(program: Command): void {
  const assign = program
    .command("assign")
    .description("Assign the adapter each production step's assigned.<use> resolves to")
    .argument("[use]", `A production step (${ADAPTER_USES.join(", ")})`)
    .argument("[adapter]", "The adapter, as `konte adapter list` names it")
    .addHelpText(
      "after",
      "\nA definition reaches a production step's adapter as `assigned.<use>` (`assigned.imageDesign`\n" +
        "for image.design), resolved through konte.config.json's assignedAdapters. With no argument,\n" +
        "prints each use, its adapter and the others it can take. --recommended assigns every\n" +
        "unassigned use the adapter konte recommends for it on the backends this workspace runs,\n" +
        "a local one first. Replacing an assignment makes every take built on it definition-stale.\n" +
        "\nExamples:\n" +
        "  konte adapter assign                                  Each use and its adapter\n" +
        "  konte adapter assign --recommended                    Assign every unassigned use\n" +
        "  konte adapter assign image.design adapters.ggenMossImage  Assign one use",
    )
    .option("--recommended", "Assign every unassigned use its recommended adapter")
    .option("--no", NO_FLAG_DESCRIPTION)
    .action(
      async (
        useArg: string | undefined,
        adapterArg: string | undefined,
        opts: { recommended?: boolean; yes?: boolean; no?: boolean },
      ) => {
        const workspaceRoot = requireWorkspaceRoot();
        const config = await loadKonteConfig(workspaceRoot);
        const catalog = await loadAdapterCatalog(workspaceRoot);
        const configured =
          (c: typeof config) => (meta: Parameters<typeof isAdapterConfigured>[0]) =>
            isAdapterConfigured(meta, c);

        if (opts.recommended) {
          if (useArg) {
            throw new KonteError(
              "VALIDATION_FAILED",
              "--recommended assigns every unassigned use, so it takes no <use>",
            );
          }
          const { local } = await loadKonteConfigLayers(workspaceRoot);
          const changes = Object.fromEntries(
            useRows(catalog.entries, config, configured(config)).flatMap((row) => {
              if (row.assigned !== null || !row.recommended) return [];
              if (localAssignment(local, row.use) !== undefined) return [];
              const name = catalogName(row.recommended);
              // Refuses a name two workspace files export before it is saved.
              assignableEntry(row.use, name, catalog.entries, configured(config));
              return [[row.use, name]];
            }),
          ) as Partial<Record<AdapterUse, string>>;
          if (Object.keys(changes).length > 0) await saveAssignments(workspaceRoot, changes);
          const saved = await loadKonteConfig(workspaceRoot);
          const rows = useRows(catalog.entries, saved, configured(saved));
          printTable(rows);
          const assigned = Object.keys(changes);
          console.log(
            assigned.length === 0
              ? "\nEvery use with an adapter was already assigned."
              : `\nAssigned ${assigned.join(", ")}.\n\nNext steps:\n` +
                  "  (tell the human) — name each use's adapter and the ALSO adapters it could take instead; change one only when they ask, with konte adapter assign <use> <adapter>",
          );
          return;
        }

        if (!useArg) {
          const rows = useRows(catalog.entries, config, configured(config));
          printTable(rows);
          if (rows.some((row) => row.assigned === null && row.candidates.length > 0)) {
            console.log(
              "\nNext steps:\n  konte adapter assign --recommended — assign every unassigned use",
            );
          }
          return;
        }

        const use = parseUse(useArg);
        if (!adapterArg) {
          throw new KonteError(
            "VALIDATION_FAILED",
            `Name the adapter to assign ${use}: konte adapter assign ${use} <adapter>`,
          );
        }
        const entry = assignableEntry(use, adapterArg, catalog.entries, configured(config));
        const name = catalogName(entry);
        const { local } = await loadKonteConfigLayers(workspaceRoot);
        const overridden = localAssignment(local, use);
        if (overridden !== undefined) {
          throw new KonteError(
            "VALIDATION_FAILED",
            overridden === null
              ? `konte.config.local.json unassigns ${use}, over konte.config.json — remove that entry there`
              : `konte.config.local.json assigns ${use} to ${overridden}, over konte.config.json — change or remove it there`,
          );
        }
        const current = config.assignedAdapters?.[use];
        if (current === name) {
          console.log(`${use} is already assigned to ${name}.`);
          return;
        }
        if (
          current !== undefined &&
          !(await confirmAction(
            `${use} moves from ${current} to ${name}: a definition passing assigned.${assignedKey(use)} an input ${name} does not take fails the type check until fixed, and every take built on it goes definition-stale — generate remakes the undecided ones, and an accepted one stands until a reroll beside it is accepted.`,
            opts,
          ))
        ) {
          console.log("Not assigned.");
          return;
        }
        await saveAssignments(workspaceRoot, { [use]: name });
        console.log(`Assigned ${use} to ${name} (assigned.${assignedKey(use)}).`);
        if (current !== undefined) {
          console.log(
            `\nNext steps:\n  konte status — a type error names an input ${name} does not take; fix those, then generate remakes the undecided takes, and konte reroll replaces an accepted one once its new take is accepted`,
          );
        }
      },
    );

  declareScope(assign, { scope: "workspace", skipTypeCheck: true });
}

// The value konte.config.local.json sets for a use, which wins over the shared layer: a name, null
// (unassigned there), or undefined when it does not set one.
function localAssignment(local: unknown, use: AdapterUse): string | null | undefined {
  const assigned = (local as { assignedAdapters?: Record<string, string | null> } | null)
    ?.assignedAdapters;
  return assigned && use in assigned ? assigned[use] : undefined;
}
