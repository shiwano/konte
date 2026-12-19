import { execFile } from "node:child_process";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { promisify } from "node:util";
import { GGenError } from "@shiwano/ggen";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GenerationRequest } from "../../core/backend.js";
import { seed as seedPlaceholder, takeTextPlaceholder } from "../../core/dsl/shot-context.js";
import { KonteError } from "../../core/errors.js";
import { ffmpegBin } from "../../core/ffmpeg-binary.js";
import type { GenerationJob } from "../../core/types/index.js";
import { GGenBackend } from "../backend.js";
import { freeLocalComfyUI } from "../free-comfyui.js";
import { ggenSession } from "../session.js";

const execFileAsync = promisify(execFile);
const generate = vi.fn();
vi.mock("../session.js", async (original) => ({
  ...(await original<typeof import("../session.js")>()),
  ggenSession: vi.fn(async () => ({ generate, backend: "cpu" })),
}));

vi.mock("../free-comfyui.js", () => ({ freeLocalComfyUI: vi.fn(async () => {}) }));

let root: string;
const roots = (): { workspace: string; video: string } => ({ workspace: root, video: root });

beforeEach(async () => {
  root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "konte-ggen-")));
  generate.mockReset();
  vi.mocked(freeLocalComfyUI).mockClear();
});

afterEach(async () => {
  await fs.rm(root, { recursive: true, force: true });
});

function request(inputs: Record<string, unknown>, deps: Record<string, string>): GenerationRequest {
  return {
    address: "reference:teapot",
    variantId: "v-1",
    outputDir: path.join(root, "out"),
    resolvedDependencies: deps,
    assetDefinition: {
      kind: "ggen",
      operation: "minimax_h3_image/image.edit",
      mediaType: "image",
      inputs,
    },
  };
}

const jobWith = (metadata: Record<string, unknown>): GenerationJob =>
  ({ kind: "generation", metadata }) as unknown as GenerationJob;

describe("GGenBackend.submit", () => {
  it("records the request with its seed and files resolved, and runs nothing", async () => {
    await fs.writeFile(path.join(root, "ref.png"), "png");
    const backend = new GGenBackend(roots());
    const placeholder = "__konte:reference:ref__";
    const result = await backend.submit(
      request(
        {
          inputs: { prompt: "p", images: [placeholder] },
          params: { seed: seedPlaceholder() },
        },
        { "reference:ref": "ref.png" },
      ),
      jobWith({}),
      42,
    );
    expect(result).toEqual({
      backendJobId: "v-1",
      metadata: {
        ggenRequest: {
          kind: "minimax_h3_image/image.edit",
          target: "local",
          mediaType: "image",
          inputs: { prompt: "p", images: [path.join(root, "ref.png")] },
          params: { seed: 42 },
        },
      },
    });
    expect(generate).not.toHaveBeenCalled();
  });
});

describe("GGenBackend.submit previous takes", () => {
  const LINE = "animatic:shot.01.line";
  const speech = (takeDefinitions: GenerationRequest["takeDefinitions"]): GenerationRequest => ({
    ...request({}, { [LINE]: "line.wav" }),
    assetDefinition: {
      kind: "ggen",
      operation: "fish_drama3/audio.speech",
      mediaType: "audio",
      inputs: {
        inputs: {
          prompt: "帰って。",
          previousTakes: [
            { audio: `__konte:${LINE}__`, text: takeTextPlaceholder(LINE, "inputs.prompt") },
          ],
        },
        params: {},
      },
    },
    takeDefinitions,
  });
  const take = (prompt: string, operation = "fish_drama3/audio.speech") => ({
    kind: "ggen" as const,
    operation,
    mediaType: "audio" as const,
    inputs: { inputs: { prompt } },
  });

  it("sends each take with the script the same operation generated it from", async () => {
    await fs.writeFile(path.join(root, "line.wav"), "wav");
    const result = await new GGenBackend(roots()).submit(
      speech((address, file) =>
        address === LINE && file === "line.wav"
          ? [take("upbeat jazz", "ace_step/audio.generate"), take("[angrily] 待ってた。")]
          : [],
      ),
      jobWith({}),
      1,
    );
    const stored = result.metadata!.ggenRequest as { inputs: Record<string, unknown> };
    expect(stored.inputs.previousTakes).toEqual([
      { audio: path.join(root, "line.wav"), text: "[angrily] 待ってた。" },
    ]);
  });

  it("refuses a take another operation generated", async () => {
    await fs.writeFile(path.join(root, "line.wav"), "wav");
    await expect(
      new GGenBackend(roots()).submit(
        speech(() => [take("upbeat jazz", "ace_step/audio.generate")]),
        jobWith({}),
        1,
      ),
    ).rejects.toMatchObject({ code: "DEPENDENCY_NOT_RESOLVED" });
  });
});

describe("GGenBackend.submit media", () => {
  it("converts what ggen cannot read and drops the soundtrack of a silent clip", async () => {
    const ffmpeg = await ffmpegBin();
    const lavfi = (source: string, ...out: string[]) =>
      execFileAsync(ffmpeg, ["-y", "-f", "lavfi", "-i", source, ...out]);
    await lavfi("color=c=red:s=32x32:d=1", "-frames:v", "1", path.join(root, "ref.jpg"));
    await execFileAsync(ffmpeg, [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=black:s=32x32:d=1",
      "-f",
      "lavfi",
      "-i",
      "sine=d=1",
      "-c:v",
      "libvpx",
      "-c:a",
      "libvorbis",
      path.join(root, "clip.webm"),
    ]);
    const backend = new GGenBackend(roots());
    const result = await backend.submit(
      request(
        {
          inputs: {
            images: ["__konte:reference:ref__"],
            videos: [{ path: "__konte:reference:clip__", silent: true }],
          },
          params: {},
        },
        { "reference:ref": "ref.jpg", "reference:clip": "clip.webm" },
      ),
      jobWith({}),
      1,
    );
    const stored = result.metadata!.ggenRequest as { inputs: Record<string, string[]> };
    const sent = stored.inputs;
    expect(path.extname(sent.images![0]!)).toBe(".png");
    const silent = sent.videos![0]!;
    expect(silent).not.toBe(path.join(root, "clip.webm"));
    const streams = await execFileAsync(ffmpeg, ["-hide_banner", "-i", silent]).catch(
      (error: { stderr: string }) => error,
    );
    expect(streams.stderr).toContain("Video:");
    expect(streams.stderr).not.toContain("Audio:");
  });
});

describe("GGenBackend.waitForCompletion", () => {
  const stored = {
    kind: "krea2/image.generate",
    mediaType: "image",
    inputs: { prompt: "p", width: 1280, height: 720 },
    params: { seed: 42 },
  };

  it("sends the recorded request under the job id and saves the output", async () => {
    const save = vi.fn(async () => {});
    generate.mockResolvedValue({ image: { save }, request: { params: { seed: 42 } } });
    const backend = new GGenBackend(roots(), jobWith({ ggenRequest: stored }));
    const outputDir = path.join(root, "out");

    const result = await backend.waitForCompletion("v-1", outputDir);

    expect(generate).toHaveBeenCalledWith(
      "krea2/image.generate",
      expect.objectContaining({ id: "v-1", inputs: stored.inputs, params: stored.params }),
    );
    expect(save).toHaveBeenCalledWith(path.join(outputDir, "output.png"));
    expect(result).toEqual({
      kind: "done",
      result: {
        files: [path.join(outputDir, "output.png")],
        metadata: { ggenKind: "krea2/image.generate", ggenBackend: "cpu", seed: 42 },
      },
    });
  });

  it("opens the session on one Runpod Pod per workspace when the config names none", async () => {
    generate.mockResolvedValue({ image: { save: vi.fn() }, request: { params: { seed: 42 } } });
    const ask = async (workspace: string, runpod: Record<string, unknown>): Promise<unknown> => {
      await fs.mkdir(workspace, { recursive: true });
      await fs.writeFile(
        path.join(workspace, "konte.config.json"),
        JSON.stringify({ ggen: { runpod } }),
      );
      const backend = new GGenBackend({ workspace, video: root }, jobWith({ ggenRequest: stored }));
      await backend.waitForCompletion("v-1", path.join(root, "out"));
      return vi.mocked(ggenSession).mock.lastCall?.[0];
    };

    const first = await ask(path.join(root, "a"), { gpu: "NVIDIA A40" });
    expect(first).toEqual({
      runpod: { gpu: "NVIDIA A40", name: expect.stringMatching(/^konte-[0-9a-f]{12}$/) },
    });
    expect(await ask(path.join(root, "a"), { gpu: "NVIDIA A40" })).toEqual(first);
    expect(await ask(path.join(root, "b"), { gpu: "NVIDIA A40" })).not.toEqual(first);
    expect(await ask(path.join(root, "a"), { gpu: "NVIDIA A40", name: "mine" })).toEqual({
      runpod: { gpu: "NVIDIA A40", name: "mine" },
    });
  });

  it("opens the session ggen.adapters routes the job's model to", async () => {
    generate.mockResolvedValue({ image: { save: vi.fn() }, request: { params: { seed: 42 } } });
    const routed = async (adapters: Record<string, string>): Promise<unknown> => {
      await fs.writeFile(
        path.join(root, "konte.config.json"),
        JSON.stringify({ ggen: { runpod: { gpu: "NVIDIA A40" }, adapters } }),
      );
      const backend = new GGenBackend(roots(), jobWith({ ggenRequest: stored }));
      await backend.waitForCompletion("v-1", path.join(root, "out"));
      return vi.mocked(ggenSession).mock.lastCall?.[1];
    };
    expect(await routed({ "*": "local", minimax_h3: "runpod" })).toBe("local");
    expect(await routed({ "*": "local", krea2: "runpod" })).toBe("runpod");

    // A job keeps the target it was registered on, wherever the model is routed since.
    const backend = new GGenBackend(
      roots(),
      jobWith({ ggenRequest: { ...stored, target: "runpod" } }),
    );
    await backend.waitForCompletion("v-1", path.join(root, "out"));
    expect(vi.mocked(ggenSession).mock.lastCall?.[1]).toBe("runpod");
  });

  it("frees the local ComfyUI before a job runs on this machine's GPU alone", async () => {
    generate.mockResolvedValue({ image: { save: vi.fn() }, request: { params: { seed: 42 } } });
    const run = (request: Record<string, unknown>): Promise<unknown> =>
      new GGenBackend(roots(), jobWith({ ggenRequest: request })).waitForCompletion(
        "v-1",
        path.join(root, "out"),
      );

    await run(stored);
    expect(freeLocalComfyUI).toHaveBeenCalledWith(root, expect.any(AbortSignal), undefined);

    vi.mocked(freeLocalComfyUI).mockClear();
    await run({ ...stored, target: "runpod" });
    await fs.writeFile(
      path.join(root, "konte.config.json"),
      JSON.stringify({ ggen: { backend: "cpu" } }),
    );
    await run(stored);
    expect(freeLocalComfyUI).not.toHaveBeenCalled();
  });

  it("runs nothing when its waiter stops while the ComfyUI is freed", async () => {
    const lease = new AbortController();
    vi.mocked(freeLocalComfyUI).mockImplementationOnce(async () => lease.abort());
    const backend = new GGenBackend(roots(), jobWith({ ggenRequest: stored }));
    expect(
      await backend.waitForCompletion("v-1", path.join(root, "out"), { signal: lease.signal }),
    ).toEqual({ kind: "timedOut" });
    expect(generate).not.toHaveBeenCalled();
  });

  it("sends the recorded formats and reports each phase, with a download's and a run's fraction", async () => {
    const save = vi.fn(async () => {});
    generate.mockImplementation(
      async (
        _kind: string,
        options: { onProgress: (p: { status: string; fraction: number | null }) => void },
      ) => {
        options.onProgress({ status: "downloading", fraction: 0.75 });
        options.onProgress({ status: "queued", fraction: null });
        options.onProgress({ status: "loading", fraction: 0.5 });
        options.onProgress({ status: "running", fraction: null });
        options.onProgress({ status: "running", fraction: 0.25 });
        return { image: { save }, request: { params: { seed: 1 } } };
      },
    );
    const framed = {
      kind: "minimax_h3:ref2va/video.generate",
      mediaType: "image",
      inputs: { prompt: "p" },
      params: {},
      formats: { image: "png", frame: 17 },
    };
    const onProgress = vi.fn();
    const onBackendPhase = vi.fn();
    const onExecutionStarted = vi.fn();
    const backend = new GGenBackend(roots(), jobWith({ ggenRequest: framed }));
    const result = await backend.waitForCompletion("v-1", path.join(root, "out"), {
      onProgress,
      onBackendPhase,
      onExecutionStarted,
    });
    expect(result.kind).toBe("done");
    expect(generate).toHaveBeenCalledWith(
      "minimax_h3:ref2va/video.generate",
      expect.objectContaining({ formats: { image: "png", frame: 17 } }),
    );
    expect(onBackendPhase.mock.calls).toEqual([["downloading"], ["queued"], ["loading"]]);
    expect(onExecutionStarted).toHaveBeenCalled();
    expect(onProgress.mock.calls).toEqual([
      [{ value: 0.75, max: 1 }],
      [{ value: 0, max: 1 }],
      [{ value: 0.25, max: 1 }],
    ]);
  });

  it("stops with timedOut when its waiter loses the lease", async () => {
    generate.mockImplementation(
      (_kind: string, options: { signal: AbortSignal }) =>
        new Promise((_, reject) => {
          options.signal.addEventListener("abort", () => reject(options.signal.reason));
        }),
    );
    const backend = new GGenBackend(roots(), jobWith({ ggenRequest: stored }));
    const lease = new AbortController();
    const waiting = backend.waitForCompletion("v-1", path.join(root, "out"), {
      signal: lease.signal,
    });
    await vi.waitFor(() => expect(generate).toHaveBeenCalled());
    lease.abort();
    expect(await waiting).toEqual({ kind: "timedOut" });
  });

  it("fails the job on a ggen error, naming its code", async () => {
    generate.mockRejectedValue(
      new GGenError("INPUT_INVALID", "width: too small", { field: "width" }),
    );
    const backend = new GGenBackend(roots(), jobWith({ ggenRequest: stored }));
    const error = await backend.waitForCompletion("v-1", path.join(root, "out")).catch((e) => e);
    expect(error).toBeInstanceOf(KonteError);
    expect((error as KonteError).code).toBe("GGEN_ERROR");
    expect((error as KonteError).message).toContain("INPUT_INVALID (width)");
  });

  it("points a clip too long for RelayVSR at SeedVR2", async () => {
    const relay = { kind: "relay_vsr/video.upscale", mediaType: "video", inputs: {}, params: {} };
    const failure = async (field: string): Promise<string> => {
      generate.mockRejectedValue(new GGenError("INPUT_INVALID", "too large", { field }));
      const backend = new GGenBackend(roots(), jobWith({ ggenRequest: relay }));
      const error = await backend.waitForCompletion("v-1", path.join(root, "out")).catch((e) => e);
      return (error as KonteError).message;
    };

    expect(await failure("inputs.videos[0].frames")).toContain("adapters.ggenSeedvr2Upscale");
    expect(await failure("inputs.videos[0].audio")).not.toContain("adapters.ggenSeedvr2Upscale");
  });

  it("points a job out of GPU memory at a larger GPU where it ran", async () => {
    generate.mockRejectedValue(new GGenError("OUT_OF_MEMORY", "CUDA out of memory"));
    const failure = async (): Promise<string> => {
      const backend = new GGenBackend(roots(), jobWith({ ggenRequest: stored }));
      const error = await backend.waitForCompletion("v-1", path.join(root, "out")).catch((e) => e);
      return (error as KonteError).message;
    };
    expect(await failure()).toBe(
      "ggen OUT_OF_MEMORY: CUDA out of memory — run it on a GPU with more memory: route it to " +
        '"runpod" or "url" in ggen.adapters of konte.config.json (config-guide)',
    );
    await fs.writeFile(
      path.join(root, "konte.config.json"),
      JSON.stringify({ ggen: { runpod: { gpu: "NVIDIA A40" } } }),
    );
    expect(await failure()).toContain("— name a GPU with more memory in ggen.runpod.gpu");
  });

  it("sends a job once more when the session exited before running it", async () => {
    const save = vi.fn(async () => {});
    generate
      .mockRejectedValueOnce(new GGenError("PROCESS_EXITED", "ggen exited with SIGKILL"))
      .mockResolvedValue({ image: { save }, request: { params: { seed: 42 } } });
    const backend = new GGenBackend(roots(), jobWith({ ggenRequest: stored }));
    const result = await backend.waitForCompletion("v-1", path.join(root, "out"));
    expect(result.kind).toBe("done");
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it("fails the job the session exited under", async () => {
    generate.mockImplementation(
      async (_kind: string, options: { onProgress: (p: { status: string }) => void }) => {
        options.onProgress({ status: "running" });
        throw new GGenError("PROCESS_EXITED", "ggen exited with SIGKILL");
      },
    );
    const backend = new GGenBackend(roots(), jobWith({ ggenRequest: stored }));
    await expect(backend.waitForCompletion("v-1", path.join(root, "out"))).rejects.toThrow(
      /PROCESS_EXITED/,
    );
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("waits out the run a lost lease ended before sending the job again", async () => {
    const save = vi.fn(async () => {});
    generate
      .mockRejectedValueOnce(new GGenError("JOB_CONFLICT", "job v-1 is already running"))
      .mockResolvedValue({ image: { save }, request: { params: { seed: 42 } } });
    const backend = new GGenBackend(roots(), jobWith({ ggenRequest: stored }));
    const result = await backend.waitForCompletion("v-1", path.join(root, "out"));
    expect(result.kind).toBe("done");
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it("refuses a job that records no request", async () => {
    const backend = new GGenBackend(roots(), jobWith({}));
    await expect(backend.waitForCompletion("v-1", path.join(root, "out"))).rejects.toThrow(
      /records no ggen request/,
    );
  });
});
