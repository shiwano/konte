import { describe, expect, it } from "vitest";
import { ASSET_SITES } from "../dsl/adapter.js";
import { defineGGenAsset } from "../dsl/ggen-asset.js";
import { makeMediaAsset } from "../dsl/media-asset.js";
import { seed } from "../dsl/shot-context.js";

const still = defineGGenAsset({
  operation: "krea2/image.generate",
  description: "still",
  allowedIn: ASSET_SITES,
  inputs: {
    prompt: { field: "inputs.prompt", type: "prompt", required: true },
    width: { field: "inputs.width", type: "width", default: 1280, grid: { step: 16 } },
    height: { field: "inputs.height", type: "height", default: 720, grid: { step: 16 } },
    seed: { field: "params.seed", type: "seed" },
    steps: { field: "params.steps", type: "number", default: 8 },
  },
});

const clip = defineGGenAsset({
  operation: "minimax_h3:ref2va/video.generate",
  description: "clip",
  allowedIn: ASSET_SITES,
  inputs: {
    prompt: { field: "inputs.prompt", type: "prompt", required: true },
    image1: { field: "inputs.images", type: "image", list: true },
    image2: { field: "inputs.images", type: "image", list: true },
    startImage: { field: "inputs.guideImages", type: "image", pin: "start", frame: "start" },
    endImage: { field: "inputs.guideImages", type: "image", pin: "end", frame: "end" },
    audioStem: { field: "inputs.guideAudios", type: "audio", stem: true, frame: "start" },
    width: { field: "inputs.width", type: "width", default: 1344, grid: { step: 32 } },
    height: { field: "inputs.height", type: "height", default: 768, grid: { step: 32 } },
    length: {
      field: "params.length",
      type: "frames",
      clock: 24,
      default: 124,
      grid: { step: 17, offset: 5 },
    },
    useTurbo: { type: "boolean", default: false, turbo: true },
    steps: { field: "params.steps", type: "number" },
    sampler: { field: "params.sampler", type: "string" },
  },
  derive: {
    steps: (i) => (i.useTurbo ? 8 : 20),
    sampler: (i) => (i.useTurbo ? "euler" : undefined),
  },
  components: (i) =>
    i.useTurbo ? { diffusionModel: { loras: [{ file: "turbo.safetensors" }] } } : undefined,
});

describe("defineGGenAsset()", () => {
  it("takes its media type from the operation", () => {
    expect(still.type).toBe("image");
    expect(clip.type).toBe("video");
    expect(still.meta).toMatchObject({ backend: "ggen", ref: "krea2/image.generate" });
  });

  it("writes each input at its field of the request", () => {
    const def = still.createDefinition({ prompt: "a teapot", width: 1000 });
    expect(def).toMatchObject({
      kind: "ggen",
      operation: "krea2/image.generate",
      mediaType: "image",
      inputs: {
        inputs: { prompt: "a teapot", width: 1008, height: 720 },
        params: { seed: seed(), steps: 8 },
      },
    });
    expect(def.kind === "ggen" && def.inputLabels).toMatchObject({
      "inputs.prompt": "prompt",
      "params.steps": "steps",
    });
    expect(def.kind === "ggen" && def.adapterSuppliedInputs).toEqual([
      "inputs.height",
      "params.steps",
    ]);
  });

  it("appends list inputs in declaration order and skips the omitted", () => {
    const def = clip.createDefinition({
      prompt: "p",
      image2: makeMediaAsset("b.png"),
      image1: makeMediaAsset("a.png"),
    });
    const request = def.kind === "ggen" ? (def.inputs.inputs as Record<string, unknown>) : {};
    expect(request.images).toEqual(["a.png", "b.png"]);
    expect(request.guideImages).toBeUndefined();
    expect(def.kind === "ggen" && def.inputLabels).toMatchObject({
      "inputs.images.0": "image1",
      "inputs.images.1": "image2",
    });
  });

  it("sends a pinned frame as a guide at the frame it lands on", () => {
    const def = clip.createDefinition({
      prompt: "p",
      startImage: makeMediaAsset("first.png"),
      endImage: makeMediaAsset("last.png"),
      audioStem: makeMediaAsset("stem.wav"),
    });
    const request = def.kind === "ggen" ? (def.inputs.inputs as Record<string, unknown>) : {};
    expect(request.guideImages).toEqual([
      { path: "first.png", frame: 0 },
      { path: "last.png", frame: 123 },
    ]);
    expect(request.guideAudios).toEqual([{ path: "stem.wav", frame: 0 }]);
  });

  it("sends a listed clip without its soundtrack unless the call asks for it", () => {
    const refs = defineGGenAsset({
      operation: "minimax_h3:ref2va/video.generate",
      description: "refs",
      allowedIn: ASSET_SITES,
      inputs: {
        video1: { field: "inputs.videos", type: "video", list: true, soundtrack: "video1Audio" },
        video1Audio: { type: "video" },
      },
    });
    const clip = makeMediaAsset<"video">("clip.webm");
    const picture = refs.createDefinition({ video1: clip });
    const sounded = refs.createDefinition({ video1: clip, video1Audio: clip });
    expect(picture).toMatchObject({
      inputs: { inputs: { videos: [{ path: "clip.webm", silent: true }] } },
    });
    expect(sounded).toMatchObject({ inputs: { inputs: { videos: ["clip.webm"] } } });
  });

  it("leaves an underived field and the default weights out of the request", () => {
    const base = clip.createDefinition({ prompt: "p" });
    expect(base).toMatchObject({ turbo: false, inputs: { params: { steps: 20, length: 124 } } });
    expect(base.kind === "ggen" && "components" in base.inputs).toBe(false);
    expect(
      base.kind === "ggen" && "sampler" in (base.inputs.params as Record<string, unknown>),
    ).toBe(false);

    const turbo = clip.createDefinition({ prompt: "p", useTurbo: true });
    expect(turbo).toMatchObject({
      turbo: true,
      inputs: {
        params: { steps: 8, sampler: "euler" },
        components: { diffusionModel: { loras: [{ file: "turbo.safetensors" }] } },
      },
    });
  });

  it("records an input no field takes, so a call site moving it moves the definition", () => {
    const base = clip.createDefinition({ prompt: "p" });
    const turbo = clip.createDefinition({ prompt: "p", useTurbo: true });
    expect(base).toMatchObject({ inputs: { call: { useTurbo: false } } });
    expect(turbo).toMatchObject({ inputs: { call: { useTurbo: true } } });
    expect(base).toMatchObject({
      inputLabels: { "call.useTurbo": "useTurbo" },
      adapterSuppliedInputs: expect.arrayContaining(["call.useTurbo"]),
    });
    expect(turbo).toMatchObject({
      adapterSuppliedInputs: expect.not.arrayContaining(["call.useTurbo"]),
    });
  });

  it("takes its media type from the output its formats name, and writes the rest from inputs", () => {
    const frame = defineGGenAsset({
      operation: "minimax_h3:ref2va/video.generate",
      formats: { image: "png" },
      description: "frame",
      allowedIn: ASSET_SITES,
      inputs: {
        prompt: { field: "inputs.prompt", type: "prompt", required: true },
        frameIndex: { field: "formats.frame", type: "number", default: 17 },
      },
    });
    expect(frame.type).toBe("image");
    expect(frame.createDefinition({ prompt: "a teapot" })).toMatchObject({
      mediaType: "image",
      inputs: { inputs: { prompt: "a teapot" }, formats: { image: "png", frame: 17 } },
    });
  });

  it("refuses formats naming no single image, video or audio output", () => {
    expect(() =>
      defineGGenAsset({
        operation: "minimax_h3:ref2va/video.generate",
        formats: { images: "png" },
        description: "bad",
        allowedIn: ASSET_SITES,
        inputs: {},
      }),
    ).toThrow(/names one output of image, video or audio/);
  });

  it("refuses an input written outside inputs, params and formats", () => {
    expect(() =>
      defineGGenAsset({
        operation: "krea2/image.generate",
        description: "bad",
        allowedIn: ASSET_SITES,
        inputs: { prompt: { field: "kind" as never, type: "prompt" } },
      }),
    ).toThrow(/under inputs\., params\. or formats\./);
  });

  it("refuses a take's text on an input konte does not fill with the scene's takes", () => {
    expect(() =>
      defineGGenAsset({
        operation: "fish_drama3/audio.speech",
        description: "bad",
        allowedIn: ASSET_SITES,
        inputs: {
          takes: {
            field: "inputs.previousTakes",
            type: "audio",
            list: true,
            itemKey: "audio",
            itemText: { key: "text", from: "inputs.prompt" },
          },
        },
      }),
    ).toThrow(/names an itemText/);
  });

  it("refuses scene takes whose text would overwrite the take", () => {
    expect(() =>
      defineGGenAsset({
        operation: "fish_drama3/audio.speech",
        description: "bad",
        allowedIn: ASSET_SITES,
        inputs: {
          takes: {
            field: "inputs.previousTakes",
            type: "audio",
            sceneTakes: true,
            itemKey: "audio",
            itemText: { key: "audio", from: "inputs.prompt" },
          },
        },
      }),
    ).toThrow(/filled with the scene's takes/);
  });

  it("refuses two inputs filled with the scene's takes", () => {
    const takes = {
      type: "audio",
      sceneTakes: true,
      itemKey: "audio",
      itemText: { key: "text", from: "inputs.prompt" },
    } as const;
    expect(() =>
      defineGGenAsset({
        operation: "fish_drama3/audio.speech",
        description: "bad",
        allowedIn: ASSET_SITES,
        inputs: {
          a: { field: "inputs.previousTakes", ...takes },
          b: { field: "inputs.otherTakes" as never, ...takes },
        },
      }),
    ).toThrow(/declare one/);
  });

  it("refuses a value for the scene's takes, which konte sets", () => {
    const speech = defineGGenAsset({
      operation: "fish_drama3/audio.speech",
      description: "speech",
      allowedIn: ASSET_SITES,
      inputs: {
        script: { field: "inputs.prompt", type: "spokenText", required: true },
        takes: {
          field: "inputs.previousTakes",
          type: "audio",
          sceneTakes: true,
          itemKey: "audio",
          itemText: { key: "text", from: "inputs.prompt" },
        },
      },
    });
    expect(() =>
      speech.createDefinition({ script: "はい。", takes: [makeMediaAsset("line.wav")] } as never),
    ).toThrow(/set by konte/);
  });

  it("refuses two inputs written whole to one field", () => {
    expect(() =>
      defineGGenAsset({
        operation: "krea2/image.generate",
        description: "bad",
        allowedIn: ASSET_SITES,
        inputs: {
          a: { field: "inputs.prompt", type: "prompt" },
          b: { field: "inputs.prompt", type: "string" },
        },
      }),
    ).toThrow(/both written to inputs\.prompt/);
  });

  it("refuses an end guide without a frame count that follows the shot", () => {
    expect(() =>
      defineGGenAsset({
        operation: "minimax_h3:ref2va/video.generate",
        description: "bad",
        allowedIn: ASSET_SITES,
        inputs: {
          endImage: { field: "inputs.guideImages", type: "image", pin: "end", frame: "end" },
        },
      }),
    ).toThrow(/needs a "frames" length/);
  });
});
