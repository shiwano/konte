import { describe, expect, it } from "vitest";
import { snapDownbeats } from "../beat-this.js";

describe("snapDownbeats", () => {
  it("moves each bar head onto its nearest beat and drops duplicates", () => {
    expect(snapDownbeats([0.5, 1, 1.5, 2, 2.5], [0.98, 1.04, 2.46])).toEqual([1, 2.5]);
  });

  it("takes the earlier beat on a tie", () => {
    expect(snapDownbeats([1, 2], [1.5])).toEqual([1]);
  });

  it("leaves bar heads as heard when no beat is", () => {
    expect(snapDownbeats([], [2, 1, 2])).toEqual([1, 2]);
  });
});
