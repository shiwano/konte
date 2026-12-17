import { describe, expect, it } from "vitest";
import {
  checkDirection,
  directionShotWaivers,
  frameReturns,
  offscreenSides,
} from "../direction.js";
import { setupView } from "../direction-frames.js";
import { validateDirectionStructure } from "../direction-structure.js";
import type { StagingStageState } from "../direction.js";
import type { PinWindow } from "../direction-check.js";
import { defineDirection } from "../dsl/direction.js";
import type { Direction, DirectionNode, NarrativeShot, Setup } from "../dsl/direction.js";
import { directionDefaults } from "./helpers/direction.js";

// A ferry deck the way the amedama board is cut: three children along the port gunwale, the mother a
// step to their left, and two frames taken of them — one from inside the boat, one from the stern.
const deck: Setup = {
  name: "the children, close",
  description: "in the boat, across at the port bench",
  location: "ferryDeck",
  framing: "medium",
  view: "front",
  holds: ["bench"],
};
const stern: Setup = {
  name: "the deck from the stern",
  description: "from the stern seat, the whole bench",
  location: "ferryDeck",
  framing: "wide",
  view: "front",
  holds: ["bench", "mast"],
};
const shore: Setup = {
  name: "the landing",
  description: "on the jetty, looking back at the boat",
  location: "landing",
  framing: "wide",
  view: "front",
  holds: ["jetty"],
};

function direction(opts: {
  shots: NarrativeShot[];
  setups?: Record<string, Setup>;
  characters?: Record<string, { name: string; promptDepiction: string; description: string }>;
  waivers?: Record<string, string>;
}): Direction {
  const node: DirectionNode = {
    lens: "mini-drama",
    pleasure: "cute",
    shots: opts.shots,
  };
  return {
    ...(opts.waivers ? { waivers: opts.waivers } : {}),
    characters: opts.characters ?? {
      mother: { name: "the mother", promptDepiction: "mother", description: "the mother" },
      ane: { name: "the sister", promptDepiction: "elder sister", description: "the elder sister" },
      imouto: {
        name: "the little one",
        promptDepiction: "little sister",
        description: "the younger sister",
      },
    },
    props: {
      ame: { name: "the sweet", promptDepiction: "sweet", description: "a paper-wrapped sweet" },
    },
    locations: {
      ferryDeck: {
        name: "the ferry deck",
        description: "a flat-bottomed ferry",
        landmarks: {
          bench: {
            name: "the port bench",
            promptDepiction: "bench",
            description: "the long bench down the port side",
          },
          mast: {
            name: "the mast",
            promptDepiction: "mast",
            description: "the stubby mast amidships",
          },
        },
        views: { front: { holds: ["bench", "mast"] }, back: { holds: ["mast"] } },
      },
      landing: {
        name: "the landing",
        description: "a wooden jetty",
        landmarks: {
          jetty: {
            name: "the jetty",
            promptDepiction: "jetty",
            description: "the wooden jetty the boat ties to",
          },
        },
        views: { front: { holds: ["jetty"] } },
      },
    },
    setups: opts.setups ?? { deck, stern, shore },
    sequence: node,
  } as unknown as Direction;
}

// The board half of the staging class with nothing in it — each case fills in the one reading it
// exercises, and the readings it does not name stay silent rather than absent (an absent one would
// leave the whole class unevaluated).
const noStage: StagingStageState = {
  panelSlots: [],
  panelReach: [],
  plateRecrops: [],
  panelPrompts: [],
  plateTexts: {},
  shownReferences: {},
  videoPins: [],
  shotPanels: [],
};

const shot = (id: string, setup: string, extra: Partial<NarrativeShot> = {}): NarrativeShot =>
  ({
    id,
    role: "ordinary",
    action: "a shot",
    setup,
    duration: 3,
    lineup: [],
    props: [],
    ...extra,
  }) as NarrativeShot;

const codes = (dir: Direction, code: string) =>
  checkDirection(dir).active.filter((f) => f.code === code);

describe("the accumulated order", () => {
  it("passes a later shot that agrees with what an earlier one declared", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["mother", "ane", "imouto"] }),
        shot("02", "stern", { lineup: ["ane", "imouto"] }),
      ],
    });
    expect(codes(dir, "lineup-flipped")).toEqual([]);
  });

  it("reads a cutin beside its shot's opening, not the lineupTo it leaves", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", {
          lineup: ["ane", "imouto"],
          lineupTo: ["imouto", "ane"],
          cutin: { setup: "stern", lineup: ["ane", "imouto"] },
        } as Partial<NarrativeShot>),
      ],
    });
    expect(codes(dir, "lineup-flipped")).toEqual([]);
  });

  it("flags a cutin that opens the other way round from its own shot", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", {
          lineup: ["ane", "imouto"],
          cutin: { setup: "stern", lineup: ["imouto", "ane"] },
        } as Partial<NarrativeShot>),
      ],
    });
    expect(codes(dir, "lineup-flipped").map((f) => f.subject)).toEqual(["01.cutin"]);
  });

  it("reads both lanes' exits together before calling the order inconsistent", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", {
          lineup: ["ane", "imouto"],
          lineupTo: ["imouto", "ane"],
          cutin: {
            setup: "stern",
            lineup: ["ane", "mother", "imouto"],
            lineupTo: ["imouto", "mother", "ane"],
          },
        } as Partial<NarrativeShot>),
      ],
    });
    expect(codes(dir, "lineup-inconsistent")).toEqual([]);
    expect(codes(dir, "lineup-flipped")).toEqual([]);
  });

  it("flags a later shot that reverses a pair, naming the shot that said otherwise", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["mother", "ane", "imouto"] }),
        shot("02", "stern", { lineup: ["imouto", "ane"] }),
      ],
    });
    const found = codes(dir, "lineup-flipped");
    expect(found).toHaveLength(1);
    expect(found[0]!.subject).toBe("02");
    expect(found[0]!.message).toContain("shot 01");
  });

  it("reads a frame back on the line's side against the order before the crossing", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane", "imouto"] }),
        shot("02", "stern", { lineup: ["imouto", "ane"] }),
        shot("03", "deck", { lineup: ["ane", "imouto"] }),
        shot("04", "stern", { lineup: ["imouto", "ane"] }),
      ],
    });
    expect(codes(dir, "lineup-flipped").map((f) => [f.subject, f.message])).toEqual([
      ["02", expect.stringContaining("shot 01")],
      ["04", expect.stringContaining("shot 03")],
    ]);
  });

  it("flags every frame across the line, the far camera's second frame too", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane", "imouto"] }),
        shot("02", "stern", { lineup: ["imouto", "ane"] }),
        shot("03", "stern", { lineup: ["imouto", "ane"] }),
      ],
    });
    expect(codes(dir, "lineup-flipped").map((f) => f.subject)).toEqual(["02", "03"]);
  });

  it("takes none of the order a frame from across the line adds", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane", "imouto"] }),
        shot("02", "stern", { lineup: ["imouto", "mother", "ane"] }),
        shot("03", "deck", { lineup: ["ane", "imouto"] }),
      ],
    });
    const found = checkDirection(dir).active.filter((f) => f.code.startsWith("lineup-"));
    expect(found.map((f) => [f.code, f.subject])).toEqual([["lineup-flipped", "02"]]);
  });

  it("reads a long take run on from a frame across the line as the same camera", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane", "imouto"] }),
        shot("02", "stern", { lineup: ["imouto", "ane"] }),
        shot("03", "stern", { lineup: ["imouto", "ane"], join: "continuous" }),
        shot("04", "deck", { lineup: ["ane", "imouto"] }),
      ],
    });
    const found = checkDirection(dir).active.filter((f) => f.code.startsWith("lineup-"));
    expect(found.map((f) => [f.code, f.subject])).toEqual([["lineup-flipped", "02"]]);
  });

  it("reports the pairs a waiver of the flip lets through, whichever shot said otherwise", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["mother", "ane", "imouto"] }),
        shot("02", "stern", { lineup: ["imouto", "ane", "mother"] }),
      ],
      waivers: { "lineup-flipped_02": "seen from behind" },
    });
    expect([...checkDirection(dir).waiverCoverage.covers]).toEqual([
      ["direction:waivers.lineup-flipped_02", ["imouto<ane", "imouto<mother", "ane<mother"]],
    ]);
  });

  it("takes a declared `lineupTo` as the change, so the shots after it read against the new order", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane", "imouto"], lineupTo: ["imouto", "ane"] }),
        shot("02", "stern", { lineup: ["imouto", "ane"] }),
      ],
    });
    expect(codes(dir, "lineup-flipped")).toEqual([]);
  });

  it("flushes every place on a story-time jump", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane", "imouto"] }),
        shot("02", "deck", { lineup: ["imouto", "ane"], join: "jump-forward" }),
      ],
    });
    expect(codes(dir, "lineup-flipped")).toEqual([]);
  });

  it("keeps each place's order to itself", () => {
    // The jetty says nothing about the deck: standing somewhere else is not a move.
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane", "imouto"] }),
        shot("02", "shore", { lineup: ["imouto", "ane"] }),
      ],
    });
    expect(codes(dir, "lineup-flipped")).toEqual([]);
  });

  it("still holds a place's order across a cutaway to another place", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane", "imouto"] }),
        shot("02", "shore", { lineup: ["mother"] }),
        shot("03", "deck", { lineup: ["imouto", "ane"] }),
      ],
    });
    expect(codes(dir, "lineup-flipped")).toHaveLength(1);
  });

  it("reads a frame the camera moved to as the same place", () => {
    // Two setups in one location share one accumulation — which is what makes crossing the line
    // between them visible at all.
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane", "imouto"] }),
        shot("02", "stern", { lineup: ["imouto", "ane"] }),
      ],
    });
    expect(codes(dir, "lineup-flipped")).toHaveLength(1);
  });

  it("says nothing about a one-subject frame that crossed the line", () => {
    // The amedama 24→25 case: a single figure re-framed from the other side leaves no pair to
    // settle, so the accumulation has nothing to contradict. Two or more is the whole limit.
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane", "imouto"] }),
        shot("02", "stern", { lineup: ["ane"] }),
        shot("03", "deck", { lineup: ["ane", "imouto"] }),
      ],
    });
    expect(checkDirection(dir).active.filter((f) => f.code.startsWith("lineup-"))).toEqual([]);
  });
});

describe("offscreenSides", () => {
  const sides = (shots: NarrativeShot[]) => offscreenSides(direction({ shots }));

  it("places a figure the frame does not hold on the side the place's order puts them", () => {
    const out = sides([
      shot("01", "stern", { lineup: ["mother", "ane", "imouto"] }),
      shot("02", "deck", { lineup: ["ane"] }),
    ]);
    expect(out.get("02/main")).toEqual([
      { id: "mother", side: "left" },
      { id: "imouto", side: "right" },
    ]);
  });

  it("holds the order across a cutaway that does not hold them", () => {
    const out = sides([
      shot("01", "stern", { lineup: ["mother", "ane"] }),
      shot("02", "shore", { lineup: [] }),
      shot("03", "deck", { lineup: ["ane"] }),
    ]);
    expect(out.get("03/main")).toEqual([{ id: "mother", side: "left" }]);
  });

  it("leaves out a figure between two the frame holds, and every figure of a flipped frame", () => {
    const out = sides([
      shot("01", "stern", { lineup: ["mother", "ane", "imouto"] }),
      shot("02", "deck", { lineup: ["mother", "imouto"] }),
      shot("03", "deck", { lineup: ["imouto", "mother"] }),
    ]);
    expect(out.has("02/main")).toBe(false);
    expect(out.has("03/main")).toBe(false);
  });

  it("leaves out a figure last seen in another place", () => {
    const out = sides([
      shot("01", "stern", { lineup: ["mother", "ane"] }),
      shot("02", "shore", { lineup: ["mother"] }),
      shot("03", "deck", { lineup: ["ane"] }),
    ]);
    expect(out.has("03/main")).toBe(false);
  });

  it("opens a cutin beside the main frame's opening, not its lineupTo", () => {
    const out = sides([
      shot("01", "stern", { lineup: ["mother", "ane"] }),
      shot("02", "stern", {
        lineup: ["mother", "ane"],
        lineupTo: ["ane", "mother"],
        cutin: { setup: "deck", lineup: ["mother"] },
      } as Partial<NarrativeShot>),
    ]);
    expect(out.get("02/cutin")).toEqual([{ id: "ane", side: "right" }]);
  });

  it("forgets a figure who walked out of frame, and every place on a story-time jump", () => {
    const walked = sides([
      shot("01", "stern", { lineup: ["mother", "ane"], lineupTo: ["ane"] }),
      shot("02", "deck", { lineup: ["ane"] }),
    ]);
    expect(walked.has("02/main")).toBe(false);
    const jumped = sides([
      shot("01", "stern", { lineup: ["mother", "ane"] }),
      shot("02", "deck", { lineup: ["ane"], join: "jump-forward" }),
    ]);
    expect(jumped.has("02/main")).toBe(false);
  });
});

describe("lineup-vacuous", () => {
  it("flags a `lineupTo` identical to the `lineup`", () => {
    const dir = direction({
      shots: [shot("01", "deck", { lineup: ["ane", "imouto"], lineupTo: ["ane", "imouto"] })],
    });
    expect(codes(dir, "lineup-vacuous")[0]?.subject).toBe("01");
  });

  it("passes an exit, which changes the members rather than the order", () => {
    const dir = direction({
      shots: [shot("01", "deck", { lineup: ["ane", "imouto"], lineupTo: ["ane"] })],
    });
    expect(codes(dir, "lineup-vacuous")).toEqual([]);
  });
});

describe("a `lineupTo` states the whole exit frame", () => {
  it("drops whoever walked out of frame, so their place stops being known", () => {
    // ane is in the opening frame and not the closing one, so she left it.
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["mother", "ane", "imouto"], lineupTo: ["imouto", "mother"] }),
        shot("02", "stern", { lineup: ["ane", "mother"] }),
      ],
    });
    expect(codes(dir, "lineup-flipped")).toEqual([]);
    expect(codes(dir, "lineup-inconsistent")).toEqual([]);
  });

  it("still holds whoever the exit frame does name", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["mother", "ane", "imouto"], lineupTo: ["imouto", "mother"] }),
        shot("02", "stern", { lineup: ["mother", "imouto"] }),
      ],
    });
    expect(codes(dir, "lineup-flipped")).toHaveLength(1);
  });
});

describe("lineup-inconsistent", () => {
  it("flags a seating no single shot gets wrong but the three together cannot hold", () => {
    // Each pair reads fine on its own, and no two of them were ever framed together before, so
    // nothing is flipped — yet a < b, b < c and c < a cannot be laid on one line.
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["mother", "ane"] }),
        shot("02", "stern", { lineup: ["ane", "imouto"] }),
        shot("03", "deck", { lineup: ["imouto", "mother"] }),
      ],
    });
    const found = codes(dir, "lineup-inconsistent");
    expect(found).toHaveLength(1);
    expect(found[0]!.subject).toBe("03");
    expect(codes(dir, "lineup-flipped")).toEqual([]);
  });

  it("reports the ring once and keeps reading the shots after it", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["mother", "ane"] }),
        shot("02", "stern", { lineup: ["ane", "imouto"] }),
        shot("03", "deck", { lineup: ["imouto", "mother"] }),
        shot("04", "stern", { lineup: ["imouto", "mother"] }),
      ],
    });
    expect(codes(dir, "lineup-inconsistent")).toHaveLength(1);
  });
});

describe("lineup-gap", () => {
  it("flags a frame that spans someone it does not hold", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane", "mother", "imouto"] }),
        shot("02", "stern", { lineup: ["ane", "imouto"] }),
      ],
    });
    const found = codes(dir, "lineup-gap");
    expect(found).toHaveLength(1);
    expect(found[0]!.subject).toBe("02");
    expect(found[0]!.message).toContain("mother");
  });

  it("says nothing once the frame holds them", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane", "mother", "imouto"] }),
        shot("02", "stern", { lineup: ["ane", "mother", "imouto"] }),
      ],
    });
    expect(codes(dir, "lineup-gap")).toEqual([]);
  });

  it("says nothing about someone standing outside the span", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["mother", "ane", "imouto"] }),
        shot("02", "stern", { lineup: ["ane", "imouto"] }),
      ],
    });
    expect(codes(dir, "lineup-gap")).toEqual([]);
  });

  it("says nothing once a `lineupTo` has walked them out of frame", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", {
          lineup: ["ane", "mother", "imouto"],
          lineupTo: ["ane", "imouto"],
        }),
        shot("02", "stern", { lineup: ["ane", "imouto"] }),
      ],
    });
    expect(codes(dir, "lineup-gap")).toEqual([]);
  });

  it("reads the span end to end, not neighbour by neighbour", () => {
    // mother's place beside boatman was never declared, so a neighbour-by-neighbour read would
    // miss her; the frame still runs from ane to imouto and she is inside it.
    const dir = direction({
      characters: {
        mother: { name: "the mother", description: "the mother", promptDepiction: "mother" },
        ane: { name: "the sister", description: "the elder sister", promptDepiction: "ane" },
        imouto: {
          name: "the little one",
          description: "the younger sister",
          promptDepiction: "imouto",
        },
        boatman: { name: "the boatman", description: "the boatman", promptDepiction: "boatman" },
      },
      shots: [
        shot("01", "deck", { lineup: ["ane", "mother", "imouto"] }),
        shot("02", "stern", { lineup: ["ane", "boatman", "imouto"] }),
      ],
    });
    expect(codes(dir, "lineup-gap")[0]?.message).toContain("mother");
  });

  it("says nothing where the order itself is already contradicted", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane", "mother", "imouto"] }),
        shot("02", "stern", { lineup: ["imouto", "ane"] }),
      ],
    });
    expect(codes(dir, "lineup-flipped")).toHaveLength(1);
    expect(codes(dir, "lineup-gap")).toEqual([]);
  });

  it("forgets the span across a story-time jump", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane", "mother", "imouto"] }),
        shot("02", "deck", { lineup: ["ane", "imouto"], join: "jump-forward" }),
      ],
    });
    expect(codes(dir, "lineup-gap")).toEqual([]);
  });
});

describe("panel-unposed", () => {
  const panel = (name: string, posed: boolean, generative = true) => ({
    shotId: "01",
    lane: "main" as const,
    panel: `animatic:shot.01.${name}`,
    refs: ["ane", "imouto", "ferryDeck"],
    generative,
    posed,
  });
  const found = (
    d: Direction,
    panels: StagingStageState["panelReach"],
    {
      accepted = [],
      refs = ["ane", "imouto", "ferryDeck"],
    }: { accepted?: string[]; refs?: string[] } = {},
  ) =>
    checkDirection(d, {
      stagingStage: { ...noStage, panelReach: panels },
      referenceAssetNames: refs,
      accepted: (a) => accepted.includes(a),
    }).active.filter((f) => f.code === "panel-unposed");
  const two = direction({ shots: [shot("01", "deck", { lineup: ["ane", "imouto"] })] });

  it("flags a generated keyframe holding people over no posed layout, once for the frame", () => {
    const [finding, ...rest] = found(two, [panel("first", false)]);
    expect(rest).toEqual([]);
    expect(finding!.subject).toBe("01");
    expect(finding!.message).toContain('"ane", "imouto"');
  });

  it("asks nothing of a posed one, one that generates nothing, or one accepted as drawn", () => {
    expect(found(two, [panel("first", true)])).toEqual([]);
    expect(found(two, [panel("first", false, false)])).toEqual([]);
    expect(found(two, [panel("first", false)], { accepted: ["animatic:shot.01.first"] })).toEqual(
      [],
    );
  });

  it("waits for the place to have a picture", () => {
    expect(found(two, [panel("first", false)], { refs: ["ane", "imouto"] })).toEqual([]);
  });

  it("asks nothing of an empty frame, and reads the last keyframe against the `lineupTo`", () => {
    const empty = direction({ shots: [shot("01", "deck", { lineup: [] })] });
    expect(found(empty, [panel("first", false)])).toEqual([]);
    const enters = direction({ shots: [shot("01", "deck", { lineup: [], lineupTo: ["ane"] })] });
    expect(found(enters, [panel("first", false), panel("last", true)])).toEqual([]);
    expect(found(enters, [panel("first", false), panel("last", false)])).toHaveLength(1);
  });

  it("asks nothing for a character no figure stands in for", () => {
    const bodies = (ids: string[]): Direction => ({
      ...two,
      characters: Object.fromEntries(
        Object.entries(two.characters!).map(([id, c]) => [
          id,
          ids.includes(id) ? { ...c, figure: false as const } : c,
        ]),
      ),
    });
    expect(found(bodies(["ane", "imouto"]), [panel("first", false)])).toEqual([]);
    const [finding] = found(bodies(["ane"]), [panel("first", false)]);
    expect(finding!.message).toContain('"imouto"');
    expect(finding!.message).not.toContain('"ane"');
  });

  it("is waived by the frame's key", () => {
    const waived = { ...two, waivers: { "panel-unposed_01": "a crowd" } } as Direction;
    expect(found(waived, [panel("first", false)])).toEqual([]);
  });
});

describe("character-unconsumed", () => {
  const dir = direction({ shots: [shot("01", "deck", { lineup: ["ane", "imouto"] })] });
  const refs = ["ane", "imouto", "ferryDeck"];
  const reach = (refsHeld: string[], generative = true): StagingStageState => ({
    ...noStage,
    panelSlots: [],
    plateRecrops: [],
    panelReach: [
      {
        shotId: "01",
        lane: "main",
        panel: "animatic:shot.01.first",
        refs: refsHeld,
        generative,
        posed: true,
      },
    ],
  });
  const found = (d: Direction, stagingStage: StagingStageState, accepted: readonly string[] = []) =>
    checkDirection(d, {
      stagingStage,
      referenceAssetNames: refs,
      accepted: (a) => accepted.includes(a),
    }).active.filter((f) => f.code === "character-unconsumed");

  it("flags a subject the frame holds that the keyframe is built from no reference to", () => {
    expect(found(dir, reach(["ferryDeck", "ane"])).map((f) => f.subject)).toEqual(["01.imouto"]);
  });

  it("says nothing once every subject's reference is in the chain", () => {
    expect(found(dir, reach(["ferryDeck", "ane", "imouto"]))).toEqual([]);
  });

  it("reads the chain, so a keyframe inherits what an earlier one stood on", () => {
    expect(found(dir, reach(["ane", "imouto"]))).toEqual([]);
  });

  it("asks nothing of a keyframe that generates nothing", () => {
    expect(found(dir, reach([], false))).toEqual([]);
  });

  it("says nothing of a keyframe that is signed off", () => {
    const stage = reach(["ferryDeck", "ane"]);
    expect(found(dir, stage, [stage.panelReach[0]!.panel])).toEqual([]);
  });

  it("waits on the reference existing", () => {
    const findings = checkDirection(dir, {
      stagingStage: reach(["ferryDeck"]),
      referenceAssetNames: ["ferryDeck"],
    }).active.filter((f) => f.code === "character-unconsumed");
    expect(findings).toEqual([]);
  });

  it("holds the last keyframe to the `lineupTo`", () => {
    const moved = direction({
      shots: [shot("01", "deck", { lineup: ["ane"], lineupTo: ["ane", "imouto"] })],
    });
    const findings = found(moved, {
      ...noStage,
      panelSlots: [],
      plateRecrops: [],
      panelReach: [
        {
          shotId: "01",
          lane: "main",
          panel: "animatic:shot.01.first",
          refs: ["ane"],
          generative: true,
          posed: true,
        },
        {
          shotId: "01",
          lane: "main",
          panel: "animatic:shot.01.last",
          refs: ["ane"],
          generative: true,
          posed: true,
        },
      ],
    });
    expect(findings.map((f) => f.subject)).toEqual(["01.imouto"]);
  });

  // The frame a `lineupTo` describes is the seam of the long take, which is the NEXT shot's opening
  // keyframe — read there against its `lineup`, which `join-lineup-mismatch` makes the same.
  it("reads no last keyframe of a shot the next shot runs on from", () => {
    const longTake = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane"], lineupTo: ["ane", "imouto"] }),
        shot("02", "deck", { lineup: ["ane", "imouto"], join: "continuous" }),
      ],
    });
    const panel = (shotId: string, name: string, refs: string[]) => ({
      shotId,
      lane: "main" as const,
      panel: `animatic:shot.${shotId}.${name}`,
      refs,
      generative: true,
      posed: true,
    });
    const stage = (opening: string[]): StagingStageState => ({
      ...noStage,
      panelReach: [
        panel("01", "first", ["ane"]),
        panel("01", "last", ["ane"]),
        panel("02", "first", opening),
      ],
    });
    expect(found(longTake, stage(["ane", "imouto"]))).toEqual([]);
    expect(found(longTake, stage(["ane"])).map((f) => f.subject)).toEqual(["02.imouto"]);
  });

  it("reports a subject once for a shot, however many keyframes miss it", () => {
    const moved = direction({
      shots: [shot("01", "deck", { lineup: ["ane"], lineupTo: ["ane"] })],
    });
    const findings = found(moved, {
      ...noStage,
      panelSlots: [],
      plateRecrops: [],
      panelReach: [
        {
          shotId: "01",
          lane: "main",
          panel: "animatic:shot.01.first",
          refs: [],
          generative: true,
          posed: true,
        },
        {
          shotId: "01",
          lane: "main",
          panel: "animatic:shot.01.last",
          refs: [],
          generative: true,
          posed: true,
        },
      ],
    });
    expect(findings.map((f) => f.subject)).toEqual(["01.ane"]);
  });

  it("asks nothing of an undeveloped shot", () => {
    expect(found(dir, noStage)).toEqual([]);
  });

  it("stays silent with no board to read", () => {
    expect(
      checkDirection(dir, { referenceAssetNames: refs }).active.filter(
        (f) => f.code === "character-unconsumed",
      ),
    ).toEqual([]);
  });
});

describe("slot-order-mismatch", () => {
  const dir = direction({
    shots: [shot("01", "deck", { lineup: ["ane", "imouto"] })],
  });

  it("flags a keyframe passing its references in an order the shot does not declare", () => {
    const found = checkDirection(dir, {
      stagingStage: {
        ...noStage,
        panelReach: [],
        plateRecrops: [],
        panelSlots: [
          {
            shotId: "01",
            lane: "main",
            panel: "animatic:shot.01.first",
            slots: ["ferryDeck", "imouto", "ane"],
          },
        ],
      },
    }).active.filter((f) => f.code === "slot-order-mismatch");
    expect(found).toHaveLength(1);
    expect(found[0]!.message).toContain("animatic:shot.01.first");
  });

  it("steps over the anchors the lineup has no opinion about", () => {
    const found = checkDirection(dir, {
      stagingStage: {
        ...noStage,
        panelReach: [],
        plateRecrops: [],
        panelSlots: [
          {
            shotId: "01",
            lane: "main",
            panel: "animatic:shot.01.first",
            slots: ["ane", "ferryDeck", "imouto"],
          },
        ],
      },
    }).active.filter((f) => f.code === "slot-order-mismatch");
    expect(found).toEqual([]);
  });

  it("holds the last keyframe to the `lineupTo`", () => {
    const moved = direction({
      shots: [shot("01", "deck", { lineup: ["ane", "imouto"], lineupTo: ["imouto", "ane"] })],
    });
    const found = checkDirection(moved, {
      stagingStage: {
        ...noStage,
        panelReach: [],
        plateRecrops: [],
        panelSlots: [
          { shotId: "01", lane: "main", panel: "animatic:shot.01.first", slots: ["ane", "imouto"] },
          { shotId: "01", lane: "main", panel: "animatic:shot.01.last", slots: ["ane", "imouto"] },
        ],
      },
    }).active.filter((f) => f.code === "slot-order-mismatch");
    expect(found).toHaveLength(1);
    expect(found[0]!.message).toContain("animatic:shot.01.last");
  });

  it("holds a lone keyframe to the `lineup` alone", () => {
    // One panel is the frame the shot OPENS on; where it ends is carried by that panel's `blocking`
    // into a picture no keyframe holds, so demanding both orders of one call would be nonsense.
    const moved = direction({
      shots: [shot("01", "deck", { lineup: ["ane", "imouto"], lineupTo: ["imouto", "ane"] })],
    });
    const found = checkDirection(moved, {
      stagingStage: {
        ...noStage,
        panelReach: [],
        plateRecrops: [],
        panelSlots: [
          { shotId: "01", lane: "main", panel: "animatic:shot.01.first", slots: ["ane", "imouto"] },
        ],
      },
    }).active.filter((f) => f.code === "slot-order-mismatch");
    expect(found).toEqual([]);
  });

  it("keeps two single-subject keyframes from inventing a slot order", () => {
    const found = checkDirection(dir, {
      stagingStage: {
        ...noStage,
        panelReach: [],
        plateRecrops: [],
        panelSlots: [
          { shotId: "01", lane: "main", panel: "animatic:shot.01.first", slots: ["imouto"] },
          { shotId: "01", lane: "main", panel: "animatic:shot.01.last", slots: ["ane"] },
        ],
      },
    }).active.filter((f) => f.code === "slot-order-mismatch");
    expect(found).toEqual([]);
  });

  it("is signed off once every mismatched keyframe is accepted as drawn", () => {
    const moved = direction({
      shots: [shot("01", "deck", { lineup: ["ane", "imouto"], lineupTo: ["imouto", "ane"] })],
    });
    const found = (...accepted: string[]) =>
      checkDirection(moved, {
        stagingStage: {
          ...noStage,
          panelSlots: [
            {
              shotId: "01",
              lane: "main",
              panel: "animatic:shot.01.first",
              slots: ["imouto", "ane"],
            },
            {
              shotId: "01",
              lane: "main",
              panel: "animatic:shot.01.last",
              slots: ["ane", "imouto"],
            },
          ],
        },
        accepted: (a) => accepted.includes(a),
      }).active.filter((f) => f.code === "slot-order-mismatch");
    expect(found("animatic:shot.01.first")[0]?.message).toMatch(
      / — awaiting accept: animatic:shot\.01\.last$/,
    );
    expect(found()[0]?.message).toContain("animatic:shot.01.first passes");
    expect(found()[0]?.message).toContain("; animatic:shot.01.last passes");
    expect(found("animatic:shot.01.first", "animatic:shot.01.last")).toEqual([]);
  });

  it("stays silent with no board to read", () => {
    expect(codes(dir, "slot-order-mismatch")).toEqual([]);
  });
});

// A computed list has no literal for the type layer to blame, so it passes through exactly as a
// computed id does — and the structural check is what receives it.
describe("a lineup the type layer cannot read", () => {
  const cast: string[] = ["ane", "chichi"];
  const built = defineDirection({
    ...directionDefaults,
    characters: {
      ane: { name: "the sister", description: "the elder sister", promptDepiction: "ane" },
    },
    sequence: {
      lens: "mini-drama",
      pleasure: "cute",
      shots: [
        { id: "01", role: "ordinary", action: "a shot", setup: "front", duration: 3, lineup: cast },
      ],
    },
  });

  it("is caught at runtime instead", () => {
    const errors = validateDirectionStructure(built as unknown as Direction);
    expect(errors.map((e) => e.code)).toContain("lineup-unknown-id");
    expect(errors.find((e) => e.code === "lineup-unknown-id")?.subject).toBe("01:chichi");
  });
});

describe("lineup structure errors", () => {
  const errorCodes = (dir: Direction) => validateDirectionStructure(dir).map((e) => e.code);

  it("rejects an id in neither roster", () => {
    const dir = direction({ shots: [shot("01", "deck", { lineup: ["ane", "chichi"] })] });
    expect(errorCodes(dir)).toContain("lineup-unknown-id");
  });

  it("rejects a prop — a lineup is one axis, and a prop is as often in front as beside", () => {
    const dir = direction({ shots: [shot("01", "deck", { lineup: ["ane", "ame"] })] });
    expect(errorCodes(dir)).toContain("lineup-unknown-id");
  });

  it("rejects one subject listed twice", () => {
    const dir = direction({ shots: [shot("01", "deck", { lineup: ["ane", "ane"] })] });
    expect(errorCodes(dir)).toContain("lineup-duplicate");
  });

  it("rejects a shot that says nothing about its frame at all", () => {
    const bare = { id: "01", role: "ordinary", action: "a shot", setup: "deck", duration: 3 };
    const dir = direction({ shots: [bare as unknown as NarrativeShot] });
    expect(errorCodes(dir)).toContain("lineup-missing");
  });

  it("takes an empty lineup as the frame that holds no one", () => {
    const dir = direction({ shots: [shot("01", "deck", { lineup: [] })] });
    expect(errorCodes(dir)).not.toContain("lineup-missing");
  });

  it("rejects a blank acting note", () => {
    const dir = direction({
      shots: [shot("01", "deck", { script: [{ character: "ane", text: "はい。", acting: "  " }] })],
    });
    expect(errorCodes(dir)).toContain("script-empty-text");
  });
});

describe("the staging class is waivable and gates a spend", () => {
  it("takes a waiver keyed by the finding", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane", "imouto"] }),
        shot("02", "stern", { lineup: ["imouto", "ane"] }),
      ],
      waivers: { "lineup-flipped_02": "the camera comes round on purpose here" },
    });
    expect(codes(dir, "lineup-flipped")).toEqual([]);
    expect(checkDirection(dir).waived.map((f) => f.code)).toContain("lineup-flipped");
  });
});

describe("plate-recropped", () => {
  const dir = direction({ shots: [shot("01", "deck", { lineup: [] })] });
  const recrop = { setupId: "deck", shotId: "01", lane: "main" as const };
  const state = (plateRecrops: StagingStageState["plateRecrops"]): StagingStageState => ({
    ...noStage,
    plateRecrops,
  });
  const found = (stagingStage: StagingStageState, d = dir, accepted: readonly string[] = []) =>
    checkDirection(d, { stagingStage, accepted: (a) => accepted.includes(a) }).active.filter(
      (f) => f.code === "plate-recropped",
    );

  it("flags a frame once, naming every keyframe that crops the plate", () => {
    const findings = found(
      state([
        { ...recrop, panel: "animatic:shot.01.first" },
        { ...recrop, panel: "animatic:shot.01.last" },
      ]),
    );
    expect(findings.map((f) => f.subject)).toEqual(["01"]);
    expect(findings[0]?.message).toContain("`animatic:shot.01.first`, `animatic:shot.01.last`");
    expect(findings[0]?.message).toContain('plate "deck"');
  });

  it("keys a cutin apart from its shot", () => {
    const findings = found(
      state([{ ...recrop, lane: "cutin", panel: "animatic:shot.01.cutin.first" }]),
    );
    expect(findings.map((f) => f.subject)).toEqual(["01.cutin"]);
  });

  it("is waived by the frame's key", () => {
    const waived = direction({
      shots: [shot("01", "deck", { lineup: [] })],
      waivers: { "plate-recropped_01": "the window holds everything the setup does" },
    });
    expect(found(state([{ ...recrop, panel: "animatic:shot.01.first" }]), waived)).toEqual([]);
  });

  it("is signed off once every keyframe that crops the plate is accepted as drawn", () => {
    const stage = state([
      { ...recrop, panel: "animatic:shot.01.first" },
      { ...recrop, panel: "animatic:shot.01.last" },
    ]);
    expect(found(stage, dir, ["animatic:shot.01.first"])).toHaveLength(1);
    expect(found(stage, dir, ["animatic:shot.01.first", "animatic:shot.01.last"])).toEqual([]);
  });

  it("stays silent with no board to read", () => {
    expect(checkDirection(dir).active.filter((f) => f.code === "plate-recropped")).toEqual([]);
  });
});

describe("panel-unlinked", () => {
  // One camera axis over the bench: the stern frame is the whole boat, the deck frame a window cut
  // out of it. `shore` is a second place and stands on its own axis.
  const axis: Record<string, Setup> = {
    stern: { ...stern, within: null },
    deck: { ...deck, within: "stern", view: undefined },
    shore: { ...shore, within: null },
  };
  // A second frame of the bench from its own camera position — same place and wider than `deck`, and
  // no window of anything.
  const offAxis: Record<string, Setup> = {
    ...axis,
    bow: { ...stern, name: "the deck from the bow", framing: "medium", within: null },
  };

  const board = (
    ...entries: { shotId: string; carries?: boolean; linked?: string[] }[]
  ): StagingStageState => ({
    ...noStage,
    shotPanels: entries.map(({ shotId, carries = true, linked = [] }) => ({
      shotId,
      lane: "main" as const,
      firstPanel: `animatic:shot.${shotId}.first`,
      lastPanel: `animatic:shot.${shotId}.last`,
      carries,
      linked,
    })),
  });

  const found = (
    dir: Direction,
    stagingStage: StagingStageState,
    accepted: readonly string[] = [],
  ) =>
    checkDirection(dir, { stagingStage, accepted: (a) => accepted.includes(a) }).active.filter(
      (f) => f.code === "panel-unlinked",
    );

  // The camera has not moved, only the focal length.
  const pushIn = () =>
    direction({ setups: axis, shots: [shot("01", "stern"), shot("02", "deck")] });

  it("passes a cut along one axis whose opening keyframe was handed the frame before it", () => {
    expect(
      found(pushIn(), board({ shotId: "01" }, { shotId: "02", linked: ["animatic:shot.01.last"] })),
    ).toEqual([]);
  });

  it("flags a cut along one axis whose opening keyframe takes no frame at all", () => {
    const findings = found(pushIn(), board({ shotId: "01" }, { shotId: "02" }));
    expect(findings.map((f) => f.subject)).toEqual(["01.02"]);
    expect(findings[0]?.message).toContain("takes no frame");
    expect(findings[0]?.message).toContain("animatic:shot.01.last");
  });

  it("flags one cut from some other frame, saying so", () => {
    const findings = found(
      pushIn(),
      board({ shotId: "01" }, { shotId: "02", linked: ["animatic:shot.07.last"] }),
    );
    expect(findings[0]?.message).toContain("cuts from another frame");
  });

  // A long take is no cut: its seam is the next shot's own opening keyframe, which the video lands
  // on (`join-unpinned`), so the board is asked nothing.
  it("says nothing of a long take", () => {
    const dir = direction({
      setups: axis,
      shots: [shot("01", "deck"), shot("02", "deck", { join: "continuous" })],
    });
    expect(found(dir, board({ shotId: "01" }, { shotId: "02" }))).toEqual([]);
  });

  it("says nothing of a cut between two frames on their own axes", () => {
    const dir = direction({ setups: offAxis, shots: [shot("01", "stern"), shot("02", "bow")] });
    expect(found(dir, board({ shotId: "01" }, { shotId: "02" }))).toEqual([]);
  });

  it("says nothing of a cut along one axis from one subject to another", () => {
    const dir = direction({
      setups: axis,
      shots: [shot("01", "stern", { lineup: ["ane"] }), shot("02", "deck", { lineup: ["imouto"] })],
    });
    expect(found(dir, board({ shotId: "01" }, { shotId: "02" }))).toEqual([]);
  });

  it("reads the frame before at its lineupTo", () => {
    const dir = direction({
      setups: axis,
      shots: [
        shot("01", "stern", { lineup: ["ane"], lineupTo: ["ane", "imouto"] }),
        shot("02", "deck", { lineup: ["imouto"] }),
      ],
    });
    expect(found(dir, board({ shotId: "01" }, { shotId: "02" })).map((f) => f.subject)).toEqual([
      "01.02",
    ]);
  });

  it("flags a cut along one axis where one frame declares no subject", () => {
    const dir = direction({
      setups: axis,
      shots: [shot("01", "stern", { lineup: ["ane"] }), shot("02", "deck")],
    });
    expect(found(dir, board({ shotId: "01" }, { shotId: "02" })).map((f) => f.subject)).toEqual([
      "01.02",
    ]);
  });

  it("says nothing across a story-time jump on one axis", () => {
    const dir = direction({
      setups: axis,
      shots: [shot("01", "stern"), shot("02", "deck", { join: "jump-forward" })],
    });
    expect(found(dir, board({ shotId: "01" }, { shotId: "02" }))).toEqual([]);
  });

  it("says nothing of a cut to another place", () => {
    const dir = direction({ setups: axis, shots: [shot("01", "deck"), shot("02", "shore")] });
    expect(found(dir, board({ shotId: "01" }, { shotId: "02" }))).toEqual([]);
  });

  // A model with no slot for the frame cannot carry it, so the finding would be uniformly waived.
  it("says nothing of a keyframe whose adapter carries no slot", () => {
    expect(found(pushIn(), board({ shotId: "01" }, { shotId: "02", carries: false }))).toEqual([]);
  });

  it("says nothing while the shot before it is still undeveloped", () => {
    expect(found(pushIn(), board({ shotId: "02" }))).toEqual([]);
  });

  it("says nothing of a seam whose opening keyframe is signed off", () => {
    expect(
      found(pushIn(), board({ shotId: "01" }, { shotId: "02" }), ["animatic:shot.02.first"]),
    ).toEqual([]);
  });

  it("is waived by the seam's key", () => {
    const waived = direction({
      setups: axis,
      shots: [shot("01", "stern"), shot("02", "deck")],
      waivers: { "panel-unlinked_01.02": "the cut re-opens the frame on purpose" },
    });
    const stagingStage = board({ shotId: "01" }, { shotId: "02" });
    expect(found(waived, stagingStage)).toEqual([]);
    expect(checkDirection(waived, { stagingStage }).waived.map((f) => f.code)).toContain(
      "panel-unlinked",
    );
  });

  it("stays silent with no board to read", () => {
    expect(checkDirection(pushIn()).active.filter((f) => f.code === "panel-unlinked")).toEqual([]);
  });
});

const aside = (id: string) =>
  ({ kind: "aside", id, label: "eyecatch", duration: 3 }) as unknown as NarrativeShot;

describe("an aside between two same-axis frames", () => {
  const axis: Record<string, Setup> = {
    stern: { ...stern, within: null },
    deck: { ...deck, within: "stern", view: undefined },
  };
  const across = direction({
    setups: axis,
    shots: [shot("01", "stern"), aside("ec"), shot("02", "deck")],
  });

  it("panel-unlinked stays silent across it", () => {
    const stagingStage = {
      ...noStage,
      shotPanels: ["01", "02"].map((shotId) => ({
        shotId,
        lane: "main" as const,
        firstPanel: `animatic:shot.${shotId}.first`,
        lastPanel: `animatic:shot.${shotId}.last`,
        carries: true,
        linked: [],
      })),
    };
    expect(
      checkDirection(across, { stagingStage }).active.filter((f) => f.code === "panel-unlinked"),
    ).toEqual([]);
  });
});

describe("return-unlinked", () => {
  const setups: Record<string, Setup> = {
    stern: { ...stern, within: null },
    deck: { ...deck, within: "stern", view: undefined },
    bow: { ...stern, name: "the deck from the bow", framing: "medium", within: null },
    shore: { ...shore, within: null },
  };
  const policy = { format: { fps: 24, size: { megapixels: 0.5 } } };
  const dir = (shots: NarrativeShot[], waivers?: Record<string, string>): Direction =>
    ({
      ...direction({ setups, shots, ...(waivers ? { waivers } : {}) }),
      policy,
    }) as unknown as Direction;
  const graphic = (id: string) =>
    ({
      kind: "graphic",
      id,
      role: "ordinary",
      action: "a card",
      duration: 2,
    }) as unknown as NarrativeShot;

  // The sister on the stern frame, a cutaway to the little one from the bow, and back.
  const cutaway = (between: NarrativeShot[] = [shot("02", "bow", { lineup: ["imouto"] })]) => [
    shot("01", "stern", { lineup: ["ane"] }),
    ...between,
    shot("09", "stern", { lineup: ["ane"] }),
  ];
  const returnsOf = (d: Direction) =>
    frameReturns(d).map(({ frame, from }) => `${from.shotId}-${frame.shotId}`);

  const board = (
    ...entries: { shotId: string; carries?: boolean; linked?: string[] }[]
  ): StagingStageState => ({
    ...noStage,
    shotPanels: entries.map(({ shotId, carries = true, linked = [] }) => ({
      shotId,
      lane: "main" as const,
      firstPanel: `animatic:shot.${shotId}.first`,
      lastPanel: `animatic:shot.${shotId}.last`,
      carries,
      linked,
    })),
  });
  const found = (d: Direction, stagingStage: StagingStageState, accepted: readonly string[] = []) =>
    checkDirection(d, { stagingStage, accepted: (a) => accepted.includes(a) }).active.filter(
      (f) => f.code === "return-unlinked",
    );

  it("returns a frame to the latest frame of its setup across a cutaway", () => {
    expect(returnsOf(dir(cutaway()))).toEqual(["01-09"]);
  });

  it("returns across any number of cutaways and a graphic shot", () => {
    const between = [
      shot("02", "bow", { lineup: ["imouto"] }),
      graphic("03"),
      shot("04", "deck", { lineup: ["imouto"] }),
    ];
    expect(returnsOf(dir(cutaway(between)))).toEqual(["01-09"]);
  });

  it("returns across a graphic shot alone", () => {
    expect(returnsOf(dir(cutaway([graphic("02")])))).toEqual(["01-09"]);
  });

  it("leaves the frame just before to the join rules", () => {
    expect(
      returnsOf(dir([shot("01", "stern"), shot("02", "stern", { join: "jump-forward" })])),
    ).toEqual([]);
  });

  it("returns nothing across a story-time jump in any frame between", () => {
    const between = [shot("02", "bow", { lineup: ["imouto"], join: "jump-forward" })];
    expect(returnsOf(dir(cutaway(between)))).toEqual([]);
    const jumped = cutaway();
    jumped[2] = shot("09", "stern", { lineup: ["ane"], join: "jump-back" });
    expect(returnsOf(dir(jumped))).toEqual([]);
  });

  it("returns nothing across an aside", () => {
    const between = [
      shot("02", "bow", { lineup: ["imouto"] }),
      { kind: "aside", id: "ec", label: "eyecatch", duration: 2 } as unknown as NarrativeShot,
    ];
    expect(returnsOf(dir(cutaway(between)))).toEqual([]);
  });

  it("returns nothing across a cutaway to another place", () => {
    expect(returnsOf(dir(cutaway([shot("02", "shore", { lineup: ["imouto"] })])))).toEqual([]);
  });

  it("returns nothing across a cutaway that holds the subject", () => {
    expect(returnsOf(dir(cutaway([shot("02", "bow", { lineup: ["imouto", "ane"] })])))).toEqual([]);
  });

  it("returns nothing from a coverage shot", () => {
    const shots = cutaway();
    shots[0] = shot("01", "stern", { lineup: ["ane"], coverage: true });
    expect(returnsOf(dir(shots))).toEqual([]);
  });

  it("returns nothing between frames holding no subject in common", () => {
    const shots = cutaway();
    shots[2] = shot("09", "stern", { lineup: ["mother"] });
    expect(returnsOf(dir(shots))).toEqual([]);
  });

  it("returns nothing across a cutaway the subject leaves or passes through", () => {
    expect(
      returnsOf(
        dir(cutaway([shot("02", "bow", { lineup: ["ane", "imouto"], lineupTo: ["imouto"] })])),
      ),
    ).toEqual([]);
    expect(
      returnsOf(dir(cutaway([shot("02", "bow", { lineup: ["imouto"], passing: ["ane"] })]))),
    ).toEqual([]);
  });

  it("returns nothing where another lane shows the subject during the cutaway", () => {
    const between = [
      shot("02", "bow", { lineup: ["imouto"], cutin: { setup: "shore", lineup: ["ane"] } }),
    ] as NarrativeShot[];
    expect(returnsOf(dir(cutaway(between)))).toEqual([]);
    const d = dir([
      shot("01", "shore", { cutin: { setup: "stern", lineup: ["ane"] } }),
      shot("02", "stern", { lineup: ["ane"] }),
      shot("03", "shore", { cutin: { setup: "stern", lineup: ["ane"] } }),
    ] as NarrativeShot[]);
    expect(frameReturns(d).filter(({ frame }) => frame.lane === "cutin")).toEqual([]);
  });

  it("returns across a cutaway when the frame returned to has a cutin showing the subject", () => {
    const shots = cutaway();
    shots[0] = shot("01", "stern", {
      lineup: ["ane"],
      cutin: { setup: "deck", lineup: ["ane"] },
    } as Partial<NarrativeShot>);
    expect(returnsOf(dir(shots))).toEqual(["01-09"]);
  });

  // The insert shares the subject as `panel-unlinked` reads it, so that seam carries the frame and
  // a second previous panel would be refused at load.
  it("leaves a frame an axis cut already carries to panel-unlinked", () => {
    expect(returnsOf(dir(cutaway([shot("02", "deck", { lineup: [] })])))).toEqual([]);
  });

  it("leaves a cut along one axis that holds the subject to panel-unlinked", () => {
    const d = dir(cutaway([shot("02", "deck", { lineup: ["ane"] })]));
    expect(returnsOf(d)).toEqual([]);
  });

  it("returns a cutin to the cutin of its setup", () => {
    const d = dir([
      shot("01", "shore", { cutin: { setup: "stern", lineup: ["ane"] } }),
      shot("02", "shore"),
      shot("03", "shore", { cutin: { setup: "stern", lineup: ["ane"] } }),
    ] as NarrativeShot[]);
    expect(frameReturns(d).map(({ frame }) => `${frame.shotId}/${frame.lane}`)).toEqual([
      "03/cutin",
    ]);
  });

  it("passes a return whose opening keyframe was handed the frame returned to", () => {
    expect(
      found(
        dir(cutaway()),
        board({ shotId: "01" }, { shotId: "09", linked: ["animatic:shot.01.last"] }),
      ),
    ).toEqual([]);
  });

  it("flags a return whose opening keyframe takes no frame", () => {
    const findings = found(dir(cutaway()), board({ shotId: "01" }, { shotId: "09" }));
    expect(findings.map((f) => f.subject)).toEqual(["01.09"]);
    expect(findings[0]?.message).toContain("animatic:shot.01.last");
  });

  it("flags a return handed the cutaway's frame instead", () => {
    const findings = found(
      dir(cutaway()),
      board(
        { shotId: "01" },
        { shotId: "02" },
        { shotId: "09", linked: ["animatic:shot.02.last"] },
      ),
    );
    expect(findings[0]?.message).toContain("cuts from another frame");
  });

  it("says nothing where the frame returned to is not on the board or the model reads no panel", () => {
    expect(found(dir(cutaway()), board({ shotId: "09" }))).toEqual([]);
    expect(
      found(dir(cutaway()), board({ shotId: "01" }, { shotId: "09", carries: false })),
    ).toEqual([]);
  });

  it("says nothing of a return whose opening keyframe is signed off", () => {
    expect(
      found(dir(cutaway()), board({ shotId: "01" }, { shotId: "09" }), ["animatic:shot.09.first"]),
    ).toEqual([]);
  });

  it("binds a waiver only under its own code", () => {
    const d = dir(cutaway(), {
      "return-unlinked_01.09": "she sat back while he spoke",
      "panel-unlinked_01.09": "no axis cut here",
    });
    expect(directionShotWaivers(d).map((w) => w.code)).toEqual(["return-unlinked"]);
  });

  it("is waived by the return's key", () => {
    const waived = dir(cutaway(), { "return-unlinked_01.09": "she sat back while he spoke" });
    const stagingStage = board({ shotId: "01" }, { shotId: "09" });
    expect(found(waived, stagingStage)).toEqual([]);
    expect(checkDirection(waived, { stagingStage }).waived.map((f) => f.code)).toContain(
      "return-unlinked",
    );
  });
});

describe("landmark-flipped", () => {
  // The stern frame is the deck from the other end, so it reverses the pair the deck frame declares.
  const sternReverse: Setup = {
    name: "the deck from the bow",
    description: "from the bow seat, back down the bench",
    location: "ferryDeck",
    framing: "wide",
    view: "front",
    holds: ["mast", "bench"],
  };

  it("flags two frames of one place that disagree about an axis nothing can move", () => {
    const dir = direction({
      shots: [shot("01", "deck", { lineup: [] })],
      setups: { deck, stern, shore, sternReverse },
    });
    expect(codes(dir, "landmark-flipped").map((f) => f.subject)).toEqual(["sternReverse"]);
  });

  it("says nothing where every frame holds the same order", () => {
    const dir = direction({ shots: [shot("01", "deck", { lineup: [] })] });
    expect(codes(dir, "landmark-flipped")).toEqual([]);
  });

  it("says nothing of a frame of another view, which mirrors the order", () => {
    const dir = direction({
      shots: [shot("01", "deck", { lineup: [] })],
      setups: { deck, stern, shore, sternReverse: { ...sternReverse, view: "back" } },
    });
    expect(codes(dir, "landmark-flipped")).toEqual([]);
  });

  // The first frame to state a pair fixes the axis. Overwriting it would make one waived reverse
  // angle report every frame after it — each agreeing with the original and each needing a waiver.
  // The ids sort normal / reversed / normal, so the third frame is the one an overwrite would flag.
  it("holds the first order, so a frame after a reversed one is not flagged for agreeing", () => {
    const bench = (id: string, holds: readonly string[]): Setup => ({
      name: `the bench, ${id}`,
      description: "across at the port bench",
      location: "ferryDeck",
      framing: "medium",
      view: "front",
      holds,
    });
    const dir = direction({
      shots: [shot("01", "deck", { lineup: [] })],
      setups: {
        deck,
        shore,
        aBench: bench("a", ["bench", "mast"]),
        bBench: bench("b", ["mast", "bench"]),
        cBench: bench("c", ["bench", "mast"]),
      },
    });
    expect(codes(dir, "landmark-flipped").map((f) => f.subject)).toEqual(["bBench"]);
  });

  // A roster is a set: its record order moves no hash, so it must not decide which frame is blamed
  // — the waiver key would silently go stale on a reorder.
  it("blames the same setup however the roster is ordered", () => {
    const ordered = (setups: Record<string, Setup>) =>
      codes(
        direction({ shots: [shot("01", "deck", { lineup: [] })], setups }),
        "landmark-flipped",
      ).map((f) => f.subject);
    expect(ordered({ deck, stern, shore, sternReverse })).toEqual(["sternReverse"]);
    expect(ordered({ sternReverse, shore, stern, deck })).toEqual(["sternReverse"]);
  });

  it("accumulates per place, so another location's order is its own", () => {
    const elsewhere: Setup = {
      name: "the jetty, close",
      description: "on the boards",
      location: "landing",
      framing: "close",
      view: "front",
      holds: ["jetty"],
    };
    const dir = direction({
      shots: [shot("01", "deck", { lineup: [] })],
      setups: { deck, stern, shore, elsewhere },
    });
    expect(codes(dir, "landmark-flipped")).toEqual([]);
  });

  it("needs no board", () => {
    const dir = direction({
      shots: [shot("01", "deck", { lineup: [] })],
      setups: { deck, stern, shore, sternReverse },
    });
    expect(checkDirection(dir).active.map((f) => f.code)).toContain("landmark-flipped");
  });

  it("takes a waiver keyed by the setup that reverses it", () => {
    const dir = direction({
      shots: [shot("01", "deck", { lineup: [] })],
      setups: { deck, stern, shore, sternReverse },
      waivers: { "landmark-flipped_sternReverse": "the reverse angle is the point of this frame" },
    });
    expect(codes(dir, "landmark-flipped")).toEqual([]);
  });
});

describe("subject-unnamed", () => {
  const dir = direction({ shots: [shot("01", "deck", { lineup: ["ane", "imouto"] })] });
  const prompts = (texts: string[], generative = true): StagingStageState => ({
    ...noStage,
    panelPrompts: [
      { shotId: "01", lane: "main", panel: "animatic:shot.01.first", texts, generative },
    ],
  });
  const found = (d: Direction, stagingStage: StagingStageState, accepted: readonly string[] = []) =>
    checkDirection(d, { stagingStage, accepted: (a) => accepted.includes(a) }).active.filter(
      (f) => f.code === "subject-unnamed",
    );

  it("flags a subject the frame holds that no prompt behind the keyframe names", () => {
    const findings = found(dir, prompts(["the elder sister looks up from the bench"]));
    expect(findings.map((f) => f.subject)).toEqual(["01.imouto"]);
    expect(findings[0]?.message).toContain("little sister");
  });

  it("says nothing once every subject is named", () => {
    expect(found(dir, prompts(["the elder sister and the little sister on the bench"]))).toEqual(
      [],
    );
  });

  it("reads the noun case-blind and inside a longer phrase", () => {
    expect(found(dir, prompts(["The Elder Sister beside a Little Sister of six"]))).toEqual([]);
  });

  it("passes on a name carried by an earlier step of the chain", () => {
    expect(
      found(dir, prompts(["<Subject 1> is the elder sister", "the little sister turns"])),
    ).toEqual([]);
  });

  it("asks nothing of a keyframe that generates nothing", () => {
    expect(found(dir, prompts([], false))).toEqual([]);
  });

  it("holds the last keyframe to the `lineupTo`", () => {
    const moved = direction({
      shots: [shot("01", "deck", { lineup: ["ane"], lineupTo: ["ane", "imouto"] })],
    });
    const findings = found(moved, {
      ...noStage,
      panelPrompts: [
        {
          shotId: "01",
          lane: "main",
          panel: "animatic:shot.01.first",
          texts: ["the elder sister alone"],
          generative: true,
        },
        {
          shotId: "01",
          lane: "main",
          panel: "animatic:shot.01.last",
          texts: ["the elder sister alone"],
          generative: true,
        },
      ],
    });
    expect(findings.map((f) => f.subject)).toEqual(["01.imouto"]);
  });

  it("says nothing of a keyframe that is signed off, and keeps its waiver in use", () => {
    const waived = direction({
      shots: [shot("01", "deck", { lineup: ["ane", "imouto"] })],
      waivers: { "subject-unnamed_01.imouto": "this adapter names its subjects by slot" },
    });
    const stage = prompts(["the elder sister looks up"]);
    const panel = stage.panelPrompts[0]!.panel;
    expect(found(dir, stage, [panel])).toEqual([]);
    expect(
      checkDirection(waived, { stagingStage: stage, accepted: (a) => a === panel }).staleWaivers,
    ).toEqual([]);
  });

  it("stays silent with no board to read", () => {
    expect(checkDirection(dir).active.filter((f) => f.code === "subject-unnamed")).toEqual([]);
  });

  it("takes a waiver keyed by shot and subject", () => {
    const waived = direction({
      shots: [shot("01", "deck", { lineup: ["ane", "imouto"] })],
      waivers: { "subject-unnamed_01.imouto": "this adapter names its subjects by slot" },
    });
    expect(found(waived, prompts(["the elder sister looks up"]))).toEqual([]);
  });
});

describe("prop-unnamed", () => {
  const dir = direction({
    shots: [shot("01", "deck", { lineup: ["ane"], props: ["ame"] })],
  });
  const prompts = (
    panels: { lane?: "main" | "cutin"; texts: string[]; generative?: boolean }[],
  ): StagingStageState => ({
    ...noStage,
    panelPrompts: panels.map((p, i) => ({
      shotId: "01",
      lane: p.lane ?? "main",
      panel: `animatic:shot.01.p${i}`,
      texts: p.texts,
      generative: p.generative ?? true,
    })),
  });
  const found = (d: Direction, stagingStage: StagingStageState, accepted: readonly string[] = []) =>
    checkDirection(d, { stagingStage, accepted: (a) => accepted.includes(a) }).active.filter(
      (f) => f.code === "prop-unnamed",
    );

  it("flags a prop the frame shows that no keyframe prompt calls by its depiction", () => {
    const findings = found(dir, prompts([{ texts: ["the elder sister holds a paper twist"] }]));
    expect(findings.map((f) => f.subject)).toEqual(["01.ame"]);
    expect(findings[0]?.message).toContain('"sweet"');
  });

  it("is answered by any one keyframe of the frame", () => {
    expect(
      found(
        dir,
        prompts([{ texts: ["the elder sister on the bench"] }, { texts: ["a sweet in paper"] }]),
      ),
    ).toEqual([]);
  });

  it("is not answered by a keyframe of the other lane", () => {
    const findings = found(
      dir,
      prompts([
        { texts: ["the elder sister on the bench"] },
        { lane: "cutin", texts: ["a sweet in paper, close"] },
      ]),
    );
    expect(findings.map((f) => f.subject)).toEqual(["01.ame"]);
  });

  it("asks nothing of a frame whose props do not hold the prop", () => {
    const quiet = direction({ shots: [shot("01", "deck", { lineup: ["ane"], props: [] })] });
    expect(found(quiet, prompts([{ texts: ["the elder sister on the bench"] }]))).toEqual([]);
  });

  it("asks nothing of a shot whose keyframes generate nothing", () => {
    expect(found(dir, prompts([{ texts: [], generative: false }]))).toEqual([]);
  });

  it("asks nothing of a prop the shot shows as its own reference picture", () => {
    const stage = prompts([{ lane: "cutin", texts: ["the elder sister, close"] }]);
    expect(found(dir, { ...stage, shownReferences: { "01": ["ame"] } })).toEqual([]);
  });

  it("says nothing once every keyframe of the shot is signed off", () => {
    const stage = prompts([{ texts: ["a paper twist"] }, { texts: ["the bench"] }]);
    const panels = stage.panelPrompts.map((p) => p.panel);
    expect(found(dir, stage, panels.slice(0, 1)).map((f) => f.subject)).toEqual(["01.ame"]);
    expect(found(dir, stage, panels)).toEqual([]);
  });

  it("stays silent with no board to read", () => {
    expect(checkDirection(dir).active.filter((f) => f.code === "prop-unnamed")).toEqual([]);
  });
});

describe("landmark-unnamed", () => {
  const dir = direction({ shots: [shot("01", "stern", { lineup: [] })] });
  const state = (
    panels: { texts: string[]; generative?: boolean }[],
    plateTexts: Record<string, string[]> = {},
  ): StagingStageState => ({
    ...noStage,
    plateTexts,
    panelPrompts: panels.map((p, i) => ({
      shotId: "01",
      lane: "main",
      panel: `animatic:shot.01.p${i}`,
      texts: p.texts,
      generative: p.generative ?? true,
    })),
  });
  const found = (d: Direction, stagingStage: StagingStageState, accepted: readonly string[] = []) =>
    checkDirection(d, { stagingStage, accepted: (a) => accepted.includes(a) }).active.filter(
      (f) => f.code === "landmark-unnamed",
    );

  it("flags a keyframe on an unplated setup that does not ask for what its frame holds", () => {
    const findings = found(dir, state([{ texts: ["the boat from the stern, the bench"] }]));
    expect(findings.map((f) => f.subject)).toEqual(["01.mast"]);
  });

  it("says nothing once every keyframe names each landmark", () => {
    expect(found(dir, state([{ texts: ["the bench and the mast"] }]))).toEqual([]);
  });

  it("holds every generative keyframe of the frame to it", () => {
    const panels = [{ texts: ["the bench and the mast"] }, { texts: ["she sits on the bench"] }];
    expect(found(dir, state(panels)).map((f) => f.subject)).toEqual(["01.mast"]);
  });

  it("asks nothing of a keyframe that generates nothing", () => {
    expect(found(dir, state([{ texts: [], generative: false }]))).toEqual([]);
  });

  it("asks nothing of a keyframe conditioned on no text", () => {
    expect(found(dir, state([{ texts: [] }]))).toEqual([]);
  });

  // The plate's own prompt is `plate-unnamed`'s.
  it("asks nothing of a frame whose setup has a plate", () => {
    expect(found(dir, state([{ texts: ["she sits"] }], { stern: [] }))).toEqual([]);
  });

  it("says nothing once every keyframe lacking the landmark is signed off", () => {
    const stage = state([
      { texts: ["the bench and the mast"] },
      { texts: ["she sits on the bench"] },
    ]);
    expect(found(dir, stage, [stage.panelPrompts[1]!.panel])).toEqual([]);
  });

  it("stays silent with no board to read", () => {
    expect(checkDirection(dir).active.filter((f) => f.code === "landmark-unnamed")).toEqual([]);
  });
});

describe("plate-unnamed", () => {
  const dir = direction({ shots: [shot("01", "deck", { lineup: [] })] });
  const state = (plateTexts: Record<string, string>): StagingStageState => ({
    ...noStage,
    plateTexts: Object.fromEntries(Object.entries(plateTexts).map(([id, text]) => [id, [text]])),
  });
  const found = (d: Direction, stagingStage: StagingStageState, accepted: readonly string[] = []) =>
    checkDirection(d, { stagingStage, accepted: (a) => accepted.includes(a) }).active.filter(
      (f) => f.code === "plate-unnamed",
    );

  it("flags a plate prompt that does not ask for what its frame holds", () => {
    const findings = found(dir, state({ deck: "the boat, empty, from across the water" }));
    expect(findings.map((f) => f.subject)).toEqual(["deck.bench"]);
  });

  it("says nothing once the prompt names it", () => {
    expect(found(dir, state({ deck: "the empty bench down the port side" }))).toEqual([]);
  });

  it("reports one finding per landmark, so a waiver covers only its own", () => {
    const findings = found(dir, state({ stern: "the boat, empty" }));
    expect(findings.map((f) => f.subject)).toEqual(["stern.bench", "stern.mast"]);
  });

  it("says nothing of a signed-off plate", () => {
    const stage = state({ deck: "the boat, empty, from across the water" });
    expect(
      checkDirection(dir, {
        stagingStage: stage,
        accepted: (a) => a === "animatic:plate.deck",
      }).active.filter((f) => f.code === "plate-unnamed"),
    ).toEqual([]);
  });

  it("asks nothing of a setup whose plate reads no prompt", () => {
    expect(found(dir, state({}))).toEqual([]);
  });

  it("asks nothing of an insert, which holds nothing", () => {
    const insert: Setup = {
      name: "the sweet",
      description: "the sweet filling frame",
      location: "ferryDeck",
      framing: "insert",
      view: "front",
      holds: [],
    };
    const withInsert = direction({
      shots: [shot("01", "insert", { lineup: [] })],
      setups: { deck, stern, shore, insert },
    });
    expect(
      found(withInsert, state({ insert: "a paper-wrapped sweet, filling the frame" })),
    ).toEqual([]);
  });

  it("stays silent with no board to read", () => {
    expect(checkDirection(dir).active.filter((f) => f.code === "plate-unnamed")).toEqual([]);
  });

  it("takes a waiver keyed by setup and landmark", () => {
    const waived = direction({
      shots: [shot("01", "deck", { lineup: [] })],
      waivers: { "plate-unnamed_deck.bench": "this crop cuts the bench out of frame" },
    });
    expect(found(waived, state({ deck: "the boat, empty" }))).toEqual([]);
  });
});

describe("the set's structure errors", () => {
  const errorCodes = (dir: Direction) => validateDirectionStructure(dir).map((e) => e.code);
  const withLocations = (locations: unknown): Direction =>
    ({
      ...direction({ shots: [shot("01", "deck", { lineup: [] })] }),
      locations,
    }) as Direction;

  it("rejects a place with no landmarks", () => {
    const dir = withLocations({
      ferryDeck: {
        name: "the ferry deck",
        description: "a flat-bottomed ferry",
        landmarks: {},
        views: { front: { holds: [] } },
      },
      landing: {
        name: "the landing",
        description: "a wooden jetty",
        landmarks: {
          jetty: { name: "the jetty", promptDepiction: "jetty", description: "the jetty" },
        },
        views: { front: { holds: ["jetty"] } },
      },
    });
    expect(errorCodes(dir)).toContain("landmarks-empty");
  });

  it("rejects a landmark with no `promptDepiction`", () => {
    const dir = withLocations({
      ferryDeck: {
        name: "the ferry deck",
        description: "a flat-bottomed ferry",
        landmarks: {
          bench: { name: "the bench", promptDepiction: "  ", description: "the bench" },
        },
        views: { front: { holds: ["bench"] } },
      },
      landing: {
        name: "the landing",
        description: "a wooden jetty",
        landmarks: {
          jetty: { name: "the jetty", promptDepiction: "jetty", description: "the jetty" },
        },
        views: { front: { holds: ["jetty"] } },
      },
    });
    expect(errorCodes(dir)).toContain("landmark-empty-prompt-depiction");
  });

  it("rejects a character with no `promptDepiction`", () => {
    const dir = direction({
      shots: [shot("01", "deck", { lineup: [] })],
      characters: {
        ane: { name: "the sister", promptDepiction: "", description: "the elder sister" },
      },
    });
    expect(errorCodes(dir)).toContain("character-empty-prompt-depiction");
  });

  it("rejects a landmark id another place already declares", () => {
    const dir = withLocations({
      ferryDeck: {
        name: "the ferry deck",
        description: "a flat-bottomed ferry",
        landmarks: {
          jetty: { name: "the bench", promptDepiction: "bench", description: "the bench" },
        },
        views: { front: { holds: ["jetty"] } },
      },
      landing: {
        name: "the landing",
        description: "a wooden jetty",
        landmarks: {
          jetty: { name: "the jetty", promptDepiction: "jetty", description: "the jetty" },
        },
        views: { front: { holds: ["jetty"] } },
      },
    });
    expect(errorCodes(dir)).toContain("landmark-id-conflict");
  });

  it("rejects a `promptDepiction` another character's noun sits inside", () => {
    const dir = direction({
      shots: [shot("01", "deck", { lineup: [] })],
      characters: {
        ane: { name: "the sister", promptDepiction: "girl", description: "the elder sister" },
        imouto: {
          name: "the little one",
          promptDepiction: "girl in a red coat",
          description: "the younger sister",
        },
      },
    });
    expect(errorCodes(dir)).toContain("prompt-depiction-conflict");
  });

  it("rejects a character's `promptDepiction` a landmark's noun sits inside", () => {
    const dir = withLocations({
      ferryDeck: {
        name: "the ferry deck",
        description: "a flat-bottomed ferry",
        landmarks: {
          statue: {
            name: "the statue",
            promptDepiction: "mother and child statue",
            description: "the statue amidships",
          },
        },
        views: { front: { holds: ["statue"] } },
      },
      landing: {
        name: "the landing",
        description: "a wooden jetty",
        landmarks: {
          jetty: { name: "the jetty", promptDepiction: "jetty", description: "the jetty" },
        },
        views: { front: { holds: ["jetty"] } },
      },
    });
    expect(errorCodes(dir)).toContain("prompt-depiction-conflict");
  });

  it("rejects two nouns that differ only in case and padding", () => {
    const dir = direction({
      shots: [shot("01", "deck", { lineup: [] })],
      characters: {
        ane: { name: "the sister", promptDepiction: "boatman", description: "the elder sister" },
        imouto: {
          name: "the little one",
          promptDepiction: " Boatman ",
          description: "the younger",
        },
      },
    });
    expect(errorCodes(dir)).toContain("prompt-depiction-conflict");
  });

  it("rejects a frame that holds nothing", () => {
    const empty: Setup = { ...deck, holds: [] };
    const dir = direction({
      shots: [shot("01", "deck", { lineup: [] })],
      setups: { deck: empty, stern, shore },
    });
    expect(errorCodes(dir)).toContain("holds-empty");
  });

  it("lets an insert hold nothing — it fills the frame with an object and shows no set", () => {
    const insert: Setup = { ...deck, framing: "insert", holds: [] };
    const dir = direction({
      shots: [shot("01", "deck", { lineup: [] })],
      setups: { deck: insert, stern, shore },
    });
    expect(errorCodes(dir)).not.toContain("holds-empty");
  });

  // A computed `holds` reaches this check with no literal to blame, so the membership test must read
  // own keys: `in` would answer true for an inherited function name.
  it("rejects a frame holding an inherited property name", () => {
    const strayed: Setup = { ...deck, holds: ["toString"] };
    const dir = direction({
      shots: [shot("01", "deck", { lineup: [] })],
      setups: { deck: strayed, stern, shore },
    });
    expect(validateDirectionStructure(dir).map((e) => e.code)).toContain("holds-unknown-id");
  });

  it("rejects a frame holding a landmark of another place", () => {
    const strayed: Setup = { ...deck, holds: ["jetty"] };
    const dir = direction({
      shots: [shot("01", "deck", { lineup: [] })],
      setups: { deck: strayed, stern, shore },
    });
    const errors = validateDirectionStructure(dir);
    expect(errors.map((e) => e.code)).toContain("holds-unknown-id");
    expect(errors.find((e) => e.code === "holds-unknown-id")?.subject).toBe("deck:jetty");
  });
});

describe("the join", () => {
  const errorCodes = (dir: Direction) => validateDirectionStructure(dir).map((e) => e.code);
  // An aside is not a `NarrativeShot`, and the fixture's shot list is typed as one.
  const aside = (id: string) =>
    ({ kind: "aside", id, label: "eyecatch", duration: 2 }) as unknown as NarrativeShot;

  describe("join-undeclared", () => {
    it("demands a choice where the shot before is on the same setup", () => {
      const dir = direction({ shots: [shot("01", "deck"), shot("02", "deck")] });
      expect(errorCodes(dir)).toContain("join-undeclared");
    });

    it("takes any of the three as the choice", () => {
      for (const join of ["continuous", "jump-back", "jump-forward"] as const) {
        const dir = direction({ shots: [shot("01", "deck"), shot("02", "deck", { join })] });
        expect(errorCodes(dir)).not.toContain("join-undeclared");
      }
    });

    it("asks nothing where a long take is not possible", () => {
      // Another setup, an aside in between, and the opening shot — three boundaries no unbroken take
      // could cross, so omission decides nothing.
      const dir = direction({
        shots: [shot("01", "deck"), shot("02", "stern"), aside("op"), shot("03", "stern")],
      });
      expect(errorCodes(dir)).not.toContain("join-undeclared");
    });
  });

  describe("join-impossible", () => {
    it("refuses a long take across two setups", () => {
      const dir = direction({
        shots: [shot("01", "deck"), shot("02", "stern", { join: "continuous" })],
      });
      expect(errorCodes(dir)).toContain("join-impossible");
    });

    it("refuses a long take through an aside", () => {
      const dir = direction({
        shots: [shot("01", "deck"), aside("op"), shot("02", "deck", { join: "continuous" })],
      });
      expect(errorCodes(dir)).toContain("join-impossible");
    });

    it("refuses one on the opening shot", () => {
      const dir = direction({ shots: [shot("01", "deck", { join: "continuous" })] });
      expect(errorCodes(dir)).toContain("join-impossible");
    });

    it("leaves the seam findings out of it — there is no seam to read", () => {
      const dir = direction({
        shots: [
          shot("01", "deck", { lineup: ["ane", "imouto"] }),
          aside("op"),
          shot("02", "deck", { lineup: ["ane"], join: "continuous" }),
        ],
      });
      expect(errorCodes(dir)).toContain("join-impossible");
      expect(codes(dir, "join-lineup-mismatch")).toEqual([]);
    });
  });

  it("says nothing about a shot whose setup is not declared", () => {
    // `setup-unknown` owns that shot; asking it about its join on top names the wrong fix.
    const dir = direction({ shots: [shot("01", "nowhere"), shot("02", "nowhere")] });
    expect(errorCodes(dir)).toContain("setup-unknown");
    expect(errorCodes(dir)).not.toContain("join-undeclared");
  });

  describe("join-lineup-mismatch", () => {
    it("flags two takes that do not agree on the frame between them", () => {
      const dir = direction({
        shots: [
          shot("01", "deck", { lineup: ["ane", "imouto"] }),
          shot("02", "deck", { lineup: ["ane"], join: "continuous" }),
        ],
      });
      const found = codes(dir, "join-lineup-mismatch");
      expect(found).toHaveLength(1);
      expect(found[0]!.subject).toBe("02");
    });

    it("reads the exit frame, so a `lineupTo` is what the next shot answers to", () => {
      const dir = direction({
        shots: [
          shot("01", "deck", { lineup: ["ane", "imouto"], lineupTo: ["ane"] }),
          shot("02", "deck", { lineup: ["ane"], join: "continuous" }),
        ],
      });
      expect(codes(dir, "join-lineup-mismatch")).toEqual([]);
    });

    it("says nothing where the boundary is a cut", () => {
      const dir = direction({
        shots: [
          shot("01", "deck", { lineup: ["ane", "imouto"] }),
          shot("02", "deck", { lineup: ["ane"], join: "jump-forward" }),
        ],
      });
      expect(codes(dir, "join-lineup-mismatch")).toEqual([]);
    });
  });

  describe("join-unshown", () => {
    const dir = direction({
      shots: [shot("01", "deck"), shot("02", "deck", { join: "continuous" })],
    });
    const seam = "animatic:shot.02.first";
    const shotPanels: StagingStageState["shotPanels"] = ["01", "02"].map((shotId) => ({
      shotId,
      lane: "main" as const,
      firstPanel: `animatic:shot.${shotId}.first`,
      lastPanel: `animatic:shot.${shotId}.last`,
      carries: false,
      linked: [],
    }));
    const found = (pins: StagingStageState["videoPins"]) =>
      checkDirection(dir, {
        stagingStage: { ...noStage, videoPins: pins, shotPanels },
      }).active.filter((f) => f.code === "join-unshown");
    const window = (w: Partial<PinWindow>): PinWindow => ({
      address: "video:shot.01.motion",
      shotSec: 2.5,
      opensAt: 0,
      closesAt: 2.5,
      from: 0,
      to: 2.5,
      frameSec: 1 / 24,
      ...w,
    });
    const before = (w: Partial<PinWindow>): StagingStageState["videoPins"][number] => ({
      shotId: "01",
      lane: "main",
      pins: [{ pin: "end", take: "video:shot.01.motion", reaches: [seam], window: window(w) }],
      slots: ["start", "end"],
      takes: ["video:shot.01.motion"],
    });
    const after = (w: Partial<PinWindow>): StagingStageState["videoPins"][number] => ({
      shotId: "02",
      lane: "main",
      pins: [
        {
          pin: "start",
          take: "video:shot.02.motion",
          reaches: [seam],
          window: window({ address: "video:shot.02.motion", shotSec: 2, closesAt: 2, to: 2, ...w }),
        },
      ],
      slots: ["start", "end"],
      takes: ["video:shot.02.motion"],
    });

    // H3 anchors the end image at the frame past the shot, so a 73-frame take played from its head
    // cuts on the landing.
    it("passes a take anchored at the frame past the shot, played from its head", () => {
      expect(found([before({ clipSec: 73 / 24, landsAt: 2.5 }), after({})])).toEqual([]);
    });

    // Pinned to its last frame instead, the same head window cuts 13 frames short of the landing.
    it("flags a take whose window stops short of its landing", () => {
      const f = found([before({ clipSec: 73 / 24, landsAt: 72 / 24 }), after({})]);
      expect(f).toHaveLength(1);
      expect(f[0]!.subject).toBe("02");
      expect(f[0]!.message).toContain("mediaStart={0.5}");
    });

    it("passes a take played to the landing", () => {
      const clipSec = 73 / 24;
      expect(
        found([before({ clipSec, landsAt: 72 / 24, from: clipSec - 2.5, to: clipSec }), after({})]),
      ).toEqual([]);
    });

    it("flags a take played past its landing", () => {
      expect(
        found([before({ clipSec: 73 / 24, landsAt: 2, from: 0.5, to: 3 }), after({})]),
      ).toHaveLength(1);
    });

    it("flags a take after started past its first frame", () => {
      const f = found([before({ clipSec: 73 / 24, landsAt: 2.5 }), after({ from: 1.5, to: 3.5 })]);
      expect(f).toHaveLength(1);
      expect(f[0]!.message).toContain("starts it 1.5s in");
    });

    it("flags a take after placed later than the shot's start", () => {
      const f = found([before({ clipSec: 73 / 24, landsAt: 2.5 }), after({ opensAt: 0.5 })]);
      expect(f[0]!.message).toContain("does not start it until 0.5s");
    });

    // Without a declared length the landing cannot be located, so the end is not judged.
    it("does not judge an end whose take declares no length", () => {
      expect(found([before({}), after({})])).toEqual([]);
    });

    it("is signed off once both shots across the seam are accepted as drawn", () => {
      const pins = [before({ clipSec: 73 / 24, landsAt: 72 / 24 }), after({ from: 1.5 })];
      const signed = (ids: readonly string[]) =>
        checkDirection(dir, {
          stagingStage: { ...noStage, videoPins: pins, shotPanels },
          accepted: (a) =>
            ids.some(
              (id) => a === `video:shot.${id}#composition` || a === `video:shot.${id}.motion`,
            ),
        }).active.filter((f) => f.code === "join-unshown");
      expect(signed(["01"])).toHaveLength(2);
      expect(signed(["01", "02"])).toEqual([]);
    });

    it("is waived by the seam's key like the other join findings", () => {
      const waived = direction({
        shots: [shot("01", "deck"), shot("02", "deck", { join: "continuous" })],
        waivers: { "join-unshown_02": "the jump is the joke" },
      });
      expect(
        checkDirection(waived, {
          stagingStage: {
            ...noStage,
            videoPins: [before({ clipSec: 73 / 24, landsAt: 72 / 24 }), after({ from: 1.5 })],
            shotPanels,
          },
        }).active.filter((f) => f.code === "join-unshown"),
      ).toEqual([]);
    });
  });

  describe("join-unpinned", () => {
    const dir = direction({
      shots: [shot("01", "deck"), shot("02", "deck", { join: "continuous" })],
    });
    // The seam frame: the opening keyframe of the shot that owns the boundary.
    const seam = "animatic:shot.02.first";
    const shotPanels: StagingStageState["shotPanels"] = ["01", "02"].map((shotId) => ({
      shotId,
      lane: "main" as const,
      firstPanel: `animatic:shot.${shotId}.first`,
      lastPanel: `animatic:shot.${shotId}.last`,
      carries: false,
      linked: [],
    }));
    const pinned = (
      pins: StagingStageState["videoPins"],
      panels: StagingStageState["shotPanels"] = shotPanels,
    ) =>
      checkDirection(dir, {
        stagingStage: { ...noStage, videoPins: pins, shotPanels: panels },
      }).active.filter((f) => f.code === "join-unpinned");
    const after: StagingStageState["videoPins"][number] = {
      shotId: "02",
      lane: "main",
      pins: [{ pin: "start", take: "video:shot.02.motion", reaches: [seam] }],
      slots: ["start", "end"],
      takes: ["video:shot.02.motion"],
    };

    it("is signed off once both shots across the seam are accepted as drawn", () => {
      const unpinned = {
        shotId: "01",
        lane: "main" as const,
        pins: [],
        slots: ["start", "end"] as ("start" | "end")[],
        takes: ["video:shot.01.motion"],
      };
      const signed = (accepted: readonly string[]) =>
        checkDirection(dir, {
          stagingStage: { ...noStage, videoPins: [unpinned, after], shotPanels },
          accepted: (a) => accepted.includes(a),
        }).active.filter((f) => f.code === "join-unpinned");
      const both = ["video:shot.01#composition", "video:shot.02#composition"];
      expect(signed(["video:shot.01.motion", ...both])).toHaveLength(1);
      expect(signed(["video:shot.01.motion", "video:shot.02.motion", ...both])).toEqual([]);
    });

    it("flags a declared long take the take before does not land on", () => {
      const found = pinned([
        {
          shotId: "01",
          lane: "main",
          pins: [],
          slots: ["start", "end"],
          takes: ["video:shot.01.motion"],
        },
        after,
      ]);
      expect(found).toHaveLength(1);
      expect(found[0]!.subject).toBe("02");
      expect(found[0]!.message).toContain(seam);
      expect(found[0]!.message).toContain("pins nothing at its end");
    });

    it("passes where the take before pins its end to the seam frame", () => {
      expect(
        pinned([
          {
            shotId: "01",
            lane: "main",
            pins: [{ pin: "end", take: "video:shot.01.motion", reaches: [seam] }],
            slots: ["start", "end"],
            takes: ["video:shot.01.motion"],
          },
          after,
        ]),
      ).toEqual([]);
    });

    // A resize of the seam frame declared in video.tsx still pins that frame.
    it("reads the pinned source down its chain", () => {
      expect(
        pinned([
          {
            shotId: "01",
            lane: "main",
            pins: [
              { pin: "end", take: "video:shot.01.motion", reaches: ["video:shot.01.seam", seam] },
            ],
            slots: ["start", "end"],
            takes: ["video:shot.01.motion"],
          },
          after,
        ]),
      ).toEqual([]);
    });

    // Pinned to its own last panel, the seam is two pictures: the check reads what is pinned, not
    // that something is.
    it("flags an end pinned to another frame, naming it", () => {
      const found = pinned([
        {
          shotId: "01",
          lane: "main",
          pins: [{ pin: "end", take: "video:shot.01.motion", reaches: ["animatic:shot.01.last"] }],
          slots: ["start", "end"],
          takes: ["video:shot.01.motion"],
        },
        after,
      ]);
      expect(found).toHaveLength(1);
      expect(found[0]!.message).toContain("pins its end to another frame (animatic:shot.01.last)");
    });

    // The next take opening on its own first panel is what any start-pinning model does, so its
    // pin is never the seam's answer.
    it("does not take the next take's start pin for the seam", () => {
      expect(
        pinned([
          {
            shotId: "01",
            lane: "main",
            pins: [],
            slots: ["start", "end"],
            takes: ["video:shot.01.motion"],
          },
          after,
        ]),
      ).toHaveLength(1);
    });

    // The line `panel-unlinked` already draws: a model with no pin input has no wiring to forget, so
    // the demand is silent rather than a waiver every such piece carries.
    it("is silent where the take before cannot pin its end", () => {
      expect(
        pinned([
          {
            shotId: "01",
            lane: "main",
            pins: [],
            slots: ["start"],
            takes: ["video:shot.01.motion"],
          },
          after,
        ]),
      ).toEqual([]);
      expect(
        pinned([{ shotId: "01", lane: "main", pins: [], slots: [], takes: [] }, after]),
      ).toEqual([]);
    });

    // The take after need not exist: the demand is on the take before, and lands before it is spent on.
    it("waits on the board holding the seam frame, not on the take after", () => {
      expect(
        pinned([
          {
            shotId: "01",
            lane: "main",
            pins: [],
            slots: ["start", "end"],
            takes: ["video:shot.01.motion"],
          },
        ]),
      ).toHaveLength(1);
      expect(
        pinned(
          [
            {
              shotId: "01",
              lane: "main",
              pins: [],
              slots: ["start", "end"],
              takes: ["video:shot.01.motion"],
            },
            after,
          ],
          shotPanels.filter((p) => p.shotId === "01"),
        ),
      ).toEqual([]);
    });

    it("names the frame behind a wrapper declared in video.tsx", () => {
      const found = pinned([
        {
          shotId: "01",
          lane: "main",
          pins: [
            {
              pin: "end",
              take: "video:shot.01.motion",
              reaches: ["video:shot.01.seam", "animatic:shot.01.last"],
            },
          ],
          slots: ["start", "end"],
          takes: ["video:shot.01.motion"],
        },
        after,
      ]);
      expect(found[0]!.message).toContain("another frame (animatic:shot.01.last)");
    });
  });
});

// Whether a frame is a window on a wider one is a declaration, like the join. The fixture already
// carries the shape that asks for it: `stern` holds ["bench", "mast"] and `deck` holds ["bench"],
// so the narrower frame could be the inside of the wider one.
describe("the within axis", () => {
  const errorCodes = (dir: Direction) => validateDirectionStructure(dir).map((e) => e.code);
  const errorFor = (dir: Direction, code: string) =>
    validateDirectionStructure(dir).find((e) => e.code === code);

  describe("within-undeclared", () => {
    it("names the frames this one could be a window of", () => {
      const dir = direction({ shots: [shot("01", "deck", { lineup: [] })] });
      const error = errorFor(dir, "within-undeclared");
      expect(error?.subject).toBe("deck");
      expect(error?.message).toContain('"stern"');
    });

    it("says nothing once the frame declares itself a root", () => {
      const dir = direction({
        shots: [shot("01", "deck", { lineup: [] })],
        setups: { deck: { ...deck, within: null }, stern, shore },
      });
      expect(errorCodes(dir)).not.toContain("within-undeclared");
    });

    it("says nothing about a frame of another view than the wider one", () => {
      const dir = direction({
        shots: [shot("01", "deck", { lineup: [] })],
        setups: { deck: { ...deck, view: "back" }, stern, shore },
      });
      expect(errorCodes(dir)).not.toContain("within-undeclared");
    });

    // A reverse angle carries the same landmarks the other way round, which is exactly what a window
    // cannot do — so it is never asked to declare one.
    it("says nothing about a frame that reverses the wider one's holds", () => {
      const reversed: Setup = { ...deck, holds: ["mast", "bench"] };
      const dir = direction({
        shots: [shot("01", "deck", { lineup: [] })],
        setups: { deck: reversed, stern, shore },
      });
      expect(errorCodes(dir)).not.toContain("within-undeclared");
    });

    it("says nothing about a frame nothing in its place is wider than", () => {
      const dir = direction({
        shots: [shot("01", "stern", { lineup: [] })],
        setups: { stern, shore },
      });
      expect(errorCodes(dir)).not.toContain("within-undeclared");
    });

    // An insert fills the frame with one object, so its empty `holds` nests inside everything and
    // means nothing. It is off the axis at both ends.
    it("says nothing about an insert", () => {
      const insert: Setup = { ...deck, framing: "insert", holds: [] };
      const dir = direction({
        shots: [shot("01", "deck", { lineup: [] })],
        setups: { deck: insert, stern, shore },
      });
      expect(errorCodes(dir)).not.toContain("within-undeclared");
    });
  });

  // The candidate set decides who must declare, never whether the declaration is right: a window may
  // hold a landmark the frame it is cut from was too wide to declare.
  it("takes a `within` whose holds the wider frame does not carry", () => {
    const dir = direction({
      shots: [shot("01", "deck", { lineup: [] })],
      setups: {
        deck: { ...deck, within: "stern", view: undefined },
        stern,
        shore,
        page: {
          name: "the mast, close",
          description: "in on the mast",
          location: "ferryDeck",
          framing: "close",
          holds: ["mast"],
          within: "deck",
        },
      },
    });
    expect(errorCodes(dir)).not.toContain("within-impossible");
  });

  describe("within-impossible", () => {
    const impossible = (within: string, framing: Setup["framing"] = "medium") =>
      errorFor(
        direction({
          shots: [shot("01", "deck", { lineup: [] })],
          setups: {
            deck: {
              ...deck,
              framing,
              holds: framing === "insert" ? [] : deck.holds,
              within,
              view: undefined,
            },
            stern,
            shore,
          },
        }),
        "within-impossible",
      );

    it("rejects a `within` naming no declared setup", () => {
      expect(impossible("bowsprit")?.subject).toBe("deck");
    });

    it("rejects a `within` set in another place", () => {
      expect(impossible("shore")?.message).toContain("landing");
    });

    it("rejects a `within` no wider than the frame itself", () => {
      expect(impossible("deck")?.message).toContain("medium");
    });

    it("rejects a `within` on an insert", () => {
      expect(impossible("stern", "insert")?.message).toContain("insert");
    });
  });

  // The framing order is strict, so a literal roster cannot close on itself — only a computed one
  // that walked past the type layer gets here.
  it("rejects a `within` chain that leads back to its own frame", () => {
    const dir = direction({
      shots: [shot("01", "deck", { lineup: [] })],
      setups: {
        deck: { ...deck, within: "stern", view: undefined },
        stern: { ...stern, within: "deck" as string, view: undefined },
        shore,
      },
    });
    expect(errorCodes(dir).filter((c) => c === "within-cyclic")).toHaveLength(2);
  });
});

describe("view", () => {
  const errorCodes = (dir: Direction) => validateDirectionStructure(dir).map((e) => e.code);
  const withSetups = (setups: Record<string, Setup>) =>
    direction({ shots: [shot("01", "deck", { lineup: [] })], setups: { stern, shore, ...setups } });

  it("asks a frame that is no window which way it faces", () => {
    const dir = withSetups({ deck: { ...deck, view: undefined } as unknown as Setup });
    expect(errorCodes(dir)).toContain("view-missing");
  });

  it("refuses a view on a window, which faces its parent's way", () => {
    const dir = withSetups({ deck: { ...deck, within: "stern" } as unknown as Setup });
    expect(errorCodes(dir)).toContain("view-on-window");
  });

  it("refuses a view its location does not declare", () => {
    const dir = withSetups({ deck: { ...deck, view: "side" } });
    expect(errorCodes(dir)).toContain("view-undeclared");
  });

  it("refuses a view outside the four", () => {
    const dir = withSetups({ deck: { ...deck, view: "left" } as unknown as Setup });
    expect(errorCodes(dir)).toContain("view-undeclared");
  });

  it("refuses a landmark the view a frame faces does not see", () => {
    const dir = withSetups({ deck: { ...deck, view: "back", holds: ["bench"] } });
    const errors = validateDirectionStructure(dir).filter((e) => e.code === "holds-outside-view");
    expect(errors.map((e) => e.subject)).toEqual(["deck:bench"]);
  });

  it("reads a window's holds against its root's view", () => {
    const dir = withSetups({
      stern: { ...stern, view: "back", holds: ["mast"], within: null },
      deck: { ...deck, within: "stern", view: undefined, holds: ["bench"] } as unknown as Setup,
    });
    expect(errorCodes(dir)).toContain("holds-outside-view");
  });

  describe("on a location", () => {
    const withViews = (views: unknown) => {
      const dir = withSetups({});
      return {
        ...dir,
        locations: { ...dir.locations, ferryDeck: { ...dir.locations.ferryDeck!, views } },
      } as unknown as Direction;
    };

    it("asks for the front view", () => {
      expect(errorCodes(withViews({ back: { holds: ["mast"] } }))).toContain("view-front-missing");
    });

    it("refuses a key outside the four", () => {
      const errors = validateDirectionStructure(
        withViews({ front: { holds: ["bench", "mast"] }, left: { holds: [] } }),
      ).filter((e) => e.code === "view-unknown");
      expect(errors.map((e) => e.subject)).toEqual(["ferryDeck.left"]);
    });

    it("refuses a view holding an id that is no landmark of the place", () => {
      const errors = validateDirectionStructure(
        withViews({ front: { holds: ["bench", "mast", "jetty"] } }),
      ).filter((e) => e.code === "holds-unknown-id");
      expect(errors.map((e) => e.subject)).toEqual(["ferryDeck.front:jetty"]);
    });
  });

  it("resolves a window's view through its root", () => {
    const setups = {
      stern: { ...stern, view: "back" as const, within: null },
      deck: { ...deck, within: "stern", view: undefined },
    };
    expect(setupView(setups, "deck")).toBe("back");
  });
});

describe("location-backtrack", () => {
  it("flags a character put back in a place they left with no jump between", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane"] }),
        shot("02", "shore", { lineup: ["ane"] }),
        shot("03", "stern", { lineup: ["ane"] }),
      ],
    });
    const found = codes(dir, "location-backtrack");
    expect(found).toHaveLength(1);
    expect(found[0]!.subject).toBe("03.ane");
    expect(found[0]!.message).toContain("after shot 01");
  });

  it("follows a character who only passes through a place", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane"] }),
        shot("02", "shore", { lineup: [], passing: ["ane"] }),
        shot("03", "stern", { lineup: ["ane"] }),
      ],
    });
    expect(codes(dir, "location-backtrack").map((f) => f.subject)).toEqual(["03.ane"]);
  });

  it("says nothing on a route that keeps moving forward", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane"] }),
        shot("02", "stern", { lineup: ["ane"] }),
        shot("03", "shore", { lineup: ["ane"] }),
      ],
    });
    expect(codes(dir, "location-backtrack")).toEqual([]);
  });

  it("says nothing about a cutaway that holds someone else", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane"] }),
        shot("02", "shore", { lineup: ["mother"] }),
        shot("03", "deck", { lineup: ["ane"] }),
      ],
    });
    expect(codes(dir, "location-backtrack")).toEqual([]);
  });

  it("says nothing once a jump moves story time", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane"] }),
        shot("02", "shore", { lineup: ["ane"] }),
        shot("03", "deck", { lineup: ["ane"], join: "jump-forward" }),
      ],
    });
    expect(codes(dir, "location-backtrack")).toEqual([]);
  });

  it("is silenced by its waiver", () => {
    const dir = direction({
      shots: [
        shot("01", "deck", { lineup: ["ane"] }),
        shot("02", "shore", { lineup: ["ane"] }),
        shot("03", "deck", { lineup: ["ane"] }),
      ],
      waivers: { "location-backtrack_03.ane": "she runs back to the boat" },
    });
    expect(codes(dir, "location-backtrack")).toEqual([]);
  });

  describe("opening-key", () => {
    const checked = (
      opts: {
        join?: "continuous";
        panels?: [string, string];
        accepted?: readonly string[];
        waivers?: Record<string, string>;
      } = {},
    ) => {
      const dir = direction({
        shots: [shot("01", "deck"), shot("02", "deck", opts.join ? { join: opts.join } : {})],
        ...(opts.waivers ? { waivers: opts.waivers } : {}),
      });
      const [firstPanel, lastPanel] = opts.panels ?? [
        "animatic:shot.02.key",
        "animatic:shot.02.key",
      ];
      return (pins: StagingStageState["videoPins"][number]["pins"]) =>
        checkDirection(dir, {
          accepted: (a) => opts.accepted?.includes(a) ?? false,
          stagingStage: {
            ...noStage,
            videoPins: [
              {
                shotId: "02",
                lane: "main",
                pins,
                slots: ["start", "end"],
                takes: ["video:shot.02.motion"],
              },
            ],
            shotPanels: [
              { shotId: "02", lane: "main", firstPanel, lastPanel, carries: false, linked: [] },
            ],
          },
        });
    };
    const keyed =
      (opts: Parameters<typeof checked>[0] = {}) =>
      (pins: StagingStageState["videoPins"][number]["pins"]) =>
        checked(opts)(pins).active.filter((f) => f.code === "opening-key");
    const key = "animatic:shot.02.key";

    it("flags a key pinned as the first frame of a take that has a reference slot", () => {
      const found = keyed()([
        {
          pin: "start",
          take: "video:shot.02.motion",
          input: "startImage",
          reaches: ["video:shot.02.key", key],
          referable: true,
        },
      ]);
      expect(found).toHaveLength(1);
      expect(found[0]!.subject).toBe("02");
      expect(found[0]!.message).toContain(key);
      expect(found[0]!.message).toContain("`startImage`");
    });

    it("passes a take accepted against its current definition", () => {
      expect(
        keyed({ accepted: ["video:shot.02.motion"] })([
          { pin: "start", take: "video:shot.02.motion", reaches: [key], referable: true },
        ]),
      ).toEqual([]);
    });

    // A change to the take's definition brings the finding back; the waiver must still be there.
    it("keeps the waiver of a take accepted against its current definition in use", () => {
      const result = checked({
        waivers: { "opening-key_02": "the key is the opening" },
        accepted: ["video:shot.02.motion"],
      })([{ pin: "start", take: "video:shot.02.motion", reaches: [key], referable: true }]);
      expect(result.staleWaivers).toEqual([]);
      expect(result.waived).toEqual([]);
    });

    // A model that takes no reference takes the key as its first frame.
    it("passes a key pinned on a model with no reference slot", () => {
      expect(keyed()([{ pin: "start", take: "video:shot.02.motion", reaches: [key] }])).toEqual([]);
    });

    it("passes a key pinned only at the end", () => {
      expect(
        keyed()([{ pin: "end", take: "video:shot.02.motion", reaches: [key], referable: true }]),
      ).toEqual([]);
    });

    it("passes the opening panel of a frame boarded on two", () => {
      const first = "animatic:shot.02.first";
      expect(
        keyed({ panels: [first, "animatic:shot.02.last"] })([
          { pin: "start", take: "video:shot.02.motion", reaches: [first], referable: true },
        ]),
      ).toEqual([]);
    });

    // The one panel of a frame that runs on from the one before is the seam the take opens on.
    it("passes the one panel of a continuous frame", () => {
      expect(
        keyed({ join: "continuous" })([
          { pin: "start", take: "video:shot.02.motion", reaches: [key], referable: true },
        ]),
      ).toEqual([]);
    });
  });
});

describe("coverage shot", () => {
  const errorCodes = (dir: Direction) => validateDirectionStructure(dir).map((e) => e.code);
  const coverage = (id: string, setup: string, extra: Partial<NarrativeShot> = {}) =>
    shot(id, setup, { coverage: true, ...extra });

  it("reads its action as beats, not as fused shots", () => {
    const dir = direction({
      shots: [
        coverage("01", "deck", { action: "The sister grabs the sweet. The little one lunges." }),
        shot("02", "stern", { action: "The mother turns. She laughs." }),
      ],
    });
    expect(codes(dir, "multi-sentence-action").map((f) => f.subject)).toEqual(["02"]);
  });

  it("reads its opening frame, then forgets the place's order", () => {
    const dir = direction({
      shots: [
        coverage("01", "deck", { lineup: ["ane", "imouto"] }),
        shot("02", "stern", { lineup: ["imouto", "ane"] }),
      ],
    });
    expect(codes(dir, "lineup-flipped")).toEqual([]);
  });

  it("holds its opening frame to what the place declared before it", () => {
    const dir = direction({
      shots: [
        shot("01", "stern", { lineup: ["ane", "imouto"] }),
        coverage("02", "deck", { lineup: ["imouto", "ane"] }),
      ],
    });
    expect(codes(dir, "lineup-flipped").map((f) => f.subject)).toEqual(["02"]);
  });

  it("forgets only its own place", () => {
    const dir = direction({
      shots: [
        shot("01", "shore", { lineup: ["ane", "imouto"] }),
        coverage("02", "deck", { lineup: ["mother"] }),
        shot("03", "shore", { lineup: ["imouto", "ane"] }),
      ],
    });
    expect(codes(dir, "lineup-flipped").map((f) => f.subject)).toEqual(["03"]);
  });

  it("refuses a long take run on from it", () => {
    const dir = direction({
      shots: [coverage("01", "deck"), shot("02", "deck", { join: "continuous" })],
    });
    const errors = validateDirectionStructure(dir).filter((e) => e.code === "join-impossible");
    expect(errors.map((e) => e.subject)).toEqual(["02"]);
    expect(errors[0]!.message).toContain("coverage shot");
  });

  it("asks no join of the shot after it on the same setup", () => {
    const dir = direction({ shots: [coverage("01", "deck"), shot("02", "deck")] });
    expect(errorCodes(dir)).not.toContain("join-undeclared");
  });

  it("refuses a frame declared after its opening", () => {
    const dir = direction({
      shots: [
        coverage("01", "deck", {
          lineup: ["ane"],
          lineupTo: ["imouto"],
          cutin: { setup: "stern", lineup: [] },
        }),
      ],
    });
    const errors = validateDirectionStructure(dir).filter(
      (e) => e.code === "coverage-overdeclared",
    );
    expect(errors.map((e) => e.message.match(/`(\w+)`/)?.[1])).toEqual(["lineupTo", "cutin"]);
  });

  it("asks the cut after it to carry no panel across an axis", () => {
    const dir = direction({
      setups: {
        stern: { ...stern, within: null },
        deck: { ...deck, within: "stern", view: undefined },
        shore,
      },
      shots: [coverage("01", "stern"), shot("02", "deck")],
    });
    const stagingStage: StagingStageState = {
      ...noStage,
      shotPanels: ["01", "02"].map((shotId) => ({
        shotId,
        lane: "main" as const,
        firstPanel: `animatic:shot.${shotId}.first`,
        lastPanel: `animatic:shot.${shotId}.first`,
        carries: true,
        linked: [],
      })),
    };
    expect(
      checkDirection(dir, { stagingStage }).active.filter((f) => f.code === "panel-unlinked"),
    ).toEqual([]);
  });
});
