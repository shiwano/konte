import { describe, expect, it } from "vitest";
import { englishHearing } from "../hearing/en.js";
import type { StageDefinitions } from "../definition-hashes.js";
import type { Direction } from "../dsl/direction.js";
import { heardTokens, linesSaidAt, takeMishearing } from "../speech-hearing.js";

describe("heardTokens", () => {
  const span = (text: string, start: number) => ({ text, start, end: start, speaker: null });

  it("keeps the transcript's text between spans on the span after it", () => {
    const tokens = heardTokens({
      text: "Good morning, Ann.",
      spans: [span("Good", 0), span("morning", 0.16), span("Ann", 1.0004)],
    });
    expect(tokens).toEqual([
      { text: "Good", startSec: 0 },
      { text: " morning", startSec: 0.16 },
      { text: ", Ann", startSec: 1 },
    ]);
    expect(tokens.map((t) => t.text).join("")).toBe("Good morning, Ann");
  });

  it("keeps a span the text does not hold as it is", () => {
    expect(heardTokens({ text: "日本語", spans: [span("日本", 0.8), span("語", 1.12)] })).toEqual([
      { text: "日本", startSec: 0.8 },
      { text: "語", startSec: 1.12 },
    ]);
    expect(heardTokens({ text: "abc", spans: [span("x", 0), span("b", 1)] })).toEqual([
      { text: "x", startSec: 0 },
      { text: "ab", startSec: 1 },
    ]);
  });
});

describe("takeMishearing", () => {
  const heard = [{ text: "now is your turn", startSec: 0 }];

  it("names what a take gets wrong of the line the direction writes", () => {
    expect(
      takeMishearing(
        { lines: [{ text: "Now it is your turn.", number: 2 }], owed: ["Now it's your turn."] },
        heard,
        englishHearing,
      ),
    ).toBe('line 2: drops "it"');
  });

  it("passes a respelled line the take says as its prompt spells it", () => {
    expect(
      takeMishearing(
        { lines: [{ text: "Now it is your turn.", number: 2 }], owed: ["Now is your turn."] },
        heard,
        englishHearing,
      ),
    ).toBeNull();
  });
});

describe("linesSaidAt", () => {
  const address = "animatic:shot.01.yes";
  const definitions = {
    animatic: {
      stage: "animatic",
      prompts: [{ address, value: "Yes", spoken: true }],
      respellings: [],
    },
  } as unknown as StageDefinitions;
  const direction = {
    sequence: {
      shots: [
        {
          id: "01",
          script: [
            { character: "a", text: "Yes" },
            { character: "b", text: "No" },
            { character: "a", text: "Yes" },
          ],
        },
      ],
    },
  } as unknown as Direction;

  it("owes a line the script repeats as often as the take says it", () => {
    expect(linesSaidAt(definitions, direction, address).lines).toEqual([
      { text: "Yes", number: 1 },
    ]);
  });
});

describe("linesSaidAt over lines one inside another", () => {
  const address = "animatic:shot.01.greet";
  const definitions = (value: string) =>
    ({
      animatic: { stage: "animatic", prompts: [{ address, value, spoken: true }], respellings: [] },
    }) as unknown as StageDefinitions;
  const direction = {
    sequence: {
      shots: [
        {
          id: "01",
          script: [
            { character: "a", text: "Hello!" },
            { character: "b", text: "Hello! How are you?" },
          ],
        },
      ],
    },
  } as unknown as Direction;

  it("owes a short line said apart from the longer one holding it", () => {
    expect(
      linesSaidAt(definitions("Hello! Hello! How are you?"), direction, address).lines,
    ).toEqual([
      { text: "Hello!", number: 1 },
      { text: "Hello! How are you?", number: 2 },
    ]);
  });

  it("does not owe a short line said only inside the longer one", () => {
    expect(linesSaidAt(definitions("Hello! How are you?"), direction, address).lines).toEqual([
      { text: "Hello! How are you?", number: 2 },
    ]);
  });
});
