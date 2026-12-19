import { randomBytes } from "node:crypto";
import { getStage, isDeliveryAddress } from "./address.js";
import { getAssetEntry } from "./definition-addresses.js";
import { readDefinitionSnapshot, variantDefinitionSnapshot } from "./definition-snapshot.js";
import { synthesizeDeliveryAssetDefinition } from "./delivery.js";
import { variantDir, variantOwningFile } from "./variant-dir.js";
import { BACKEND_CAPS, type GenerationBackend } from "./backend.js";
import { submitToBackend } from "./submit-generation.js";
import { startLeaseHeartbeat } from "./lease-heartbeat.js";
import { computeDefinitionHash } from "./definition-hash.js";
import { computeDefinitionSourceFingerprint } from "./definition-source.js";
import { KonteError, errorMessage } from "./errors.js";
import { redactPersisted } from "./redact.js";
import { JobIndex, prerequisiteVerdict } from "./job-index.js";
import { isStrandedSubmit, type JobManager, RUN_LEASE_TTL_MS } from "./job-manager.js";
import { loadPatchStepDefinition } from "./patch.js";
import { resolveRefs } from "./ref-resolver.js";
import type { StalenessView } from "./staleness.js";
import {
  type LoadedDefinitions,
  requireShotStages,
  selectDefinition,
} from "./select-definition.js";
import { StateManager } from "./state/index.js";
import { submittingStopped, trackSubmission } from "./submission-drain.js";
import type { AssetDefinition, BackendKind, GenerationJob } from "./types/index.js";
import type { VideoRoots } from "./roots.js";

type ResolveBackendFn = (kind: BackendKind, roots: VideoRoots) => Promise<GenerationBackend>;

// The definitions a pass judges by, read AFTER the pass listed its jobs: every job in the listing
// was created before this read, so the definitions are never older than the job they judge. The
// reverse order — load, then list — judged a job created moments after the load (an agent's
// edit → reroll landing while a slow submit held the pass open) against definitions from before
// its edit, and failed it as "definition changed" when nothing had.
type LoadDefinitionsFn = () => Promise<LoadedDefinitions>;

// A judge that released a job because its own definitions were stale, for the caller to report.
export interface StaleJudgeRelease {
  variantId: string;
  address: string;
  queuedHash: string;
  currentHash: string;
}

interface SubmitReadyPendingJobsResult {
  submitted: string[];
  failed: string[];
  // Jobs handed back to the queue by this process because its loaded definitions proved older
  // than the files on disk. The process must not judge again from the same definitions — a
  // worker restarts.
  released: StaleJudgeRelease[];
}

// How a judge's own process presents itself in a diagnosis — the command and pid, so a stale
// process can be told apart from a stale definition when the message is read later.
function judgeIdentity(): string {
  const args = process.argv.slice(2).join(" ");
  return `konte${args ? ` ${args}` : ""}, pid ${process.pid}`;
}

// A submitted job keeps its submit lease for one TTL, so a waiter claiming under the submitter's
// `workerId` takes it over with no unwatched gap between the commit and its wait.
export type Submitter = {
  workerId: string;
  onSubmitted: (variantId: string) => void;
};

// A pass by a process that will not wait on what it submits: it submits and fails only the jobs
// in `only` — every job of the video still counts when a dependency is judged — and drops each
// submit lease at the commit.
export type SpendSubmitter = {
  only: ReadonlySet<string>;
};

export async function submitReadyPendingJobs(
  jobManager: JobManager,
  roots: VideoRoots,
  resolveBackendFn: ResolveBackendFn,
  loadDefinitions: LoadDefinitionsFn,
  by?: Submitter | SpendSubmitter,
): Promise<SubmitReadyPendingJobsResult> {
  const submitter = by && "workerId" in by ? by : undefined;
  const scope = by && "only" in by ? by : undefined;
  const videoRoot = roots.video;
  const submitted: string[] = [];
  const failed: string[] = [];
  const released: StaleJudgeRelease[] = [];

  let changed = true;
  while (changed && !submittingStopped()) {
    changed = false;

    const allJobs = await jobManager.listJobs();
    const jobIndex = new JobIndex(allJobs);
    // Only generation jobs are submitted here. comfy-model-download jobs are run
    // by the worker (run-comfy-install-job), not queued to a backend. Besides "pending" jobs,
    // reclaim any whose submitter crashed mid-transaction (stranded "running"
    // with no backendJobId and a lapsed lease) — claimForSubmission flips them back to a
    // fresh-leased "running". beginSubmission refuses an uncertain external submission.
    const pendingJobs = allJobs.filter(
      (j): j is GenerationJob =>
        j.kind === "generation" &&
        (scope === undefined || scope.only.has(j.id)) &&
        (j.status === "pending" || isStrandedSubmit(j)),
    );
    if (pendingJobs.length === 0) break;

    const definitions = await loadDefinitions();
    const manager = await StateManager.load(videoRoot);

    for (const job of pendingJobs) {
      if (submittingStopped()) break;
      const evaluation = evaluateJob(job, manager, jobIndex);

      if (evaluation.action === "submit") {
        const workerId = submitter?.workerId ?? `w-${randomBytes(8).toString("hex")}`;
        const claimed = await jobManager.claimForSubmission(
          job.variantId,
          workerId,
          RUN_LEASE_TTL_MS,
        );
        if (!claimed || claimed.kind !== "generation") {
          // Another submitter (a re-entrant cascade or a separate process) already
          // claimed this job; skip it to avoid double-submitting to the backend.
          continue;
        }
        const outcome = await trackSubmission(
          trySubmitJob(
            claimed,
            workerId,
            manager,
            jobManager,
            roots,
            definitions,
            resolveBackendFn,
            scope === undefined,
          ),
        );
        if (outcome === "submitted") {
          // A successful submit changes no other job's evaluation: the address already
          // counted as actively producing while pending, so no re-scan is needed for it.
          submitted.push(claimed.variantId);
          submitter?.onSubmitted(claimed.variantId);
        } else if (outcome === "failed") {
          // A failure can doom dependents (their upstream lost its producer), which the
          // next pass discovers against a fresh job listing.
          failed.push(claimed.variantId);
          changed = true;
        } else {
          // This process's definitions are older than the files: nothing it judges from them can
          // be trusted, so the pass ends here and the caller decides how to read fresh.
          released.push(outcome);
          return { submitted, failed, released };
        }
      } else if (evaluation.action === "fail") {
        // Compare-and-set: never overwrite a job a concurrent worker already completed — that
        // would drop its output from state. A no-op here means it went terminal on its own.
        const committed = await jobManager.updateIfNotTerminal(job.variantId, {
          status: "failed",
          error: evaluation.reason,
          completedAt: new Date().toISOString(),
        });

        if (committed) {
          try {
            await StateManager.withLock(videoRoot, async (mgr) =>
              mgr.markVariantFailed(job.address, job.variantId, evaluation.reason),
            );
          } catch {
            // best-effort
          }

          failed.push(job.variantId);
        }
        changed = true;
      }
    }
  }

  return { submitted, failed, released };
}

/**
 * Whether an upstream address holds material a dependent may be spent on — the same question
 * `resolveRefs` asks when the job is actually submitted, so a job is never let through to a
 * submission that would then abort on an unresolvable dependency.
 *
 * Stale is excluded: a stale take is what the next `generate` replaces, so submitting on it pays a
 * backend for a take that a rebuilt upstream immediately ages out. Within one stage nothing
 * else holds that line — the acceptance gate only guards the cross-stage edges — so a dependent
 * waits here, pending and unbilled, until its upstream is rebuilt.
 */
export function assetResolves(view: StalenessView, address: string): boolean {
  const selected = view.resolve(address, { includeStale: false });
  return (
    selected !== null && view.state.assets[address]?.variants?.[selected.variantId]?.file != null
  );
}

// A job's pinned upstream dependencies (address → variant-id), set by
// `reroll --with-dependents` so a cascaded dependent consumes the specific freshly
// rerolled upstream variant rather than whatever newest-ready/accepted resolution
// would pick. Absent for ordinary jobs.
function readPinnedDeps(job: GenerationJob): Record<string, string> {
  const pinned = job.metadata.pinnedDeps;
  return pinned && typeof pinned === "object" ? (pinned as Record<string, string>) : {};
}

/**
 * The files this job's dependencies resolve to: each pinned one taken straight from its named
 * variant, every other one by the ordinary newest-ready/accepted rule.
 *
 * A pinned dep bypasses resolution entirely rather than overriding its result. Resolution can
 * legitimately come up empty for an address a pin names — a patch chain's earlier step goes
 * input-stale the moment a later take lands at the source address it was built from, and a stale
 * unaccepted variant resolves to nothing — and resolving it anyway would fail the submit before the
 * pin it does not need could be applied.
 *
 * The job only submits once its upstream cascade jobs are completed (dependsOnJobs gating), so the
 * pinned variant always has a file by now; a missing one means state was clobbered, so fail loudly
 * rather than silently falling back to the wrong upstream.
 */
export function resolveJobDeps(job: GenerationJob, manager: StateManager): Record<string, string> {
  const pinned = readPinnedDeps(job);
  const resolved = resolveRefs(
    job.dependsOnAssets.filter((depPath) => pinned[depPath] === undefined),
    manager,
  );
  const state = manager.getState();
  for (const [depPath, variantId] of Object.entries(pinned)) {
    // A dep path is the upstream address directly.
    const file = state.assets[depPath]?.variants?.[variantId]?.file;
    if (!file) {
      throw new KonteError(
        "DEPENDENCY_NOT_RESOLVED",
        `Pinned dependency "${depPath}" (variant ${variantId}) for ${job.address} has no file`,
      );
    }
    resolved[depPath] = file;
  }
  return resolved;
}

export type PendingReason = { submittable: true } | { submittable: false; waitingOn: string[] };

// Derives, for a still-pending generation job, whether its dependencies are all
// satisfied (so it is merely awaiting a cascade pass) or what it is still waiting
// on. Shares its satisfaction predicates with evaluateJob() so the two never drift.
// A failed/missing dependency would have already moved the job out of "pending",
// so here a not-ready dependency is always a genuine wait.
export function describePendingJob(
  job: GenerationJob,
  jobs: JobIndex,
  view: StalenessView,
): PendingReason {
  const waitingOn: string[] = [];
  const pinned = readPinnedDeps(job);

  // A dep path IS its upstream address. A job producing the
  // upstream counts as a wait even when a stale variant already has a file (see evaluateJob).
  // A pinned dep waits on its own producer instead, reported by the dependsOnJobs pass below.
  for (const depAddress of job.dependsOnAssets) {
    if (pinned[depAddress] !== undefined) continue;
    if (jobs.hasActiveJobFor(depAddress) || !assetResolves(view, depAddress))
      waitingOn.push(depAddress);
  }

  let pendingModels = 0;
  let pendingNodes = 0;
  for (const depJobId of job.dependsOnJobs) {
    const depJob = jobs.get(depJobId);
    if (depJob?.status === "completed") continue;
    if (depJob?.kind === "comfy-model-download") pendingModels++;
    else if (depJob?.kind === "comfy-node-activate" || depJob?.kind === "comfy-node-install")
      pendingNodes++;
    else waitingOn.push(depJobId);
  }
  if (pendingModels > 0) waitingOn.push(`${pendingModels} model${pendingModels === 1 ? "" : "s"}`);
  if (pendingNodes > 0) waitingOn.push("custom nodes");

  if (waitingOn.length === 0) return { submittable: true };
  return { submittable: false, waitingOn };
}

type JobEvaluation = { action: "submit" | "wait" } | { action: "fail"; reason: string };

// How to tell the user to re-run this job's stage.
function rerunHint(address: string): string {
  if (isDeliveryAddress(address)) return `re-run "konte export video"`;
  return `re-run "konte generate ${getStage(address)}"`;
}

function evaluateJob(job: GenerationJob, manager: StateManager, jobs: JobIndex): JobEvaluation {
  const state = manager.getState();
  const view = manager.stalenessView();
  const rerun = rerunHint(job.address);

  const prerequisites = prerequisiteVerdict(job.dependsOnJobs, (id) => jobs.get(id));
  if (prerequisites.verdict === "wait") return { action: "wait" };
  if (prerequisites.verdict === "doomed") {
    const { depId, dep } = prerequisites;
    if (!dep) {
      return {
        action: "fail",
        reason: `Prerequisite job ${depId} is gone (it was likely cleaned). To recreate it, ${rerun}.`,
      };
    }
    const what =
      dep.kind === "comfy-model-download"
        ? `model download "${dep.model.filename}"`
        : dep.kind === "comfy-node-install"
          ? `node install "${dep.node.id}"`
          : dep.kind === "comfy-node-activate"
            ? `custom node activation`
            : `job ${depId}`;
    const detail = dep.error ? `: ${dep.error.replace(/\.$/, "")}` : "";
    return {
      action: "fail",
      reason: `Prerequisite ${what} ${dep.status}${detail}, so this job cannot run. Fix the cause, then ${rerun}.`,
    };
  }

  // A dep path IS its upstream address.
  const pinned = readPinnedDeps(job);
  for (const depAddress of job.dependsOnAssets) {
    // A pin names the variant outright, so what else is running at that address is not this job's
    // business — a rival apply's step, or a reroll of the source a patch chain is correcting, would
    // otherwise hold it back for an output it will never read. The pin's own producer is gated
    // above, in dependsOnJobs.
    const pinnedVariant = pinned[depAddress];
    if (pinnedVariant !== undefined) {
      if (state.assets[depAddress]?.variants?.[pinnedVariant]?.file) continue;
      return {
        action: "fail",
        reason: `Pinned dependency ${depAddress} (variant ${pinnedVariant}) has no output file — it failed or was cleaned. To rebuild it, ${rerun}.`,
      };
    }
    // A job producing this upstream takes precedence over an existing file: wait for the
    // fresh output even when a stale variant already has one (see JobIndex.hasActiveJobFor).
    if (jobs.hasActiveJobFor(depAddress)) return { action: "wait" };
    if (assetResolves(view, depAddress)) continue;
    return {
      action: "fail",
      reason: `Dependency ${depAddress} has no ready variant and no active job — it failed or was never generated. Generate it first, then ${rerun}.`,
    };
  }

  return { action: "submit" };
}

// A delivery upscale is synthesized from the video and the target its variant snapshotted.
function deliveryDefinition(
  job: GenerationJob,
  manager: StateManager,
  definitions: LoadedDefinitions,
): AssetDefinition {
  const target = manager.getState().assets[job.address]?.variants?.[job.variantId]?.deliveryTarget;
  if (!target) {
    throw new KonteError(
      "VARIANT_NOT_FOUND",
      `Variant ${job.variantId} of ${job.address} has no delivery target — re-run "konte export"`,
    );
  }
  const { video } = requireShotStages(definitions);
  return synthesizeDeliveryAssetDefinition(video, job.address, target);
}

async function trySubmitJob(
  job: GenerationJob,
  workerId: string,
  manager: StateManager,
  jobManager: JobManager,
  roots: VideoRoots,
  definitions: LoadedDefinitions,
  resolveBackendFn: ResolveBackendFn,
  keepLease: boolean,
): Promise<"submitted" | "failed" | StaleJudgeRelease> {
  const videoRoot = roots.video;
  // Hold the submit lease across the slow backend.submit() so a crashed submitter is
  // reclaimable but a live one is never double-submitted (see claimForSubmission).
  const stopHeartbeat = startLeaseHeartbeat(jobManager, job.variantId, workerId);
  try {
    // A delivery upscale's composite has no address to resolve: it was rendered to a file when
    // the job was registered.
    const resolvedDeps = {
      ...job.provenance.resolvedDependencies,
      ...resolveJobDeps(job, manager),
    };

    // A patch job's definition is declared by `patches/<sourceVariantId>.ts`, not by any stage
    // definition: a step's address has no stage entry at all. Falls through to the ordinary lookup
    // for every non-patch job.
    const patchDef = await loadPatchStepDefinition(videoRoot, manager.getState(), job.address);
    const assetDef =
      patchDef ??
      (isDeliveryAddress(job.address)
        ? deliveryDefinition(job, manager, definitions)
        : getAssetEntry(
            // A board or video job while the song it is cut to has no read take fails on
            // `SONG_UNREAD`.
            selectDefinition(getStage(job.address), definitions).def,
            job.address,
          ));

    const savedHash = job.metadata.definitionHash as string | undefined;
    if (savedHash) {
      const currentHash = computeDefinitionHash(assetDef);
      if (savedHash !== currentHash) {
        const rerun = rerunHint(job.address);
        const hashes = `(definition hash: queued ${savedHash}, current ${currentHash})`;
        // The job's hash came from the files it records; if those files are still what is on
        // disk, this process — not the definition — is what changed. It hands the job back
        // rather than failing it or spending on a workflow built from what it holds.
        const sourceUnchanged =
          job.sourceFingerprint != null &&
          job.sourceFingerprint === (await computeDefinitionSourceFingerprint(videoRoot));
        if (sourceUnchanged && job.staleReleases === 0) {
          if (await jobManager.releaseIfOwner(job.variantId, workerId, "stale")) {
            jobManager.appendLog(
              job.variantId,
              `Released without submitting: this process (${judgeIdentity()}) computed a ` +
                `different definition hash for ${job.address} although no definition file changed ` +
                `since the job was queued — its loaded definitions are stale. A fresh process ` +
                `submits it. ${hashes}`,
            );
            return {
              variantId: job.variantId,
              address: job.address,
              queuedHash: savedHash,
              currentHash,
            };
          }
        }
        throw new Error(
          sourceUnchanged
            ? `Definition for ${job.address} disagrees with this job in two processes, although ` +
                `no definition file under the video or the workspace adapters changed since it ` +
                `was queued — a module imported from outside them changed, or both processes ` +
                `(the last: ${judgeIdentity()}) hold stale definitions. No generation ran. ` +
                `To queue a fresh job against the current definition, ${rerun}. ${hashes}`
            : `Definition for ${job.address} changed after this job was queued, so it was not ` +
                `submitted to the backend — no generation ran. ` +
                `To queue a fresh job against the current definition, ${rerun}. ${hashes}`,
        );
      }
    }

    const backend = await resolveBackendFn(job.backendKind, roots);

    const outputDir = variantDir(videoRoot, job.address, job.variantId);
    const request = {
      address: job.address,
      assetDefinition: assetDef,
      variantId: job.variantId,
      outputDir,
      resolvedDependencies: resolvedDeps,
      takeDefinitions: (address: string, file: string) => {
        const state = manager.getState();
        const variants = state.assets[address]?.variants ?? {};
        const variantId = Object.keys(variants).find((id) => variants[id]?.file === file);
        if (variantId === undefined) return [];
        const owner = variantOwningFile(state, file);
        return [
          owner && readDefinitionSnapshot(videoRoot, owner.address, owner.variantId),
          readDefinitionSnapshot(videoRoot, address, variantId),
          variantDefinitionSnapshot(manager, videoRoot, address, variantId),
        ].filter((def) => def !== null);
      },
    };

    const { backendJobId, metadata, resolvedDependencies } = await submitToBackend(
      jobManager,
      backend,
      job,
      request,
    );

    // Commit the backendJobId and refresh the lease for the waiter that takes it over — but only
    // if we still own the lease and no `job cancel` landed while the submit was in flight.
    const committed = await jobManager.finishIfOwner(job.variantId, workerId, {
      status: "running",
      backendJobId,
      lease: keepLease
        ? { owner: workerId, expiresAt: new Date(Date.now() + RUN_LEASE_TTL_MS).toISOString() }
        : null,
      metadata,
      provenance: {
        ...job.provenance,
        resolvedDependencies,
      },
    });
    if (!committed) {
      const current = await jobManager.getJob(job.variantId).catch(() => null);
      jobManager.appendLog(
        job.variantId,
        current?.status === "cancelled"
          ? `Cancelled while its submit was in flight (backendJobId ${backendJobId})`
          : `Submit lease lost before committing backendJobId ${backendJobId}; reclaimed by another worker`,
      );
      // The record never took this backendJobId, so no waiter and no `job cancel` can reach the
      // backend job — except a reclaimer on a resubmit-safe backend, whose resubmission lands on
      // this same job.
      const adopted =
        BACKEND_CAPS[job.backendKind].resubmitSafe &&
        (current?.status === "running" || current?.status === "completed");
      if (!adopted) {
        try {
          await backend.cancel(backendJobId);
          jobManager.appendLog(job.variantId, `Cancelled backend job ${backendJobId}`);
        } catch (err) {
          jobManager.appendLog(
            job.variantId,
            `Failed to cancel backend job ${backendJobId}: ${errorMessage(err)}. ` +
              `${job.backendKind} may still be running it; verify and stop it manually if needed.`,
          );
        }
      }
      return "failed";
    }

    return "submitted";
  } catch (err) {
    const errorMsg = redactPersisted(errorMessage(err));
    // Only record the failure if we still own the lease, so a reclaimer's in-flight
    // submit isn't overwritten with our error.
    const committed = await jobManager.finishIfOwner(job.variantId, workerId, {
      status: "failed",
      error: errorMsg,
      lease: null,
      completedAt: new Date().toISOString(),
    });

    if (committed) {
      try {
        await StateManager.withLock(videoRoot, async (mgr) =>
          mgr.markVariantFailed(job.address, job.variantId, errorMsg),
        );
      } catch {
        // best-effort
      }
    }

    return "failed";
  } finally {
    stopHeartbeat();
  }
}
