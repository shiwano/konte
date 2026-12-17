import { describe, expect, it } from "vitest";
import {
  FIGURE_LEGS,
  FIGURE_PARTS,
  poseFigure,
  type FigureLook,
  type FigurePose,
} from "../layout-figure.js";

const look: FigureLook = {
  body: "adult",
  height: 1.8,
  skin: "#e0b898",
  hair: ["short", "#202020"],
  top: ["shirt", "#808080"],
  bottom: ["trousers", "#404040"],
};

function extent(worn: Partial<FigureLook> = {}, pose: FigurePose = {}) {
  const { meshes } = poseFigure({ ...look, ...worn }, pose, [0, 0, 0], 0);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const { positions } of meshes) {
    positions.forEach((v, i) => {
      min[i % 3] = Math.min(min[i % 3]!, v);
      max[i % 3] = Math.max(max[i % 3]!, v);
    });
  }
  return { min, max };
}

const everyLegs: FigurePose[] = [
  ...FIGURE_LEGS.stand.map((legs) => ({ legs })),
  ...[0.45, 0].flatMap((seat) =>
    FIGURE_LEGS.sit.map((legs) => ({ seat, legs, arms: "lap" }) as const),
  ),
];

describe("poseFigure", () => {
  it("stands on the floor at its height, in every body", () => {
    for (const body of FIGURE_PARTS.body) {
      const { min, max } = extent({ body });
      expect(min[1]).toBeCloseTo(0, 2);
      expect(Math.abs(max[1]! - 1.8)).toBeLessThan(0.15);
    }
  });

  it("draws every part over every way the legs are placed", () => {
    const wardrobe: Partial<FigureLook>[] = [
      ...FIGURE_PARTS.hair.map((hair) => ({ hair: [hair, "#202020"] }) as const),
      ...FIGURE_PARTS.top.map((top) => ({ top: [top, "#202020"] }) as const),
      ...FIGURE_PARTS.bottom.map((bottom) => ({ bottom: [bottom, "#202020"] }) as const),
      ...FIGURE_PARTS.extras.map((extra) => ({ extras: [[extra]] }) as const),
    ];
    for (const worn of wardrobe) {
      for (const pose of everyLegs) {
        const { min, max } = extent(worn, pose);
        expect([...min, ...max].every(Number.isFinite)).toBe(true);
        expect(min[1]).toBeGreaterThan(-0.12);
      }
    }
  });

  it("leans only as far as a hand needs", () => {
    const reach = (z: number) => poseFigure(look, { hands: { R: [-0.2, 1.2, z] } }, [0, 0, 0], 0);
    expect(reach(0.3)).toMatchObject({ lean: 0, short: {} });
    const bent = reach(0.75);
    expect(bent.lean).toBeGreaterThan(0);
    expect(bent.short).toEqual({});
    const far = reach(2);
    expect(far.lean).toBeCloseTo(0.5, 5);
    expect(far.short["hands.R"]).toBeGreaterThan(0.5);
  });

  it("keeps the arm whole when a hand is put on its own shoulder", () => {
    const { min, max } = extent({}, { hands: { L: [0.18, 1.46, 0] } });
    expect(Math.max(...max, ...min.map(Math.abs))).toBeLessThan(2);
  });

  it("changes nothing by an adjust of zero", () => {
    const zero = { out: 0, up: 0, forward: 0 };
    const still = { feet: { L: zero, R: zero }, knees: { L: 0 }, torso: { turn: 0 }, hips: {} };
    for (const pose of everyLegs) {
      const { min, max } = extent({}, pose);
      const moved = extent({}, { ...pose, adjust: still });
      min.forEach((v, i) => expect(moved.min[i]).toBeCloseTo(v, 2));
      max.forEach((v, i) => expect(moved.max[i]).toBeCloseTo(v, 2));
    }
  });

  it("adds an adjust's lean to what the hands needed", () => {
    const hands = { R: [-0.2, 1.2, 0.75] as [number, number, number] };
    const { lean } = poseFigure(look, { hands }, [0, 0, 0], 0);
    const adjust = { torso: { lean: 10 } };
    expect(poseFigure(look, { hands, adjust }, [0, 0, 0], 0).lean).toBeCloseTo(
      lean + Math.PI / 18,
      5,
    );
  });

  it("opens the knees over feet that stay, and the feet to its own outside", () => {
    // How far each side reaches out between two heights, ahead of the body.
    const width = (adjust: FigurePose["adjust"], from: number, to: number) => {
      const { meshes } = poseFigure(look, { seat: 0.45, adjust }, [0, 0, 0], 0);
      const out = { L: 0, R: 0 };
      for (const { positions } of meshes) {
        for (let i = 0; i < positions.length; i += 3) {
          const [x, y, z] = [positions[i]!, positions[i + 1]!, positions[i + 2]!];
          if (y < from || y > to || z < 0.25) continue;
          out.L = Math.max(out.L, x);
          out.R = Math.max(out.R, -x);
        }
      }
      return out;
    };
    const knee = [0.4, 0.5] as const;
    const floor = [0, 0.04] as const;
    const knees = { knees: { L: 40 } };
    expect(width(knees, ...knee).L).toBeGreaterThan(width({}, ...knee).L + 0.1);
    expect(width(knees, ...knee).R).toBeCloseTo(width({}, ...knee).R, 5);
    expect(width(knees, ...floor).L).toBeCloseTo(width({}, ...floor).L, 5);
    const foot = { feet: { R: { out: 0.2 } } };
    expect(width(foot, ...floor).R).toBeCloseTo(width({}, ...floor).R + 0.2, 2);
    expect(width(foot, ...floor).L).toBeCloseTo(width({}, ...floor).L, 5);
  });

  it("brings a standing one down to feet set wide, and keeps a lowered foot on the floor", () => {
    const wide = { L: { out: 0.4, up: -0.3 }, R: { out: 0.4 } };
    const { meshes, short } = poseFigure(look, { adjust: { feet: wide } }, [0, 0, 0], 0);
    expect(short).toEqual({});
    const heights = meshes.flatMap(({ positions }) =>
      Array.from(positions).filter((_, i) => i % 3 === 1),
    );
    expect(Math.min(...heights)).toBeCloseTo(0, 2);
    expect(Math.max(...heights)).toBeLessThan(1.75);
  });

  it("says how far the hands end from a held thing too wide for them", () => {
    const holding = (width: number) =>
      poseFigure(
        look,
        { holds: { size: [width, 0.3, 0.02], color: "#ffffff", at: "chest" } },
        [0, 0, 0],
        0,
      ).short;
    expect(holding(0.3)).toEqual({});
    expect(holding(2)["hands.L"]).toBeGreaterThan(0.1);
  });

  it("says how far a foot ends from where it was stood", () => {
    const step = (z: number) =>
      poseFigure(look, { feet: { R: [-0.1, 0.2, z] } }, [0, 0, 0], 0).short;
    expect(step(0.3)).toEqual({});
    expect(step(2)["feet.R"]).toBeGreaterThan(0.5);
  });
});
