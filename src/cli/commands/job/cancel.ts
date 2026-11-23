import type { Command } from "commander";
import {
  assertValidAddressScope,
  isVariantIdArg,
  matchesAddressScope,
} from "../../../core/address.js";
import { KonteError, errorMessage } from "../../../core/errors.js";
import { isJobTerminal, isStrandedSubmit, JobManager } from "../../../core/job-manager.js";
import { StateManager } from "../../../core/state/index.js";
import { getBackendKindFromJob, resolveBackend } from "../../../backends/resolve-backend.js";
import { confirmAction, printAborted, NO_FLAG_DESCRIPTION } from "../../confirm.js";
import { requireVideoRoots } from "../../context.js";
import type { VideoRoots } from "../../../core/roots.js";
import type { JobRecord } from "../../../core/types/index.js";

const QUEUED_STATUSES: JobRecord["status"][] = ["pending", "queued"];
const isQueued = (job: JobRecord): boolean => QUEUED_STATUSES.includes(job.status);

type CancelResult = {
  jobId: string;
  outcome: "cancelled" | "skipped" | "failed";
  message: string;
};

function skipped(jobId: string, reason: string): CancelResult {
  return { jobId, outcome: "skipped", message: `Skipped ${jobId}: ${reason}` };
}

// Under --queued, a job whose submit began may have reached its backend.
function refusal(job: JobRecord, queuedOnly: boolean): string | null {
  if (isJobTerminal(job.status)) return `already in terminal state "${job.status}"`;
  if (!queuedOnly) return null;
  if (!isQueued(job)) return `"${job.status}", not queued`;
  if (job.kind === "generation" && job.submissionStartedAt != null) {
    return (
      `its submit to ${job.backendKind} began at ${job.submissionStartedAt} and may have reached ` +
      `it; check the backend, then cancel it by id without --queued`
    );
  }
  return null;
}

async function skippedRace(
  jobManager: JobManager,
  listed: JobRecord,
  queuedOnly: boolean,
): Promise<CancelResult> {
  const current = await jobManager.getJob(listed.id).catch(() => null);
  if (!current) return skipped(listed.id, "no longer exists");
  if (current.createdAt !== listed.createdAt) {
    return skipped(listed.id, "replaced by a new job since it was listed");
  }
  return skipped(listed.id, refusal(current, queuedOnly) ?? `moved to "${current.status}"`);
}

async function cancelOnBackend(job: JobRecord, roots: VideoRoots): Promise<void> {
  if (job.kind !== "generation" || !job.backendJobId) return;
  try {
    const backend = await resolveBackend(getBackendKindFromJob(job), roots, job);
    await backend.cancel(job.backendJobId);
  } catch (err) {
    console.warn(
      `Warning: failed to cancel backend job "${job.backendJobId}": ${errorMessage(err)}\n` +
        "The backend may still be running it; verify and stop it manually if needed.",
    );
  }
}

// `stranded` is judged on the record before the flip — a cancelled job is never running.
function describeCancelled(
  job: JobRecord,
  stranded: boolean,
  stateError: string | null,
): CancelResult {
  const jobId = job.id;
  const cancelled = (message: string): CancelResult => ({ jobId, outcome: "cancelled", message });
  switch (job.kind) {
    case "comfy-model-download":
      console.warn(
        `Cancelled comfy model download "${job.model.filename}". ` +
          "If the download already started, ComfyUI-Manager may finish it in the background " +
          "(harmless — the model is cached). Generation jobs needing this model will fail.",
      );
      return cancelled(`Comfy model download ${jobId} cancelled.`);
    case "comfy-node-install":
      return cancelled(`Comfy node install "${job.node.id}" ${jobId} cancelled.`);
    case "comfy-node-activate":
      return cancelled(`Comfy node activation ${jobId} cancelled.`);
    case "export":
      return cancelled(`Export job ${jobId} cancelled.`);
    case "song-analysis":
      return cancelled(`Song analysis job ${jobId} cancelled.`);
    case "generation":
      break;
  }

  const stateNote = stateError
    ? ` Its take ${job.variantId} was not marked cancelled in konte.state.json: ${stateError}.`
    : "";

  // A submit that began and saved no backendJobId leaves nothing here to cancel by.
  const midSubmit =
    !job.backendJobId && job.submissionStartedAt != null && job.backendKind !== "local";
  const submitNote = !midSubmit
    ? ""
    : stranded
      ? ` Its submit to ${job.backendKind} began at ${job.submissionStartedAt} and its submitter ` +
        `died before saving a backend job id, so nothing was cancelled there — it may be ` +
        `running; check the backend.`
      : ` Its submit to ${job.backendKind} is in flight: the submitter stops the backend job as ` +
        `soon as the submit returns, and \`konte job logs ${jobId}\` records it.`;

  return cancelled(`Generation job ${jobId} cancelled.${submitNote}${stateNote}`);
}

function isScopeArg(arg: string): boolean {
  if (isVariantIdArg(arg)) return false;
  try {
    assertValidAddressScope(arg);
    return true;
  } catch {
    return false;
  }
}

function jobAddress(job: JobRecord): string | null {
  return job.kind === "generation" || job.kind === "song-analysis" ? job.address : null;
}

export function registerJobCancelCommand(program: Command): void {
  program
    .command("cancel [targets...]")
    .description("Cancel jobs by id or address-scope")
    .addHelpText(
      "after",
      "\nEach target is a job id or an address-scope; a scope names every active job whose\n" +
        "address falls under it. --queued narrows to jobs not yet submitted (pending, queued)\n" +
        "and, with no target, takes every such job in the video.\n" +
        "\nExamples:\n" +
        "  konte job cancel v-abc123 v-def456         Cancel two jobs\n" +
        "  konte job cancel video:shot.03             Every active job under shot 03\n" +
        "  konte job cancel video --queued            Video-stage jobs not yet submitted\n" +
        "  konte job cancel --queued                  Every job in the video not yet submitted",
    )
    .option("--queued", "Only jobs not yet submitted (pending, queued)")
    .option("--no", NO_FLAG_DESCRIPTION)
    .action(async (targets: string[], opts: { yes?: boolean; no?: boolean; queued?: boolean }) => {
      if (targets.length === 0 && !opts.queued) {
        throw new KonteError(
          "INVALID_OPTION",
          "Name a job id or address-scope to cancel, or pass --queued for every job not yet submitted",
        );
      }
      const queuedOnly = opts.queued === true;
      const roots = requireVideoRoots();
      const jobManager = new JobManager(roots.video);

      const uniqueTargets = [...new Set(targets)];
      const scopes = uniqueTargets.filter(isScopeArg);
      const namedIds = uniqueTargets.filter((arg) => !isScopeArg(arg));

      const refused: CancelResult[] = [];
      const listed = new Map<string, JobRecord>();
      for (const id of namedIds) {
        let job: JobRecord;
        try {
          job = await jobManager.getJob(id);
        } catch (err) {
          const reason = err instanceof KonteError ? err.message : String(err);
          refused.push({ jobId: id, outcome: "failed", message: `Skipped ${id}: ${reason}` });
          continue;
        }
        const reason = refusal(job, queuedOnly);
        if (reason) refused.push(skipped(id, reason));
        else listed.set(id, job);
      }

      const emptyScopes: string[] = [];
      if (scopes.length > 0 || targets.length === 0) {
        const active = (await jobManager.listJobs()).filter(
          (job) => refusal(job, queuedOnly) === null,
        );
        if (targets.length === 0) for (const job of active) listed.set(job.id, job);
        for (const scope of scopes) {
          const matched = active.filter((job) => {
            const address = jobAddress(job);
            return address !== null && matchesAddressScope(address, scope);
          });
          if (matched.length === 0) emptyScopes.push(scope);
          for (const job of matched) listed.set(job.id, job);
        }
      }
      const uniqueIds = [...listed.keys()];

      for (const r of refused) console.log(r.message);
      const what = queuedOnly ? "queued job" : "active job";
      for (const scope of emptyScopes) console.log(`No ${what} under ${scope}.`);
      if (targets.length === 0 && uniqueIds.length === 0) console.log(`No ${what} in this video.`);
      if (refused.some((r) => r.outcome === "failed")) process.exitCode = 1;
      if (uniqueIds.length === 0) return;

      const confirmed = await confirmAction(
        uniqueIds.length === 1
          ? `Job "${uniqueIds[0]}" will be cancelled.`
          : `${uniqueIds.length} jobs will be cancelled: ${uniqueIds.join(", ")}.`,
        { yes: opts.yes, no: opts.no },
      );
      if (!confirmed) {
        printAborted();
        return;
      }

      // All flip in one transaction before any backend call — a worker could otherwise submit one
      // meanwhile. createdAt refuses a job re-created under its id since it was listed.
      const flipped = await jobManager.cancelWhere(
        uniqueIds,
        (job) =>
          job.createdAt === listed.get(job.id)?.createdAt && refusal(job, queuedOnly) === null,
      );
      const cancelledJobs: { after: JobRecord; stranded: boolean }[] = [];
      for (const id of uniqueIds) {
        const entry = flipped.get(id);
        if (!entry) {
          console.log((await skippedRace(jobManager, listed.get(id)!, queuedOnly)).message);
          continue;
        }
        cancelledJobs.push({ after: entry.after, stranded: isStrandedSubmit(entry.before) });
      }
      // Sent together — a run stopped mid-way leaves fewer backend jobs running.
      await Promise.all(cancelledJobs.map(({ after }) => cancelOnBackend(after, roots)));

      const takes = cancelledJobs.flatMap(({ after }) =>
        after.kind === "generation" ? [after] : [],
      );
      let stateError: string | null = null;
      if (takes.length > 0) {
        try {
          await StateManager.withLock(roots.video, async (manager) => {
            for (const job of takes) manager.markVariantCancelled(job.address, job.variantId);
          });
        } catch (err) {
          stateError = errorMessage(err);
        }
      }
      for (const { after, stranded } of cancelledJobs) {
        console.log(describeCancelled(after, stranded, stateError).message);
      }
    });
}
