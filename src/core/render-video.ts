import type { SoundtrackEntry } from "./types/soundtrack.js";
import { exportThumbnail, type RederiveLocal } from "./export-thumbnail.js";
import { mixedSoundtracks } from "./song-bed.js";
import { writeRenditions, type EncodedRendition } from "./rendition-encode.js";
import { DELIVERABLE_NAME } from "./rendition.js";
import { existsSync } from "node:fs";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import {
  deliveryAddressOf,
  formatAddress,
  formatCompositionAddress,
  formatTimelineAddress,
  parseAddress,
  tryParseAddress,
} from "./address.js";
import { injectBaseTimeline } from "./base-timeline.js";
import { overlayLineTimings } from "./line-timing.js";
import { injectOverlay, renderOverlayBody } from "./overlay-render.js";
import type { LineTiming } from "./subtitle-timing.js";
import {
  resolveCompositionRef,
  resolvePlaceholderSrc,
  substituteAssetPlaceholders,
} from "./composition-refs.js";
import { planShotById } from "./shot-index.js";
import { assertTailwindClasses } from "./tailwind-classes.js";
import { compositionCacheKey } from "./leaf-hash.js";
import {
  computeDeliveryTarget,
  deliveryCoverSize,
  type DeliveryTarget,
  findFreshDeliveryVariant,
  getDeliverySize,
  getDeliveryUpscaleFn,
} from "./delivery.js";
import { runInRenderMode, runTimelineInRenderMode } from "./dsl/shot-context.js";
import { KonteError, errorMessage } from "./errors.js";
import { STAGE_ENTRY_FILE } from "./roots.js";
import { syncFileAssets } from "./file-sync.js";
import { buildDependencyGraph } from "./graph.js";
import { concatenateShots, ensureFfmpeg, muxTimelineAudio, tagDeliverable } from "./ffmpeg.js";
import { loadReferenceDefinition, loadAnimaticDefinition } from "./loader.js";
import { compositeWithHyperFrames, ensureHyperFrames } from "./hyperframes.js";
import { escapeHtml, renderToHtml } from "./jsx-html.js";
import type {
  OverlayDefinition,
  StageDefinition,
  TimelineFunction,
  Typography,
  ShotFunction,
} from "./types/definition.js";
import { inferMediaType } from "./media-type.js";
import {
  buildRenderPlan,
  type RenderPlan,
  type ShotRenderPlan,
  shotStarts,
  unacceptedThumbnailRefs,
} from "./render-plan.js";
import { mapConcurrent } from "./concurrency.js";
import { Semaphore } from "./semaphore.js";
import { cueKindsBySrc } from "./audio-level.js";
import { StateManager } from "./state/index.js";
import {
  buildTimelineTracks,
  collectShotAudioCues,
  type RawShotAudio,
  resolveSoundtracks,
} from "./timeline-audio.js";
import {
  EXPORT_MANIFEST_FILE,
  type ExportManifest,
  type ManifestVariant,
  type ReferenceDefinition,
  type AnimaticDefinition,
  type VariantMedia,
  type VideoDefinition,
} from "./types/index.js";
import { shortId } from "./short-id.js";
import pkg from "../../package.json" with { type: "json" };
import { ensureVariantMedia, mediaByFile, mediaVisualSize } from "./variant-media.js";
import { probeMediaDuration, probeVideo, probeVideoDimensions } from "./video-probe.js";
import { applyResolutionDefinitions } from "./definition-hashes.js";

// How many shot compositions render at once. Each render is a full browser capture, so the
// pool stays small — but a serial pass over a long timeline pays every capture end to end.
const SHOT_RENDER_CONCURRENCY = 2;

type DeliveryLayer = {
  shotId: string;
  assetName: string;
  sourceAddress: string;
  deliveryAddress: string;
  sourceFileRel: string | null;
  sourceOutputHash: string | null;
  target: DeliveryTarget;
};

// Load the upstream animatic/reference entries so a render's file-asset sync covers every stage the
// video depends on. A missing or broken entry yields null — a render must never be blocked by an
// irrelevant upstream parse error.
async function loadUpstreamStages(videoRoot: string): Promise<{
  animatic: AnimaticDefinition | null;
  reference: ReferenceDefinition | null;
}> {
  const load = async <T>(file: string, loader: (p: string) => Promise<T>): Promise<T | null> => {
    const filePath = path.resolve(videoRoot, file);
    return existsSync(filePath) ? loader(filePath).catch(() => null) : null;
  };
  const [animatic, reference] = await Promise.all([
    load(STAGE_ENTRY_FILE.animatic, loadAnimaticDefinition),
    load(STAGE_ENTRY_FILE.reference, loadReferenceDefinition),
  ]);
  return { animatic, reference };
}

// The video-typed composition layers of a shot plan. Only video layers are upscaled for delivery.
function shotVideoLayers(shot: ShotRenderPlan): Array<{ assetName: string; absFile: string }> {
  const layers: Array<{ assetName: string; absFile: string }> = [];
  for (const [assetName, absFile] of Object.entries(shot.resolvedFiles)) {
    if (inferMediaType(absFile) === "video") layers.push({ assetName, absFile });
  }
  return layers;
}

// For each video layer across the shots, the source + delivery addressing, the recorded
// source fingerprint, and the upscale target. ffprobes each source so the per-layer target
// is its real size × scale (AR-preserving). The target is snapshotted onto the submitted
// upscale variant, so its definition hash is later re-derived from these exact dims — not re-probed.
export async function collectDeliveryLayers(
  video: VideoDefinition,
  shots: ShotRenderPlan[],
  manager: StateManager,
): Promise<DeliveryLayer[]> {
  const state = manager.getState();
  const layers: DeliveryLayer[] = [];
  for (const shot of shots) {
    for (const { assetName, absFile } of shotVideoLayers(shot)) {
      const sourceAddress = formatAddress("video", shot.shotId, assetName);
      const deliveryAddress = deliveryAddressOf(sourceAddress);
      const sourceVariantId = shot.resolvedVariants[assetName];
      const sourceVariant = sourceVariantId
        ? state.assets[sourceAddress]?.variants?.[sourceVariantId]
        : undefined;
      const dims =
        mediaVisualSize(await ensureVariantMedia(sourceVariant, manager.videoRoot)) ??
        (await probeVideoDimensions(absFile)) ??
        video.format.size;
      const target = computeDeliveryTarget(video, "video", dims);
      layers.push({
        shotId: shot.shotId,
        assetName,
        sourceAddress,
        deliveryAddress,
        sourceFileRel: sourceVariant?.file ?? null,
        sourceOutputHash: sourceVariant?.outputHash ?? null,
        target,
      });
    }
  }
  return layers;
}

export type DeliverySubstitution = { absFile: string; address: string; variantId: string };

// Resolve each video layer to its upscaled #delivery variant (at render time). Returns
// shotId → assetName → that variant and its absolute file. Throws DEPENDENCY_NOT_RESOLVED if any
// required delivery variant is missing or stale — an export job runs only once its delivery deps
// are ready, so this is a hard error.
async function resolveDeliverySubstitutions(opts: {
  video: VideoDefinition;
  shots: ShotRenderPlan[];
  manager: StateManager;
  videoRoot: string;
}): Promise<Map<string, Record<string, DeliverySubstitution>>> {
  const { video, shots, manager, videoRoot } = opts;
  const state = manager.getState();
  const layers = await collectDeliveryLayers(video, shots, manager);
  const substitutions = new Map<string, Record<string, DeliverySubstitution>>();

  for (const layer of layers) {
    const fresh =
      layer.sourceOutputHash != null
        ? findFreshDeliveryVariant(
            state,
            video,
            layer.deliveryAddress,
            layer.sourceAddress,
            layer.sourceOutputHash,
          )
        : null;
    if (!fresh) {
      throw new KonteError(
        "DEPENDENCY_NOT_RESOLVED",
        `Delivery upscale ${layer.deliveryAddress} is not ready — re-run "konte export" to (re)build it.`,
      );
    }
    const entry = substitutions.get(layer.shotId) ?? {};
    entry[layer.assetName] = {
      absFile: path.resolve(videoRoot, fresh.file),
      address: layer.deliveryAddress,
      variantId: fresh.variantId,
    };
    substitutions.set(layer.shotId, entry);
  }

  return substitutions;
}

function sanitizeShotId(shotId: string): string {
  return shotId.replace(/[/\\]/g, "_");
}

type RenderResult = { outputFile: string; warnings: string[] };

type RenderVideoOptions = {
  onLog?: (line: string) => void;
  videoRoot: string;
  video: VideoDefinition;
  animatic: AnimaticDefinition;
  allowUnaccepted: boolean;
  outputDir: string;
  // Stamped into the manifest as written; the caller owns the rule that a --no-delivery check
  // render carries none (see run-export-job.ts).
  exportSignature: string | null;
  // A working-size check render: the delivery upscales were never submitted, so the whole delivery
  // path is skipped — no substitutions, no cover scale, no crop. Without this the renderer would
  // look for `#delivery` variants that do not exist.
  noDelivery: boolean;
  // How a thumbnail asset built on an upscaled layer is made again from the upscale.
  rederiveLocal?: RederiveLocal;
};

// Render the video to a delivered MP4. This is the work an `export` job performs:
// it resolves variants, re-composites at delivery resolution (substituting upscaled
// #delivery layers when the video has delivery config), stitches the shots, and writes
// metadata. Loads its own fresh state (the job may run long after registration). It does
// NOT submit any jobs or print — the caller (export command / job runner) owns those.
export async function renderVideoToFile(opts: RenderVideoOptions): Promise<RenderResult> {
  try {
    return await renderVideoFile(opts);
  } catch (err) {
    // The per-shot intermediates of a render that did not finish.
    await fs.rm(path.join(opts.outputDir, "shots"), { recursive: true, force: true });
    throw err;
  }
}

async function renderVideoFile(opts: RenderVideoOptions): Promise<RenderResult> {
  const ctx = await prepareExport(opts);
  // The delivered frame, or undefined for a working-size render.
  const deliverySize = opts.noDelivery ? undefined : getDeliverySize(opts.video);
  const picture =
    deliverySize && getDeliveryUpscaleFn(opts.video, "frame")
      ? await renderFramePicture(ctx, deliverySize)
      : await renderLayeredPicture(ctx, deliverySize);
  return await finishExport(ctx, picture, deliverySize);
}

// What the export settled before drawing a frame: the plan it renders, with every gate passed.
type ExportContext = {
  opts: RenderVideoOptions;
  manager: StateManager;
  plan: RenderPlan;
  resolvedForManifest: Map<string, ResolvedForManifest>;
  allUnacceptedParts: string[];
  resolveAssetSrc: (src: string) => string;
  mediaOf: (absFile: string) => VariantMedia | undefined;
};

async function prepareExport(opts: RenderVideoOptions): Promise<ExportContext> {
  const { videoRoot, video, animatic, allowUnaccepted, outputDir } = opts;

  // The reference stage is a separate entry; load it (if any) so the file-asset sync covers
  // reference files and a reference address resolves.
  const { reference } = await loadUpstreamStages(videoRoot);

  // All three stages, or a reference address resolves on the input axis alone.
  await applyResolutionDefinitions({ videoRoot, definitions: { reference, animatic, video } });

  // Sync file assets under the state lock so the seconds-long media hashing cannot
  // clobber a concurrent watcher write; reuse the returned post-sync snapshot below.
  const manager = await StateManager.withLock(videoRoot, async (m) => {
    await syncFileAssets({ reference, animatic, video }, m, { measure: true });
    return m;
  });

  // The mux reaches its sources by path, so hand it the measurements state already holds.
  const recordedMedia = mediaByFile(manager.getState(), videoRoot);
  const mediaOf = (absFile: string) => recordedMedia.get(absFile);

  // Every declared address across the three stages, resolved the way the render resolves a ref.
  const resolvedForManifest = new Map<string, ResolvedForManifest>();
  for (const address of buildDependencyGraph(
    video,
    animatic,
    reference ?? undefined,
  ).dependencies.keys()) {
    const ref = resolveCompositionRef(manager, address);
    if (ref) {
      resolvedForManifest.set(address, { variantId: ref.variantId, accepted: ref.isAccepted });
    }
  }

  const plan = buildRenderPlan(video, manager, { outputDir, allowUnaccepted: true });

  if (plan.shots.length === 0) {
    throw new KonteError("NO_RENDERABLE_ASSET", "No shots found in the video definition");
  }

  // Re-enforce the export gate at render time. `konte export` refuses to register when a shot is
  // still an undeveloped pendingShot, but the worker reloads the definition here (it may have
  // drifted since registration) — without this, the frame-delivery path silently skips a pending
  // shot and ships a deliverable missing that shot. Fail instead, matching the registration gate.
  const pendingShots = plan.shots.filter((s) => s.pending).map((s) => s.shotId);
  if (pendingShots.length > 0) {
    throw new KonteError(
      "PENDING_SHOTS",
      `Cannot render: the following shots are still undeveloped (pendingShot): ${pendingShots.join(
        ", ",
      )}. Develop them (swap the injected pendingShot for shot in video.tsx) before exporting.`,
    );
  }

  // An audio source may still be a placeholder at the mux — a `soundtrack("bgm", reference.bgm)`
  // bed, the song bed, an `<Audio src={reference.sfx}>` cue pulled in by closure, or a
  // `<Video src={shot(…).x} hasAudio>` stem. Only a shot's own assets are resolved by the render pass; resolve the rest
  // from state here. A src that is not a placeholder (a real file path) is returned untouched.
  const resolveAssetSrc = (src: string): string =>
    resolvePlaceholderSrc(src, (address) => resolveCompositionRef(manager, address)?.file);

  // An out-of-shot ref with no ready variant would composite as a raw placeholder — a black layer.
  // `konte export` refuses to register on this, but the worker reloads state (it may have drifted
  // since registration), so re-enforce it. No flag overrides: there is nothing to render.
  const unresolvedRefs = [...new Set(plan.shots.flatMap((s) => s.unresolvedRefs))];
  if (unresolvedRefs.length > 0) {
    throw new KonteError(
      "DEPENDENCY_NOT_RESOLVED",
      `Cannot export: ${unresolvedRefs.length} asset(s) the composition references have no ready ` +
        "variant — generate them first",
      unresolvedRefs.map((ref) => `  ${ref}`),
    );
  }

  const allUnacceptedParts = [
    ...new Set([
      ...plan.unacceptedTimelineAssets,
      ...plan.shots.flatMap((s) => s.unacceptedAssets),
      ...plan.shots.flatMap((s) => s.unacceptedRefs),
      ...unacceptedThumbnailRefs(video, manager),
    ]),
  ];

  // Refuse to export a half-baked video by default — re-run with --allow-unaccepted
  // to render the ready variants anyway.
  if (allUnacceptedParts.length > 0 && !allowUnaccepted) {
    throw new KonteError(
      "UNACCEPTED_ASSETS",
      `Cannot export: ${allUnacceptedParts.length} asset(s) are not accepted — accept them, or pass ` +
        "--allow-unaccepted to render the ready variants",
      allUnacceptedParts.map((addr) => `  ${addr}`),
    );
  }

  return {
    opts,
    manager,
    plan,
    resolvedForManifest,
    allUnacceptedParts,
    resolveAssetSrc,
    mediaOf,
  };
}

type TimelineRun = ReturnType<TimelineFunction>;

// The timeline in render mode on a `size` canvas, its assets drawn from their files.
function runExportTimeline(
  plan: RenderPlan,
  size: { width: number; height: number },
): TimelineRun | null {
  return plan.timelineFn
    ? runTimelineInRenderMode(
        "video",
        () => plan.timelineFn!({ format: { size, fps: plan.fps } }),
        plan.timelineResolvedFiles,
        plan.timelineResolvedFiles,
      )
    : null;
}

// The stitched, silent picture at `video.mp4`, and what the tail needs of how it was drawn.
type ExportPicture = {
  finalOutput: string;
  // The canvas the timeline ran on; the audio cues are collected against it.
  size: { width: number; height: number };
  timelineRun: TimelineRun | null;
  shotFileById: Map<string, string>;
  warnings: string[];
  deliveryUpscale: "video" | "frame" | null;
  deliverySubstitutions: Map<string, Record<string, DeliverySubstitution>>;
  frameDeliveryVariants: Map<string, { address: string; variantId: string }>;
};

// Frame delivery: the delivery config upscales the whole composited shot. Each
// shot's composite was already rendered (working res) and upscaled to a
// `shot.<id>#composition#delivery` variant by the export command — here we gather and
// stitch those upscaled composites. No re-composite (text is upscaled with the frame).
async function renderFramePicture(
  ctx: ExportContext,
  deliverySize: { width: number; height: number },
): Promise<ExportPicture> {
  const { manager, plan } = ctx;
  const { video, videoRoot, outputDir } = ctx.opts;
  // Each composite was upscaled to the cover frame (see computeDeliveryTarget); the delivered frame
  // is cut from its centre when the two differ.
  const cover = deliveryCoverSize(video);
  const crop =
    cover.width !== deliverySize.width || cover.height !== deliverySize.height
      ? deliverySize
      : null;
  const state = manager.getState();
  const shotFiles: string[] = [];
  const shotFileById = new Map<string, string>();
  const frameDeliveryVariants = new Map<string, { address: string; variantId: string }>();
  for (const shotPlan of plan.shots) {
    const compAddr = formatCompositionAddress(shotPlan.stage, shotPlan.shotId);
    const deliveryAddr = deliveryAddressOf(compAddr);
    const cacheKey = compositionCacheKey(manager, video, shotPlan.shotId);
    const fresh = cacheKey
      ? findFreshDeliveryVariant(state, video, deliveryAddr, compAddr, cacheKey)
      : null;
    if (!fresh) {
      throw new KonteError(
        "DEPENDENCY_NOT_RESOLVED",
        `Frame delivery upscale ${deliveryAddr} is not ready — re-run "konte export" to (re)build it.`,
      );
    }
    const resolved = path.resolve(videoRoot, fresh.file);
    shotFiles.push(resolved);
    shotFileById.set(shotPlan.shotId, resolved);
    frameDeliveryVariants.set(shotPlan.shotId, {
      address: deliveryAddr,
      variantId: fresh.variantId,
    });
  }
  await ensureFfmpeg();
  const finalOutput = path.join(outputDir, `${DELIVERABLE_NAME}.mp4`);
  await fs.mkdir(path.dirname(finalOutput), { recursive: true });
  // Composites come from arbitrary upscalers — re-encode to a uniform codec when stitching, and
  // conform to format.fps (upscalers may change the source rate). A lone composite is copied as-is
  // when its fps already matches and nothing is cropped.
  const copyLone =
    shotFiles.length === 1 &&
    Math.abs((await probeVideo(shotFiles[0]!)).fps - plan.fps) <= 0.01 &&
    !crop;
  if (copyLone) {
    await fs.copyFile(shotFiles[0]!, finalOutput);
  } else {
    await concatenateShots({
      inputFiles: shotFiles,
      outputFile: finalOutput,
      reencode: true,
      fps: plan.fps,
      ...(crop ? { crop } : {}),
    });
  }

  // Frame composites carry no audio (upscalers are video-only); the tail muxes the timeline's audio
  // over them, so the timeline is run here for its shot inputs at the working size.
  return {
    finalOutput,
    size: plan.format.size,
    timelineRun: runExportTimeline(plan, plan.format.size),
    shotFileById,
    warnings: [],
    deliveryUpscale: "frame",
    deliverySubstitutions: new Map(),
    frameDeliveryVariants,
  };
}

// Per-layer delivery upscale: when the video declares `export.delivery.upscale.video`, each
// video layer was upscaled to the delivery resolution by separate upscale jobs (this export
// job depends on them). Re-composite at that resolution so overlays/telops stay native and
// sharp, substituting the upscaled #delivery file for each video layer. With no delivery size, the
// shots composite at the working size.
async function renderLayeredPicture(
  ctx: ExportContext,
  deliverySize: { width: number; height: number } | undefined,
): Promise<ExportPicture> {
  const { manager, plan } = ctx;
  const { video, videoRoot, outputDir } = ctx.opts;
  // The delivery frame is captured from the centre of the cover-scaled composition.
  const size = deliverySize ? deliveryCoverSize(video) : plan.format.size;
  const upscaled = deliverySize !== undefined && getDeliveryUpscaleFn(video, "video") !== undefined;
  const deliverySubstitutions = upscaled
    ? await resolveDeliverySubstitutions({ video, shots: plan.shots, manager, videoRoot })
    : new Map<string, Record<string, DeliverySubstitution>>();
  const shots = deliveredShots(plan.shots, deliverySubstitutions);

  await ensureHyperFrames();
  await ensureFfmpeg();

  const timelineRun = runExportTimeline(plan, size);
  const renderShotInputs = timelineRun?.shots ?? null;
  const overlay = await renderOverlayOf(video, timelineRun, manager);

  // Shot renders are independent — each writes its own shots/<id>.mp4 from a fresh render
  // workspace — so a small pool keeps a few Chromium captures in flight instead of paying
  // full serial wall-clock across every shot. Results keep plan order.
  const renderResults = await mapConcurrent(
    shots,
    SHOT_RENDER_CONCURRENCY,
    async (shotPlan, _i, signal) => {
      const shotOutputFile = path.join(
        outputDir,
        "shots",
        `shot-${sanitizeShotId(shotPlan.shotId)}.mp4`,
      );

      const renderWarnings = await renderShotPlan(shotPlan, {
        onLog: ctx.opts.onLog,
        outputFile: shotOutputFile,
        fps: plan.fps,
        size,
        crop: deliverySize,
        typography: plan.typography,
        videoRoot,
        renderShotInputs,
        manager,
        shots,
        ...(overlay ? { overlay } : {}),
        timelineFiles: plan.timelineResolvedFiles,
        signal,
      });

      return { shotOutputFile, warnings: [...shotPlan.warnings, ...renderWarnings] };
    },
  );
  const shotOutputFiles = renderResults.map((r) => r.shotOutputFile);

  const finalOutput = path.join(outputDir, `${DELIVERABLE_NAME}.mp4`);

  if (shotOutputFiles.length > 1) {
    await concatenateShots({ inputFiles: shotOutputFiles, outputFile: finalOutput });
  } else if (shotOutputFiles.length === 1) {
    await fs.mkdir(path.dirname(finalOutput), { recursive: true });
    await fs.copyFile(shotOutputFiles[0]!, finalOutput);
  }

  return {
    finalOutput,
    size,
    timelineRun,
    shotFileById: new Map(plan.shots.map((s, i) => [s.shotId, shotOutputFiles[i]!] as const)),
    warnings: renderResults.flatMap((r) => r.warnings),
    deliveryUpscale: upscaled ? "video" : null,
    deliverySubstitutions,
    frameDeliveryVariants: new Map(),
  };
}

// The sound, the thumbnail and the manifest over a stitched picture. The manifest records the
// delivered resolution (the captured frame), not the larger one it was cut from.
async function finishExport(
  ctx: ExportContext,
  picture: ExportPicture,
  deliverySize: { width: number; height: number } | undefined,
): Promise<RenderResult> {
  const { manager, plan, allUnacceptedParts } = ctx;
  const { video, outputDir, noDelivery, allowUnaccepted, exportSignature } = ctx.opts;
  const { finalOutput, warnings, deliverySubstitutions } = picture;

  await applyTimelineAudio({
    plan,
    size: picture.size,
    renderShotInputs: picture.timelineRun?.shots ?? null,
    soundtracks: mixedSoundtracks(video, picture.timelineRun?.soundtracks),
    shotFileById: picture.shotFileById,
    finalOutput,
    resolveAssetSrc: ctx.resolveAssetSrc,
    mediaOf: ctx.mediaOf,
  });

  const thumbnailFile = await renderThumbnail({
    video,
    manager,
    outputDir,
    deliverable: finalOutput,
    noDelivery,
    delivered: new Map(
      [...deliverySubstitutions].flatMap(([shotId, byName]) =>
        Object.entries(byName).map(
          ([assetName, sub]) => [formatAddress("video", shotId, assetName), sub.absFile] as const,
        ),
      ),
    ),
    ...(ctx.opts.rederiveLocal ? { rederive: ctx.opts.rederiveLocal } : {}),
    allowUnaccepted,
    warnings,
  });

  if (allUnacceptedParts.length > 0) {
    warnings.push(`non-accepted: ${allUnacceptedParts.join(", ")}`);
  }

  const manifest = buildManifest(plan, {
    allWarnings: warnings,
    allowUnaccepted,
    exportSignature,
    size: deliverySize ?? plan.format.size,
    deliveryUpscale: picture.deliveryUpscale,
    canvas: video.format.size,
    resolved: ctx.resolvedForManifest,
    derivedFromOf: (address, variantId) =>
      manager.getState().assets[address]?.variants?.[variantId]?.derivedFrom ?? null,
    deliverySubstitutions,
    frameDeliveryVariants: picture.frameDeliveryVariants,
  });

  // A working-size check render is no deliverable to hand on.
  const renditions = noDelivery
    ? []
    : await writeRenditions({
        deliverable: finalOutput,
        outputDir,
        renditions: video.export?.renditions ?? [],
        tags: manifestTags(manifest),
        warnings,
      });

  await commitManifest(manifest, outputDir, finalOutput, warnings, thumbnailFile, renditions);

  // Per-shot files are intermediates only used to build video.mp4; drop them after concatenation.
  await fs.rm(path.join(outputDir, "shots"), { recursive: true, force: true });

  return { outputFile: finalOutput, warnings };
}

// Lay the composition's standalone audio (the beds, `<Audio>`, `<Video hasAudio>`) over the
// concatenated picture in a single mux pass, replacing `finalOutput` in place. Audio is never
// baked per shot, so this is what gives the final video its sound — seam-free and upscale-safe.
// No-op when the composition has no audio.
async function applyTimelineAudio(opts: {
  plan: RenderPlan;
  size: { width: number; height: number };
  renderShotInputs: Array<{ id: string; fn: () => React.ReactElement }> | null;
  soundtracks: ReadonlyArray<SoundtrackEntry>;
  shotFileById: Map<string, string>;
  finalOutput: string;
  resolveAssetSrc: (src: string) => string;
  mediaOf: (absFile: string) => VariantMedia | undefined;
}): Promise<void> {
  const {
    plan,
    size,
    renderShotInputs,
    soundtracks,
    shotFileById,
    finalOutput,
    resolveAssetSrc,
    mediaOf,
  } = opts;

  // Timeline soundtracks (beds/music) carry their clip in `src.src`. When the bed pulls a reference
  // asset (`reference.bgm`) it is still a `__konte:reference:…__` placeholder here, so resolve it to
  // its on-disk file before the mux; from/until anchors resolve to absolute time in
  // buildTimelineTracks against the ffprobed shot durations.
  const resolvedSoundtracks = resolveSoundtracks(soundtracks, plan.bedLevels, resolveAssetSrc);

  const audioByShot = new Map<string, RawShotAudio[]>();
  for (const shotPlan of plan.shots) {
    if (!shotPlan.shotFn) continue;
    const renderFn = renderShotInputs?.find((s) => s.id === shotPlan.shotId)?.fn ?? shotPlan.shotFn;
    // `onRenderError: "throw"`: a render failure here means the export would silently lose this
    // shot's audio. Audio is load-bearing, so fail the export loudly rather than ship a muted video.
    const shotAudio = collectShotAudioCues({
      stage: shotPlan.stage,
      shotId: shotPlan.shotId,
      duration: shotPlan.duration,
      renderFn,
      size,
      resolvedFiles: shotPlan.resolvedFiles,
      timelineFiles: plan.timelineResolvedFiles,
      cueLevels: shotPlan.cueLevels,
      cueKinds: cueKindsBySrc({
        stage: shotPlan.stage,
        shotId: shotPlan.shotId,
        cueKinds: shotPlan.cueKinds,
        resolvedFiles: shotPlan.resolvedFiles,
        timelineFiles: plan.timelineResolvedFiles,
      }),
      onRenderError: "throw",
    }).map((a) => ({ ...a, file: resolveAssetSrc(a.file) }));
    audioByShot.set(shotPlan.shotId, shotAudio);
  }

  const hasShotAudio = [...audioByShot.values()].some((a) => a.length > 0);
  if (!hasShotAudio && resolvedSoundtracks.length === 0) return;

  const shotOrder = plan.shots.map((s) => s.shotId);
  const actualDurations = new Map<string, number>();
  // One ffprobe per shot; bounded-parallel instead of one full process round-trip at a time.
  const probeGate = new Semaphore(8);
  await Promise.all(
    plan.shots.map((shotPlan) =>
      probeGate.run(async () => {
        const file = shotFileById.get(shotPlan.shotId);
        const probed = file ? await probeMediaDuration(file) : null;
        actualDurations.set(shotPlan.shotId, probed ?? shotPlan.duration);
      }),
    ),
  );

  const tracks = await buildTimelineTracks({
    shotOrder,
    actualDurations,
    audioByShot,
    soundtracks: resolvedSoundtracks,
    mediaOf,
  });
  if (tracks.length === 0) return;

  // Clamp the mux to the stitched picture's real length so a long track can't stretch the file
  // past the video (which freezes the last frame in players).
  const videoDuration = (await probeMediaDuration(finalOutput)) ?? undefined;

  const tmpOutput = `${finalOutput}.mux.mp4`;
  try {
    await muxTimelineAudio({
      videoFile: finalOutput,
      outputFile: tmpOutput,
      tracks,
      videoDuration,
    });
  } catch (err) {
    await fs.rm(tmpOutput, { force: true });
    throw err;
  }
  await fs.rm(finalOutput, { force: true });
  await fs.rename(tmpOutput, finalOutput);
}

// Render a single shot's composition to an MP4 at the WORKING size — the source a
// frame delivery upscale consumes. Reuses the full export's render path, scoped to one shot,
// with no delivery substitution.
export async function renderShotCompositeToFile(opts: {
  videoRoot: string;
  video: VideoDefinition;
  shotId: string;
  allowUnaccepted: boolean;
  outputFile: string;
  // A frame cut's job: the files it resolved its inputs to at submit, address → file, drawn in place
  // of what those addresses resolve to now. The cut waits only on them, and carries no sound.
  pinned?: Readonly<Record<string, string>>;
}): Promise<void> {
  const { videoRoot, video, shotId, allowUnaccepted, outputFile } = opts;
  const { animatic, reference } = await loadUpstreamStages(videoRoot);
  // Sync file assets under the state lock so the seconds-long media hashing cannot
  // clobber a concurrent watcher write; reuse the returned post-sync snapshot below.
  const manager = await StateManager.withLock(videoRoot, async (m) => {
    await syncFileAssets({ reference, animatic, video }, m, { measure: true });
    return m;
  });

  const pinned =
    opts.pinned &&
    new Map(
      Object.entries(opts.pinned).map(([address, file]) => [
        address,
        path.resolve(videoRoot, file),
      ]),
    );
  const livePlan = buildRenderPlan(video, manager, {
    shotId,
    outputDir: path.dirname(outputFile),
    allowUnaccepted: true,
    ...(opts.pinned ? { requireOnly: new Set(Object.keys(opts.pinned)) } : {}),
  });
  const plan = pinned ? pinnedPlan(livePlan, pinned) : livePlan;
  const shotPlan = planShotById(plan.shots, shotId);
  if (!shotPlan) {
    throw new KonteError("NO_RENDERABLE_ASSET", `Shot "${shotId}" not found for frame delivery`);
  }
  if (!allowUnaccepted && shotPlan.unacceptedAssets.length > 0) {
    throw new KonteError(
      "UNACCEPTED_ASSETS",
      `Cannot upscale shot "${shotId}": not accepted: ${shotPlan.unacceptedAssets.join(", ")}`,
    );
  }

  await ensureHyperFrames();
  await ensureFfmpeg();

  const timelineRun = runExportTimeline(plan, plan.format.size);
  const overlay = await renderOverlayOf(video, timelineRun, manager);

  await fs.mkdir(path.dirname(outputFile), { recursive: true });
  await renderShotPlan(shotPlan, {
    outputFile,
    fps: plan.fps,
    size: plan.format.size, // working size — no delivery applied
    typography: plan.typography,
    videoRoot,
    renderShotInputs: timelineRun?.shots ?? null,
    manager,
    shots: plan.shots,
    ...(overlay ? { overlay } : {}),
    timelineFiles: plan.timelineResolvedFiles,
    ...(pinned ? { pinned } : {}),
  });
}

// A take a job pinned stands in for what its address resolves to now, in every slot the plan
// resolved it into.
export function pinnedPlan(plan: RenderPlan, pinned: ReadonlyMap<string, string>): RenderPlan {
  const timelineResolvedFiles = { ...plan.timelineResolvedFiles };
  const shots = plan.shots.map((s) => ({ ...s, resolvedFiles: { ...s.resolvedFiles } }));
  for (const [address, file] of pinned) {
    const parsed = tryParseAddress(address);
    if (parsed?.stage !== plan.stage) continue;
    if (parsed.kind === "timeline" && timelineResolvedFiles[parsed.assetName]) {
      timelineResolvedFiles[parsed.assetName] = file;
    }
    if (parsed.kind !== "shot") continue;
    const shot = shots.find((s) => s.shotId === parsed.shotId);
    if (shot?.resolvedFiles[parsed.assetName]) shot.resolvedFiles[parsed.assetName] = file;
  }
  return { ...plan, timelineResolvedFiles, shots };
}

// The shots with each video layer drawn from its upscaled #delivery file.
function deliveredShots(
  shots: ShotRenderPlan[],
  substitutions: Map<string, Record<string, DeliverySubstitution>>,
): ShotRenderPlan[] {
  return shots.map((shot) => {
    const sub = substitutions.get(shot.shotId);
    if (!sub) return shot;
    const resolvedFiles = { ...shot.resolvedFiles };
    for (const [assetName, { absFile }] of Object.entries(sub)) {
      if (assetName in resolvedFiles) resolvedFiles[assetName] = absFile;
    }
    return { ...shot, resolvedFiles };
  });
}

// The export is the final deliverable, so its shot composites render at the highest quality.
const EXPORT_QUALITY = "high" as const;

function buildAssetFiles(resolvedFiles: Record<string, string>): Record<string, string> {
  const assetFiles: Record<string, string> = {};
  for (const [assetName, filePath] of Object.entries(resolvedFiles)) {
    const ext = path.extname(filePath);
    assetFiles[`${assetName}${ext}`] = filePath;
  }
  return assetFiles;
}

// HyperFrames serves `assetFiles` by key, so an out-of-shot ref needs a workspace filename of its
// own. The name goes into a `src` attribute, where a leading `video:` would read as a URL scheme and
// a reserved name's `#` as a fragment, so `:` becomes `.` and `#` becomes `~`, a character no
// identifier holds. `.`, `-` and `_` are all legal in a filename and are kept, which keeps the
// mapping injective — a shot id and an asset name may each contain `-`/`_`, so collapsing those too
// would map `shot.a-b.c`, `shot.a.b-c` and `shot.a_b.c` onto one file. It also cannot collide with a
// shot's own `<assetName><ext>` key: the name carries a `<stage>.` prefix and an asset name may not
// contain `.`.
function refFileName(address: string, filePath: string): string {
  return `${address.replace(/:/g, ".").replace(/#/g, "~")}${path.extname(filePath)}`;
}

interface ShotRenderInputs {
  compositionHtml: string;
  /** HyperFrames workspace filename → absolute source file. */
  assetFiles: Record<string, string>;
}

// The file a SIBLING shot's own render reads for `address`, or null when the ref does not name one
// of this video's shot assets. Consulted before state so a cross-shot ref (`shot(…).video(…)`)
// composites from the very file its owning shot composites from — including the upscaled #delivery
// layer `deliveredShots` swapped into that shot's `resolvedFiles`. Resolving it from
// state instead would hand back the working-size source and leave that one layer soft at delivery
// resolution. The #delivery variant always exists here: the asset is a video layer of its own shot,
// so the export job already depended on its upscale.
function siblingShotFile(shots: readonly ShotRenderPlan[], address: string): string | null {
  let parsed: ReturnType<typeof parseAddress>;
  try {
    parsed = parseAddress(address);
  } catch {
    return null;
  }
  if (parsed.stage !== "video" || parsed.kind !== "shot") return null;
  const owner = shots.find((s) => s.shotId === parsed.shotId);
  return owner?.resolvedFiles[parsed.assetName] ?? null;
}

// A composition shot's render inputs: its HTML with every `src` pointing at a workspace filename,
// paired with the files to stage under those names. `asset()` resolves the shot's OWN assets during
// runInRenderMode; a ref reaching outside the shot (an animatic panel, a reference asset, a
// sibling shot's asset) survives as a `__konte:…__` placeholder and is substituted here.
export function buildShotRenderInputs(
  shotPlan: ShotRenderPlan & { shotFn: ShotFunction },
  options: {
    size: { width: number; height: number };
    // The delivery frame cut from the centre of `size`, when the two differ. See RenderContext.crop.
    crop?: { width: number; height: number };
    typography: Typography;
    manager: StateManager;
    renderShotInputs: Array<{ id: string; fn: () => React.ReactElement }> | null;
    // Every shot of the render plan, delivery substitutions already applied. See siblingShotFile.
    shots: readonly ShotRenderPlan[];
    // The timeline's overlay, and its build as the render-mode timeline run hands it back.
    overlay?: RenderOverlay;
    // The timeline's own assets by name. The timeline runs in render mode with their absolute paths,
    // so a layer showing one carries that path until it is staged here.
    timelineFiles?: Record<string, string>;
    pinned?: ReadonlyMap<string, string>;
  },
): ShotRenderInputs {
  const { size, crop, typography, manager, renderShotInputs, shots } = options;

  const assetFiles = buildAssetFiles(shotPlan.resolvedFiles);
  const renderFiles: Record<string, string> = {};
  for (const [assetName, filePath] of Object.entries(shotPlan.resolvedFiles)) {
    renderFiles[assetName] = `${assetName}${path.extname(filePath)}`;
  }
  const renderFn = renderShotInputs?.find((s) => s.id === shotPlan.shotId)?.fn ?? shotPlan.shotFn;
  const jsx = runInRenderMode(
    shotPlan.stage,
    shotPlan.shotId,
    renderFn,
    renderFiles,
    shotPlan.resolvedFiles,
  );

  let compositionHtml = renderToHtml(jsx, {
    shotId: shotPlan.shotId,
    width: size.width,
    height: size.height,
    duration: shotPlan.duration,
    typography,
    ...(crop ? { crop } : {}),
  });
  compositionHtml = layOverlaysAndStage(compositionHtml, shotPlan, assetFiles, {
    size,
    typography,
    manager,
    shots,
    ...(options.overlay ? { overlay: options.overlay } : {}),
    ...(options.timelineFiles ? { timelineFiles: options.timelineFiles } : {}),
    ...(options.pinned ? { pinned: options.pinned } : {}),
  });
  // Register a base gsap timeline so the capture engine's sub-composition
  // handshake resolves immediately for compositions without an <Animate>.
  compositionHtml = injectBaseTimeline(compositionHtml, shotPlan.shotId, shotPlan.duration);

  return { compositionHtml, assetFiles };
}

// The overlay over a shot's span, laid over its picture before any placeholder is substituted, so
// a reference the overlay shows is staged like the shot's own; then every file the document names is
// staged into `assetFiles` under the name it is served by.
function layOverlaysAndStage(
  compositionHtml: string,
  shotPlan: ShotRenderPlan,
  assetFiles: Record<string, string>,
  options: {
    size: { width: number; height: number };
    typography: Typography;
    manager: StateManager;
    shots: readonly ShotRenderPlan[];
    overlay?: RenderOverlay;
    timelineFiles?: Record<string, string>;
    // A job's pinned takes, address → file: the render is a frame cut, so it carries no sound.
    pinned?: ReadonlyMap<string, string>;
  },
): string {
  const { size, typography, manager, shots, overlay } = options;
  let html = compositionHtml;
  if (overlay) {
    const shotStart = overlay.shotStarts.get(shotPlan.shotId) ?? 0;
    html = injectOverlay(html, {
      body: renderOverlayBody({
        stage: shotPlan.stage,
        overlay: overlay.definition,
        fn: overlay.fn,
        size,
        typography,
        resolvedFiles: {},
        ...(overlay.lineTimings ? { lineTimings: overlay.lineTimings } : {}),
        window: { start: shotStart, end: shotStart + shotPlan.duration },
      }),
      shotStart,
      shotDuration: shotPlan.duration,
    });
  }
  if (options.pinned) html = html.replace(/<audio\b[^>]*>[\s\S]*?<\/audio>/g, "");
  html = substituteAssetPlaceholders(html, (address) => {
    const file =
      options.pinned?.get(address) ??
      siblingShotFile(shots, address) ??
      resolveCompositionRef(manager, address)?.file;
    if (!file) return null;
    const name = refFileName(address, file);
    assetFiles[name] = file;
    return name;
  });
  for (const [assetName, file] of Object.entries(options.timelineFiles ?? {})) {
    const attr = `="${escapeHtml(file)}"`;
    if (!html.includes(attr)) continue;
    const name = refFileName(formatTimelineAddress(shotPlan.stage, assetName), file);
    html = html.replaceAll(attr, `="${name}"`);
    assetFiles[name] = file;
  }
  return html;
}

async function renderShotPlan(
  shotPlan: ShotRenderPlan,
  options: {
    onLog?: (line: string) => void;
    outputFile: string;
    fps: number;
    size: { width: number; height: number };
    crop?: { width: number; height: number };
    typography: Typography;
    videoRoot: string;
    renderShotInputs: Array<{ id: string; fn: () => React.ReactElement }> | null;
    manager: StateManager;
    shots: readonly ShotRenderPlan[];
    overlay?: RenderOverlay;
    timelineFiles?: Record<string, string>;
    pinned?: ReadonlyMap<string, string>;
    signal?: AbortSignal;
  },
): Promise<string[]> {
  const { outputFile, fps, size, crop, typography, videoRoot, manager, renderShotInputs, shots } =
    options;

  if (!shotPlan.shotFn) {
    throw new KonteError("NO_RENDERABLE_ASSET", `Shot "${shotPlan.shotId}" has no composition`);
  }
  const { compositionHtml, assetFiles } = buildShotRenderInputs(
    shotPlan as ShotRenderPlan & { shotFn: ShotFunction },
    {
      size,
      crop,
      typography,
      manager,
      renderShotInputs,
      shots,
      ...(options.overlay ? { overlay: options.overlay } : {}),
      ...(options.timelineFiles ? { timelineFiles: options.timelineFiles } : {}),
      ...(options.pinned ? { pinned: options.pinned } : {}),
    },
  );
  await assertTailwindClasses(
    [{ label: formatCompositionAddress(shotPlan.stage, shotPlan.shotId), html: compositionHtml }],
    "SPEND_HELD",
  );

  return await compositeWithHyperFrames({
    onLog: options.onLog,
    compositionHtml,
    assetFiles,
    outputFile,
    videoRoot,
    fps,
    size,
    duration: shotPlan.duration,
    quality: EXPORT_QUALITY,
    ...(options.signal ? { signal: options.signal } : {}),
  });
}

// konte's provenance, burned into the deliverable and each rendition (see tagDeliverable).
function manifestTags(manifest: ExportManifest): Record<string, string> {
  return {
    konte_version: manifest.konteVersion,
    konte_manifest: manifest.id,
    ...(manifest.exportSignature ? { konte_export_signature: manifest.exportSignature } : {}),
  };
}

// Write the manifest and burn its identity into the deliverable beside it. A failed tag pass costs
// the burned-in link, never the MP4, so it is a warning rather than a throw. The renditions were
// tagged as they were encoded.
async function commitManifest(
  manifest: ExportManifest,
  outputDir: string,
  finalOutput: string,
  warnings: string[],
  thumbnailFile: string | null,
  renditions: readonly EncodedRendition[],
): Promise<void> {
  if (thumbnailFile) manifest.thumbnail = path.basename(thumbnailFile);
  try {
    await tagDeliverable({ file: finalOutput, tags: manifestTags(manifest) });
  } catch (err) {
    warnings.push(`could not tag the deliverable with its manifest id: ${errorMessage(err)}`);
  }
  manifest.renditions = renditions.map(({ rendition, file, encoding, bytes }) => ({
    name: rendition.name,
    file: path.basename(file),
    maxMegabytes: rendition.maxMegabytes,
    bytes,
    size: encoding.size,
    videoKbps: encoding.videoKbps,
    audioKbps: encoding.audioKbps,
  }));
  await fs.mkdir(outputDir, { recursive: true });
  await fs.writeFile(
    path.join(outputDir, EXPORT_MANIFEST_FILE),
    JSON.stringify(manifest, null, 2) + "\n",
  );
}

export type ResolvedForManifest = { variantId: string; accepted: boolean };

export function buildManifest(
  plan: RenderPlan,
  options: {
    allWarnings: string[];
    allowUnaccepted: boolean;
    exportSignature: string | null;
    // The delivered resolution.
    size: { width: number; height: number };
    deliveryUpscale: "video" | "frame" | null;
    canvas: { width: number; height: number };
    // Every address the definitions declare, resolved the way the render resolved it.
    resolved: ReadonlyMap<string, ResolvedForManifest>;
    // A variant's patch lineage, read off state.
    derivedFromOf: (address: string, variantId: string) => string | null;
    deliverySubstitutions: Map<string, Record<string, DeliverySubstitution>>;
    frameDeliveryVariants: Map<string, { address: string; variantId: string }>;
  },
): ExportManifest {
  const {
    allWarnings,
    allowUnaccepted,
    exportSignature,
    size,
    deliveryUpscale,
    canvas,
    resolved,
    derivedFromOf,
    deliverySubstitutions,
    frameDeliveryVariants,
  } = options;

  const variants = new Map<string, ManifestVariant>();
  const record = (address: string, variantId: string, accepted: boolean) => {
    const entry: ManifestVariant = { variantId, accepted };
    const derivedFrom = derivedFromOf(address, variantId);
    if (derivedFrom) entry.derivedFrom = derivedFrom;
    variants.set(address, entry);
  };

  for (const [address, entry] of resolved) {
    record(address, entry.variantId, entry.accepted);
  }

  // The plan's own resolutions, in case a shot resolved something the declared graph does not list
  // (a fallback clip picks its own layer), and the `#delivery` derivatives, which are runtime
  // outputs with no place in the definition graph.
  for (const shotPlan of plan.shots) {
    const substituted = deliverySubstitutions.get(shotPlan.shotId) ?? {};
    for (const [assetName, variantId] of Object.entries(shotPlan.resolvedVariants)) {
      const address = formatAddress("video", shotPlan.shotId, assetName);
      if (variants.has(address)) continue;
      record(address, variantId, !shotPlan.unacceptedAssets.includes(address));
    }
    for (const delivered of Object.values(substituted)) {
      record(delivered.address, delivered.variantId, true);
    }
    const frame = frameDeliveryVariants.get(shotPlan.shotId);
    if (frame) record(frame.address, frame.variantId, true);
  }

  for (const [assetName, variantId] of Object.entries(plan.timelineResolvedVariants)) {
    const address = formatTimelineAddress("video", assetName);
    if (variants.has(address)) continue;
    record(address, variantId, !plan.unacceptedTimelineAssets.includes(address));
  }

  return {
    id: `mf-${shortId()}`,
    konteVersion: pkg.version,
    renderedAt: new Date().toISOString(),
    exportSignature,
    allowUnaccepted,
    fps: plan.fps,
    size,
    canvas,
    deliveryUpscale,
    thumbnail: null,
    renditions: [],
    variants: Object.fromEntries([...variants].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))),
    shots: plan.shots.map((shotPlan) => ({
      shotId: shotPlan.shotId,
      duration: shotPlan.duration,
      warnings: shotPlan.warnings,
    })),
    warnings: allWarnings,
  };
}

// The thumbnail beside the deliverable, its frame cut from it and a still laid out on the delivered
// frame as the shots are. A rough cut whose thumbnail cannot be captured ships without one, and
// says so.
async function renderThumbnail(opts: {
  video: VideoDefinition;
  manager: StateManager;
  outputDir: string;
  deliverable: string;
  noDelivery: boolean;
  delivered: ReadonlyMap<string, string>;
  rederive?: RederiveLocal;
  allowUnaccepted: boolean;
  warnings: string[];
}): Promise<string | null> {
  const { video, noDelivery } = opts;
  const deliverySize = noDelivery ? undefined : getDeliverySize(video);
  const layout = deliverySize
    ? { size: deliveryCoverSize(video), crop: deliverySize }
    : { size: video.format.size };
  try {
    return await exportThumbnail({
      video,
      manager: opts.manager,
      outputDir: opts.outputDir,
      deliverable: opts.deliverable,
      layout,
      delivered: opts.delivered,
      ...(opts.rederive ? { rederive: opts.rederive } : {}),
    });
  } catch (err) {
    if (!opts.allowUnaccepted) throw err;
    opts.warnings.push(`no thumbnail: ${errorMessage(err)}`);
    return null;
  }
}

// The timeline's overlay and its render-mode build, for the shots it is laid over.
type RenderOverlay = {
  definition: OverlayDefinition;
  fn: ShotFunction;
  // Each shot's start on the whole timeline: a plan scoped to one shot does not carry it.
  shotStarts: ReadonlyMap<string, number>;
  lineTimings?: ReadonlyMap<string, LineTiming>;
};

// The lines are timed off the whole timeline's own takes, before any delivery derivative stands in
// for one.
async function renderOverlayOf(
  video: StageDefinition,
  timelineRun: { overlay?: ShotFunction } | null,
  manager: StateManager,
): Promise<RenderOverlay | undefined> {
  if (!video.overlay) return undefined;
  const lineTimings = await overlayLineTimings({
    video,
    manager,
    plan: () =>
      buildRenderPlan(video, manager, {
        outputDir: "",
        allowUnaccepted: true,
        allowNotReady: true,
      }),
  });
  return {
    definition: video.overlay,
    fn: timelineRun?.overlay ?? video.overlay.fn,
    shotStarts: shotStarts(video.shots, video.format.fps),
    ...(lineTimings ? { lineTimings } : {}),
  };
}
