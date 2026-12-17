import { describe, expect, it } from "vitest";
import {
  agreedMeasure,
  layoutMeasures,
  parseMeasure,
  parsePoint,
} from "../commands/probe/points.js";

describe("probe points arguments", () => {
  it("reads a pixel and a measure", () => {
    expect(parsePoint("203,671")).toEqual([203, 671]);
    expect(parseMeasure("850,1092,850,764,0.78")).toEqual({
      from: [850, 1092],
      to: [850, 764],
      metres: 0.78,
    });
  });

  it("shows the form it wants when it refuses one", () => {
    expect(() => parsePoint("203")).toThrow(/A point is x,y/);
    expect(() => parsePoint("203,-4")).toThrow(/A point is x,y/);
    expect(() => parseMeasure("850,1092,850,764")).toThrow(/fromX,fromY,toX,toY,metres/);
    expect(() => parseMeasure("850,1092,850,764,0")).toThrow(/metres from 0.01 to 100/);
    expect(() => parseMeasure("850,1092,850,764,101")).toThrow(/metres from 0.01 to 100/);
  });
});

const measure = { from: [1, 9], to: [1, 2], metres: 1 };
const layout = (picture: string, set: object) => ({
  kind: "local",
  operation: "layout",
  mediaType: "image",
  inputs: { picture: `__konte:${picture}__`, camera: {}, set, width: 8, height: 4 },
});

describe("agreedMeasure", () => {
  const read = (...sets: object[]) =>
    agreedMeasure(
      {
        reference: {
          topLevelAssets: Object.fromEntries(
            sets.map((set, i) => [`l${i}`, layout("reference:study", set)]),
          ),
          shots: [],
        } as never,
      },
      "reference:study",
    );

  it("takes the one measure the layouts share, however each writes it", () => {
    const { from, to, metres } = measure;
    expect(read({ measure }, { measure: { metres, to, from } })?.measure).toEqual(measure);
    expect(read()).toBeNull();
    expect(read({})).toBeNull();
  });

  it("refuses layouts measured apart", () => {
    expect(() => read({ measure }, { measure: { ...measure, metres: 2 } })).toThrow(
      /reference:l0, reference:l1.*pass --measure/,
    );
    expect(() => read({ measure }, {})).toThrow(/measure it differently/);
  });
});

describe("layoutMeasures", () => {
  it("finds the layouts drawn from the picture, and what each measures it by", () => {
    const reference = {
      topLevelAssets: {
        corner: layout("reference:study", { measure }),
        reverse: layout("reference:study", {}),
        yard: layout("reference:yard", { measure }),
      },
      shots: [],
    };
    expect(layoutMeasures({ reference: reference as never }, "reference:study")).toEqual([
      { address: "reference:corner", measure },
      { address: "reference:reverse", measure: undefined },
    ]);
  });
});
