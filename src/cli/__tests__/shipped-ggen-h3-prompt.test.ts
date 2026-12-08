import * as fs from "node:fs/promises";
import * as path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { getAssetEntry } from "../../core/definition-addresses.js";
import { checkPrompts } from "../../core/prompt-check.js";
import type { GGenAssetDefinition } from "../../core/types/index.js";
import type { PromptOccurrence } from "../../core/types/stage-build.js";
import { loadDefinitionForAddress } from "../../core/stage-definitions.js";
import { ctx, doctorChecks, initWorkspace, run, useTempWorkspace } from "./cli-fixtures.js";
import { writeFixtureVideo } from "./fixture-video.js";

vi.setConfig({ testTimeout: 60000 });

useTempWorkspace();

const REFERENCE_TSX = (body: string) => `import { defineReference, asset, adapters } from "konte";
import { ggenMinimaxH3ImageEdit } from "konte/workspace/adapters/ggen/minimax-h3-image.js";
import { ggenMinimaxH3R2i } from "konte/workspace/adapters/ggen/minimax-h3.js";
import { ggenMinimaxH3R2v } from "konte/workspace/adapters/ggen/minimax-h3.js";
import direction from "./direction";

export default defineReference(direction, { references: () => {
  const character = asset("character", adapters.imageFile, { path: "assets/files/character.png" });
  const bgm = asset("bgm", adapters.audioFile, { path: "assets/files/bgm.mp3" });
${body}
} });
`;

const ASSETS = `
  const still = asset("still", ggenMinimaxH3ImageEdit, {
    image1: character,
    image2: character,
    prompt: {
      references: {
        subjects: [
          { definition: "The studio in <Picture 1> is <Subject 1>.", relation: "fully preserved" },
          {
            definition: "The creator in <Picture 2> is <Subject 2>.",
            relation: { partially: "her face and dress remain, while she looks up." },
          },
        ],
        target: "shows <Subject 2> looking up in <Subject 1>.",
      },
      details: "Her chin lifts toward the window.",
      style: "2D-animated.",
    },
  });
  const motion = asset("motion", ggenMinimaxH3R2v, {
    image1: character,
    prompt: {
      subjectDefinitions: ["<Picture 1> is the first frame of [Shot 1]."],
      summary: { tasks: ["keyframe completion"], text: "She turns." },
      retentionAnalysis: ["<Picture 1> ([Shot 1] first frame): fully_preserved - the opening frame."],
      detailedDescription: {
        style: "2D-animated.",
        shots: ["She turns.", { at: 1.5, text: "the camera cuts to the window." }, { at: 3.25, text: "back to her." }],
      },
      overallSoundscape: "A quiet room.",
      nonDiegeticMusic: "N/A",
    },
  });
  return { character, bgm, still, motion };`;

// R2I draws a shot's keyframes alone, so its calls sit in the fixture's board: 02 cuts from 01.
const ANIMATIC_TSX = (
  shot01: string,
  shot02: string,
) => `import { defineAnimatic, asset, Composition, Panel } from "konte";
import { ggenMinimaxH3R2i } from "konte/workspace/adapters/ggen/minimax-h3.js";
import direction from "./direction";
import reference from "./reference";

export default defineAnimatic(direction, {
  timeline: ({ shot }) => ({
    shots: shot("01", () => {
${shot01}
      return <Composition><Panel src={instant} /></Composition>;
    })
      .nextShot("02", ({ shot }) => {
${shot02}
        return <Composition><Panel src={still} /></Composition>;
      })
      .nextPendingShot("03"),
  }),
});
`;

const INSTANT = `
      const instant = asset("instant", ggenMinimaxH3R2i, {
        image1: reference.character,
        prompt: {
          subjectDefinitions: ["<Subject 1> is the creator in <Picture 1>."],
          summary: { tasks: ["reference generation"], text: "She looks up." },
          retentionAnalysis: ["<Subject 1> (appears in [Shot 1]): fully_preserved - her face and dress."],
          detailedDescription: { style: "2D-animated.", shots: ["She looks up."] },
        },
      });`;

const CUT = `
        const still = asset("still", ggenMinimaxH3R2i, {
          image1: reference.character,
          image2: shot("01").image("instant"),
          prompt: {
            subjectDefinitions: ["<Subject 1> is the creator in <Picture 1>.", "<Picture 2> is the frame this take cuts from."],
            summary: { tasks: ["reference generation", "keyframe completion"], text: "She looks up." },
            retentionAnalysis: [
              "<Subject 1> (appears in [Shot 2]): fully_preserved - her face and dress.",
              "<Picture 2> ([Shot 1] frame): fully_preserved - the frame it cuts from.",
            ],
            detailedDescription: {
              style: "2D-animated.",
              shots: ["The frame of <Picture 2>.", "the camera cuts in to her face."],
            },
          },
        });`;

const request = (def: GGenAssetDefinition) =>
  def.inputs as {
    inputs: Record<string, unknown>;
    params: Record<string, unknown>;
    formats?: Record<string, unknown>;
  };

async function promptOf(videoRoot: string, name: string): Promise<GGenAssetDefinition> {
  const address = name.includes(":") ? name : `reference:${name}`;
  const definition = await loadDefinitionForAddress(videoRoot, address);
  return getAssetEntry(definition, address) as GGenAssetDefinition;
}

describe("shipped MiniMax H3 prompts", () => {
  it("assembles each adapter's sections as the model reads them", async () => {
    const { video } = await initWorkspace(path.join(ctx.dir, "p"));
    await fs.writeFile(path.join(video, "reference.tsx"), REFERENCE_TSX(ASSETS));

    expect(request(await promptOf(video, "still")).inputs.prompt).toBe(
      [
        "The studio in <Picture 1> is <Subject 1>.",
        "The creator in <Picture 2> is <Subject 2>.",
        "The target image shows <Subject 2> looking up in <Subject 1>.",
        "<Subject 1> is fully preserved.",
        "<Subject 2> is partially preserved; her face and dress remain, while she looks up.",
        "Her chin lifts toward the window.",
        "2D-animated.",
      ].join(" "),
    );

    expect(request(await promptOf(video, "motion")).inputs.prompt).toBe(
      [
        "subject_definitions: <Picture 1> is the first frame of [Shot 1].",
        "summary: [keyframe completion] She turns.",
        "retention_analysis: <Picture 1> ([Shot 1] first frame): fully_preserved - the opening frame.",
        "detailed_description: 2D-animated. [Shot 1] She turns. [Shot 2] At 00:01.500, the camera cuts to the window. [Shot 3] At 00:03.250, back to her.",
        "overall_soundscape: A quiet room.",
        "non_diegetic_music: N/A",
      ].join("\n\n"),
    );
  });

  it("assembles R2I's sections and burst, cut or not", async () => {
    const { video } = await initWorkspace(path.join(ctx.dir, "i"));
    await writeFixtureVideo(video);
    await fs.writeFile(path.join(video, "animatic.tsx"), ANIMATIC_TSX(INSTANT, CUT));

    const still = request(await promptOf(video, "animatic:shot.02.still"));
    expect(still.inputs.prompt).toBe(
      [
        "subject_definitions: <Subject 1> is the creator in <Picture 1>.\n<Picture 2> is the frame this take cuts from.",
        "summary: [reference generation + keyframe completion] She looks up.",
        "retention_analysis: <Subject 1> (appears in [Shot 2]): fully_preserved - her face and dress.\n<Picture 2> ([Shot 1] frame): fully_preserved - the frame it cuts from.",
        "detailed_description: 2D-animated. [Shot 1] The frame of <Picture 2>. [Shot 2] At 00:00.500, the camera cuts in to her face.",
        "overall_soundscape: N/A",
        "non_diegetic_music: N/A",
      ].join("\n\n"),
    );
    expect(still.formats).toEqual({ image: "png", frame: 17 });
    expect(still.params.length).toBe(22);
    const instant = request(await promptOf(video, "animatic:shot.01.instant"));
    expect([instant.params.length, instant.formats?.frame]).toEqual([5, 0]);
  });

  it("refuses R2I outside a shot", async () => {
    const { video } = await initWorkspace(path.join(ctx.dir, "x"));
    await fs.writeFile(
      path.join(video, "reference.tsx"),
      REFERENCE_TSX(`
  const still = asset("still", ggenMinimaxH3R2i, {
    image1: character,
    prompt: {
      subjectDefinitions: ["<Subject 1> is the creator in <Picture 1>."],
      summary: { tasks: ["reference generation"], text: "She looks up." },
      retentionAnalysis: ["<Subject 1> (appears in [Shot 1]): fully_preserved - her face."],
      detailedDescription: { style: "2D-animated.", shots: ["She looks up."] },
    },
  });
  return { character, bgm, still };`),
    );
    await expect(run(["inspect", "reference:still"], video)).rejects.toMatchObject({
      stderr: expect.stringContaining("ADAPTER_OUT_OF_SCOPE"),
    });
  });

  it("refuses H3 Image in a shot", async () => {
    const { video } = await initWorkspace(path.join(ctx.dir, "e"));
    await writeFixtureVideo(video);
    await fs.writeFile(
      path.join(video, "animatic.tsx"),
      ANIMATIC_TSX(INSTANT, CUT)
        .replace(
          "import { ggenMinimaxH3R2i }",
          'import { ggenMinimaxH3ImageEdit } from "konte/workspace/adapters/ggen/minimax-h3-image.js";\nimport { ggenMinimaxH3R2i }',
        )
        .replace(
          'const instant = asset("instant", ggenMinimaxH3R2i, {',
          'asset("edit", ggenMinimaxH3ImageEdit, { image1: reference.character, prompt: { references: { subjects: [{ definition: "The creator in <Picture 1> is <Subject 1>.", relation: "fully preserved" }], target: "shows <Subject 1>." }, details: "x" } });\n      const instant = asset("instant", ggenMinimaxH3R2i, {',
        ),
    );
    await expect(run(["inspect", "animatic:shot.01.instant"], video)).rejects.toMatchObject({
      stderr: expect.stringContaining("ADAPTER_OUT_OF_SCOPE"),
    });
  });

  it("refuses a subject defined out of order", async () => {
    const { video } = await initWorkspace(path.join(ctx.dir, "o"));
    await fs.writeFile(
      path.join(video, "reference.tsx"),
      REFERENCE_TSX(`
  const still = asset("still", ggenMinimaxH3ImageEdit, {
    image1: character,
    prompt: {
      references: {
        subjects: [{ definition: "The creator in <Picture 1> is <Subject 2>.", relation: "fully preserved" }],
        target: "shows <Subject 2>.",
      },
      details: "She looks up.",
    },
  });
  return { character, bgm, still };`),
    );
    await expect(run(["inspect", "reference:still"], video)).rejects.toMatchObject({
      stderr: expect.stringContaining("it defines <Subject 1> alone"),
    });
  });

  it("takes the edit's no-other-lettering clause and no other negation", async () => {
    const { video } = await initWorkspace(path.join(ctx.dir, "n"));
    await fs.writeFile(
      path.join(video, "reference.tsx"),
      REFERENCE_TSX(`
  const still = asset("still", ggenMinimaxH3ImageEdit, {
    image1: character,
    prompt: {
      references: {
        subjects: [{ definition: "The creator in <Picture 1> is <Subject 1>.", relation: { partially: "her face remains." } }],
        target: "shows <Subject 1> under a sign reading 'OPEN'.",
      },
      details: "The frame holds no other lettering, and she wears no hat.",
    },
  });
  return { character, bgm, still };`),
    );
    const definition = (await loadDefinitionForAddress(video, "reference:still")) as {
      prompts?: readonly PromptOccurrence[];
    };
    expect(checkPrompts(definition.prompts ?? []).map((f) => f.phrase)).toEqual([
      "and she wears no hat",
    ]);
  });

  // Each refused call is marked `@ts-expect-error`, so the check fails if any of them type-checks.
  it("refuses by type what each adapter's grammar does not take", async () => {
    const { video } = await initWorkspace(path.join(ctx.dir, "s"));
    const ok = `subjectDefinitions: [], retentionAnalysis: []`;
    await fs.writeFile(
      path.join(video, "reference.tsx"),
      REFERENCE_TSX(`
  // @ts-expect-error a relation is one of four
  asset("a", ggenMinimaxH3ImageEdit, { image1: character, prompt: { references: { subjects: [{ definition: "x", relation: "kept" }], target: "x" }, details: "x" } });
  // @ts-expect-error at least one subject
  asset("b", ggenMinimaxH3ImageEdit, { image1: character, prompt: { references: { subjects: [], target: "x" }, details: "x" } });
  // @ts-expect-error the image model takes no sound section
  asset("c", ggenMinimaxH3ImageEdit, { image1: character, prompt: { references: { subjects: [{ definition: "x", relation: "fully preserved" }], target: "x" }, details: "x", overallSoundscape: "N/A" } });
  // @ts-expect-error [Shot 1] carries no cut time
  asset("d", ggenMinimaxH3R2v, { image1: character, prompt: { ${ok}, summary: { tasks: ["keyframe completion"], text: "x" }, detailedDescription: { style: "s", shots: [{ at: 0, text: "a" }] }, overallSoundscape: "N/A", nonDiegeticMusic: "N/A" } });
  // @ts-expect-error R2V writes its sound sections out
  asset("e", ggenMinimaxH3R2v, { image1: character, prompt: { ${ok}, summary: { tasks: ["keyframe completion"], text: "x" }, detailedDescription: { style: "s", shots: ["a"] } } });
  // @ts-expect-error a structured prompt takes no string
  asset("g", ggenMinimaxH3R2v, { image1: character, prompt: "summary: [keyframe completion] x" });
  return { character, bgm };`),
    );

    const typeCheck = (await doctorChecks(video)).find((check) => check.name === "type check");
    expect(typeCheck?.details.join("\n") ?? "").toBe("");
    expect(typeCheck?.status).toBe("PASS");
  });

  it("refuses by type what R2I's grammar does not take", async () => {
    const { video } = await initWorkspace(path.join(ctx.dir, "t"));
    await writeFixtureVideo(video);
    const ok = `subjectDefinitions: [], retentionAnalysis: []`;
    const image1 = "image1: reference.character";
    await fs.writeFile(
      path.join(video, "animatic.tsx"),
      ANIMATIC_TSX(
        `${INSTANT}
      // @ts-expect-error R2I keeps one cut at most
      asset("a", ggenMinimaxH3R2i, { ${image1}, prompt: { ${ok}, summary: { tasks: ["reference generation"], text: "x" }, detailedDescription: { style: "s", shots: ["a", "b", "c"] } } });
      // @ts-expect-error konte sets R2I's cut time
      asset("h", ggenMinimaxH3R2i, { ${image1}, prompt: { ${ok}, summary: { tasks: ["reference generation"], text: "x" }, detailedDescription: { style: "s", shots: ["a", { at: 1, text: "b" }] } } });
      // @ts-expect-error konte sets R2I's burst
      asset("i", ggenMinimaxH3R2i, { ${image1}, length: 22, prompt: { ${ok}, summary: { tasks: ["reference generation"], text: "x" }, detailedDescription: { style: "s", shots: ["a"] } } });
      // @ts-expect-error R2I takes no audio task
      asset("b", ggenMinimaxH3R2i, { ${image1}, prompt: { ${ok}, summary: { tasks: ["audio reuse"], text: "x" }, detailedDescription: { style: "s", shots: ["a"] } } });
      // @ts-expect-error R2I writes its own sound sections
      asset("c", ggenMinimaxH3R2i, { ${image1}, prompt: { ${ok}, summary: { tasks: ["reference generation"], text: "x" }, detailedDescription: { style: "s", shots: ["a"] }, overallSoundscape: "N/A" } });`,
        CUT,
      ),
    );

    const typeCheck = (await doctorChecks(video)).find((check) => check.name === "type check");
    expect(typeCheck?.details.join("\n") ?? "").toBe("");
    expect(typeCheck?.status).toBe("PASS");
  });

  it("takes a prompt kept in an as-const constant", async () => {
    const { video } = await initWorkspace(path.join(ctx.dir, "c"));
    await fs.writeFile(
      path.join(video, "reference.tsx"),
      REFERENCE_TSX(`
  const STILL = {
    references: {
      subjects: [{ definition: "The creator in <Picture 1> is <Subject 1>.", relation: { partially: "her face remains." } }],
      target: "shows <Subject 1> looking up.",
    },
    details: "She looks up.",
  } as const;
  const MOTION = {
    subjectDefinitions: [],
    summary: { tasks: ["keyframe completion"], text: "She turns." },
    retentionAnalysis: [],
    detailedDescription: { style: "2D-animated.", shots: ["She turns.", { at: 1.5, text: "the camera cuts to the window." }] },
    overallSoundscape: "A quiet room.",
    nonDiegeticMusic: "N/A",
  } as const;
  const still = asset("still", ggenMinimaxH3ImageEdit, { image1: character, prompt: STILL });
  const motion = asset("motion", ggenMinimaxH3R2v, { image1: character, prompt: MOTION });
  return { character, bgm, still, motion };`),
    );

    const typeCheck = (await doctorChecks(video)).find((check) => check.name === "type check");
    expect(typeCheck?.details.join("\n") ?? "").toBe("");
    expect(typeCheck?.status).toBe("PASS");
  });
});
