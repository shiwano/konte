import { KonteError } from "./errors.js";
import type { AssetDefinition, BackendKind, BackendPhase, JobRecord } from "./types/index.js";

export type GenerationRequest = {
  address: string;
  assetDefinition: AssetDefinition;
  variantId: string;
  outputDir: string;
  resolvedDependencies: Record<string, string>;
  // The definitions the take at `file`, resolved for `address`, may have been generated from: its
  // own, then its lineage's origin for a patched take.
  takeDefinitions?: (address: string, file: string) => AssetDefinition[];
  // A line for the job log, emitted during submit. The local backend generates inside submit()
  // (there is no wait phase to observe), so what it has to say cannot ride WaitOptions.onLog.
  onLog?: (line: string) => void;
  // Whether the job was cancelled while its submit was being prepared. A vendor backend asks
  // right before each send (`assertSubmitNotCancelled`): uploads and a 429 backoff can outlast a
  // `job cancel`.
  shouldCancel?: () => Promise<boolean>;
  // Where the first attempt of this submission was sent (`chooseSubmissionSite`), recorded before
  // sending: a resubmission goes there, where its Idempotency-Key finds the first one's job.
  submissionSite?: string | null;
};

export async function assertSubmitNotCancelled(request: GenerationRequest): Promise<void> {
  if (await request.shouldCancel?.()) {
    throw new KonteError(
      "SUBMIT_CANCELLED",
      `Job ${request.variantId} was cancelled before it was sent`,
    );
  }
}

export type GenerationResult = {
  files: string[];
  metadata: Record<string, unknown>;
};

// The outcome of waitForCompletion. A waiter's own patience (timeoutMs) running out is NOT a
// job failure — it surfaces as `timedOut` (a returned value, never a thrown error) so the
// backend job is left re-observable instead of being marked failed. Only a genuine backend
// failure throws. This makes "I stopped waiting" structurally impossible to mistake for "the
// job failed": there is no exception to misroute into a failed commit.
export type WaitForCompletionResult =
  | { kind: "done"; result: GenerationResult }
  | { kind: "timedOut" };

export type SubmitResult = {
  backendJobId: string;
  // Merged into the job's metadata, from which `resolveBackend` rebuilds the backend a reclaiming
  // waiter observes the job on.
  metadata?: Record<string, unknown>;
};

export type WaitOptions = {
  // The workflow node whose outputs are the take; absent, the backend picks.
  outputNodeId?: string;
  onProgress?: (progress: { value: number; max: number; node?: string }) => void;
  // Fired (possibly repeatedly — treat as set-once) the first time the backend reports the
  // job is actually executing, not merely queued. comfy reports it from its "executing" event,
  // its HTTP running-history, or its presence in queue_running; the cloud backends never call
  // it (their submit-time start already is the real basis). Distinct from onProgress because
  // the polling paths observe "running" without any progress tick to carry it.
  onExecutionStarted?: () => void;
  // Fired on each change of what the backend is doing before it executes the job (ggen only).
  onBackendPhase?: (phase: BackendPhase) => void;
  timeoutMs?: number;
  // Aborted when the waiter stops waiting — its lease lost to a `job cancel` or a reclaimer. A
  // backend whose job lives in this process ends it.
  signal?: AbortSignal;
  onLog?: (line: string) => void;
  // Consecutive duration with no successful status check before the job's status is
  // flagged unconfirmed (still polling, never failed). Defaults to ~30 min in the backends.
  unconfirmedThresholdMs?: number;
  // Fired when the poll loop crosses into (unconfirmed=true) or out of (unconfirmed=false)
  // a long run of transient status-check failures. Surfaced, never terminal.
  onUnconfirmedChange?: (info: { unconfirmed: boolean; lastError: string | null }) => void;
};

export interface GenerationBackend {
  // `seed` is generated once per job at the submitToBackend seam and reused for every
  // `__konte:seed__` occurrence, so a variant's persisted seed reproduces the submission.
  // A backend whose definition declares no seed placeholder simply ignores it.
  submit(request: GenerationRequest, jobRecord: JobRecord, seed: number): Promise<SubmitResult>;
  // Where this submission will be sent, when the backend picks among several; null otherwise.
  chooseSubmissionSite?(request: GenerationRequest, jobRecord: JobRecord): Promise<string | null>;
  waitForCompletion(
    backendJobId: string,
    outputDir: string,
    options?: WaitOptions,
  ): Promise<WaitForCompletionResult>;
  cancel(jobId: string): Promise<void>;
}

/** Where a submit's metadata says how the take came out, in lines `konte job run` prints under it. */
export const NOTES_METADATA_KEY = "notes";

type BackendCaps = {
  // A repeated submission cannot start a second backend job: local regenerates in place, and a
  // comfy-api submission carries the variant id as its Idempotency-Key.
  resubmitSafe: boolean;
};

export const BACKEND_CAPS: Record<BackendKind, BackendCaps> = {
  comfy: { resubmitSafe: false },
  "comfy-api": { resubmitSafe: true },
  fal: { resubmitSafe: false },
  // A resubmission carries the variant id as its job id and the seed the first one drew.
  ggen: { resubmitSafe: true },
  local: { resubmitSafe: true },
};
