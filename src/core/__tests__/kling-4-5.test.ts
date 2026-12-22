import { describe, expect, it } from "vitest";
import { falKling45 } from "../dsl/adapters/fal/kling-4-5.js";
import { checkPrompts } from "../prompt-check.js";
import type { MediaAsset } from "../types/media.js";

const frame = { src: "frame.png" } as MediaAsset<"image">;
const { spokenTextPattern, promptExemptions } = falKling45.meta;

const linesIn = (prompt: string): string[] =>
  [...prompt.matchAll(new RegExp(spokenTextPattern!.source, "gi"))].map((m) => m[1]!);

describe("falKling45", () => {
  it("reads a quote a speaking verb leads as a line, and lettering as none", () => {
    expect(
      linesIn(
        'The sign reads "OPEN". The potter says in Japanese, "できたよ。" The boy asks, “Don\'t go?”',
      ),
    ).toEqual(["できたよ。", "Don't go?"]);
  });

  it("lets a scripted line and `No music` through the prompt check, and no other negation", () => {
    const said = `The boy says, "Don't go."`;
    const phrases = (value: string): string[] =>
      checkPrompts([
        {
          address: "video:shot.01.motion",
          input: "prompt",
          media: "video",
          value,
          spokenWithin: ["Don't go."],
          spokenMarks: [said],
          exemptions: promptExemptions!,
          script: ["Don't go."],
        },
      ]).map((f) => f.phrase);

    expect(phrases(`${said} Sound: rain. No music.`)).toEqual([]);
    expect(phrases(`No watermark. ${said}`)).toEqual(["No watermark"]);
  });

  it("refuses a call with no pinned frame, or a length the model does not take", () => {
    const build = (duration?: number, startImage?: MediaAsset<"image">) => () =>
      falKling45.createDefinition({
        prompt: "a walk",
        ...(startImage ? { startImage } : {}),
        ...(duration === undefined ? {} : { duration }),
      });

    expect(build()).toThrowError(/None of "startImage", "endImage" is set/);
    for (const duration of [2, 3.5, 46]) {
      expect(build(duration, frame)).toThrowError(/whole seconds from 3 to 45/);
    }
    expect(build(45, frame)).not.toThrow();
  });
});
