import { describe, expect, it } from "vitest";
import { directionAcceptanceView } from "../direction-acceptance.js";
import { directionPartHashes } from "../direction-hash.js";
import { feedbackStaleness } from "../feedback/index.js";
import { carryLensEraHashes, lensEraSubjectHashes } from "../lens-era-acceptance.js";
import type { AsideShot, Direction, GraphicShot, NarrativeShot } from "../dsl/direction.js";
import type { DirectionAcceptance } from "../types/index.js";

const shot = (id: string, action: string): NarrativeShot => ({
  id,
  action,
  setup: "deckWide",
  duration: 2,
  lineup: ["mia"],
});
const opening = (): (NarrativeShot | AsideShot)[] => [
  shot("01", "Mia ties a knot."),
  { id: "op", kind: "aside", label: "OP", duration: 3 },
  shot("02", "The hat flies off."),
];
const map: GraphicShot = { id: "03", kind: "graphic", action: "A map unrolls.", duration: 2 };

function direction(sequence: Direction["sequence"]): Direction {
  return {
    characters: { mia: { name: "Mia", promptDepiction: "girl", description: "d" } },
    locations: {
      deck: {
        name: "Deck",
        description: "d",
        landmarks: { mast: { name: "mast", promptDepiction: "mast", description: "m" } },
        views: { front: { holds: ["mast"] } },
      },
    },
    setups: {
      deckWide: {
        name: "Wide",
        description: "w",
        location: "deck",
        framing: "wide",
        holds: ["mast"],
        view: "front",
      },
    },
    sequence,
  } as unknown as Direction;
}

const flat = () => direction({ pleasure: "funny", shots: opening() });
const nested = () =>
  direction({
    pleasure: "emotional",
    sequences: [
      { id: "theft", synopsis: "The hat goes.", pleasure: "scary", shots: opening() },
      { id: "chase", synopsis: "She runs.", pleasure: "funny", shots: [map] },
    ],
  });

// Recorded by konte 0.5.3 off the same directions with their lenses and roles.
const FLAT = {
  "direction:sequence": "9cbbfb0c52ca",
  "direction:sequence.shots.01": "635a6b6d0eb5",
  "direction:sequence.shots.op": "dd723ae11151",
  "direction:sequence.shots.02": "9a3ed2db6a30",
};
const NESTED = {
  "direction:sequence": "b4c064e8e72c",
  "direction:sequence.sequences.theft": "7e8e26696ba7",
  "direction:sequence.sequences.theft.shots.01": "635a6b6d0eb5",
  "direction:sequence.sequences.theft.shots.op": "dd723ae11151",
  "direction:sequence.sequences.theft.shots.02": "9a3ed2db6a30",
  "direction:sequence.sequences.chase": "1cbcdc7b462e",
  "direction:sequence.sequences.chase.shots.03": "bb48c1f124b7",
};

const recorded = (hashes: Record<string, string>): DirectionAcceptance => ({
  parts: Object.fromEntries(
    Object.entries(hashes).map(([address, partHash]) => [address, { partHash, acceptedAt: "t" }]),
  ),
  whole: null,
});

const statuses = (d: Direction, hashes: Record<string, string>) => {
  const { parts } = directionAcceptanceView(d, recorded(hashes));
  return Object.keys(hashes).map((address) => [address, parts.get(address)]);
};
const all = (hashes: Record<string, string>, status: string) =>
  Object.keys(hashes).map((address) => [address, status]);

describe("a sign-off recorded while the direction had lenses and roles", () => {
  // SUNSET(0.7.0): accepts hashed with lens and role
  it("stands on a flat direction whose lens and roles alone went", () => {
    expect(statuses(flat(), FLAT)).toEqual(all(FLAT, "accepted"));
  });

  it("stands on a sequenced direction whose lenses and roles alone went", () => {
    expect(statuses(nested(), NESTED)).toEqual(all(NESTED, "accepted"));
  });

  it("goes stale on a part that moved besides", () => {
    const edited = flat();
    (edited.sequence.shots![0] as NarrativeShot).action = "Mia sleeps.";
    expect(Object.fromEntries(statuses(edited, FLAT))).toMatchObject({
      "direction:sequence.shots.01": "stale",
      "direction:sequence.shots.02": "accepted",
    });
  });
});

describe("a comment and a review baseline recorded while the direction had lenses and roles", () => {
  // SUNSET(0.7.0): comments and baselines hashed with lens and role
  const verdict = (d: Direction, address: string, subjectHash: string) =>
    feedbackStaleness(
      { id: "f", text: "t", createdAt: "2026-01-01T00:00:00.000Z", subjectHash } as never,
      address,
      { assets: {} } as never,
      { subjectHashes: directionPartHashes(d), lensEraHashes: lensEraSubjectHashes(d) },
    );

  it("keeps a comment on a shot or an act that did not move", () => {
    for (const [address, hash] of Object.entries(NESTED)) {
      if (address === "direction:sequence") continue;
      expect([address, verdict(nested(), address, hash)]).toEqual([address, "fresh"]);
    }
  });

  it("ages a comment out on a shot that moved", () => {
    const edited = flat();
    (edited.sequence.shots![0] as NarrativeShot).action = "Mia sleeps.";
    const address = "direction:sequence.shots.01";
    expect(verdict(edited, address, FLAT[address])).toBe("stale");
  });

  it("carries a baseline to the live hashes", () => {
    const live = directionPartHashes(nested());
    expect(Object.entries(carryLensEraHashes(nested(), NESTED))).toEqual(
      Object.keys(NESTED).map((address) => [address, live.get(address)]),
    );
  });
});
