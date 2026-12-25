import { describe, expect, it } from "vitest";
import { ASSET_SITES } from "../dsl/adapter.js";
import { defineComfyAsset } from "../dsl/comfy-asset.js";
import { Audio, Composition, Panel } from "../dsl/composition/index.js";
import { defineDirection, type ScriptLine } from "../dsl/direction.js";
import { defineGGenAsset } from "../dsl/ggen-asset.js";
import { asset, defineAnimatic } from "../dsl/index.js";
import type { GGenAssetDefinition } from "../types/index.js";
import { directionDefaults } from "./helpers/direction.js";

const image = defineComfyAsset({
  allowedIn: ASSET_SITES,
  workflow: "image.json",
  description: "test image adapter",
  inputs: { prompt: { nodeId: "3", field: "text", type: "prompt" } },
  outputs: { result: { nodeId: "9", type: "image" } },
});

const speech = defineGGenAsset({
  operation: "fish_drama3/audio.speech",
  description: "test speech adapter",
  allowedIn: ASSET_SITES,
  inputs: {
    script: { field: "inputs.prompt", type: "spokenText", required: true },
    previousTakes: {
      field: "inputs.previousTakes",
      type: "audio",
      sceneTakes: true,
      itemKey: "audio",
      itemText: { key: "text", from: "inputs.prompt" },
    },
  },
});

const otherModel = defineGGenAsset({
  operation: "zonos2/audio.speech",
  description: "test speech adapter of another ggen model",
  allowedIn: ASSET_SITES,
  inputs: {
    script: { field: "inputs.prompt" as never, type: "spokenText", required: true },
    previousTakes: {
      field: "inputs.previousTakes" as never,
      type: "audio",
      sceneTakes: true,
      itemKey: "audio",
      itemText: { key: "text", from: "inputs.prompt" as never },
    },
  },
});

const otherSpeech = defineComfyAsset({
  allowedIn: ASSET_SITES,
  workflow: "tts.json",
  description: "test speech adapter of another model",
  inputs: { script: { nodeId: "1", field: "text", type: "spokenText" } },
  outputs: { result: { nodeId: "9", type: "audio" } },
});

type Shot = {
  id: string;
  setup: string;
  script: readonly ScriptLine[];
  join?: "jump-forward";
  lineup?: readonly string[];
};

const SHOTS = [
  {
    id: "01",
    setup: "front",
    script: [
      { character: "ane", text: "a1" },
      { character: "haha", text: "h1" },
    ],
  },
  {
    id: "02",
    setup: "front",
    script: [{ character: "ane", text: "a2" }, { narration: "n1" }],
  },
  {
    id: "03",
    setup: "front",
    script: [
      { character: "haha", text: "h2" },
      { character: "ane", text: "a3" },
      { character: "ane", text: "o1" },
      { character: "haha", text: "h7" },
      { narration: "n2" },
    ],
  },
  {
    id: "04",
    setup: "street",
    script: [
      { character: "ane", text: "yes" },
      { character: "haha", text: "h4" },
      { character: "ane", text: "yes" },
      { character: "ane", text: "a6" },
      { character: "haha", text: "h5" },
      { narration: "n3" },
    ],
  },
  {
    id: "05",
    setup: "street",
    script: [{ character: "haha", text: "h3" }, { narration: "n4" }],
    join: "jump-forward",
  },
  {
    id: "06",
    setup: "street",
    script: [
      { character: "haha", text: "h6" },
      { character: "ane", text: "a5" },
    ],
    lineup: ["ane"],
  },
] as const satisfies readonly Shot[];

const toShot = <S extends Shot>(s: S) => ({
  id: s.id,
  role: "ordinary",
  action: "they talk",
  setup: s.setup,
  duration: 3,
  script: s.script,
  lineup: s.lineup ?? ["ane", "haha"],
  ...(s.join ? { join: s.join } : {}),
});

const direction = defineDirection({
  ...directionDefaults,
  characters: {
    ane: {
      name: "the sister",
      description: "the elder sister",
      voice: { id: "aneVoice", description: "a bright ten-year-old" },
      promptDepiction: "ane",
    },
    haha: {
      name: "the mother",
      description: "the mother",
      voice: { id: "hahaVoice", description: "a warm, tired alto" },
      promptDepiction: "haha",
    },
  },
  narrator: { id: "narratorVoice", description: "a calm, low read" },
  locations: {
    ...directionDefaults.locations,
    street: {
      name: "the street",
      description: "a narrow street",
      landmarks: {
        post: { name: "the post", promptDepiction: "post", description: "a red post" },
      },
      views: { front: { holds: ["post"] } },
    },
  },
  setups: {
    ...directionDefaults.setups,
    street: {
      name: "the street angle",
      description: "down the street",
      location: "street",
      framing: "wide",
      view: "front",
      holds: ["post"],
    },
  },
  sequence: {
    lens: "mini-drama",
    pleasure: "cute",
    shots: [
      toShot(SHOTS[0]),
      toShot(SHOTS[1]),
      toShot(SHOTS[2]),
      toShot(SHOTS[3]),
      toShot(SHOTS[4]),
      toShot(SHOTS[5]),
    ],
  },
});

const text = (line: ScriptLine) => ("narration" in line ? line.narration : line.text);

const board = defineAnimatic(direction, {
  timeline: ({ shot }) => {
    const build = (s: Shot) => () => (
      <Composition>
        <Panel src={asset("first", image, { prompt: "a deck" })} blocking="b" camera="c" />
        {s.script.map((line, i) => {
          const said = text(line);
          const again = s.script.slice(0, i).some((l) => text(l) === said);
          const name = again ? `vo${said}_2` : `vo${said}`;
          const src =
            said === "h1"
              ? asset(name, otherSpeech, { script: said })
              : said === "o1"
                ? asset(name, otherModel, { script: said })
                : asset(name, speech, { script: said });
          return <Audio key={name} src={src} />;
        })}
      </Composition>
    );
    return {
      shots: shot("01", build(SHOTS[0]!))
        .nextShot("02", build(SHOTS[1]!))
        .nextShot("03", build(SHOTS[2]!))
        .nextShot("04", build(SHOTS[3]!))
        .nextShot("05", build(SHOTS[4]!))
        .nextShot("06", build(SHOTS[5]!)),
    };
  },
});

function takesOf(shotId: string, said: string): string[] {
  const def = board.shots.find((s) => s.id === shotId)!.assets[`vo${said}`] as GGenAssetDefinition;
  const body = def.inputs.inputs as { previousTakes?: { audio: string }[] };
  return (body.previousTakes ?? []).map((t) =>
    t.audio.replace(/^__konte:animatic:shot\.|__$/g, ""),
  );
}

describe("fillSceneTakes", () => {
  it("lists the scene's last three lines before a line, oldest first", () => {
    expect(takesOf("01", "a1")).toEqual([]);
    expect(takesOf("02", "a2")).toEqual(["01.voa1"]);
    expect(takesOf("03", "h2")).toEqual(["01.voa1", "02.voa2"]);
    expect(takesOf("03", "a3")).toEqual(["01.voa1", "02.voa2", "03.voh2"]);
  });

  it("passes over a line another model voices", () => {
    expect(takesOf("02", "a2")).not.toContain("01.voh1");
    expect(takesOf("03", "o1")).toEqual([]);
    expect(takesOf("03", "h7")).toEqual(["02.voa2", "03.voh2", "03.voa3"]);
  });

  it("carries narration on from narration alone", () => {
    expect(takesOf("02", "n1")).toEqual([]);
    expect(takesOf("03", "n2")).toEqual(["02.von1"]);
  });

  it("carries narration on across a location change, and not across a jump in story time", () => {
    expect(takesOf("04", "n3")).toEqual(["02.von1", "03.von2"]);
    expect(takesOf("05", "n4")).toEqual([]);
  });

  it("starts a dialogue scene where the location changes or story time jumps", () => {
    expect(takesOf("04", "yes")).toEqual([]);
    expect(takesOf("05", "h3")).toEqual([]);
    expect(takesOf("06", "h6")).toEqual(["05.voh3"]);
    expect(takesOf("06", "a5")).toEqual(["05.voh3", "06.voh6"]);
  });

  it("places a line said twice in a shot at each of its places", () => {
    expect(takesOf("04", "h4")).toEqual(["04.voyes"]);
    expect(takesOf("04", "yes_2")).toEqual(["04.voyes", "04.voh4"]);
    expect(takesOf("04", "h5")).toEqual(["04.voh4", "04.voyes_2", "04.voa6"]);
  });

  it("does not count the earlier lines as said by the take carrying on from them", () => {
    const shot = board.shots.find((s) => s.id === "06")!;
    expect(shot.stemRefs).toEqual(["animatic:shot.06.voa5"]);
    expect(shot.offFrameStemRefs).toEqual(["animatic:shot.06.voh6"]);
  });

  it("sends each take with the script it was generated from", () => {
    const def = board.shots.find((s) => s.id === "02")!.assets.voa2 as GGenAssetDefinition;
    expect((def.inputs.inputs as Record<string, unknown>).previousTakes).toEqual([
      {
        audio: "__konte:animatic:shot.01.voa1__",
        text: "__konte-take-text:inputs.prompt@animatic:shot.01.voa1__",
      },
    ]);
  });
});
