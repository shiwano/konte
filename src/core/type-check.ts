import * as fs from "node:fs";
import * as path from "node:path";
import { syncAssignedModule } from "./adapter-assignment.js";
import { loadKonteConfig } from "./config.js";
import { KonteError, errorMessage } from "./errors.js";
import { execFileAsync, isExecFileError } from "./exec-file.js";
import {
  MISSING_ADAPTER_REMEDY,
  retiredComfyRemedy,
  retiredModelRemedy,
} from "./missing-adapter.js";
import { VIDEO_MARKER, VIDEO_NAME_PATTERN, VIDEOS_DIR } from "./roots.js";
import { ensureTsc } from "./tsc-binary.js";

export interface TypeDiagnostic {
  file: string;
  line: number;
  column: number;
  code: string;
  message: string;
}

interface TypeCheckResult {
  success: boolean;
  errorCount: number;
  output: string;
  diagnostics: TypeDiagnostic[];
  /** Diagnostics belonging to a video other than the one in scope — reported, never fatal. */
  otherVideos: TypeDiagnostic[];
}

const ANSI_PATTERN = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");
const DIAGNOSTIC_PATTERN = /^(.+?)(?::(\d+):(\d+) -|\((\d+),(\d+)\):) error (TS\d+): (.+)$/;

function parseDiagnostics(output: string): TypeDiagnostic[] {
  const diagnostics: TypeDiagnostic[] = [];
  for (const raw of output.replace(ANSI_PATTERN, "").split("\n")) {
    const m = raw.match(DIAGNOSTIC_PATTERN);
    if (!m) continue;
    diagnostics.push({
      file: m[1]!,
      line: Number.parseInt((m[2] ?? m[4])!, 10),
      column: Number.parseInt((m[3] ?? m[5])!, 10),
      code: m[6]!,
      message: m[7]!,
    });
  }
  return diagnostics;
}

/**
 * Type-checks the whole workspace — every video, plus `adapters/` — from the workspace tsconfig.
 *
 * Only diagnostics that belong to the video in scope (or to shared workspace code) are fatal. A
 * broken `videos/ending/video.tsx` must not stop a command run against `videos/opening`, so its
 * diagnostics come back under `otherVideos` for the caller to mention and move on. Pass
 * `videoRoot: null` for a workspace-scoped command: then no single video's errors are fatal.
 */
export async function typeCheckWorkspace(
  workspaceRoot: string,
  videoRoot: string | null,
): Promise<TypeCheckResult> {
  const tscBin = await ensureTsc();

  const tsconfigPath = path.join(workspaceRoot, "tsconfig.json");
  if (!fs.existsSync(tsconfigPath)) {
    const { loadManagedTemplateContents } = await import("./generated/template-assets.js");
    const content = (await loadManagedTemplateContents())["tsconfig.json"];
    if (content) fs.writeFileSync(tsconfigPath, content, "utf-8");
  }

  // Incremental against a workspace-local build-info file: this check runs on every CLI
  // invocation, and a cold whole-workspace pass grows with the project while a warm one only
  // re-checks what changed. Verified against the managed native build: an unchanged broken
  // project keeps exiting non-zero and re-printing its diagnostics, so the gate stays sound.
  const buildInfoPath = path.join(workspaceRoot, ".konte", "tsc.tsbuildinfo");
  fs.mkdirSync(path.dirname(buildInfoPath), { recursive: true });

  // `assigned.*` is typed by the module the assignment generates. A config that fails to load is
  // reported by whatever reads it next.
  const config = await loadKonteConfig(workspaceRoot).catch(() => null);
  if (config) await syncAssignedModule(workspaceRoot, config);

  try {
    await execFileAsync(
      tscBin,
      ["--noEmit", "--pretty", "--incremental", "--tsBuildInfoFile", buildInfoPath],
      { cwd: workspaceRoot },
    );
    return { success: true, errorCount: 0, output: "", diagnostics: [], otherVideos: [] };
  } catch (err) {
    const failed = isExecFileError(err) ? err : null;
    const output = failed ? `${failed.stdout}${failed.stderr}`.trim() : "";
    if (!output) {
      const code = failed?.code ?? "unknown";
      const signal = failed?.signal;
      throw new KonteError(
        "TSC_SETUP_FAILED",
        `tsc execution failed (code: ${code}${signal ? `, signal: ${signal}` : ""}): ${errorMessage(err)}`,
      );
    }

    const all = parseDiagnostics(output);
    const otherVideos = all.filter((d) => isOtherVideo(d.file, workspaceRoot, videoRoot));
    const diagnostics = all.filter((d) => !otherVideos.includes(d));

    // tsc's own "Found N errors" counts every video; report only what is fatal here. It can still
    // fail with no parseable diagnostic (a config error), so an empty parse means one real error.
    const errorCount = all.length === 0 ? 1 : diagnostics.length;
    return { success: errorCount === 0, errorCount, output, diagnostics, otherVideos };
  }
}

const MISSING_MODULE_RE = /Cannot find module '([^']*)'/;
const MISSING_PROPERTY_RE = /Property '([^']*)' does not exist/;
const UNASSIGNED_RE = /does not exist on type 'AssignedAdapters'/;

const UNASSIGNED_REMEDY =
  "An `assigned.<use>` names a use no adapter is assigned to — `konte adapter assign --recommended` assigns every unassigned use.";

/** What to do about the diagnostics tsc's own message leaves the reader to guess. */
export function typeErrorRemedies(diagnostics: readonly TypeDiagnostic[]): string[] {
  const missing = diagnostics.flatMap((d) => {
    const specifier = d.code === "TS2307" ? MISSING_MODULE_RE.exec(d.message)?.[1] : undefined;
    return specifier === undefined ? [] : [specifier];
  });
  const successors = new Set(missing.map(retiredComfyRemedy).filter((r) => r !== null));
  const aliased = missing.some((s) => s.startsWith("konte/workspace/adapters/"));
  const dropped = new Set(
    diagnostics.flatMap((d) => {
      const name =
        d.code === "TS2339" || d.code === "TS2551"
          ? MISSING_PROPERTY_RE.exec(d.message)?.[1]
          : undefined;
      const remedy = name === undefined ? null : retiredModelRemedy(name);
      return remedy === null ? [] : [remedy];
    }),
  );
  const unassigned = diagnostics.some(
    (d) => (d.code === "TS2339" || d.code === "TS2551") && UNASSIGNED_RE.test(d.message),
  );
  return [
    ...(aliased ? [MISSING_ADAPTER_REMEDY] : []),
    ...successors,
    ...dropped,
    ...(unassigned ? [UNASSIGNED_REMEDY] : []),
  ];
}

// A diagnostic is demoted only when it belongs to another *video* — a directory under `videos/`
// that is really one (a legal name, carrying a state file). A half-made `videos/scratch/` that no
// command can select is nobody's sibling, so its errors stay fatal rather than being waved
// through as "some other video's problem".
function isOtherVideo(file: string, workspaceRoot: string, videoRoot: string | null): boolean {
  const rel = path.relative(
    path.join(workspaceRoot, VIDEOS_DIR),
    path.resolve(workspaceRoot, file),
  );
  if (rel === "" || rel.startsWith("..") || path.isAbsolute(rel)) return false;

  const name = rel.split(path.sep)[0]!;
  if (!VIDEO_NAME_PATTERN.test(name)) return false;

  const owner = path.join(workspaceRoot, VIDEOS_DIR, name);
  if (!fs.existsSync(path.join(owner, VIDEO_MARKER))) return false;

  return videoRoot === null || path.resolve(owner) !== path.resolve(videoRoot);
}
