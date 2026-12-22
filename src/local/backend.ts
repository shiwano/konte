import * as fs from "node:fs/promises";
import * as path from "node:path";
import type {
  GenerationBackend,
  GenerationRequest,
  GenerationResult,
  SubmitResult,
  WaitForCompletionResult,
  WaitOptions,
} from "../core/backend.js";
import { NOTES_METADATA_KEY } from "../core/backend.js";
import { assertRetimeRate, atempoChain, retimeRate } from "../core/audio-retime.js";
import { parsePlaceholder } from "../core/dsl/shot-context.js";
import { KonteError } from "../core/errors.js";
import { SINGLE_FRAME_INPUT_ARGS, SINGLE_FRAME_OUTPUT_ARGS } from "../core/ffmpeg-binary.js";
import { runFfmpeg, stillCropFilter } from "../core/ffmpeg-exec.js";
import { extractFrameAt, lastSeekableTime } from "../core/frame-extract.js";
import { requireFileWithinRoot } from "../core/path-containment.js";
import {
  asJsxStillInputs,
  asJsxClipInputs,
  renderJsxStill,
  renderJsxVideo,
} from "../core/jsx-render.js";
import { trimVideo } from "../core/ffmpeg.js";
import { probeMediaDuration, probeVideo } from "../core/video-probe.js";
import type { LocalAssetDefinition } from "../core/types/index.js";
import { formatSeconds } from "../core/format-duration.js";
import { pointMapDir } from "../core/video-cache.js";
import { type LocalInputs, localInputs } from "./inputs.js";

// A middle take carries a fade at each end, the first and last one at one.
async function assertCrossfadeFits(
  inputFiles: readonly string[],
  crossfade: number,
): Promise<void> {
  for (const [i, file] of inputFiles.entries()) {
    const fades = i === 0 || i === inputFiles.length - 1 ? 1 : 2;
    const duration = await probeMediaDuration(file);
    if (duration === null) {
      throw new KonteError(
        "FFMPEG_ERROR",
        `ffmpeg concatAudio failed: cannot read the length of ${file}`,
      );
    }
    if (duration <= crossfade * fades) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `sources[${String(i)}] runs ${formatSeconds(duration, 2)}, not longer than the ` +
          `${String(fades)} crossfade(s) of ${String(crossfade)}s it carries`,
      );
    }
  }
}

export class LocalBackend implements GenerationBackend {
  private readonly videoRoot: string;

  constructor(videoRoot: string) {
    this.videoRoot = videoRoot;
  }

  async submit(request: GenerationRequest): Promise<SubmitResult> {
    const { metadata } = await this.generate(request);
    return { backendJobId: `local-${request.variantId}`, metadata };
  }

  // Local media ops run synchronously inside submit() (there is no external job to poll), so this
  // is a private helper, not part of GenerationBackend.
  private async generate(request: GenerationRequest): Promise<GenerationResult> {
    const def = this.assertLocalDef(request.assetDefinition);
    const notes: string[] = [];
    const outputFile = await this.executeOperation(
      def,
      request.outputDir,
      request.resolvedDependencies,
      request.address,
      notes,
      request.onLog,
    );
    return {
      files: [outputFile],
      metadata: notes.length > 0 ? { [NOTES_METADATA_KEY]: notes } : {},
    };
  }

  async waitForCompletion(
    _backendJobId: string,
    outputDir: string,
    _options?: WaitOptions,
  ): Promise<WaitForCompletionResult> {
    const entries = await fs.readdir(outputDir);
    const outputFile = entries.find((e) => e.startsWith("output."));
    if (!outputFile) {
      throw new KonteError("GENERATION_FAILED", `No output file found in ${outputDir}`);
    }
    return {
      kind: "done",
      result: { files: [path.join(outputDir, outputFile)], metadata: {} },
    };
  }

  async cancel(_jobId: string): Promise<void> {}

  private assertLocalDef(def: GenerationRequest["assetDefinition"]): LocalAssetDefinition {
    if (def.kind !== "local") {
      throw new KonteError("INVALID_ASSET_TYPE", `Expected local asset, got "${def.kind}"`);
    }
    return def;
  }

  private outputExtension(
    def: LocalAssetDefinition,
    resolvedDependencies: Record<string, string>,
  ): string {
    if (def.operation === "trim" || def.operation === "retime") {
      const { source } = localInputs(def, def.operation);
      const sourceFile = this.dependencyFilePath(source, resolvedDependencies);
      const ext = path.extname(sourceFile);
      // A video trim is re-encoded to H.264 and AAC, which a WebM cannot hold.
      if (def.mediaType === "video" && ext.toLowerCase() === ".webm") return ".mp4";
      return ext || (def.mediaType === "audio" ? ".wav" : ".mp4");
    }
    switch (def.mediaType) {
      case "video":
        return ".mp4";
      case "audio":
        return ".wav";
      default:
        return ".png";
    }
  }

  private async executeOperation(
    def: LocalAssetDefinition,
    outputDir: string,
    resolvedDependencies: Record<string, string>,
    address: string,
    notes: string[],
    onLog?: (line: string) => void,
  ): Promise<string> {
    await fs.mkdir(outputDir, { recursive: true });
    const ext = this.outputExtension(def, resolvedDependencies);
    const outputFile = path.join(outputDir, `output${ext}`);

    switch (def.operation) {
      case "resize":
        await this.resizeImage(localInputs(def, "resize"), outputFile, resolvedDependencies);
        break;
      case "crop":
        await this.cropImage(localInputs(def, "crop"), outputFile, resolvedDependencies);
        break;
      case "blank":
        await this.createBlankImage(localInputs(def, "blank"), outputFile);
        break;
      case "trim":
        await this.trimMedia(localInputs(def, "trim"), outputFile, resolvedDependencies);
        break;
      case "retime":
        await this.retimeMedia(
          localInputs(def, "retime"),
          outputFile,
          resolvedDependencies,
          address,
        );
        break;
      case "concat":
        await this.concatAudio(localInputs(def, "concat"), outputFile, resolvedDependencies);
        break;
      case "frame":
        await this.extractFrame(localInputs(def, "frame"), outputFile, resolvedDependencies);
        break;
      case "cutFrame": {
        const { shot, at } = localInputs(def, "cutFrame");
        const { cutShotFrame } = await import("../core/cut-frame.js");
        await cutShotFrame({
          videoRoot: this.videoRoot,
          shotId: shot,
          at,
          outputFile,
          resolvedDependencies,
        });
        break;
      }
      case "layout":
        notes.push(
          ...(await this.renderLayout(
            localInputs(def, "layout"),
            outputFile,
            resolvedDependencies,
          )),
        );
        break;
      case "render":
        if (def.mediaType === "video") {
          await this.renderVideo(def.inputs, outputFile, resolvedDependencies, onLog);
        } else {
          await this.renderStill(def.inputs, outputFile, resolvedDependencies);
        }
        break;
    }

    return outputFile;
  }

  // Path only — no containment check, because the caller (outputExtension) reads nothing but the
  // extension. Anything that opens the file must go through resolveDependencyFile instead.
  private dependencyFilePath(
    placeholder: string,
    resolvedDependencies: Record<string, string>,
  ): string {
    const ref = parsePlaceholder(placeholder);
    const key = ref ?? placeholder;
    const depPath = resolvedDependencies[key] ?? placeholder;
    return path.isAbsolute(depPath) ? depPath : path.join(this.videoRoot, depPath);
  }

  // Re-checks containment at the moment of use: state's recorded path was validated when the file
  // asset was synced, but a symlink could have been swapped in since (see path-containment).
  private resolveDependencyFile(
    placeholder: string,
    resolvedDependencies: Record<string, string>,
  ): Promise<string> {
    const ref = parsePlaceholder(placeholder);
    const key = ref ?? placeholder;
    return requireFileWithinRoot(this.videoRoot, resolvedDependencies[key] ?? placeholder);
  }

  private async renderLayout(
    inputs: LocalInputs<"layout">,
    outputFile: string,
    resolvedDependencies: Record<string, string>,
  ): Promise<string[]> {
    if ("crop" in inputs.camera && !inputs.figures?.length) {
      const [x, y, width, height] = inputs.camera.crop;
      await this.cropImage(
        {
          image: inputs.picture,
          x,
          y,
          width,
          height,
          outWidth: inputs.width,
          outHeight: inputs.height,
        },
        outputFile,
        resolvedDependencies,
      );
      return [];
    }
    const { renderLayout } = await import("../core/image-layout.js");
    const { notes } = await renderLayout({
      within: this.videoRoot,
      pictureFile: await this.resolveDependencyFile(inputs.picture, resolvedDependencies),
      camera: inputs.camera,
      set: inputs.set ?? {},
      figures: inputs.figures,
      size: { width: inputs.width, height: inputs.height },
      outputFile,
      cacheDir: pointMapDir(this.videoRoot),
    });
    return notes;
  }

  private async resizeImage(
    inputs: LocalInputs<"resize">,
    outputFile: string,
    resolvedDependencies: Record<string, string>,
  ): Promise<void> {
    const { width, height } = inputs;
    const inputFile = await this.resolveDependencyFile(inputs.image, resolvedDependencies);

    const args = ["-y", "-i", inputFile, "-vf", `scale=${width}:${height}`, outputFile];

    await runFfmpeg(args, "ffmpeg resizeImage failed");
  }

  private async cropImage(
    inputs: LocalInputs<"crop">,
    outputFile: string,
    resolvedDependencies: Record<string, string>,
  ): Promise<void> {
    const { x, y, width, height, outWidth, outHeight } = inputs;
    const inputFile = await this.resolveDependencyFile(inputs.image, resolvedDependencies);

    // One filtergraph, so the window is cut at the master's own resolution and the scale down to
    // the canvas is the only resampling the pixels see. ffmpeg slides a window that runs past an
    // edge back inside, but fails one larger than the picture, so an overrun is sized past it.
    const within = (size: number, start: number, full: string): string =>
      `if(gt(${start + size}\\,${full})\\,${full}+1\\,${size})`;
    const args = [
      "-y",
      "-i",
      inputFile,
      "-vf",
      `${stillCropFilter(within(width, x, "iw"), within(height, y, "ih"), x, y)},scale=${outWidth}:${outHeight}`,
      outputFile,
    ];

    await runFfmpeg(
      args,
      `ffmpeg could not cut ${width}x${height} at ${x},${y}, which must lie inside the picture`,
    );
  }

  // konte's own primitive, reachable only through the `internalTestImage` fixture — there is no
  // author-facing adapter for it (`jsxImage` with a `background` and no `build` is that).
  private async createBlankImage(inputs: LocalInputs<"blank">, outputFile: string): Promise<void> {
    const { width, height, color = "#000000" } = inputs;

    let ffmpegColor = color;
    if (color.startsWith("#")) {
      const hex = color.slice(1);
      // ffmpeg expects 0xRRGGBB[AA]; expand shorthand (#RGB → 0xRRGGBB, #RGBA → 0xRRGGBBAA).
      const expanded = hex.length === 3 || hex.length === 4 ? hex.replace(/./g, (c) => c + c) : hex;
      ffmpegColor = `0x${expanded}`;
    }

    const args = [
      "-y",
      ...SINGLE_FRAME_INPUT_ARGS,
      "-f",
      "lavfi",
      // format=rgba in the filtergraph preserves the alpha channel; an output
      // -pix_fmt rgba goes through a yuv roundtrip that drops alpha and shifts colors.
      "-i",
      `color=c=${ffmpegColor}:s=${width}x${height}:d=0.04,format=rgba`,
      ...SINGLE_FRAME_OUTPUT_ARGS,
      "-frames:v",
      "1",
      outputFile,
    ];

    await runFfmpeg(args, "ffmpeg createBlankImage failed");
  }

  private async trimMedia(
    inputs: LocalInputs<"trim">,
    outputFile: string,
    resolvedDependencies: Record<string, string>,
  ): Promise<void> {
    const { duration } = inputs;
    const inputFile = await this.resolveDependencyFile(inputs.source, resolvedDependencies);
    // `"tail"` is the source's last `duration` seconds, measured on the file.
    let start = inputs.start;
    if (start === "tail") {
      const sourceDuration = await probeMediaDuration(inputFile);
      if (sourceDuration === null) {
        throw new KonteError(
          "FFMPEG_ERROR",
          `ffmpeg trimMedia failed: cannot read the length of ${inputFile}`,
        );
      }
      start = Math.max(0, sourceDuration - duration);
    }
    await trimVideo({ inputFile, outputFile, start, duration });
  }

  private async retimeMedia(
    inputs: LocalInputs<"retime">,
    outputFile: string,
    resolvedDependencies: Record<string, string>,
    address: string,
  ): Promise<void> {
    const { duration, waiver } = inputs;
    const inputFile = await this.resolveDependencyFile(inputs.source, resolvedDependencies);

    const sourceDuration = await probeMediaDuration(inputFile);
    if (sourceDuration === null) {
      throw new KonteError(
        "FFMPEG_ERROR",
        `ffmpeg retimeMedia failed: cannot read the length of ${inputFile}`,
      );
    }
    const rate = retimeRate(sourceDuration, duration);
    assertRetimeRate({ rate, sourceDuration, duration, waiver, where: address });

    // `atempo` moves the tempo and leaves the pitch. `-t` pins the result to the requested length,
    // which the filter otherwise lands on only to within a sample.
    const args = [
      "-y",
      "-i",
      inputFile,
      "-filter:a",
      atempoChain(rate),
      "-t",
      String(duration),
      outputFile,
    ];

    await runFfmpeg(args, "ffmpeg retimeMedia failed");
  }

  private async concatAudio(
    inputs: LocalInputs<"concat">,
    outputFile: string,
    resolvedDependencies: Record<string, string>,
  ): Promise<void> {
    const inputFiles = await Promise.all(
      inputs.sources.map((source) => this.resolveDependencyFile(source, resolvedDependencies)),
    );

    const { crossfade } = inputs;
    if (crossfade > 0) {
      await assertCrossfadeFits(inputFiles, crossfade);
    }

    // Every seam needs both sides in one sample format, rate and layout; the takes may differ.
    const normalize = inputFiles
      .map(
        (_, i) =>
          `[${i}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo[a${i}]`,
      )
      .join(";");
    const join =
      crossfade > 0
        ? inputFiles
            .slice(1)
            .map(
              (_, i) =>
                `[${i === 0 ? "a0" : `x${i}`}][a${i + 1}]` +
                `acrossfade=d=${crossfade}:c1=qsin:c2=qsin` +
                `[${i === inputFiles.length - 2 ? "out" : `x${i + 1}`}]`,
            )
            .join(";")
        : `${inputFiles.map((_, i) => `[a${i}]`).join("")}concat=n=${inputFiles.length}:v=0:a=1[out]`;
    const args = [
      "-y",
      ...inputFiles.flatMap((file) => ["-i", file]),
      "-filter_complex",
      `${normalize};${join}`,
      "-map",
      "[out]",
      outputFile,
    ];

    await runFfmpeg(args, "ffmpeg concatAudio failed");
  }

  private async extractFrame(
    inputs: LocalInputs<"frame">,
    outputFile: string,
    resolvedDependencies: Record<string, string>,
  ): Promise<void> {
    const inputFile = await this.resolveDependencyFile(inputs.source, resolvedDependencies);
    const { at } = inputs;
    let timestamp: number;
    if (at === "last") {
      // videoDuration, not the container's: a longer audio track pushes `duration` past the last
      // frame. It already falls back to the container's where the stream declares none, and is 0
      // when neither does — seeking there would hand back the first frame as if it were the last.
      const probe = await probeVideo(inputFile);
      if (probe.videoDuration <= 0) {
        throw new KonteError(
          "FFPROBE_ERROR",
          `Cannot resolve at: "last" — ffprobe reports no duration for ${inputFile}. ` +
            "Pass an explicit `at` in seconds.",
        );
      }
      timestamp = lastSeekableTime(probe.videoDuration, probe.fps);
    } else {
      timestamp = at;
    }
    await extractFrameAt(inputFile, timestamp, outputFile);
  }

  private async renderStill(
    inputs: Record<string, unknown>,
    outputFile: string,
    resolvedDependencies: Record<string, string>,
  ): Promise<void> {
    await renderJsxStill({
      inputs: asJsxStillInputs(inputs),
      outputFile,
      videoRoot: this.videoRoot,
      resolveRef: (placeholder) => this.resolveDependencyFile(placeholder, resolvedDependencies),
    });
  }

  private async renderVideo(
    inputs: Record<string, unknown>,
    outputFile: string,
    resolvedDependencies: Record<string, string>,
    onLog?: (line: string) => void,
  ): Promise<void> {
    const { warnings } = await renderJsxVideo({
      inputs: asJsxClipInputs(inputs),
      outputFile,
      videoRoot: this.videoRoot,
      resolveRef: (placeholder) => this.resolveDependencyFile(placeholder, resolvedDependencies),
      ...(onLog && { onLog }),
    });
    for (const warning of warnings) onLog?.(`warning: ${warning}`);
  }
}
