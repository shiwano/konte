import type { Command } from "commander";
import {
  filterCatalog,
  loadAdapterCatalog,
  requiredInputNames,
} from "../../../core/adapter-catalog.js";
import {
  ASSET_SITES,
  type AdapterBackendKind,
  type AdapterMeta,
} from "../../../core/dsl/adapter.js";
import {
  backendSetupAdvice,
  backendSetupHint,
  configuredVendorBackends,
  isAdapterConfigured,
} from "../../../backends/backend-policy.js";
import { loadKonteConfig } from "../../../core/config.js";
import { catalogName, type AdapterCatalogEntry } from "../../../core/adapter-catalog.js";
import { ADAPTER_USES, assignedKey } from "../../../core/types/adapter-use.js";
import { ggenLocalAdvice } from "../../../ggen/devices.js";
import { KonteError, errorMessage } from "../../../core/errors.js";
import { singleLine } from "../../../core/truncate.js";
import type { KonteConfig, VendorBackendKind } from "../../../core/types/index.js";
import { requireWorkspaceRoot } from "../../context.js";
import { declareScope } from "../../scope.js";
import { renderTable } from "../../table.js";

const BACKENDS: readonly AdapterBackendKind[] = ["ggen", "comfy", "fal", "local", "file"];
const KINDS: readonly AdapterMeta["mediaType"][] = ["image", "video", "audio"];

export function formatSites(allowedIn: AdapterMeta["allowedIn"], separator: string): string {
  if (!ASSET_SITES.every((site) => allowedIn.includes(site))) return allowedIn.join(separator);
  return [
    "any",
    ...allowedIn.filter((site) => !(ASSET_SITES as readonly string[]).includes(site)),
  ].join(separator);
}

function parseChoice<T extends string>(value: string, choices: readonly T[], flag: string): T {
  if (!(choices as readonly string[]).includes(value)) {
    throw new KonteError(
      "VALIDATION_FAILED",
      `Invalid ${flag} "${value}": expected one of ${choices.join(", ")}`,
    );
  }
  return value as T;
}

interface BackendPolicy {
  // null when konte.config.json could not be read: nothing is known about the vendors, so nothing
  // is hidden and nothing is claimed.
  configured: readonly VendorBackendKind[] | null;
  config: KonteConfig | null;
  error: string | null;
}

// An adapter no vendor policy speaks about, so it is always listed — the same pair the generate
// gate exempts (see isVendorBackendAsset).
function isExemptAdapter(
  backend: AdapterBackendKind,
): backend is Exclude<AdapterBackendKind, VendorBackendKind> {
  return backend === "file" || backend === "local";
}

// The default listing narrows to the configured vendors. Read from konte.config.json and
// the credentials already in the environment, never from a connectivity probe. A config that
// fails to load is reported and stepped over, so a mid-edit config still lists adapters.
export async function backendPolicy(workspaceRoot: string): Promise<BackendPolicy> {
  try {
    const config = await loadKonteConfig(workspaceRoot);
    return { configured: configuredVendorBackends(config), config, error: null };
  } catch (error) {
    return { configured: null, config: null, error: errorMessage(error) };
  }
}

export function registerAdapterListCommand(program: Command): void {
  const list = program
    .command("list")
    .description("List the adapters an asset() can use")
    .addHelpText(
      "after",
      "\nLists the adapters an asset() can use: the prebuilt ones konte ships (imported from\n" +
        '"konte" as adapters.<name>) and the workspace\'s own under adapters/ (imported by the\n' +
        "workspace-root specifier in the IMPORT column, which carries a .js extension).\n" +
        "ASSIGNED names the assigned.<use> keys `konte adapter assign` gave the adapter, which\n" +
        "lists it first. INPUTS names the adapter's required inputs; what it can pin or carry beyond them is in\n" +
        "its description and `adapter show`.\n" +
        "\nOnly the backends this workspace has configured are listed (plus file and local, which\n" +
        "need none), less an adapter whose every use `konte adapter assign` gave another. A backend is configured by\n" +
        "comfy.comfyui.url in konte.config.json or COMFY_API_KEY (comfy), or by its credential\n" +
        "(fal: FAL_KEY). --all lists the rest too.\n" +
        "\nExamples:\n" +
        "  konte adapter list                    Every adapter the workspace allows\n" +
        "  konte adapter list --backend comfy    Only the workspace's ComfyUI adapters\n" +
        "  konte adapter list --kind audio       Only adapters that produce audio\n" +
        "  konte adapter list --all              Include backends this workspace has not configured",
    )
    .option(`--backend <kind>`, `Filter by backend (${BACKENDS.join(", ")})`)
    .option(`--kind <media>`, `Filter by output media (${KINDS.join(", ")})`)
    .option("--all", "Include backends this workspace has not configured")
    .action(async (opts: { backend?: string; kind?: string; all?: boolean }) => {
      const workspaceRoot = requireWorkspaceRoot();
      const backend = opts.backend ? parseChoice(opts.backend, BACKENDS, "--backend") : undefined;
      const kind = opts.kind ? parseChoice(opts.kind, KINDS, "--kind") : undefined;

      const catalog = await loadAdapterCatalog(workspaceRoot);
      // Read whatever --all does: the flag widens the LISTING, and reporting every vendor as
      // configured because of it would answer "what may this workspace spend on" with a flag.
      const { config, error: policyError } = await backendPolicy(workspaceRoot);
      // An explicit --backend is an explicit ask: honour it, and say so if it is unconfigured.
      const narrow = config !== null && !opts.all && !backend;
      const selected = filterCatalog(catalog.entries, { backend, kind });
      const unusable = (e: AdapterCatalogEntry): boolean =>
        config !== null && !isAdapterConfigured(e.meta, config);
      const vendorsOf = (list: AdapterCatalogEntry[]): VendorBackendKind[] => [
        ...new Set(list.map((e) => e.meta.backend as VendorBackendKind)),
      ];
      const configured = narrow ? selected.filter((e) => !unusable(e)) : selected;
      const hiddenBackends = narrow ? vendorsOf(selected.filter(unusable)) : [];
      const hiddenByPolicy = selected.length - configured.length;
      // An adapter whose every use another adapter is assigned to is reached only by a direct import.
      const assignedNames = new Set(Object.values(config?.assignedAdapters ?? {}));
      const displaced = (e: AdapterCatalogEntry): boolean =>
        !assignedNames.has(catalogName(e)) &&
        (e.meta.uses ?? []).length > 0 &&
        e.meta.uses!.every((use) => config?.assignedAdapters?.[use] !== undefined);
      const assignedKeys = (e: AdapterCatalogEntry): string[] =>
        ADAPTER_USES.filter((use) => config?.assignedAdapters?.[use] === catalogName(e)).map(
          assignedKey,
        );
      const entries = (narrow ? configured.filter((e) => !displaced(e)) : configured)
        .map((entry) => ({ entry, assigned: assignedKeys(entry) }))
        .sort((a, b) => Number(b.assigned.length > 0) - Number(a.assigned.length > 0));
      const hiddenByAssignment = configured.length - entries.length;
      const unconfiguredAsk =
        !opts.all && backend && !isExemptAdapter(backend) && selected.some(unusable)
          ? (backend as VendorBackendKind)
          : null;
      // A widened listing still has to say what generate would refuse. Without this, --all reads as
      // "all of this is spendable" — the flag would answer "what may this workspace spend on",
      // which is the one question it must not touch.
      const shownUnconfigured = narrow ? [] : entries.map((e) => e.entry).filter(unusable);
      if (entries.length === 0) {
        console.log("No adapters found.");
      } else {
        const rows = entries.map(({ entry, assigned }) => ({
          ADAPTER: catalogName(entry),
          BACKEND: entry.meta.backend,
          MEDIA: entry.meta.mediaType,
          ASSIGNED: assigned.join(", ") || "-",
          INPUTS: requiredInputNames(entry.meta).join(", ") || "-",
          IMPORT: entry.importFrom,
          SITES: formatSites(entry.meta.allowedIn, ","),
          // The last column, so its length costs the table no alignment.
          DESCRIPTION: singleLine(
            entry.meta.description || "(none — add a description to the adapter)",
          ),
        }));
        console.log(renderTable(rows));
        // The IMPORT column is a specifier, not an import statement — every adapter is a named
        // export, so spell the form here rather than let a bare path misread as a default import.
        console.log(
          '\nImport: workspace adapters are named exports — `import { <ADAPTER> } from "<IMPORT>"`.\n' +
            '        Prebuilt ones come from `import { adapters } from "konte"` (used as adapters.<name>).',
        );
      }

      const footer: string[] = [];
      // Whenever the policy would otherwise have had a say — it is why the listing was not
      // narrowed, and why an explicit --backend carries no marker.
      if (policyError) {
        footer.push(
          `! konte.config.json failed to load, so no backend could be ruled out — every one is listed: ${policyError}`,
        );
      }
      if (hiddenByPolicy > 0) {
        footer.push(
          `... and ${hiddenByPolicy} on a backend this workspace has not configured — use --all, or ` +
            backendSetupAdvice(hiddenBackends),
        );
      }
      if (hiddenByAssignment > 0) {
        footer.push(
          `... and ${hiddenByAssignment} whose every use is assigned to another adapter — use --all, or \`konte adapter assign\` for each use's adapter and the others it can take`,
        );
      }
      if (unconfiguredAsk) {
        footer.push(
          `! ${unconfiguredAsk} is not configured, so generate will refuse these — ${backendSetupHint(unconfiguredAsk)}`,
        );
      } else if (shownUnconfigured.length > 0) {
        footer.push(
          `! ${shownUnconfigured.length} of these are on a backend this workspace has not configured, ` +
            `so generate will refuse them — ${backendSetupAdvice(vendorsOf(shownUnconfigured))}`,
        );
      }
      const ggen = entries.map((e) => e.entry).filter((e) => e.meta.backend === "ggen");
      if (config !== null && ggen.length > 0) {
        const advice = await ggenLocalAdvice(
          config.ggen,
          ggen.map((e) => ({ operation: e.meta.ref, mediaType: e.meta.mediaType })),
        );
        if (advice) footer.push(`! ${advice}`);
      }
      for (const error of catalog.errors) {
        footer.push(`! ${error.file} failed to load: ${error.message}`);
      }

      if (footer.length > 0) {
        console.log(`\n${footer.join("\n")}`);
      }
    });

  declareScope(list, { scope: "workspace", skipTypeCheck: true });
}
