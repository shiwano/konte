import { estimateGeometry, type PictureGeometry } from "../ggen/analyze.js";

/**
 * A point per pixel in the camera's frame — x right, y down, z forward — in units of the picture's
 * median depth, and `Infinity` on every coordinate where the model saw nothing. `fovX` is the
 * horizontal field of view in degrees.
 */
export type PointMap = { width: number; height: number; points: Float32Array; fovX: number };

/** The point map of the PNG `file`, read through ggen for the workspace `within` lies in. */
export async function estimatePointMap(within: string, file: string): Promise<PointMap> {
  return toPointMap(await estimateGeometry(within, file));
}

/**
 * `geometry` scaled so its median depth is 1, a point that is not in front of the camera dropped,
 * and x stretched by fx / fy so the one focal length fy projects every pixel.
 */
export function toPointMap(geometry: PictureGeometry): PointMap {
  const { width, height, points: raw, intrinsics } = geometry;
  const plane = width * height;
  const depths: number[] = [];
  for (let k = 0; k < plane; k++) {
    const z = raw[k * 3 + 2]!;
    if (Number.isFinite(z) && z > 0) depths.push(z);
  }
  depths.sort((a, b) => a - b);
  const median = depths[Math.floor(depths.length / 2)] ?? 1;
  const fy = intrinsics[1]![1]!;
  const stretch = intrinsics[0]![0]! / fy;
  const points = new Float32Array(plane * 3).fill(Infinity);
  for (let k = 0; k < plane; k++) {
    const z = raw[k * 3 + 2]!;
    if (!(Number.isFinite(z) && z > 0)) continue;
    points[k * 3] = (raw[k * 3]! * stretch) / median;
    points[k * 3 + 1] = raw[k * 3 + 1]! / median;
    points[k * 3 + 2] = z / median;
  }
  return { width, height, points, fovX: (2 * Math.atan(width / 2 / fy) * 180) / Math.PI };
}
