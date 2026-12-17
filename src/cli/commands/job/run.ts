import * as path from "node:path";
import type { Command } from "commander";
import { NOTES_METADATA_KEY } from "../../../core/backend.js";
import { formatDuration } from "../../../core/format-duration.js";
import { isJobTerminal, JobManager } from "../../../core/job-manager.js";
import { sleep } from "../../../core/sleep.js";
import { linesSaidAt, readHeardSpeech } from "../../../core/speech-hearing.js";
import { checkVariant, formatFindings, measuredSilent } from "../../../core/variant-check.js";
import { speechLangOf } from "../../../core/select-definition.js";
import { queueSongAnalyses } from "../../../core/song-queue.js";
import { StateManager } from "../../../core/state/index.js";
import type { PatchFinalize } from "../../../core/patch-output.js";
import type { JobRecord } from "../../../core/types/index.js";
import { workerLogEnd, readWorkerLogSince } from "../../../worker/worker-log.js";
import { parsePositiveInt } from "../../parse-option.js";
import { requireVideoRoots } from "../../context.js";
import { JobRunnerGuard } from "../../job-runner.js";
import { loadDirectionIfPresent, loadStageDefinitions } from "../../../core/stage-definitions.js";

const POLL_INTERVAL_MS = 1000;

export function registerJobRunCommand(program: Command, pollIntervalMs = POLL_INTERVAL_MS): void {
  program
    .command("run")
    .description("Run the video's jobs until every one settles")
    .option("--timeout <seconds>", "Timeout in seconds")
    .addHelpText(
      "after",
      `
Blocks until every active job of the video settles, then prints what broke — a failed job, or a
variant finding: a take silent, or heard to drop or change its line — and, on the last line, the
outcome and the command that answers it.

Jobs run only while a \`konte job run\` lasts. The first in a workspace runs every video's jobs
until its own video's settle; a later one, in any video, takes over when it ends.

--timeout is a deadline on the whole command. On expiry it stops, names everything still in
flight and exits 1; nothing is cancelled, and the work in hand resumes on the next run.

Examples:
  konte job run                     Run every active job, then summarize the batch
  konte job run --timeout 600       Give up after 10 minutes, naming what is still running
`,
    )
    .action(async (opts: { timeout?: string }) => {
      const roots = requireVideoRoots();
      const jobManager = new JobManager(roots.video);
      const deadline = new Deadline(
        opts.timeout ? parsePositiveInt(opts.timeout, "--timeout") * 1000 : undefined,
      );

      const live = new LiveProgress({ renderRegion: Boolean(process.stderr.isTTY) });
      const runner = new JobRunnerGuard(roots.workspace);
      const warnings = new WorkerWarnings(roots.workspace, path.basename(roots.video), live);
      await warnings.start();
      const startedAt = Date.now();
      let observed: Observed;
      try {
        observed = await observe(jobManager, deadline, live, runner, warnings, pollIntervalMs);
      } finally {
        live.stop();
        await runner.stop();
      }
      const elapsedMs = Date.now() - startedAt;
      const { results, settledBefore } = observed;
      const found = await findingsOf(roots.video, results);

      if (results.length === 0) {
        console.log("No running or pending jobs — run `konte status`");
      } else {
        // Problems first, outcome last: the outcome line is the one a piped caller keeps.
        if (printProblemLines(results, found)) console.log("");
        for (const r of results) printExportOutput(r);
        console.log(formatRunSummary(results, elapsedMs, settledBefore));
      }
      await jobManager.markReported(results.filter((r) => !r.timedOut).map((r) => r.id));
      if (results.some((r) => r.timedOut || r.status === "failed")) process.exitCode = 1;
    });
}

interface Outcome {
  id: string;
  kind: JobRecord["kind"];
  address: string;
  status: JobRecord["status"];
  outputFiles: string[];
  error: string | null;
  // The take a patch step's output becomes, whose lines it owes; absent on every other job.
  patchSourceAddress?: string;
  notes: string[];
  // Still in flight when the deadline passed — not a failure.
  timedOut: boolean;
}

interface Observed {
  results: Outcome[];
  settledBefore: number;
}

async function observe(
  jobManager: JobManager,
  deadline: Deadline,
  live: LiveProgress,
  runner: JobRunnerGuard,
  warnings: WorkerWarnings,
  pollIntervalMs: number,
): Promise<Observed> {
  // An outcome already reported is history. One terminal but unreported is this run's to report,
  // counted as settled before it.
  const jobsAtStart = await jobManager.listJobs();
  const terminalAtStart = new Set(
    jobsAtStart.filter((j) => isJobTerminal(j.status)).map((j) => j.id),
  );
  // Another run may report a job this one watched in flight; it is still this run's outcome.
  const observedActive = new Set<string>();
  const timedOut = new Set<string>();

  let jobs = jobsAtStart;
  while (true) {
    // A take of the song is read by a job the worker queues once the take lands; a run that ended
    // in between would leave the song unread with nothing active to keep a run for.
    if ((await queueSongReadings(jobManager)).length > 0) {
      jobs = await jobManager.listJobs();
    }
    const active = jobs.filter((j) => !isJobTerminal(j.status));
    for (const j of active) observedActive.add(j.id);
    await warnings.drain();
    if (active.length === 0) break;
    // Checked after the drain test, so a queue that emptied exactly on the deadline reports its
    // results rather than a spurious "still running".
    if (deadline.expired) {
      for (const j of active) timedOut.add(j.id);
      break;
    }
    await runner.ensure();
    live.setHeader(formatRunHeader(active));
    live.setJobs(
      active
        .filter((j) => j.kind === "generation" && j.backendJobId != null)
        .map((j) => [j.id, formatJobLine(j)]),
    );
    await sleep(Math.min(pollIntervalMs, deadline.remainingMs() ?? pollIntervalMs));
    jobs = await jobManager.listJobs();
  }

  const results: Outcome[] = [];
  for (const job of jobs) {
    if (timedOut.has(job.id)) {
      results.push(outcomeOf(job, true, jobManager.videoRoot));
      continue;
    }
    if (!isJobTerminal(job.status)) continue;
    if (job.reportedAt != null && !observedActive.has(job.id)) continue;
    results.push(outcomeOf(job, false, jobManager.videoRoot));
  }
  const settledBefore = results.filter((r) => terminalAtStart.has(r.id)).length;
  return { results, settledBefore };
}

async function queueSongReadings(jobManager: JobManager): Promise<string[]> {
  const videoRoot = jobManager.videoRoot;
  return queueSongAnalyses({
    videoRoot,
    direction: await loadDirectionIfPresent(videoRoot).catch(() => null),
    state: (await StateManager.load(videoRoot)).getState(),
    jobManager,
  });
}

function outcomeOf(job: JobRecord, timedOut: boolean, videoRoot: string): Outcome {
  return {
    id: job.id,
    kind: job.kind,
    address: job.kind === "generation" ? job.address : standaloneLabel(job),
    status: job.status,
    outputFiles:
      timedOut || job.status !== "completed"
        ? []
        : job.kind === "generation"
          ? job.outputFiles
          : job.kind === "export" && job.outputFile
            ? [path.relative(process.cwd(), path.resolve(videoRoot, job.outputFile))]
            : [],
    error: timedOut ? null : job.error,
    timedOut,
    notes: timedOut || job.status !== "completed" ? [] : notesOf(job),
    ...(patchSourceOf(job) ? { patchSourceAddress: patchSourceOf(job) } : {}),
  };
}

function notesOf(job: JobRecord): string[] {
  const notes = job.kind === "generation" ? job.metadata[NOTES_METADATA_KEY] : undefined;
  return Array.isArray(notes) ? notes.map(String) : [];
}

function patchSourceOf(job: JobRecord): string | undefined {
  if (job.kind !== "generation") return undefined;
  return (job.metadata.patchFinalize as PatchFinalize | undefined)?.output?.sourceAddress;
}

// What a standalone job is called in the results: the thing it installs, since it has no address.
function standaloneLabel(job: JobRecord): string {
  if (job.kind === "comfy-model-download") return job.model.filename;
  if (job.kind === "comfy-node-install") return job.node.id;
  if (job.kind === "song-analysis") return job.address;
  return "";
}

// `--timeout` is a deadline on the whole command, not a per-job budget.
class Deadline {
  private readonly at: number | null;

  constructor(timeoutMs: number | undefined) {
    this.at = timeoutMs == null ? null : Date.now() + timeoutMs;
  }

  get expired(): boolean {
    return this.at !== null && Date.now() >= this.at;
  }

  // undefined means "no deadline set".
  remainingMs(): number | undefined {
    return this.at === null ? undefined : Math.max(1, this.at - Date.now());
  }
}

// The worker's warnings about this video since the run began — a status check failing, a job it
// cannot watch — printed where the agent reads them: in the run's own output.
class WorkerWarnings {
  private offset = 0;
  private readonly printed = new Set<string>();

  constructor(
    private readonly workspaceRoot: string,
    private readonly video: string,
    private readonly live: LiveProgress,
  ) {}

  async start(): Promise<void> {
    this.offset = await workerLogEnd(this.workspaceRoot);
  }

  async drain(): Promise<void> {
    const { entries, offset } = await readWorkerLogSince(this.workspaceRoot, this.offset);
    this.offset = offset;
    for (const { level, data } of entries) {
      if (level !== "warning" && level !== "error") continue;
      if (data.video !== this.video) continue;
      const line = formatWorkerWarning(data);
      if (this.printed.has(line)) continue;
      this.printed.add(line);
      this.live.log(line);
    }
  }
}

const WORKER_WARNINGS: Record<string, string> = {
  job_watch_failed: "the worker cannot watch it; it retries every few seconds",
  job_status_unconfirmed: "no successful status check for a while; still waiting",
  state_update_failed: "it settled, but its state may be stale — run `konte status`",
  cascade_submit_failed: "pending jobs could not be submitted; retrying",
};

function formatWorkerWarning(data: Record<string, unknown>): string {
  const event = String(data.event ?? "");
  const subject = [data.address, data.variantId ? `(${String(data.variantId)})` : null]
    .filter((p) => p != null && p !== "")
    .join(" ");
  const what = WORKER_WARNINGS[event] ?? event;
  const error = data.error ? `\n  ${String(data.error)}` : "";
  return `Warning: ${subject ? `${subject} — ` : ""}${what}${error}`;
}

interface RunSummary {
  total: number;
  completed: number;
  failed: number;
  cancelled: number;
  stillRunning: number;
}

function summarize(results: Outcome[]): RunSummary {
  return {
    total: results.length,
    completed: results.filter((r) => !r.timedOut && r.status === "completed").length,
    failed: results.filter((r) => !r.timedOut && r.status === "failed").length,
    cancelled: results.filter((r) => !r.timedOut && r.status === "cancelled").length,
    stillRunning: results.filter((r) => r.timedOut).length,
  };
}

function formatRunSummary(results: Outcome[], elapsedMs: number, settledBefore: number): string {
  const s = summarize(results);
  const parts = [
    `${s.completed} completed`,
    s.failed > 0 ? `${s.failed} failed` : null,
    s.cancelled > 0 ? `${s.cancelled} cancelled` : null,
    s.stillRunning > 0 ? `${s.stillRunning} still running` : null,
  ].filter((p) => p !== null);
  // The outcome and the one command that answers it share a line, so a caller piping through
  // `tail -1` keeps both.
  const before = settledBefore > 0 ? `, ${settledBefore} of them before this run` : "";
  return `${s.total} job(s) settled: ${parts.join(", ")} (${formatDuration(elapsedMs)}${before}) — run \`konte status\``;
}

// Only what the caller may have to act on — naming all 60 completions buries the two that broke.
function printProblemLines(results: Outcome[], found: ReadonlyMap<string, string>): boolean {
  let printed = false;
  for (const r of results) {
    if (!r.timedOut && r.status === "completed" && !found.has(r.id) && r.notes.length === 0) {
      continue;
    }
    printResultLine(r, found.get(r.id));
    printed = true;
  }
  return printed;
}

// The variant check's findings on each completed variant, by id: it landed, but not as written.
async function findingsOf(
  videoRoot: string,
  results: readonly Outcome[],
): Promise<Map<string, string>> {
  const landed = results.filter(
    (r) => r.kind === "generation" && !r.timedOut && r.status === "completed",
  );
  if (landed.length === 0) return new Map();
  const state = (await StateManager.load(videoRoot)).getState();
  const variants = landed.flatMap((r) => {
    const variant = state.assets[r.address]?.variants?.[r.id];
    return variant ? [{ r, variant }] : [];
  });
  // Only a take heard, measured silent, or a video with no track can carry a finding, and only it
  // needs the definition.
  const checkable = variants.filter(
    ({ r, variant }) =>
      readHeardSpeech(videoRoot, r.address, r.id, variant.outputHash) !== null ||
      measuredSilent(variant) ||
      (variant.media?.kind === "video" && variant.media.audio === null),
  );
  if (checkable.length === 0) return new Map();
  // The lines are the definition's: a run that cannot load it has nothing to read the takes against.
  const definitions = await loadStageDefinitions(videoRoot).catch(() => null);
  if (!definitions) return new Map();
  const lang = speechLangOf(definitions);
  const direction = await loadDirectionIfPresent(videoRoot).catch(() => null);
  const found = new Map<string, string>();
  for (const { r, variant } of checkable) {
    const findings = await checkVariant({
      videoRoot,
      state,
      address: r.address,
      variantId: r.id,
      variant,
      said: linesSaidAt(definitions, direction, r.patchSourceAddress ?? r.address),
      lang,
    });
    if (findings.length > 0) found.set(r.id, formatFindings(findings));
  }
  return found;
}

function printResultLine(r: Outcome, found?: string): void {
  if (r.timedOut) {
    console.log(`Job ${r.id}: still running (timeout reached)`);
    console.log(
      `  Run "konte job run" again to resume it, or "konte job cancel ${r.id}" to stop it.`,
    );
    return;
  }
  const label = r.address ? `${r.address} (${r.id})` : r.id;
  console.log(`Job ${label}: ${r.status}${found ? `, but ${found}` : ""}`);
  for (const note of r.notes) console.log(`  ${note}`);
  printExportOutput(r);
  if (r.error) {
    console.log(`  Error: ${r.error}`);
  }
}

function printExportOutput(r: Outcome): void {
  if (r.kind !== "export" || r.status !== "completed" || r.timedOut) return;
  for (const file of r.outputFiles) console.log(`Export ${r.id}: ${file}`);
}

// One live line per job: the address leads (what is being generated), the trailing variant id
// disambiguates rerolls that share an address. Elapsed is live-only, per formatDuration.
function formatJobLine(job: JobRecord): string {
  const address = job.kind === "generation" ? job.address : job.id;
  const progress = job.progress != null ? `  ${Math.round(job.progress)}%` : "";
  const elapsed = job.startedAt
    ? ` ${formatDuration(Date.now() - new Date(job.startedAt).getTime())}`
    : "";
  return `  ${address}${progress}${elapsed}  ${job.id}`;
}

// The live region's header: the total still in flight and its breakdown.
function formatRunHeader(active: readonly JobRecord[]): string {
  let running = 0;
  let pending = 0;
  let installing = 0;
  let exporting = 0;
  for (const j of active) {
    if (j.kind === "generation") {
      if (j.backendJobId != null) running++;
      else pending++;
    } else if (j.kind === "export") exporting++;
    else installing++;
  }
  const parts: string[] = [];
  if (running > 0) parts.push(`${running} running`);
  if (pending > 0) parts.push(`${pending} pending`);
  if (installing > 0) parts.push(`${installing} installing`);
  if (exporting > 0) parts.push(`${exporting} exporting`);
  const total = active.length;
  const breakdown = parts.length > 0 ? ` — ${parts.join(", ")}` : "";
  return `${total} job${total === 1 ? "" : "s"} in flight${breakdown}`;
}

// A bottom-anchored live status region on stderr: an optional header plus one line per active
// job, repainted in place each pass. Permanent output goes through `log()`, which prints above the
// region so the live lines stay pinned to the bottom. TTY-only — a piped stderr (`renderRegion`
// false) gets `log()` lines and no region at all. Each rendered line is clipped to the terminal
// width so none wraps, which would desync the cursor-up math.
class LiveProgress {
  private header = "";
  private jobs = new Map<string, string>();
  private renderedRows = 0;
  private readonly renderRegion: boolean;
  private readonly out: NodeJS.WriteStream = process.stderr;

  constructor(opts: { renderRegion?: boolean } = {}) {
    this.renderRegion = opts.renderRegion ?? Boolean(process.stderr.isTTY);
  }

  log(message: string): void {
    if (!this.renderRegion) {
      this.out.write(`${message}\n`);
      return;
    }
    this.clear();
    this.out.write(`${message}\n`);
    this.paint();
  }

  setHeader(text: string): void {
    if (!this.renderRegion || text === this.header) return;
    this.header = text;
    this.repaint();
  }

  setJobs(lines: Iterable<[string, string]>): void {
    if (!this.renderRegion) return;
    this.jobs = new Map(lines);
    this.repaint();
  }

  // Erase the region for good; the caller prints the authoritative summary afterwards.
  stop(): void {
    if (!this.renderRegion) return;
    this.clear();
    this.header = "";
    this.jobs.clear();
  }

  private repaint(): void {
    this.clear();
    this.paint();
  }

  private clear(): void {
    if (this.renderedRows === 0) return;
    this.out.write(`\x1b[${this.renderedRows}A\x1b[0J`);
    this.renderedRows = 0;
  }

  private paint(): void {
    const rows: string[] = [];
    if (this.header) rows.push(this.header);
    for (const line of this.jobs.values()) rows.push(line);
    if (rows.length === 0) return;
    const width = (this.out.columns ?? 80) - 1;
    this.out.write(rows.map((r) => `${clip(r, width)}\n`).join(""));
    this.renderedRows = rows.length;
  }
}

function clip(text: string, width: number): string {
  if (width < 1) return "";
  if (text.length <= width) return text;
  return `${text.slice(0, Math.max(0, width - 1))}…`;
}
