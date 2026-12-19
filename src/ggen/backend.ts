import * as fs from "node:fs/promises";
import * as path from "node:path";
import {
  type GGen,
  GGenClient,
  GGenError,
  type GGenLogRecord,
  type GGenProgress,
} from "@shiwano/ggen";
import { z } from "zod";
import { prepareBackendInputs } from "../backends/prepare-inputs.js";
import { writeAtomically } from "../core/atomic-write.js";
import type {
  GenerationBackend,
  GenerationRequest,
  SubmitResult,
  WaitForCompletionResult,
  WaitOptions,
} from "../core/backend.js";
import { assertSubmitNotCancelled } from "../core/backend.js";
import { loadKonteConfig } from "../core/config.js";
import { sha256Hex } from "../core/content-hash.js";
import { KonteError } from "../core/errors.js";
import { runFfmpeg } from "../core/ffmpeg-exec.js";
import { inferMediaType } from "../core/media-type.js";
import type { VideoRoots } from "../core/roots.js";
import type { GGenConfig } from "../core/types/config.js";
import type { JobRecord } from "../core/types/index.js";
import { videoCacheDir } from "../core/video-cache.js";
import { freeLocalComfyUI } from "./free-comfyui.js";
import { ggenRoute } from "./routing.js";
import { GGEN_API_KEY_ENV, forgetGGenSession, ggenFailure, ggenSession } from "./session.js";

// What a job's submit records, and its wait sends: the request with every input resolved.
const REQUEST_METADATA_KEY = "ggenRequest";

const StoredRequestSchema = z.object({
  kind: z.string(),
  mediaType: z.enum(["image", "video", "audio"]),
  inputs: z.record(z.string(), z.unknown()),
  params: z.record(z.string(), z.unknown()),
  formats: z.record(z.string(), z.unknown()).optional(),
  components: z.record(z.string(), z.unknown()).optional(),
  // Where the job was routed when it was registered; every waiter and a cancel go there.
  target: z.enum(["local", "url", "runpod"]).optional(),
});
type StoredRequest = z.infer<typeof StoredRequestSchema>;

const SilentClipSchema = z.object({ path: z.string(), silent: z.literal(true) }).strict();

// A recorded request is run by its `kind` string, which no `GGenKind` narrows.
type StoredRun = Pick<StoredRequest, "inputs" | "params" | "formats" | "components"> & {
  id: string;
  signal: AbortSignal;
  onProgress: (progress: GGenProgress) => void;
  onLog: (record: GGenLogRecord) => void;
};

// The one format ggen reads of each medium, and writes by default.
const GGEN_EXTENSION = { image: ".png", audio: ".wav", video: ".webm" } as const;

const CONFLICT_RETRY_MS = 500;

const TRANSCODE_ARGS = {
  image: ["-frames:v", "1"],
  audio: ["-vn", "-c:a", "pcm_s16le"],
  video: ["-c:v", "libvpx", "-crf", "4", "-b:v", "50M", "-c:a", "libvorbis", "-q:a", "6"],
} as const;

export class GGenBackend implements GenerationBackend {
  private readonly roots: VideoRoots;
  private readonly job: JobRecord | undefined;

  constructor(roots: VideoRoots, job?: JobRecord) {
    this.roots = roots;
    this.job = job;
  }

  // Runs nothing: the job starts when a waiter sends what is recorded here, under the variant id.
  async submit(
    request: GenerationRequest,
    _jobRecord: JobRecord,
    seed: number,
  ): Promise<SubmitResult> {
    const def = request.assetDefinition;
    if (def.kind !== "ggen") {
      throw new KonteError("INVALID_ASSET_TYPE", `Expected ggen asset, got "${def.kind}"`);
    }
    const body = await prepareBackendInputs(
      def.inputs,
      request.resolvedDependencies,
      this.roots.video,
      (absPath) => this.readable(absPath),
      seed,
      (address, field, file) => takeText(def.operation, request, address, field, file),
    );
    await this.silence(body);
    await assertSubmitNotCancelled(request);
    const stored: StoredRequest = StoredRequestSchema.parse({
      kind: def.operation,
      target: ggenRoute(await this.config(), def.operation).target,
      mediaType: def.mediaType,
      inputs: body.inputs ?? {},
      params: body.params ?? {},
      ...(body.formats !== undefined ? { formats: body.formats } : {}),
      ...(body.components !== undefined ? { components: body.components } : {}),
    });
    return { backendJobId: request.variantId, metadata: { [REQUEST_METADATA_KEY]: stored } };
  }

  async waitForCompletion(
    backendJobId: string,
    outputDir: string,
    options?: WaitOptions,
  ): Promise<WaitForCompletionResult> {
    const parsed = StoredRequestSchema.safeParse(this.job?.metadata[REQUEST_METADATA_KEY]);
    if (!parsed.success) {
      throw new KonteError("GGEN_ERROR", `Job ${backendJobId} records no ggen request to run`);
    }
    const { kind, mediaType, inputs, params, formats, components } = parsed.data;
    const config = await this.config();
    const target = parsed.data.target ?? ggenRoute(config, kind).target;

    // The job lives in this process's session, so a waiter that stops waiting ends it; the next one
    // sends the same request again.
    const stop = new AbortController();
    const onLeaseLost = (): void => stop.abort();
    options?.signal?.addEventListener("abort", onLeaseLost, { once: true });
    if (options?.signal?.aborted) stop.abort();
    const timer = options?.timeoutMs ? setTimeout(() => stop.abort(), options.timeoutMs) : null;

    try {
      if (target === "local" && config?.backend !== "cpu") {
        await freeLocalComfyUI(this.roots.workspace, stop.signal, options?.onLog);
        if (stop.signal.aborted) return { kind: "timedOut" };
      }
      let started = false;
      let downloaded = false;
      let reopened = false;
      let ggen: GGen;
      let result: Record<string, unknown>;
      for (;;) {
        ggen = await ggenSession(config, target, options?.onLog);
        if (stop.signal.aborted) return { kind: "timedOut" };
        const run = ggen.generate.bind(ggen) as (
          kind: string,
          options: StoredRun,
        ) => Promise<Record<string, unknown>>;
        try {
          result = await run(kind, {
            id: backendJobId,
            inputs,
            params,
            ...(formats !== undefined ? { formats } : {}),
            ...(components !== undefined ? { components } : {}),
            signal: stop.signal,
            onProgress: (progress: GGenProgress) => {
              const { status, fraction } = progress;
              if (status === "downloading" || status === "queued" || status === "loading") {
                options?.onBackendPhase?.(status);
              } else if (status === "running") {
                // A download's percent would otherwise stand until the run reports its own.
                if (!started && downloaded) options?.onProgress?.({ value: 0, max: 1 });
                started = true;
                options?.onExecutionStarted?.();
              } else {
                return;
              }
              if (fraction !== null && (status === "downloading" || status === "running")) {
                if (status === "downloading") downloaded = true;
                options?.onProgress?.({ value: fraction, max: 1 });
              }
            },
            // The engine's debug lines are per graph segment, several a second.
            onLog: (record: GGenLogRecord) => {
              if (record.level !== "debug") options?.onLog?.(`${record.level}: ${record.message}`);
            },
          });
          break;
        } catch (error) {
          if (stop.signal.aborted || !(error instanceof GGenError)) throw error;
          if (error.code === "PROCESS_EXITED") {
            forgetGGenSession(config, target);
            // A job the process died under before reaching it is sent once more, to a new session.
            if (started || reopened) throw error;
            reopened = true;
            options?.onLog?.(
              "The ggen session exited before this job ran; sending it to a new one",
            );
          } else if (error.code === "JOB_CONFLICT" && target !== "url") {
            // The session still holds this id until the engine confirms the run a lost lease ended.
            await new Promise((resolve) => setTimeout(resolve, CONFLICT_RETRY_MS));
          } else {
            throw error;
          }
        }
      }

      const output = result[mediaType] as { save(file: string): Promise<void> } | undefined;
      if (!output) {
        throw new KonteError("GGEN_ERROR", `${kind} returned no ${mediaType} output`);
      }
      const file = path.join(outputDir, `output${GGEN_EXTENSION[mediaType]}`);
      await output.save(file);
      const ran = result.request as { params?: { seed?: unknown } } | undefined;
      return {
        kind: "done",
        result: {
          files: [file],
          metadata: { ggenKind: kind, ggenBackend: ggen.backend, seed: ran?.params?.seed },
        },
      };
    } catch (error) {
      if (stop.signal.aborted) return { kind: "timedOut" };
      throw ggenFailure(error, target, kind);
    } finally {
      if (timer) clearTimeout(timer);
      options?.signal?.removeEventListener("abort", onLeaseLost);
    }
  }

  // A job in a session ends with its waiter's lease; only one sent to `ggen.url` outlives this
  // process.
  async cancel(jobId: string): Promise<void> {
    const config = await this.config();
    const stored = StoredRequestSchema.safeParse(this.job?.metadata[REQUEST_METADATA_KEY]);
    if (!stored.success || config?.url === undefined) return;
    if ((stored.data.target ?? ggenRoute(config, stored.data.kind).target) !== "url") return;
    const client = new GGenClient({
      baseUrl: config.url,
      apiKey: process.env[GGEN_API_KEY_ENV] || undefined,
    });
    try {
      await client.deleteJob(jobId);
    } catch (error) {
      if (error instanceof GGenError && error.code === "NOT_FOUND") return;
      throw ggenFailure(error);
    }
  }

  // A relative `modelDir` is the workspace's, and an unnamed Runpod Pod is too, so every session
  // of this workspace reuses one Pod.
  private async config(): Promise<GGenConfig | undefined> {
    const config = (await loadKonteConfig(this.roots.workspace)).ggen;
    if (config === undefined) return undefined;
    const { runpod, modelDir } = config;
    return {
      ...config,
      ...(runpod !== undefined && runpod.name === undefined
        ? {
            runpod: {
              ...runpod,
              name: `konte-${sha256Hex(path.resolve(this.roots.workspace)).slice(0, 12)}`,
            },
          }
        : {}),
      ...(modelDir !== undefined ? { modelDir: path.resolve(this.roots.workspace, modelDir) } : {}),
    };
  }

  // Replaces each `{ path, silent: true }` a definition lists with that clip's picture alone.
  private async silence(value: unknown): Promise<void> {
    if (typeof value !== "object" || value === null) return;
    const entries: [string | number, unknown][] = Array.isArray(value)
      ? [...value.entries()]
      : Object.entries(value);
    const holder = value as Record<string | number, unknown>;
    for (const [key, item] of entries) {
      const clip = SilentClipSchema.safeParse(item);
      if (clip.success)
        holder[key] = await this.cached(clip.data.path, "silent", ["-an", "-c:v", "copy"]);
      else await this.silence(item);
    }
  }

  // The file as ggen reads it: itself when already PNG, WAV or WebM, else a transcode kept in the
  // video's cache.
  private async readable(absPath: string): Promise<string> {
    const media = inferMediaType(absPath);
    if (media === null) {
      throw new KonteError("GGEN_ERROR", `Cannot tell what medium "${absPath}" is`);
    }
    if (path.extname(absPath).toLowerCase() === GGEN_EXTENSION[media]) return absPath;
    return this.cached(absPath, media, TRANSCODE_ARGS[media]);
  }

  private async cached(
    absPath: string,
    as: keyof typeof GGEN_EXTENSION | "silent",
    args: readonly string[],
  ): Promise<string> {
    const ext = as === "silent" ? GGEN_EXTENSION.video : GGEN_EXTENSION[as];
    const stat = await fs.stat(absPath);
    const key = sha256Hex(`${as}\0${absPath}\0${stat.size}\0${stat.mtimeMs}`).slice(0, 32);
    const target = path.join(videoCacheDir(this.roots.video, "ggen"), `${key}${ext}`);
    if (
      await fs.stat(target).then(
        () => true,
        () => false,
      )
    )
      return target;
    await fs.mkdir(path.dirname(target), { recursive: true });
    await writeAtomically(target, async (tmpPath) => {
      await runFfmpeg(
        ["-y", "-i", absPath, ...args, tmpPath],
        `ffmpeg could not convert ${path.basename(absPath)} for ggen`,
      );
    });
    return target;
  }
}

// A listed take's text: the value at `field` of the request the same operation generated it from —
// the step that made its file, else its origin.
function takeText(
  operation: string,
  request: GenerationRequest,
  address: string,
  field: string,
  file: string,
): string {
  const text = (request.takeDefinitions?.(address, file) ?? [])
    .map((source) =>
      source.kind === "ggen" && source.operation === operation
        ? field.split(".").reduce<unknown>(fieldOf, source.inputs)
        : undefined,
    )
    .find((value) => typeof value === "string");
  if (typeof text !== "string") {
    throw new KonteError(
      "DEPENDENCY_NOT_RESOLVED",
      `${address} resolves to ${file}, which ${operation} did not generate from a ${field} — ` +
        `list takes of the same adapter.`,
    );
  }
  return text;
}

function fieldOf(value: unknown, key: string): unknown {
  return value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined;
}
