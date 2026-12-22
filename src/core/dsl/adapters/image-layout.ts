import type { MediaAsset } from "../../types/media.js";
import type { LocalAssetDefinition } from "../../types/index.js";
import { DEPTH_MODEL } from "../../depth-model.js";
import { KonteError } from "../../errors.js";
import {
  layoutSize,
  MEASURE_METRES,
  type LayoutCamera,
  type LayoutCrop,
  type LayoutFigure,
  type LayoutMeasure,
  type LayoutSet,
} from "../../image-layout.js";
import {
  FIGURE_LEGS,
  FIGURE_PARTS,
  type FigureAdjust,
  type FigureLook,
} from "../../layout-figure.js";
import { getActiveFormat } from "../shot-context.js";
import { ASSET_SITES, type AssetAdapter } from "../adapter.js";

export type { FigureLook } from "../../layout-figure.js";
export type { LayoutFigure, LayoutSet } from "../../image-layout.js";

type OrbitCamera = Omit<LayoutCamera, "fovY"> & { fovY?: number };

type MeasuredSet = LayoutSet & { measure: LayoutMeasure };

/** A setup's frame, which its plate's layout and its keyframes' share. */
export type LayoutFrame = {
  picture: MediaAsset<"image">;
  camera: OrbitCamera | LayoutCrop;
  set: MeasuredSet;
};

export type ImageLayoutInputs = {
  picture: MediaAsset<"image">;
  width?: number;
  height?: number;
} & (
  | { camera: LayoutCrop; set?: LayoutSet; figures?: undefined }
  | { camera: OrbitCamera | LayoutCrop; set: MeasuredSet; figures?: LayoutFigure[] }
);

// How far a crop's aspect may stand off the layout's before the picture reads as stretched.
const STRETCH = 0.02;

function refuse(message: string): never {
  throw new KonteError("VALIDATION_FAILED", message);
}

function assertRange(name: string, value: number, min: number, max: number): void {
  if (!Number.isFinite(value) || value < min || value > max) {
    refuse(`${name} must be a number from ${min} to ${max}, got ${String(value)}`);
  }
}

function assertPoint(name: string, point: readonly number[], lengths: readonly number[]): void {
  if (!lengths.includes(point.length) || !point.every(Number.isFinite)) {
    refuse(`${name} must be ${lengths.join(" or ")} numbers, got [${point.join(", ")}]`);
  }
}

function assertBox(name: string, box: { min: readonly number[]; max: readonly number[] }): void {
  assertPoint(`${name}.min`, box.min, [3]);
  assertPoint(`${name}.max`, box.max, [3]);
  if (box.min.some((v, i) => v >= box.max[i]!)) {
    refuse(
      `${name} has no volume: each of min [${box.min.join(", ")}] must be under max ` +
        `[${box.max.join(", ")}]`,
    );
  }
}

function assertColor(name: string, color: string | undefined): void {
  if (color !== undefined && !/^#[0-9a-f]{6}$/i.test(color)) {
    refuse(`${name} must be #rrggbb, got "${color}"`);
  }
}

function assertPart(name: string, part: string, list: readonly string[]): void {
  if (!list.includes(part)) refuse(`${name} must be one of ${list.join(", ")}, got "${part}"`);
}

function assertLook(name: string, look: FigureLook): void {
  assertPart(`${name}.body`, look.body, FIGURE_PARTS.body);
  assertRange(`${name}.height`, look.height, 0.3, 3);
  assertPart(`${name}.hair`, look.hair[0], FIGURE_PARTS.hair);
  assertPart(`${name}.top`, look.top[0], FIGURE_PARTS.top);
  assertPart(`${name}.bottom`, look.bottom[0], FIGURE_PARTS.bottom);
  assertColor(`${name}.skin`, look.skin);
  assertColor(`${name}.hair`, look.hair[1]);
  assertColor(`${name}.top`, look.top[1]);
  assertColor(`${name}.top`, look.top[2]);
  assertColor(`${name}.bottom`, look.bottom[1]);
  assertColor(`${name}.legs`, look.legs);
  assertColor(`${name}.shoes`, look.shoes);
  look.extras?.forEach(([extra, color], i) => {
    assertPart(`${name}.extras[${i}]`, extra, FIGURE_PARTS.extras);
    assertColor(`${name}.extras[${i}]`, color);
  });
  look.attach?.forEach((part, i) => {
    assertPoint(`${name}.attach[${i}].at`, part.at, [3]);
    assertPoint(`${name}.attach[${i}].size`, part.size, [3]);
    for (const size of part.size) assertRange(`${name}.attach[${i}].size`, size, 0.01, 10);
    assertColor(`${name}.attach[${i}].color`, part.color);
  });
}

// A shift is metres of the body, so one that reads as centimetres is refused; a turn is degrees.
function assertAdjust(name: string, adjust: FigureAdjust): void {
  const within = (key: string, amounts: object | undefined, most: number): void => {
    for (const [part, value] of Object.entries(amounts ?? {})) {
      if (value !== undefined) assertRange(`${name}.${key}.${part}`, value, -most, most);
    }
  };
  within("hips", adjust.hips, 1);
  within("held", adjust.held, 1);
  for (const side of ["L", "R"] as const) {
    within(`hands.${side}`, adjust.hands?.[side], 1);
    within(`feet.${side}`, adjust.feet?.[side], 1);
  }
  for (const key of ["torso", "head", "elbows", "knees", "toes"] as const) {
    within(key, adjust[key], 90);
  }
}

function assertFigure(name: string, figure: LayoutFigure): void {
  assertLook(`${name}.look`, figure.look);
  if (figure.pose === "sit") assertPoint(`${name}.seatAt`, figure.seatAt, [2, 3]);
  else assertPoint(`${name}.standAt`, figure.standAt, [2, 3]);
  if (figure.legs) assertPart(`${name}.legs`, figure.legs, FIGURE_LEGS[figure.pose]);
  assertRange(`${name}.facing`, figure.facing, -360, 360);
  if (figure.holds) {
    assertPoint(`${name}.holds.size`, figure.holds.size, [3]);
    for (const size of figure.holds.size) assertRange(`${name}.holds.size`, size, 0.001, 2);
    assertColor(`${name}.holds.color`, figure.holds.color);
  }
  for (const side of ["L", "R"] as const) {
    const point = figure.hands?.[side];
    if (point) assertPoint(`${name}.hands.${side}`, point, [2, 3]);
    const foot = figure.feet?.[side];
    if (foot) assertPoint(`${name}.feet.${side}`, foot, [2, 3]);
  }
  if (figure.looksAt) assertPoint(`${name}.looksAt`, figure.looksAt, [2, 3]);
  if (figure.adjust) assertAdjust(`${name}.adjust`, figure.adjust);
}

function assertSet(set: LayoutSet): void {
  if (set.measure) {
    assertPoint("set.measure.from", set.measure.from, [2]);
    assertPoint("set.measure.to", set.measure.to, [2]);
    assertRange("set.measure.metres", set.measure.metres, MEASURE_METRES.min, MEASURE_METRES.max);
  }
  set.drop?.forEach((box, i) => assertBox(`set.drop[${i}]`, box));
  set.blocks?.forEach((block, i) => {
    assertBox(`set.blocks[${i}]`, block);
    if (block.yaw !== undefined) assertRange(`set.blocks[${i}].yaw`, block.yaw, -360, 360);
    assertColor(`set.blocks[${i}].color`, block.color);
  });
}

function assertCrop(crop: LayoutCrop["crop"], size: { width: number; height: number }): void {
  if (crop.length !== 4 || !crop.every((n, i) => Number.isInteger(n) && n >= (i < 2 ? 0 : 1))) {
    refuse(
      `camera.crop must be [x, y, width, height] in whole pixels of the picture, got ` +
        `[${crop.join(", ")}]`,
    );
  }
  const [, , width, height] = crop;
  const aspect = size.width / size.height;
  if (Math.abs(width / height / aspect - 1) > STRETCH) {
    refuse(
      `camera.crop is ${width}x${height}, which the ${size.width}x${size.height} layout would ` +
        `stretch. At that width its height is ${Math.round(width / aspect)}.`,
    );
  }
}

function assertOrbit(camera: LayoutCamera): void {
  assertPoint("camera.about", camera.about, [2, 3]);
  assertRange("camera.yaw", camera.yaw, -180, 180);
  assertRange("camera.distance", camera.distance, 0, 100);
  if (camera.eye !== undefined) assertRange("camera.eye", camera.eye, 0, 100);
  if (camera.aim !== undefined) assertRange("camera.aim", camera.aim, 0, 100);
  assertRange("camera.fovY", camera.fovY, 5, 120);
  if (camera.near !== undefined) assertRange("camera.near", camera.near, 0.01, 100);
}

export const imageLayout: AssetAdapter<ImageLayoutInputs, "image"> = {
  type: "image",
  meta: {
    backend: "local",
    allowedIn: ASSET_SITES,
    mediaType: "image",
    description:
      "A location's picture seen from another camera, by monocular depth, with plain blocks for what " +
      "the picture does not show — a rough layout an image model paints over, which fixes the " +
      "camera, where the walls, windows and furniture stand, and how the people in it are posed.",
    ref: "layout",
    guide: "konte/guides/image-layout.md",
    inputs: {
      picture: {
        type: "image",
        required: true,
        description: "The location's view image, whole — a narrow crop of it loses the floor.",
      },
      camera: {
        type: "object",
        required: true,
        description:
          "{ about, yaw, distance, eye?, aim?, fovY?, near? } — turns around `about`, a pixel [x, y] of the picture or a place [x, y, z] in the room, and looks at it. Or { crop: [x, y, width, height] } — a window of the picture, from its own camera.",
      },
      set: {
        type: "object",
        required: false,
        description:
          "{ measure, drop?, blocks? } — the room's scale, the picture's surfaces to remove, and the blocks to stand in it. One per location. A crop without figures needs none; a crop with them reads only its `measure`.",
      },
      figures: {
        type: "object",
        required: false,
        description:
          "[{ look, pose, standAt | seatAt, facing, legs?, arms?, holds?, hands?, feet?, looksAt?, adjust? }] — people of plain parts, each point a pixel of the picture or a place in the room. `legs` and `arms` name the pose; `adjust` moves any part of it by metres or degrees. They need the set's `measure`, which sizes them.",
      },
      width: {
        type: "number",
        required: false,
        computed: true,
        description: "Defaults to the canvas's aspect at about a megapixel.",
      },
      height: { type: "number", required: false, computed: true },
    },
  },
  createDefinition(inputs: ImageLayoutInputs): LocalAssetDefinition {
    const canvas = getActiveFormat()?.size;
    const width = inputs.width ?? (canvas && layoutSize(canvas).width);
    const height = inputs.height ?? (canvas && layoutSize(canvas).height);
    if (width === undefined || height === undefined) {
      return refuse(
        "imageLayout needs a width and height. The stage this is declared in has no canvas to " +
          "take them from, so pass both.",
      );
    }
    for (const [name, value] of [
      ["width", width],
      ["height", height],
    ] as const) {
      if (!Number.isInteger(value) || value < 1) {
        refuse(`${name} must be an integer > 0 in pixels, got ${String(value)}`);
      }
    }
    const picture = inputs.picture.src;
    const layout = (drawn: Record<string, unknown>): LocalAssetDefinition => ({
      kind: "local",
      operation: "layout",
      mediaType: "image",
      deterministic: true,
      inputs: { picture, ...drawn, width, height },
    });
    const { set, figures } = inputs;
    if (set) assertSet(set);
    figures?.forEach((figure, i) => assertFigure(`figures[${i}]`, figure));
    if (figures?.length && !set?.measure) {
      refuse("figures need the set's measure: one real height, which sizes them against the room.");
    }
    const people = figures?.length ? { figures, measure: set!.measure! } : undefined;
    if ("crop" in inputs.camera) {
      const { crop } = inputs.camera;
      assertCrop(crop, { width, height });
      return layout({
        camera: { crop },
        ...(people && {
          set: { measure: people.measure },
          figures: people.figures,
          depth: DEPTH_MODEL,
        }),
      });
    }
    if (!set?.measure) {
      refuse(
        "A camera moved from the picture's needs the set's measure: one real height, which sets " +
          "the room's metres its distance, eye, drop and blocks are written in.",
      );
    }
    const camera: LayoutCamera = { ...inputs.camera, fovY: inputs.camera.fovY ?? 45 };
    assertOrbit(camera);
    return layout({
      camera,
      set,
      ...(people && { figures: people.figures }),
      depth: DEPTH_MODEL,
    });
  },
};
