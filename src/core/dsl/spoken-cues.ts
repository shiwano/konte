import type { PromptOccurrence } from "../types/stage-build.js";

// A fresh RegExp per call: a declared `/g` pattern keeps `lastIndex` between matches, and one
// adapter's meta is shared by every asset built from it. Only whitespace the cut leaves doubled is
// collapsed, so a script with no spaces between words (Japanese) gains none.
export function cutSpokenCues(pattern: RegExp | undefined, text: string): string {
  if (!pattern) return text;
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  return text
    .replace(new RegExp(pattern.source, flags), "")
    .replace(/[^\S\n]{2,}/g, " ")
    .trim();
}

export function spokenWordsIn(occurrence: PromptOccurrence): readonly string[] {
  if (!occurrence.spokenWithin) return occurrence.spoken ? [occurrence.value] : [];
  return occurrence.spokenWithin.filter((words) => words !== "");
}
