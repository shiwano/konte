import * as fs from "node:fs";
import * as path from "node:path";
import { hashFile, sha256Hex } from "./content-hash.js";
import { KonteError } from "./errors.js";
import { makeWorkTmpDir } from "./exec-file.js";
import {
  poseFigure,
  type FigureAdjust,
  type FigureLook,
  type FigurePose,
  type HeldThing,
  type SitLegs,
  type StandLegs,
} from "./layout-figure.js";
import { DEPTH_MODEL } from "./depth-model.js";
import { estimatePointMap, type PointMap } from "./point-map.js";
import { readRgbImage, writePng, type RgbImage } from "./rgb-image.js";
import {
  boxMesh,
  directionToRoom,
  dropGrazing,
  dropInside,
  pointMapMesh,
  renderColor,
  roomFrame,
  scaleMesh,
  toRoom,
  type Backdrop,
  type Block,
  type Box,
  type Camera,
  type Mesh,
  type Vec3,
} from "./view-scene.js";
import { add, apply, rotationY, sub } from "./vec3.js";

// A layout: a location's picture lifted to a mesh by monocular depth, what it does not show built
// in plain blocks, and the whole drawn from another camera. What neither holds is left flat grey.

/** A pixel of the picture. */
export type PicturePoint = [x: number, y: number];

/**
 * One real height, which sets the room's scale: `from` a pixel on the floor, `to` one straight above
 * it on the same thing, `metres` the height between them.
 */
export type LayoutMeasure = { from: PicturePoint; to: PicturePoint; metres: number };

export const MEASURE_METRES = { min: 0.01, max: 100 };

/** What a location's picture does not say about its room, in metres of the room's frame. */
export type LayoutSet = { measure?: LayoutMeasure; drop?: Box[]; blocks?: Block[] };

/** A pixel of the picture, standing for what it shows, or a place in the room in metres. */
type LayoutPoint = PicturePoint | Vec3;

/**
 * A person in the room. `standAt` is the floor under a standing one, `seatAt` a place on the seat of
 * a seated one. `facing` is degrees from the picture's camera: 0 toward it, positive toward the
 * picture's right. `legs` names how they are placed, `together` when absent — `crossedL` the left
 * over the right, `stepL` the left ahead; `crossLegged`, `kneeling` and `kneesUp` rest on the seat
 * itself, the floor or a couch. `hands` puts its own left or right hand on a thing, over what `arms`
 * and `holds` say, the body leaning as far as that needs; `feet` stands a foot on one, over `legs`.
 * `looksAt` turns the head. `adjust` moves what all of these give.
 */
export type LayoutFigure = {
  look: FigureLook;
  facing: number;
  holds?: HeldThing;
  hands?: { L?: LayoutPoint; R?: LayoutPoint };
  feet?: { L?: LayoutPoint; R?: LayoutPoint };
  looksAt?: LayoutPoint;
  adjust?: FigureAdjust;
} & (
  | { pose: "stand"; standAt: LayoutPoint; legs?: StandLegs; arms?: "down" }
  | { pose: "sit"; seatAt: LayoutPoint; legs?: SitLegs; arms?: "down" | "lap" }
);

/**
 * `about` is the point the camera turns around and looks at — a pixel of the picture, or a place in
 * the room in metres — and `aim` the height it looks at there instead. `yaw` turns it from the
 * picture's camera in degrees, rightward; `distance` is how far off it stands on the floor, `eye`
 * how high (the picture camera's height when absent). What is nearer than `near` is not drawn.
 */
export type LayoutCamera = {
  about: PicturePoint | Vec3;
  yaw: number;
  distance: number;
  eye?: number;
  aim?: number;
  fovY: number;
  near?: number;
};

/** A window of the picture, in its pixels, from the picture's own camera; people stand in it. */
export type LayoutCrop = { crop: [x: number, y: number, width: number, height: number] };

const GRAZING_COS = 0.15;
const BACKGROUND: Vec3 = [128, 128, 128];
const LAYOUT_PIXELS = 1424 * 712;
// The share of its depth a pixel's neighbours may lie across before it reads as an edge.
const EDGE_SPAN = 0.1;
const EDGE_REACH = 3;
// How far into a surface of the picture a person still draws, in metres: feet on the floor and a
// body in its chair lie on what the depth model read.
const TOUCHING = 0.03;
// How far a placed hand's wrist stands over what it lies on.
const HAND_OVER = 0.04;

/** A layout's default size: `canvas`'s aspect at about a megapixel, both sides even. */
export function layoutSize(canvas: { width: number; height: number }): {
  width: number;
  height: number;
} {
  const k = Math.sqrt(LAYOUT_PIXELS / (canvas.width * canvas.height));
  const even = (n: number): number => Math.max(2, 2 * Math.round((n * k) / 2));
  return { width: even(canvas.width), height: even(canvas.height) };
}

const RAD = Math.PI / 180;

/** The camera standing off `target` as `pose` says, `eye` the height of the picture's. */
export function layoutCamera(pose: LayoutCamera, target: Vec3, eye: number): Camera {
  const aim: Vec3 = [target[0], pose.aim ?? target[1], target[2]];
  const rise = (pose.eye ?? eye) - aim[1];
  const reach = Math.hypot(pose.distance, rise);
  if (reach < 1e-6) {
    throw new KonteError(
      "GENERATION_FAILED",
      "The layout's camera stands on the point it looks at. Give it a distance, or an eye above or " +
        "below that point.",
    );
  }
  const side: [number, number] = [Math.sin(pose.yaw * RAD), Math.cos(pose.yaw * RAD)];
  return {
    position: [aim[0] + side[0] * pose.distance, aim[1] + rise, aim[2] + side[1] * pose.distance],
    target: aim,
    up: [(-side[0] * rise) / reach, pose.distance / reach, (-side[1] * rise) / reach],
    fovY: pose.fovY,
    near: pose.near,
  };
}

const inFlight = new Map<string, Promise<PointMap>>();

const HEADER_BYTES = 12;

function toHalf(map: PointMap): { map: PointMap; half: Float16Array } {
  const half = new Float16Array(map.points);
  return { map: { ...map, points: Float32Array.from(half) }, half };
}

// ggen reads a PNG alone, so any other picture goes to it as the one decoded here.
async function estimatePicture(within: string, file: string, picture: RgbImage): Promise<PointMap> {
  if (path.extname(file).toLowerCase() === ".png") return estimatePointMap(within, file);
  const dir = await makeWorkTmpDir("konte-picture-");
  try {
    const png = path.join(dir, "picture.png");
    await writePng(picture, png);
    return await estimatePointMap(within, png);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * `file`'s point map, its points rounded to float16 whether read or computed, kept under `cacheDir`
 * by the file's content and the model.
 */
async function cachedPointMap(
  within: string,
  file: string,
  picture: RgbImage,
  cacheDir: string | undefined,
): Promise<PointMap> {
  if (!cacheDir) return toHalf(await estimatePicture(within, file, picture)).map;
  const key = sha256Hex(await hashFile(file), DEPTH_MODEL);
  const cached = path.join(cacheDir, `${key}.f16`);
  if (fs.existsSync(cached)) {
    const bytes = fs.readFileSync(cached);
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length);
    const [width, height, solvedFovX] = new Float32Array(buffer, 0, 3);
    return {
      width: width!,
      height: height!,
      fovX: solvedFovX!,
      points: Float32Array.from(new Float16Array(buffer, HEADER_BYTES)),
    };
  }
  const pending = inFlight.get(key);
  if (pending) return pending;
  const run = (async () => {
    const { map, half } = toHalf(await estimatePicture(within, file, picture));
    const out = new Uint8Array(HEADER_BYTES + half.byteLength);
    out.set(new Uint8Array(Float32Array.from([map.width, map.height, map.fovX]).buffer));
    out.set(new Uint8Array(half.buffer), HEADER_BYTES);
    fs.mkdirSync(cacheDir, { recursive: true });
    const staging = `${cached}.${process.pid}.tmp`;
    fs.writeFileSync(staging, out);
    fs.renameSync(staging, cached);
    return map;
  })().finally(() => inFlight.delete(key));
  inFlight.set(key, run);
  return run;
}

/** What one pixel of the picture shows, in the room's metres. */
type RoomPoint = {
  position: Vec3;
  // The nearest and farthest the surfaces around the pixel lie, when they are apart.
  edge?: { near: number; far: number };
};

export type PictureRoom = {
  width: number;
  height: number;
  // The picture's surfaces: floor at y = 0, +y up, its camera on the y axis looking down -z.
  mesh: Mesh;
  // The picture camera's height.
  eye: number;
  at(point: PicturePoint): RoomPoint;
  // Where the floor lies under a pixel, whatever stands in front of it.
  floorAt(point: PicturePoint): Vec3;
  // The picture's own camera, drawing `window` of its frame, and the picture behind it.
  own(window: LayoutCrop["crop"]): { camera: Camera; behind: Backdrop };
};

/** The room `map` reads out of `picture`, scaled to `measure`. */
export function pictureRoom(
  map: PointMap,
  picture: RgbImage,
  measure: LayoutMeasure | undefined,
): PictureRoom {
  const { width, height } = map;
  const surfaces = dropGrazing(pointMapMesh(map, picture), GRAZING_COS);
  if (surfaces.indices.length === 0) {
    throw new KonteError(
      "GENERATION_FAILED",
      "The depth model found no surface in the picture, so it cannot be drawn from another " +
        "camera. Make the image without a layout of it.",
    );
  }
  const { mesh, frame } = roomFrame(surfaces);
  const focal = width / 2 / Math.tan((map.fovX / 2) * RAD);
  const ray = ([x, y]: PicturePoint): Vec3 =>
    directionToRoom(frame, [
      (Math.floor(x) + 0.5 - width / 2) / focal,
      (height / 2 - Math.floor(y) - 0.5) / focal,
      -1,
    ]);

  const inside = ([x, y]: PicturePoint, name: string): void => {
    if (x >= 0 && y >= 0 && x < width && y < height) return;
    throw new KonteError(
      "VALIDATION_FAILED",
      `${name} ${x},${y} is outside the picture, which is ${width}x${height}`,
    );
  };

  const scaleOf = (m: LayoutMeasure): number => {
    inside(m.from, "measure.from");
    inside(m.to, "measure.to");
    const down = ray(m.from);
    if (down[1] >= 0 || down[2] >= 0) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `measure.from ${m.from.join(",")} is not on the floor: it lies at or above the picture's ` +
          "horizon",
      );
    }
    const foot = (-frame.eye / down[1]) * down[2];
    const up = ray(m.to);
    const top = frame.eye + (up[1] * foot) / up[2];
    if (!(top > 0)) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `measure.to ${m.to.join(",")} is not above measure.from ${m.from.join(",")}`,
      );
    }
    return m.metres / top;
  };
  const scale = measure ? scaleOf(measure) : 1;

  const at = (point: PicturePoint): RoomPoint => {
    inside(point, "The point");
    const px = Math.floor(point[0]);
    const py = Math.floor(point[1]);
    const k = (py * width + px) * 3;
    if (!Number.isFinite(map.points[k + 2]!)) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `The depth model saw no surface at ${point.join(",")}. Pick a pixel on something solid.`,
      );
    }
    const p = toRoom(frame, [map.points[k]!, -map.points[k + 1]!, -map.points[k + 2]!]);
    let near = Infinity;
    let far = -Infinity;
    for (let y = Math.max(0, py - EDGE_REACH); y <= Math.min(height - 1, py + EDGE_REACH); y++) {
      for (let x = Math.max(0, px - EDGE_REACH); x <= Math.min(width - 1, px + EDGE_REACH); x++) {
        const z = map.points[(y * width + x) * 3 + 2]!;
        if (!Number.isFinite(z)) continue;
        near = Math.min(near, z);
        far = Math.max(far, z);
      }
    }
    return {
      position: [p[0] * scale, p[1] * scale, p[2] * scale],
      ...((far - near) / near > EDGE_SPAN && { edge: { near: near * scale, far: far * scale } }),
    };
  };

  const floorAt = (point: PicturePoint): Vec3 => {
    inside(point, "The point");
    const down = ray(point);
    if (down[1] >= 0 || down[2] >= 0) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `${point.join(",")} is not on the floor: it lies at or above the picture's horizon`,
      );
    }
    const k = (-frame.eye / down[1]) * scale;
    return [down[0] * k, 0, down[2] * k];
  };

  const own: PictureRoom["own"] = ([x, y, w, h]) => {
    if (x + w > width || y + h > height) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `camera.crop ${[x, y, w, h].join(",")} runs past the picture, which is ${width}x${height}`,
      );
    }
    const position: Vec3 = [0, frame.eye * scale, 0];
    const window = { x, y, width: w, height: h };
    return {
      camera: {
        position,
        target: add(position, directionToRoom(frame, [0, 0, -1])),
        up: directionToRoom(frame, [0, 1, 0]),
        fovY: (2 * Math.atan(height / 2 / focal)) / RAD,
        window: { ...window, of: { width, height } },
      },
      behind: {
        picture,
        window,
        depth: (px, py) => {
          const z = map.points[(py * width + px) * 3 + 2]!;
          return Number.isFinite(z) ? z * scale + TOUCHING : Infinity;
        },
      },
    };
  };

  return {
    width,
    height,
    mesh: scaleMesh(mesh, scale),
    eye: frame.eye * scale,
    at,
    floorAt,
    own,
  };
}

/**
 * The room in the picture at `pictureFile`, its point map read through ggen for the workspace
 * `within` lies in and kept under `cacheDir`.
 */
export async function readPictureRoom(options: {
  within: string;
  pictureFile: string;
  measure?: LayoutMeasure;
  cacheDir?: string;
}): Promise<PictureRoom> {
  const picture = await readRgbImage(options.pictureFile);
  const map = await cachedPointMap(options.within, options.pictureFile, picture, options.cacheDir);
  if (map.width !== picture.width || map.height !== picture.height) {
    throw new KonteError(
      "GENERATION_FAILED",
      `The depth model read ${options.pictureFile} as ${map.width}x${map.height}, but it is ` +
        `${picture.width}x${picture.height}`,
    );
  }
  return pictureRoom(map, picture, options.measure);
}

const cm = (metres: number): string => `${Math.round(metres * 100)} cm`;

// One person's meshes, and what to know of how it came out.
function placeFigure(
  room: PictureRoom,
  figure: LayoutFigure,
  name: string,
): { meshes: Mesh[]; notes: string[] } {
  const notes: string[] = [];
  const on = (point: LayoutPoint, what: string): Vec3 => {
    if (point.length === 3) return point;
    const { position, edge } = room.at(point);
    if (edge) {
      notes.push(
        `${name}.${what} ${point.join(",")} is on an edge, surfaces ${edge.near.toFixed(2)} and ` +
          `${edge.far.toFixed(2)} m off: it may have read what stands behind. Aim further inside ` +
          "the thing.",
      );
    }
    return position;
  };
  let at: Vec3;
  let posture: FigurePose;
  if (figure.pose === "sit") {
    const [x, y, z] = on(figure.seatAt, "seatAt");
    at = [x, 0, z];
    posture = { seat: Math.max(0, y), legs: figure.legs };
  } else {
    const { standAt } = figure;
    const [x, , z] = standAt.length === 3 ? standAt : room.floorAt(standAt);
    at = [x, 0, z];
    posture = { legs: figure.legs };
  }
  const facing = figure.facing * RAD;
  const turnBack = rotationY(-facing);
  const own = (p: Vec3): Vec3 => apply(turnBack, sub(p, at));
  const hands: { L?: Vec3; R?: Vec3 } = {};
  const feet: { L?: Vec3; R?: Vec3 } = {};
  for (const side of ["L", "R"] as const) {
    const hand = figure.hands?.[side];
    if (hand) hands[side] = own(add(on(hand, `hands.${side}`), [0, HAND_OVER, 0]));
    const foot = figure.feet?.[side];
    if (foot) feet[side] = own(on(foot, `feet.${side}`));
  }
  const { meshes, lean, short } = poseFigure(
    figure.look,
    {
      ...posture,
      hands,
      feet,
      arms: figure.arms,
      holds: figure.holds,
      looksAt: figure.looksAt && own(on(figure.looksAt, "looksAt")),
      adjust: figure.adjust,
    },
    at,
    facing,
  );
  for (const [limb, miss] of Object.entries(short)) {
    notes.push(
      `${name}.${limb} ends ${cm(miss)} short of its place, the body leaning ` +
        `${Math.round(lean / RAD)}°. Stand it closer or turn it toward the thing.`,
    );
  }
  return { meshes, notes };
}

export type Layout = { image: RgbImage; notes: string[] };

/**
 * `room` without what `set` drops, with what it builds and the people in it, drawn from `camera`. A
 * crop shows the picture as it is, so it draws neither the drops nor the blocks.
 */
export function drawLayout(
  room: PictureRoom,
  camera: LayoutCamera | LayoutCrop,
  set: LayoutSet,
  size: { width: number; height: number },
  figures: readonly LayoutFigure[] = [],
): Layout {
  const placed = figures.map((figure, i) => placeFigure(room, figure, `figures[${i}]`));
  const people = placed.flatMap((p) => p.meshes);
  const notes = placed.flatMap((p) => p.notes);
  if ("crop" in camera) {
    const { camera: own, behind } = room.own(camera.crop);
    return { image: renderColor(people, own, size, behind), notes };
  }
  const target = camera.about.length === 3 ? camera.about : room.at(camera.about).position;
  const meshes = [
    dropInside(room.mesh, set.drop ?? []),
    ...(set.blocks ?? []).map(boxMesh),
    ...people,
  ];
  return {
    image: renderColor(meshes, layoutCamera(camera, target, room.eye), size, BACKGROUND),
    notes,
  };
}

/** Draws the layout of the picture at `pictureFile` into `outputFile`, and says what to know of it. */
export async function renderLayout(options: {
  within: string;
  pictureFile: string;
  camera: LayoutCamera | LayoutCrop;
  set: LayoutSet;
  figures?: readonly LayoutFigure[];
  size: { width: number; height: number };
  outputFile: string;
  cacheDir?: string;
}): Promise<{ notes: string[] }> {
  const room = await readPictureRoom({
    within: options.within,
    pictureFile: options.pictureFile,
    measure: options.set.measure,
    cacheDir: options.cacheDir,
  });
  const { image, notes } = drawLayout(
    room,
    options.camera,
    options.set,
    options.size,
    options.figures,
  );
  await writePng(image, options.outputFile);
  return { notes };
}
