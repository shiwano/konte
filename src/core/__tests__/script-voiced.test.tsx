import { describe, expect, it } from "vitest";
import {
  Audio,
  Composition,
  Panel,
  asset,
  defineAnimatic,
  defineDirection,
  respell,
} from "../dsl/index.js";
import { defineComfyAsset } from "../dsl/comfy-asset.js";
import { minimaxH3Dialogue } from "../dsl/validators/index.js";
import type { ScriptLine } from "../dsl/direction.js";
import { directionDefaults } from "./helpers/direction.js";
import type { AnimaticDefinition } from "../types/index.js";
import { ASSET_SITES } from "../dsl/adapter.js";
import { spokenLinesAt } from "../prompt-check.js";

const image = defineComfyAsset({
  allowedIn: ASSET_SITES,
  workflow: "image.json",
  description: "test image adapter",
  inputs: { prompt: { nodeId: "3", field: "text", type: "prompt" } },
  outputs: { result: { nodeId: "9", type: "image" } },
});

const tts = defineComfyAsset({
  allowedIn: ASSET_SITES,
  workflow: "tts.json",
  description: "test speech adapter",
  inputs: { script: { nodeId: "1", field: "text", type: "spokenText" } },
  outputs: { result: { nodeId: "9", type: "audio" } },
});

const cued = defineComfyAsset({
  allowedIn: ASSET_SITES,
  workflow: "cued-tts.json",
  description: "test speech adapter with inline cues",
  inputs: { script: { nodeId: "1", field: "text", type: "spokenText" } },
  outputs: { result: { nodeId: "9", type: "audio" } },
  spokenCuePattern: /\[[^\]\n]*\]|<\/?[A-Za-z][^<>\n]*>/g,
});

// An audio processor: its `prompt` describes the treatment, not the words. Reading it as words
// would call the recording behind it readable and then refuse the lines it holds.
const cleanup = defineComfyAsset({
  allowedIn: ASSET_SITES,
  workflow: "clean-audio.json",
  description: "test audio-processor adapter",
  inputs: {
    prompt: { nodeId: "1", field: "text", type: "prompt" },
    source: { nodeId: "2", field: "audio", type: "audio" },
  },
  outputs: { result: { nodeId: "9", type: "audio" } },
});

// A model that takes its lines in its conditioning rather than in a `spokenText` input, and says
// where: H3's `<d>[Japanese] …</d>`.
const dialogueInPrompt = defineComfyAsset({
  allowedIn: ASSET_SITES,
  workflow: "r2a.json",
  description: "test dialogue-in-prompt adapter",
  inputs: { prompt: { nodeId: "1", field: "prompt", type: "prompt" } },
  outputs: { result: { nodeId: "9", type: "audio" } },
  spokenTextPattern: minimaxH3Dialogue,
});

// The same adapter with nothing declared — its prompt stays treatment prose.
const undeclaredDialogue = defineComfyAsset({
  allowedIn: ASSET_SITES,
  workflow: "r2a-undeclared.json",
  description: "test dialogue-in-prompt adapter with no pattern",
  inputs: { prompt: { nodeId: "1", field: "prompt", type: "prompt" } },
  outputs: { result: { nodeId: "9", type: "audio" } },
});

const recording = defineComfyAsset({
  allowedIn: ASSET_SITES,
  workflow: "load-audio.json",
  description: "test audio-with-no-text adapter",
  inputs: { gain: { nodeId: "1", field: "gain", type: "number" } },
  outputs: { result: { nodeId: "9", type: "audio" } },
});

const LINES = [
  { character: "ane", text: "かあちゃん、飴だまちょうだい。", acting: "wheedling, drawn out" },
  { character: "imouto", text: "あたしにも。" },
] as const satisfies readonly ScriptLine[];

const direction = defineDirection({
  ...directionDefaults,
  characters: {
    ane: {
      name: "the sister",
      description: "the elder sister",
      voice: { id: "aneVoice", description: "a bright ten-year-old" },
      promptDepiction: "ane",
    },
    imouto: {
      name: "the little one",
      description: "the younger sister",
      voice: { id: "imoutoVoice", description: "a small six-year-old" },
      promptDepiction: "imouto",
    },
  },
  sequence: {
    lens: "mini-drama",
    pleasure: "cute",
    shots: [
      {
        id: "01",
        role: "ordinary",
        action: "the sisters ask for a sweet",
        setup: "front",
        duration: 3,
        script: [...LINES],
        lineup: ["ane", "imouto"],
      },
    ],
  },
});

// Each build gets the cues it declares; the panel is always there so `PANEL_REQUIRED` never fires
// first.
function board(cues: () => void) {
  return () =>
    defineAnimatic(direction, {
      timeline: ({ shot }) => ({
        shots: shot("01", () => {
          asset("first", image, { prompt: "two girls on a deck" });
          cues();
          return (
            <Composition>
              <Panel src={{ src: "__konte:animatic:shot.01.first__" } as never} />
              <Audio src={{ src: "__konte:animatic:shot.01.vo__" } as never} />
              <Audio src={{ src: "__konte:animatic:shot.01.vo2__" } as never} />
            </Composition>
          );
        }),
      }),
    });
}

// What the board finds of a shot that does not voice its lines, one per line of text.
function unvoiced(build: () => AnimaticDefinition): string {
  return (build().buildFindings ?? [])
    .filter((f) => f.code === "script-unvoiced")
    .map((f) => `${f.subject} ${f.message}`)
    .join("\n");
}

describe("a shot's lines are voiced per line", () => {
  it("takes one take per line", () => {
    expect(
      unvoiced(
        board(() => {
          asset("vo", tts, { script: LINES[0].text });
          asset("vo2", tts, { script: LINES[1].text });
        }),
      ),
    ).toBe("");
  });

  it("refuses a shot whose second line no take carries", () => {
    expect(
      unvoiced(
        board(() => {
          asset("vo", tts, { script: LINES[0].text });
          asset("vo2", tts, { script: "a line nobody wrote" });
        }),
      ),
    ).toMatch(/never voices the line/);
  });

  it("does not read an audio processor's prompt as the words it carries", () => {
    expect(
      unvoiced(
        board(() => {
          const raw = asset("raw", recording, { gain: 1 });
          asset("vo", cleanup, { prompt: "a clean studio read", source: raw });
          asset("vo2", cleanup, { prompt: "a clean studio read", source: raw });
        }),
      ),
    ).toBe("");
  });

  it("falls back to the whole-shot rule as soon as one cue is unreadable", () => {
    // The lines are split across a generated take and a recording. konte cannot read a waveform, so
    // it can say neither which lines that cue holds nor how many — including both of them.
    expect(
      unvoiced(
        board(() => {
          asset("vo", tts, { script: LINES[0].text });
          asset("vo2", recording, { gain: 1 });
        }),
      ),
    ).toBe("");
    expect(
      unvoiced(
        board(() => {
          asset("vo", recording, { gain: 1 });
          asset("vo2", recording, { gain: 1 });
        }),
      ),
    ).toBe("");
  });
});

describe("a model directed inline with its lines answers for the words alone", () => {
  it("takes a line with a cue written into the middle of it", () => {
    expect(
      unvoiced(
        board(() => {
          asset("vo", cued, { script: "[甘えるように]かあちゃん、[ため息]飴だまちょうだい。" });
          asset("vo2", cued, { script: "<whisper>あたしにも。</whisper>" });
        }),
      ),
    ).toBe("");
  });

  it("reads the same cue as words on an adapter that marks none", () => {
    expect(
      unvoiced(
        board(() => {
          asset("vo", tts, { script: "かあちゃん、[ため息]飴だまちょうだい。" });
          asset("vo2", tts, { script: LINES[1].text });
        }),
      ),
    ).toMatch(/never voices the line/);
  });

  it("keeps the model's own value, cues included", () => {
    const definition = board(() => {
      asset("vo", cued, { script: "かあちゃん、[ため息]飴だまちょうだい。" });
      asset("vo2", cued, { script: LINES[1].text });
    })();
    const vo = definition.prompts?.find((p) => p.address === "animatic:shot.01.vo");
    expect(vo?.value).toBe("かあちゃん、[ため息]飴だまちょうだい。");
    expect(vo?.spokenWithin).toEqual([LINES[0].text]);
  });

  it("still asks for the line beside a take that is only a cue", () => {
    expect(
      unvoiced(
        board(() => {
          asset("vo", cued, { script: "[ため息]" });
          asset("vo2", cued, { script: LINES[1].text });
        }),
      ),
    ).toMatch(/never voices the line/);
  });

  it("reads no words in a script that is only a cue", () => {
    const definition = board(() => {
      asset("vo", cued, { script: "[ため息]" });
      asset("vo2", cued, { script: LINES[1].text });
    })();
    const vo = definition.prompts?.find((p) => p.address === "animatic:shot.01.vo");
    expect(vo?.spokenWithin).toEqual([]);
    expect(spokenLinesAt(definition.prompts ?? [], "animatic:shot.01.vo")).toEqual([]);
  });
});

describe("a model taking its lines in the prompt answers for them", () => {
  const variant = (line: string) =>
    `Out on open water, she turns to her mother and asks, <d>[Japanese] ${line}</d>`;

  it("reads the words inside <d>, not the prose around them", () => {
    expect(
      unvoiced(
        board(() => {
          asset("vo", dialogueInPrompt, { prompt: variant(LINES[0].text) });
          asset("vo2", dialogueInPrompt, { prompt: variant(LINES[1].text) });
        }),
      ),
    ).toBe("");
  });

  it("refuses a shot whose second line no take speaks", () => {
    expect(
      unvoiced(
        board(() => {
          asset("vo", dialogueInPrompt, { prompt: variant(LINES[0].text) });
          asset("vo2", dialogueInPrompt, { prompt: variant("a line nobody wrote") });
        }),
      ),
    ).toMatch(/never voices the line/);
  });

  it("does not accept a line quoted outside <d>", () => {
    expect(
      unvoiced(
        board(() => {
          asset("vo", dialogueInPrompt, {
            prompt: `${variant(LINES[0].text)} Her sister has just said ${LINES[1].text}`,
          });
          asset("vo2", dialogueInPrompt, { prompt: variant("a line nobody wrote") });
        }),
      ),
    ).toMatch(/never voices the line/);
  });

  it("stays opaque without the pattern, falling back to the whole-shot rule", () => {
    expect(
      unvoiced(
        board(() => {
          asset("vo", undeclaredDialogue, { prompt: variant(LINES[0].text) });
          asset("vo2", undeclaredDialogue, { prompt: variant("a line nobody wrote") });
        }),
      ),
    ).toBe("");
  });
});

describe("a line respelled for the model saying it", () => {
  const RESPELT = "かあちゃん、飴玉ちょうだい。";

  it("takes a cue carrying the declared spelling", () => {
    expect(
      unvoiced(
        board(() => {
          asset("vo", tts, { script: respell(LINES[0].text, RESPELT) });
          asset("vo2", tts, { script: LINES[1].text });
        }),
      ),
    ).toBe("");
  });

  it("still refuses the same words undeclared", () => {
    expect(
      unvoiced(
        board(() => {
          asset("vo", tts, { script: RESPELT });
          asset("vo2", tts, { script: LINES[1].text });
        }),
      ),
    ).toMatch(/never voices the line/);
  });

  it("holds a spelling per take, so two models may want two", () => {
    expect(
      unvoiced(
        board(() => {
          asset("vo", tts, { script: respell(LINES[0].text, RESPELT) });
          asset("vo2", tts, { script: respell(LINES[1].text, "あたしにも！") });
        }),
      ),
    ).toBe("");
  });

  it("refuses a respelling of words the direction never wrote", () => {
    expect(
      board(() => {
        asset("vo", tts, { script: respell("かあちゃん、飴だまちょーだい。", RESPELT) });
        asset("vo2", tts, { script: LINES[1].text });
      }),
    ).toThrow(/is not a line direction.ts gives shot "01"/);
  });

  // The prompt check skips a line quoted verbatim, and a declared spelling is that line.
  it("hands the declared spelling to the prompt check as a line of the piece", () => {
    const definition = board(() => {
      asset("vo", tts, { script: respell(LINES[0].text, RESPELT) });
      asset("vo2", tts, { script: LINES[1].text });
    })();

    expect(definition.respellings).toEqual([{ shot: "01", line: LINES[0].text, as: RESPELT }]);
    for (const occurrence of definition.prompts ?? []) {
      expect(occurrence.script).toContain(RESPELT);
    }
  });

  it("refuses a spelling that is another line of the shot", () => {
    expect(
      board(() => {
        asset("vo", tts, { script: respell(LINES[0].text, LINES[1].text) });
        asset("vo2", tts, { script: LINES[1].text });
      }),
    ).toThrow(/another line of the same shot/);
  });

  it("does not answer for the same words in another shot", () => {
    const SHARED = "はい。";
    const twoShots = defineDirection({
      ...directionDefaults,
      characters: {
        ane: {
          name: "the sister",
          description: "the elder sister",
          voice: { id: "aneVoice", description: "a bright ten-year-old" },
          promptDepiction: "ane",
        },
      },
      sequence: {
        lens: "mini-drama",
        pleasure: "cute",
        shots: [
          {
            id: "01",
            role: "ordinary",
            action: "she answers",
            setup: "front",
            duration: 3,
            script: [{ character: "ane", text: SHARED }],
            lineup: ["ane"],
          },
          {
            id: "02",
            role: "hero",
            action: "she answers again",
            setup: "front",
            duration: 3,
            script: [{ character: "ane", text: SHARED }],
            lineup: ["ane"],
          },
        ],
      },
    });

    expect(
      unvoiced(() =>
        defineAnimatic(twoShots, {
          timeline: ({ shot }) => ({
            shots: shot("01", () => {
              asset("first", image, { prompt: "the sister on a deck" });
              asset("vo", tts, { script: respell(SHARED, "ハイ。") });
              return (
                <Composition>
                  <Panel src={{ src: "__konte:animatic:shot.01.first__" } as never} />
                  <Audio src={{ src: "__konte:animatic:shot.01.vo__" } as never} />
                </Composition>
              );
            }).nextShot("02", () => {
              asset("first", image, { prompt: "the sister on a deck again" });
              asset("vo", tts, { script: "ハイ。" });
              return (
                <Composition>
                  <Panel src={{ src: "__konte:animatic:shot.02.first__" } as never} />
                  <Audio src={{ src: "__konte:animatic:shot.02.vo__" } as never} />
                </Composition>
              );
            }),
          }),
        }),
      ),
    ).toMatch(/^animatic:shot\.02 never voices the line/);
  });

  it("refuses a blank spelling", () => {
    expect(
      board(() => {
        asset("vo", tts, { script: respell(LINES[0].text, "  ") });
        asset("vo2", tts, { script: LINES[1].text });
      }),
    ).toThrow(/both non-empty/);
  });
});
