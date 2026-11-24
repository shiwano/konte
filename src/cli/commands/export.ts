import * as path from "node:path";
import type { Command } from "commander";
import { formatShotAddress, parseStageScope } from "../../core/address.js";
import {
  listCompositionAddresses,
  listOverlayAddresses,
  listStemAddresses,
} from "../../core/definition-addresses.js";
import { remakeSettledLeaves } from "../../core/board-leaves.js";
import { leafSignedOff } from "../../core/leaf-review.js";
import { deliveryUpscalerMissing } from "../../core/delivery.js";
import { KonteError } from "../../core/errors.js";
import { computeExportPlanDigest } from "../../core/export-signature.js";
import { syncFileAssets } from "../../core/file-sync.js";
import { JobManager } from "../../core/job-manager.js";
import { buildRenderPlan, unacceptedThumbnailRefs } from "../../core/render-plan.js";
import { StateManager } from "../../core/state/index.js";
import type {
  ReferenceDefinition,
  AnimaticDefinition,
  VideoDefinition,
} from "../../core/types/index.js";
import { loadStageDefinitions } from "../../core/stage-definitions.js";
import { spendGate } from "../finding-gates.js";
import { loadCheckContext } from "../../core/check-context.js";
import { requireShotStages } from "../../core/select-definition.js";
import { planDelivery } from "./render-delivery.js";
import { requireVideoRoots } from "../context.js";
import { STAGE_ENTRY_FILE, type VideoRoots } from "../../core/roots.js";
import { applyResolutionDefinitions } from "../../core/definition-hashes.js";
import { printNextSteps } from "../next-steps.js";
import { renditionFileName } from "../../core/rendition.js";
import { starvedRenditions } from "../../core/rendition-starved.js";

// Registered, not rendered — nothing pushes the render's outcome, so both paths name `konte job run`.
const EXPORT_NEXT_ACTIONS = [{ command: "konte job run" }, { command: "konte probe export" }];

// Register an `export` job that renders the video profile to a delivered MP4. The render
// runs asynchronously through the job pipeline (like `generate`): with delivery config,
// each video layer's upscale is submitted first and the export job depends on them, so the
// worker of the next `konte job run` runs the upscales then the render. Re-running reuses
// fresh upscales (staleness cache) and registers a fresh render.
async function registerVideoExport(opts: {
  roots: VideoRoots;
  video: VideoDefinition;
  animatic: AnimaticDefinition;
  reference: ReferenceDefinition | null;
  allowUnaccepted: boolean;
  noDelivery: boolean;
}): Promise<void> {
  const { roots, video, animatic, reference, allowUnaccepted, noDelivery } = opts;
  const videoRoot = roots.video;

  // Sync file assets under the state lock so the seconds-long media hashing cannot
  // clobber a concurrent watcher write; reuse the returned post-sync snapshot below.
  const synced = await StateManager.withLock(videoRoot, async (m) => {
    await syncFileAssets({ reference, animatic, video }, m, { measure: true });
    return m;
  });
  // A composition or stem the board's accept signed off is re-made and accepted before the gate
  // reads it. One that cannot be made stays unsigned, and the gate names it.
  let remadeAny = false;
  for (const include of ["compositions", "stems"] as const) {
    const remade = await remakeSettledLeaves({
      videoRoot,
      stage: video,
      counterpart: animatic,
      include,
    });
    remadeAny ||= remade.accepted.length > 0;
  }
  const manager = remadeAny ? await StateManager.load(videoRoot) : synced;

  // Store the base output dir on the job; the render worker picks a fresh timestamped
  // subdir per attempt (so a reclaimed render never collides with a stalled prior one).
  const outputDirRel = path.join("dist", "video");

  const plan = buildRenderPlan(video, manager, {
    outputDir: path.resolve(videoRoot, outputDirRel),
    allowUnaccepted: true,
  });

  if (plan.shots.length === 0) {
    throw new KonteError("NO_RENDERABLE_ASSET", "No shots found in the video definition");
  }

  // A final deliverable can't have undeveloped shots. Pending shots pass the direction gate (they
  // are realized in the direction) but must be developed before export — unlike --allow-unaccepted,
  // there is no override: an undeveloped shot has no motion at all.
  const pendingShots = plan.shots.filter((s) => s.pending).map((s) => s.shotId);
  if (pendingShots.length > 0) {
    throw new KonteError(
      "PENDING_SHOTS",
      `Cannot export: ${pendingShots.length} shot(s) are still undeveloped (pendingShot) — ` +
        "develop them (swap the injected pendingShot for shot in video.tsx) before exporting",
      pendingShots.map((id) => `  ${formatShotAddress("video", id)}`),
    );
  }

  // A composition ref reaching outside its shot (an animatic panel, a reference asset, a sibling shot's
  // asset) that resolves to nothing would render as a raw placeholder — a black layer, shipped
  // silently. There is nothing to fall back to, so no flag overrides this.
  const unresolvedRefs = [...new Set(plan.shots.flatMap((s) => s.unresolvedRefs))];
  if (unresolvedRefs.length > 0) {
    throw new KonteError(
      "DEPENDENCY_NOT_RESOLVED",
      `Cannot export: ${unresolvedRefs.length} asset(s) the composition references have no ready ` +
        "variant — generate them first",
      unresolvedRefs.map((ref) => `  ${ref}`),
    );
  }

  // Refuse to export a half-baked video by default — the upscale/render only runs on
  // ready source layers, so block here unless --allow-unaccepted. Out-of-shot refs are held to the
  // same bar: an animatic panel the video composites is as load-bearing as one of its own assets.
  // A composition, stem or overlay renders from the live definition, so it is held to its accept at
  // that definition.
  const unsignedLeaves = [
    ...listCompositionAddresses(video),
    ...listStemAddresses(video),
    ...listOverlayAddresses(video),
  ].filter((address) => !leafSignedOff(manager, video, address));
  const unaccepted = [
    ...new Set([
      ...plan.unacceptedTimelineAssets,
      ...plan.shots.flatMap((s) => s.unacceptedAssets),
      ...plan.shots.flatMap((s) => s.unacceptedRefs),
      ...unsignedLeaves,
      ...unacceptedThumbnailRefs(video, manager),
    ]),
  ];
  if (unaccepted.length > 0 && !allowUnaccepted) {
    throw new KonteError(
      "UNACCEPTED_ASSETS",
      `Cannot export: ${unaccepted.length} asset(s) are not accepted — accept them, or pass ` +
        "--allow-unaccepted to render the ready variants",
      unaccepted.map((addr) => `  ${addr}`),
    );
  }
  if (video.thumbnail === undefined && !allowUnaccepted) {
    throw new KonteError(
      "THUMBNAIL_UNDECIDED",
      "Cannot export: video.tsx declares no `thumbnail` — ask the human for the cover: a moment " +
        "of the cut (`thumbnail: { at: <seconds> }`), or none (`thumbnail: false`)",
    );
  }

  const renditions = noDelivery ? [] : (video.export?.renditions ?? []);
  const starved = renditions.length > 0 ? starvedRenditions(video) : [];
  if (starved.length > 0) {
    throw new KonteError(
      "RENDITION_TOO_SMALL",
      `Cannot export: ${starved.length} rendition(s) in ${STAGE_ENTRY_FILE.video} cannot hold the cut — raise maxMegabytes`,
      starved.map((r) => `  ${r.name}: at least ${r.minMegabytes}`),
    );
  }

  const jobManager = new JobManager(videoRoot);

  // Submit delivery upscales (if any) and collect what the render depends on.
  let dependsOnAssets: string[] = [];
  let dependsOnJobs: string[] = [];
  let deliverySubmitted = 0;
  let deliveryInProgress = 0;
  // Delivery upscaler gate (export-only; validating at load would break read-only and
  // reference-stage commands mid-wiring — see defineVideo). There is no aspect gate: the working
  // canvas is derived from the delivery's own aspect. Skipped under --no-delivery.
  const delivery = video.export?.delivery;
  if (delivery && !noDelivery) {
    if (deliveryUpscalerMissing(video)) {
      throw new KonteError(
        "DELIVERY_UPSCALE_REQUIRED",
        `The direction delivers ${delivery.size!.width}x${delivery.size!.height} from a ${video.format.size.width}x${video.format.size.height} canvas but video.tsx wires no export.delivery.upscale. Add upscale.video or upscale.frame, or raise policy.format.size.megapixels.`,
      );
    }
  }

  const hasDelivery = delivery != null;
  if (hasDelivery && !noDelivery) {
    const dp = await planDelivery({
      video,
      shots: plan.shots,
      manager,
      roots,
      jobManager,
    });
    if (dp) {
      dependsOnAssets = dp.deliveryAddresses;
      dependsOnJobs = dp.submittedJobIds;
      deliverySubmitted = dp.submittedJobIds.length;
      deliveryInProgress = dp.inProgress;
    }
  }

  const exportJob = await jobManager.createExportJob({
    outputDir: outputDirRel,
    allowUnaccepted,
    noDelivery,
    dependsOnAssets,
    dependsOnJobs,
    planDigest: computeExportPlanDigest(video),
  });

  console.log(`Export job ${exportJob.id} registered (video).`);
  if (hasDelivery && noDelivery) {
    console.log(
      `Delivery skipped (${allowUnaccepted ? "--allow-unaccepted" : "--no-delivery"}): rendering at working size into a *_no_delivery dir.`,
    );
  } else if (hasDelivery) {
    console.log(
      `Delivery upscales: ${deliverySubmitted} submitted, ${deliveryInProgress} already running.`,
    );
  }
  if (renditions.length > 0) {
    console.log(
      `Renditions: ${renditions.map((r) => `${renditionFileName(r)} (≤${r.maxMegabytes}MB${r.height ? `, ${r.height}p` : ""})`).join(", ")}`,
    );
  }
  printNextSteps(EXPORT_NEXT_ACTIONS);
}

export function registerExportCommand(program: Command): void {
  program
    .command("export <stage>")
    .description("Export the finished video as a rendered MP4 (async render job)")
    .option(
      "--allow-unaccepted",
      "Export even when some assets are not accepted (uses ready variants); implies --no-delivery",
    )
    .option("--no-delivery", "Skip delivery upscales; render a working-size composite check")
    .addHelpText(
      "after",
      `
Registers an async render job. When the video has a
delivery config, the per-shot upscales are submitted first and the render waits on them.
Pass --no-delivery to skip the upscales and render a quick working-size composite check
instead; its output lands in a *_no_delivery dir. --allow-unaccepted implies it. Each
export.renditions entry is re-encoded from the deliverable beside it as <name>.mp4, under its
maxMegabytes, at its height or the deliverable's; a check render writes none. Only the video stage is exportable.

Examples:
  konte export video                   Render the final deliverable (runs delivery upscales)
  konte export video --no-delivery     Quick working-size composite check, no upscales
`,
    )
    .action(async (scope: string, opts: { allowUnaccepted?: boolean; delivery?: boolean }) => {
      const { stage } = parseStageScope(scope);
      const roots = requireVideoRoots();
      const videoRoot = roots.video;

      if (stage !== "video") {
        throw new KonteError(
          "INVALID_ADDRESS",
          stage === "reference"
            ? "The reference stage is not exportable."
            : "Only the video stage is exportable.",
        );
      }

      const { video, animatic, reference } = requireShotStages(
        await loadStageDefinitions(videoRoot),
      );
      await applyResolutionDefinitions({
        videoRoot,
        definitions: { video, animatic, reference },
      });

      // The spend gate before rendering the deliverable. An export builds on what is already
      // accepted, so it is held by findings and the cast alone; its own acceptance check follows.
      await spendGate(
        await loadCheckContext({
          cueTakes: "resolved",
          videoRoot,
          definitions: { reference, animatic, video },
        }),
        { command: "export", stage, addresses: [], targeted: false },
      );

      // A delivery upscale is the one part of an export that spends, and unaccepted material is
      // by definition not what it is spent on — so the rough cut never reaches it.
      const allowUnaccepted = !!opts.allowUnaccepted;

      await registerVideoExport({
        roots,
        video,
        animatic,
        reference,
        allowUnaccepted,
        noDelivery: opts.delivery === false || allowUnaccepted,
      });
    });
}
