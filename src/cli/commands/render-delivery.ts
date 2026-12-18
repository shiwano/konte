import { deploymentNameOf } from "../../comfy-api/routing.js";
import { loadKonteConfig } from "../../core/config.js";
import {
  findFreshDeliveryVariant,
  getDeliverySize,
  getDeliveryUpscaleFn,
  deliveryPromptSubject,
  synthesizeDeliveryAssetDefinition,
  type DeliveryTarget,
} from "../../core/delivery.js";
import { pinFindings } from "../../core/pin-check.js";
import { promptFindings } from "../../core/prompt-check.js";
import { assertNoSpendFindings } from "../finding-gates.js";
import { JobIndex } from "../../core/job-index.js";
import type { JobManager } from "../../core/job-manager.js";
import { collectDeliveryLayers } from "../../core/render-video.js";
import type { ShotRenderPlan } from "../../core/render-plan.js";
import type { StateManager } from "../../core/state/index.js";
import type { AssetDefinition, VideoDefinition } from "../../core/types/index.js";
import { prepareSpend, printSpendNotices } from "../spend-plan.js";
import { registerJobsBatch, skipWhileActive } from "../job-registration.js";
import type { VideoRoots } from "../../core/roots.js";

// Result of planning the video's delivery upscales (export command side).
type DeliveryPlan = {
  // Every delivery address the export render will consume (the export job depends on these).
  deliveryAddresses: string[];
  // Upscale generation jobs registered this invocation.
  submittedJobIds: string[];
  // Delivery upscales still running from a previous invocation.
  inProgress: number;
};

// Plan the video's delivery upscales: reuse fresh upscaled variants, skip ones whose upscale
// job is still in flight, and submit new upscale jobs for stale/missing ones. Returns the full
// set of delivery addresses the export render depends on, plus the jobs submitted now. Returns
// null when the video has no delivery upscale configured.
export async function planDelivery(opts: {
  video: VideoDefinition;
  shots: ShotRenderPlan[];
  manager: StateManager;
  roots: VideoRoots;
  jobManager: JobManager;
}): Promise<DeliveryPlan | null> {
  const { video, shots, manager, roots, jobManager } = opts;
  const videoRoot = roots.video;
  if (!getDeliverySize(video) || !getDeliveryUpscaleFn(video)) return null;

  const jobIndex = new JobIndex(await jobManager.listJobs());
  const { deliveryAddresses, items, inProgress } = await collectLayerItems(
    video,
    shots,
    manager,
    jobIndex,
  );
  if (items.length === 0) return { deliveryAddresses, submittedJobIds: [], inProgress };

  // Every upscale is gated before any job is registered.
  const fixIn = { stage: "video" as const };
  assertNoSpendFindings(
    items.flatMap(({ address, target }) => {
      const subject = deliveryPromptSubject(video, address, target);
      return [...promptFindings(subject, fixIn), ...pinFindings(subject, fixIn)];
    }),
    { command: "export", stage: "video", addresses: [], targeted: false },
  );
  const spend = await prepareSpend(
    roots,
    items.map((item) => ({ label: item.address, def: item.assetDef })),
    await loadKonteConfig(roots.workspace),
  );
  printSpendNotices(spend);
  const deployments = new Set(
    items.flatMap((item) => {
      const target = spend.targetOf(item.assetDef);
      const name = target ? deploymentNameOf(target) : null;
      return name === null ? [] : [name];
    }),
  );
  for (const deployment of deployments) {
    console.log(
      `Bringing up Comfy API deployment ${deployment} for the delivery upscale — the first ` +
        `submit waits for it (minutes when a release has to build)`,
    );
  }

  const prereqJobs = new Map<string, string[]>();
  for (const item of items) {
    prereqJobs.set(item.address, await spend.prereqJobs(item.assetDef, jobManager));
  }

  // An upscale a concurrent export already registered is in progress here.
  const results = await registerJobsBatch(
    videoRoot,
    jobManager,
    items.map((item) => ({
      address: item.address,
      assetDef: item.assetDef,
      variantCount: 1,
      dependsOnJobs: prereqJobs.get(item.address),
      resolvedDeps: { [item.sourceAddress]: item.source },
      // Snapshot the resolved target so the variant's definition hash is re-derived from these
      // exact dims at export time, never from a fresh probe — and the worker rebuilds the
      // definition from it.
      deliveryTarget: item.target,
      skip: skipWhileActive,
      comfyTarget: spend.targetOf(item.assetDef),
    })),
  );
  return {
    deliveryAddresses,
    submittedJobIds: results.flatMap((r) => r.jobs.map((j) => j.variantId)),
    inProgress: inProgress + results.filter((r) => r.skipReason === "active").length,
  };
}

type DeliveryItem = {
  address: string;
  assetDef: AssetDefinition;
  target: DeliveryTarget;
  sourceAddress: string;
  // The source layer's file, video-root relative.
  source: string;
};

type DeliveryItems = {
  deliveryAddresses: string[];
  items: DeliveryItem[];
  inProgress: number;
};

// Upscale each video layer; ffprobe gives each its real target size.
async function collectLayerItems(
  video: VideoDefinition,
  shots: ShotRenderPlan[],
  manager: StateManager,
  jobIndex: JobIndex,
): Promise<DeliveryItems> {
  const state = manager.getState();
  const layers = await collectDeliveryLayers(video, shots, manager);
  const out: DeliveryItems = {
    deliveryAddresses: layers.map((l) => l.deliveryAddress),
    items: [],
    inProgress: 0,
  };
  for (const layer of layers) {
    if (
      layer.sourceOutputHash != null &&
      findFreshDeliveryVariant(
        state,
        video,
        layer.deliveryAddress,
        layer.sourceAddress,
        layer.sourceOutputHash,
      )
    ) {
      continue;
    }
    if (jobIndex.hasActiveJobFor(layer.deliveryAddress)) {
      out.inProgress++;
      continue;
    }
    if (!layer.sourceFileRel) continue;

    out.items.push({
      address: layer.deliveryAddress,
      assetDef: synthesizeDeliveryAssetDefinition(video, layer.deliveryAddress, layer.target),
      target: layer.target,
      sourceAddress: layer.sourceAddress,
      source: layer.sourceFileRel,
    });
  }
  return out;
}
