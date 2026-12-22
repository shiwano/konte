import { describe, expect, it } from "vitest";
import { toPointMap } from "../point-map.js";

function geometry(depths: number[], width: number, fx: number, fy = fx) {
  const height = depths.length / width;
  const points = new Float32Array(depths.length * 3);
  depths.forEach((z, k) => {
    points[k * 3] = (k % width) * z;
    points[k * 3 + 1] = Math.floor(k / width) * z;
    points[k * 3 + 2] = z;
  });
  return {
    width,
    height,
    points,
    intrinsics: [
      [fx, 0, width / 2],
      [0, fy, height / 2],
      [0, 0, 1],
    ],
  };
}

describe("toPointMap", () => {
  it("reads the field of view off the camera matrix", () => {
    const width = 4;
    const fx = width / 2 / Math.tan(((70 / 2) * Math.PI) / 180);
    expect(toPointMap(geometry([1, 2, 3, 4], width, fx)).fovX).toBeCloseTo(70, 5);
  });

  it("projects every pixel by the vertical focal length", () => {
    const width = 4;
    const map = toPointMap(geometry([1, 2, 3, 4], width, 2, 1));
    expect(map.fovX).toBeCloseTo((2 * Math.atan(width / 2) * 180) / Math.PI, 5);
    const k = 1;
    expect(map.points[k * 3]! / map.points[k * 3 + 2]!).toBeCloseTo(2, 6);
  });

  it("scales the points so the median depth is 1", () => {
    const { points } = toPointMap(geometry([2, 4, 6, 8], 2, 1));
    const expected = [0, 0, 2 / 6, 4 / 6, 0, 4 / 6, 0, 1, 1];
    Array.from(points.slice(0, 9)).forEach((v, i) => expect(v).toBeCloseTo(expected[i]!, 6));
  });

  it("drops a point that is not in front of the camera", () => {
    const { points } = toPointMap(geometry([0, -1, Number.NaN, 2], 2, 1));
    expect(Array.from(points.slice(0, 9)).every((v) => v === Infinity)).toBe(true);
    expect(Array.from(points.slice(9))).toEqual([1, 1, 1]);
  });
});
