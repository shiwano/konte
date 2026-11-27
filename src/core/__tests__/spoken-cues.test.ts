import { describe, expect, it } from "vitest";
import { cutSpokenCues } from "../dsl/spoken-cues.js";

const CUES = /\[[^\]\n]*\]|<\/?[A-Za-z][^<>\n]*>/g;

describe("cutSpokenCues", () => {
  it("leaves the text whole with no pattern", () => {
    expect(cutSpokenCues(undefined, "Well [sighs] fine.")).toBe("Well [sighs] fine.");
  });

  it("closes the gap a cue between two words leaves", () => {
    expect(cutSpokenCues(CUES, "Well [sighs] fine. [laughs]")).toBe("Well fine.");
  });

  it("adds no space to a script written without any", () => {
    expect(cutSpokenCues(CUES, "え、[ため息]そうなの。")).toBe("え、そうなの。");
  });

  it("keeps the words a scoped cue wraps", () => {
    expect(cutSpokenCues(CUES, "Promise me <whisper>you won't tell her</whisper>.")).toBe(
      "Promise me you won't tell her.",
    );
  });

  it("cuts every occurrence of a pattern declared without the g flag", () => {
    expect(cutSpokenCues(/\[[^\]]*\]/, "[a] one [b] two")).toBe("one two");
  });
});
