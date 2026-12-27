import { describe, expect, it } from "vitest";
import { checkDirection } from "../direction.js";
import { validateDirectionStructure } from "../direction-structure.js";
import { directionPartHashes } from "../direction-hash.js";
import { directionPartContents } from "../direction-parts.js";
import type { AsideShot, Direction, NarrativeShot, Setup } from "../dsl/direction.js";

// Four shots with a title card between the first and second shots: the shape every case
// below varies. The arc must read as if the card were not there, and the coverage must not.
// Every shot is on one setup, so each boundary inside the run has to say what it is; the opening
// shot has no boundary before it, and a jump is legal at any of them (the card's included).
const shot = (id: string, duration = 3): NarrativeShot => ({
  id,
  action: `shot ${id}`,
  setup: "front",
  duration,
  lineup: [],
  ...(id === "01" ? {} : { join: "jump-forward" as const }),
});

const aside = (id: string, label: string, duration: number): AsideShot => ({
  kind: "aside",
  id,
  label,
  duration,
});

const setups: Record<string, Setup> = {
  front: {
    name: "the front",
    description: "head on",
    location: "here",
    framing: "medium",
    view: "front",
    holds: ["hereMark"],
  },
};

function direction(shots: Array<NarrativeShot | AsideShot>): Direction {
  return {
    brief: { logline: "a cat wakes" },
    characters: {},
    locations: {
      here: {
        name: "the place",
        description: "a plain place",
        landmarks: {
          hereMark: {
            name: "the mark",
            promptDepiction: "mark",
            description: "a mark only this place has",
          },
        },
        views: { front: { holds: ["hereMark"] } },
      },
    },
    setups,
    policy: {
      format: { fps: 24, size: { megapixels: 0.52224, delivery: { width: 960, height: 544 } } },
      lang: "en",
    },
    sequence: { pleasure: "cute", shots },
  };
}

const narrative = [shot("01", 4), shot("02", 3), shot("03", 2), shot("04", 5)];
const withCard = [narrative[0]!, aside("card", "title card", 60), ...narrative.slice(1)];

describe("an aside shot", () => {
  it("raises no arc finding of its own", () => {
    const { active } = checkDirection(direction(withCard));
    expect(active.map((f) => f.code)).not.toContain("empty-synopsis");
  });

  it("is rejected with an empty label", () => {
    const codes = validateDirectionStructure(
      direction([narrative[0]!, aside("card", "  ", 5), ...narrative.slice(1)]),
    ).map((e) => e.code);
    expect(codes).toContain("aside-empty-label");
  });

  it("has its telop checked like any other shot's", () => {
    const codes = validateDirectionStructure(
      direction([
        narrative[0]!,
        { ...aside("card", "title card", 5), telop: ["  "] },
        ...narrative.slice(1),
      ]),
    ).map((e) => e.code);
    expect(codes).toContain("telop-empty-text");
  });

  it("shares the id namespace with the shots", () => {
    const codes = validateDirectionStructure(
      direction([narrative[0]!, aside("01", "title card", 5), ...narrative.slice(1)]),
    ).map((e) => e.code);
    expect(codes).toContain("duplicate-id");
  });

  it("owes a review part of its own", () => {
    const hashes = directionPartHashes(direction(withCard));
    expect(hashes.has("direction:sequence.shots.card")).toBe(true);
    const contents = directionPartContents(direction(withCard));
    expect(contents.get("direction:sequence.shots.card")).toMatchObject({
      kind: "aside",
      label: "title card",
      duration: 60,
    });
  });

  it("re-blocks the shot and the arc's own part when a boundary is rewritten", () => {
    // `join` rides in the SHAPE, so it moves the root `sequence` hash as well as the shot's own.
    const before = directionPartHashes(direction(withCard));
    const after = directionPartHashes(
      direction(
        withCard.map((s) =>
          s.id === "03" ? { ...(s as NarrativeShot), join: "jump-back" as const } : s,
        ),
      ),
    );
    expect(after.get("direction:sequence.shots.03")).not.toBe(
      before.get("direction:sequence.shots.03"),
    );
    expect(after.get("direction:sequence")).not.toBe(before.get("direction:sequence"));
    expect(after.get("direction:sequence.shots.04")).toBe(
      before.get("direction:sequence.shots.04"),
    );
  });

  it("ages out when its label is rewritten", () => {
    const before = directionPartHashes(direction(withCard));
    const after = directionPartHashes(
      direction([narrative[0]!, aside("card", "end card", 60), ...narrative.slice(1)]),
    );
    expect(after.get("direction:sequence.shots.card")).not.toBe(
      before.get("direction:sequence.shots.card"),
    );
    // …and nothing else moves with it.
    expect(after.get("direction:sequence.shots.01")).toBe(
      before.get("direction:sequence.shots.01"),
    );
  });
});
