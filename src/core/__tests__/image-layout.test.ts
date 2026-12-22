import { describe, expect, it } from "vitest";
import { imageLayout, type ImageLayoutInputs } from "../dsl/adapters/index.js";
import { runInPlateDiscoveryMode } from "../dsl/shot-context.js";
import {
  drawLayout,
  layoutCamera,
  layoutSize,
  pictureRoom,
  type LayoutFigure,
  type LayoutSet,
} from "../image-layout.js";
import { DEPTH_MODEL } from "../depth-model.js";
import type { FigureLook } from "../layout-figure.js";
import type { PointMap } from "../point-map.js";
import type { RgbImage } from "../rgb-image.js";
import type { MediaAsset } from "../types/media.js";
import type { LocalAssetDefinition } from "../types/index.js";
import type { Vec3 } from "../view-scene.js";

const picture: MediaAsset<"image"> = { src: "__konte:reference:office__" };
const camera = { about: [362, 824] as [number, number], yaw: 38, distance: 2.7 };
const measured = { measure: { from: [10, 400], to: [10, 300], metres: 0.8 } } satisfies LayoutSet;

function define(inputs: { [K in keyof ImageLayoutInputs]?: unknown }): LocalAssetDefinition {
  const { result } = runInPlateDiscoveryMode(
    () =>
      imageLayout.createDefinition({
        picture,
        camera,
        set: measured,
        ...inputs,
      } as ImageLayoutInputs),
    { size: { width: 2496, height: 1248 } },
  );
  return result as LocalAssetDefinition;
}

describe("imageLayout", () => {
  it("holds the picture, the camera and the set, at the canvas's aspect", () => {
    const set = {
      ...measured,
      blocks: [{ min: [0, 0, -2], max: [1, 1, -1], color: "#2a2028" }],
    } satisfies LayoutSet;
    expect(define({ set })).toEqual({
      kind: "local",
      operation: "layout",
      mediaType: "image",
      deterministic: true,
      inputs: {
        picture: picture.src,
        camera: { ...camera, fovY: 45 },
        set,
        depth: DEPTH_MODEL,
        width: 1424,
        height: 712,
      },
    });
  });

  it("lets an explicit size override the canvas", () => {
    expect(define({ width: 800, height: 600 }).inputs).toMatchObject({ width: 800, height: 600 });
    expect(() => define({ width: 800.5, height: 600 })).toThrow(/width must be an integer > 0/);
  });

  it("demands a size where there is no canvas to take one from", () => {
    expect(() => imageLayout.createDefinition({ picture, camera, set: measured })).toThrow(
      /needs a width and height/,
    );
  });

  it("names the value it refuses", () => {
    expect(() => define({ camera: { ...camera, yaw: 270 } })).toThrow(/camera\.yaw must be/);
    expect(() => define({ camera: { ...camera, about: [1] } })).toThrow(
      /camera\.about must be 2 or 3 numbers/,
    );
    expect(() => define({ set: { drop: [{ min: [0, 0, 0], max: [1, 0, 1] }] } })).toThrow(
      /set\.drop\[0\] has no volume/,
    );
    expect(() =>
      define({ set: { blocks: [{ min: [0, 0, 0], max: [1, 1, 1], color: "red" }] } }),
    ).toThrow(/set\.blocks\[0\]\.color must be #rrggbb/);
    expect(() => define({ set: { measure: { from: [0, 9], to: [0, 1], metres: 0 } } })).toThrow(
      /set\.measure\.metres/,
    );
  });
});

describe("imageLayout from a moved camera", () => {
  it("refuses a set with nothing to scale the room by, and the type does too", () => {
    expect(() => define({ set: undefined })).toThrow(/needs the set's measure/);
    expect(() => define({ set: {} })).toThrow(/needs the set's measure/);
    // @ts-expect-error a moved camera needs a measure
    const refused: ImageLayoutInputs = { picture, camera, set: {} };
    expect(refused).toBeDefined();
  });
});

describe("imageLayout from the picture's own camera", () => {
  it("holds the window alone", () => {
    expect(define({ camera: { crop: [100, 50, 800, 400] } }).inputs).toEqual({
      picture: picture.src,
      camera: { crop: [100, 50, 800, 400] },
      width: 1424,
      height: 712,
    });
  });

  it("refuses a window that stretches, with the height that does not", () => {
    expect(() => define({ camera: { crop: [0, 0, 800, 600] } })).toThrow(
      /would stretch\. At that width its height is 400/,
    );
    expect(() => define({ camera: { crop: [0, 0, 800.5, 400] } })).toThrow(/whole pixels/);
    expect(() => define({ camera: { crop: [-1, 0, 800, 400] } })).toThrow(/whole pixels/);
  });

  it("holds none of the set it shares with a frame that has people in it", () => {
    const set = { measure: { from: [10, 400], to: [10, 300], metres: 0.8 } };
    const { inputs } = define({ camera: { crop: [0, 0, 800, 400] }, set });
    expect(inputs).not.toHaveProperty("set");
  });
});

const look: FigureLook = {
  body: "adult",
  height: 1.7,
  skin: "#e0b898",
  hair: ["short", "#202020"],
  top: ["shirt", "#ff0000"],
  bottom: ["trousers", "#0000ff"],
};
const measure = { from: [10, 400], to: [10, 300], metres: 0.8 };
const standing = { look, pose: "stand", standAt: [500, 700], facing: 0 };

describe("imageLayout with figures", () => {
  it("holds the figures, and only the measure of the set under a crop", () => {
    const blocks = [{ min: [0, 0, 0], max: [1, 1, 1], color: "#000000" }];
    const set = { measure, blocks };
    expect(define({ set, figures: [standing] }).inputs).toMatchObject({ set, figures: [standing] });
    const { inputs } = define({ camera: { crop: [0, 0, 800, 400] }, set, figures: [standing] });
    expect(inputs).toMatchObject({ set: { measure }, figures: [standing], depth: DEPTH_MODEL });
    expect(inputs.set).not.toHaveProperty("blocks");
  });

  it("refuses figures with nothing to size them by, and the type does too", () => {
    expect(() =>
      define({ camera: { crop: [0, 0, 800, 400] }, set: undefined, figures: [standing] }),
    ).toThrow(/need the set's measure/);
    // @ts-expect-error figures need a measure
    const refused: ImageLayoutInputs = { picture, camera, set: {}, figures: [] };
    expect(refused).toBeDefined();
  });

  it("names the part and the colour it refuses", () => {
    const wearing = (worn: object) => () =>
      define({ set: { measure }, figures: [{ ...standing, look: { ...look, ...worn } }] });
    expect(wearing({ hair: ["mohawk", "#202020"] })).toThrow(
      /figures\[0\]\.look\.hair must be one of short, balding, bob, long, bun, got "mohawk"/,
    );
    expect(wearing({ skin: "pink" })).toThrow(/figures\[0\]\.look\.skin must be #rrggbb/);
    // @ts-expect-error no such hair
    const refused: FigureLook = { ...look, hair: ["mohawk", "#202020"] };
    expect(refused).toBeDefined();
  });

  it("refuses legs the pose has none of, and an adjust past the body", () => {
    const posed = (pose: object) => () =>
      define({ set: { measure }, figures: [{ ...standing, ...pose }] });
    expect(posed({ legs: "crossedL" })).toThrow(
      /figures\[0\]\.legs must be one of together, apart, stepL, stepR, got "crossedL"/,
    );
    expect(posed({ adjust: { feet: { L: { forward: 15 } } } })).toThrow(
      /figures\[0\]\.adjust\.feet\.L\.forward must be a number from -1 to 1, got 15/,
    );
    expect(posed({ adjust: { knees: { R: 120 } } })).toThrow(/adjust\.knees\.R must be .* 90/);
    // @ts-expect-error a standing figure crosses no legs
    const refused: LayoutFigure = {
      look,
      pose: "stand",
      standAt: [5, 7],
      facing: 0,
      legs: "crossedL",
    };
    expect(refused).toBeDefined();
  });
});

describe("layoutSize", () => {
  it("keeps the canvas's aspect at about a megapixel", () => {
    expect(layoutSize({ width: 2496, height: 1248 })).toEqual({ width: 1424, height: 712 });
  });
});

describe("layoutCamera", () => {
  const about: Vec3 = [1, 0.5, -3];
  const pose = { about, yaw: 0, distance: 2, fovY: 45 };
  const close = (v: readonly number[], want: number[]): void =>
    v.forEach((x, i) => expect(x).toBeCloseTo(want[i]!));

  it("stands to the picture's right on a positive yaw, at the picture camera's height", () => {
    const at = layoutCamera({ ...pose, yaw: 90 }, about, 1.2);
    close(at.position, [3, 1.2, -3]);
    close(at.target, about);
  });

  it("looks at aim's height over the point, from its own eye", () => {
    const at = layoutCamera({ ...pose, eye: 1.6, aim: 1 }, about, 1.2);
    close(at.position, [1, 1.6, -1]);
    close(at.target, [1, 1, -3]);
  });

  it("looks straight down at no distance, the far wall up", () => {
    const at = layoutCamera({ ...pose, distance: 0, eye: 5 }, about, 1.2);
    close(at.position, [1, 5, -3]);
    close(at.up!, [0, 0, -1]);
  });

  it("refuses a camera standing on the point it looks at", () => {
    expect(() => layoutCamera({ ...pose, distance: 0, eye: 0.5 }, about, 1.2)).toThrow(
      /stands on the point/,
    );
  });
});

// A level camera 1 unit over a floor, a wall across it 4 units away.
function room(): { map: PointMap; image: RgbImage } {
  const width = 640;
  const height = 480;
  const focal = 320;
  const points = new Float32Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = (x + 0.5 - width / 2) / focal;
      const dy = (y + 0.5 - height / 2) / focal;
      const z = dy > 0.25 ? 1 / dy : 4;
      points.set([dx * z, dy * z, z], (y * width + x) * 3);
    }
  }
  return {
    map: { width, height, points, fovX: 90 },
    image: { width, height, data: new Uint8Array(width * height * 3).fill(200) },
  };
}

describe("pictureRoom", () => {
  const { map, image } = room();

  it("reads a pixel's place in the room, the floor at 0", () => {
    const read = pictureRoom(map, image, undefined);
    expect(read.eye).toBeCloseTo(1, 1);
    const floor = read.at([320, 450]).position;
    expect(floor[1]).toBeCloseTo(0, 1);
    expect(read.at([320, 100]).position[2]).toBeCloseTo(-4, 1);
  });

  it("scales the room to one measured height", () => {
    // The wall stands on the floor at y = 320; the camera's own height meets it at y = 240.
    const read = pictureRoom(map, image, { from: [320, 320], to: [320, 240], metres: 1.6 });
    expect(read.eye).toBeCloseTo(1.6, 1);
    expect(read.at([320, 100]).position[2]).toBeCloseTo(-6.4, 1);
  });

  it("measures the same height it reads back", () => {
    // A pole at depth 3 from the floor up, its top at y = 140.
    const points = Float32Array.from(map.points);
    for (let y = 140; y < 340; y++) {
      for (let x = 300; x < 340; x++) {
        points.set(
          [((x + 0.5 - 320) / 320) * 3, ((y + 0.5 - 240) / 320) * 3, 3],
          (y * 640 + x) * 3,
        );
      }
    }
    const from: [number, number] = [320, 346];
    const to: [number, number] = [320, 140];
    const read = pictureRoom({ ...map, points }, image, { from, to, metres: 2 });
    expect(read.at([320, 144]).position[1]).toBeCloseTo(2 - (4 / 206) * 2, 2);
  });

  it("refuses a measure that stands on no floor, and a pixel outside the picture", () => {
    expect(() => pictureRoom(map, image, { from: [320, 100], to: [320, 50], metres: 1 })).toThrow(
      /is not on the floor/,
    );
    expect(() => pictureRoom(map, image, { from: [320, 320], to: [320, 450], metres: 1 })).toThrow(
      /is not above/,
    );
    expect(() => pictureRoom(map, image, undefined).at([640, 4])).toThrow(/outside the picture/);
  });

  it("marks a pixel on the edge of a nearer thing", () => {
    const points = Float32Array.from(map.points);
    for (let y = 50; y < 150; y++) {
      for (let x = 100; x < 200; x++) points.set([0, 0, 2], (y * 640 + x) * 3);
    }
    const read = pictureRoom({ ...map, points }, image, undefined);
    expect(read.at([199, 100]).edge).toEqual({ near: 2, far: 4 });
    expect(read.at([150, 100]).edge).toBeUndefined();
  });
});

describe("drawLayout", () => {
  const { map, image } = room();
  const size = { width: 32, height: 24 };
  const pose = { about: [0, 1, -4] as Vec3, yaw: 0, distance: 4, fovY: 60 };
  const centre = (out: RgbImage): number[] => {
    const k = (12 * size.width + 16) * 3;
    return Array.from(out.data.slice(k, k + 3));
  };

  it("draws a block in front of the picture's surfaces and leaves a dropped one grey", () => {
    const read = pictureRoom(map, image, undefined);
    expect(centre(drawLayout(read, pose, {}, size).image)).toEqual([200, 200, 200]);
    const wall = { min: [-9, -1, -9] as Vec3, max: [9, 9, -3.5] as Vec3 };
    expect(centre(drawLayout(read, pose, { drop: [wall] }, size).image)).toEqual([128, 128, 128]);
    const block = {
      min: [-1, 0, -3] as Vec3,
      max: [1, 2, -2] as Vec3,
      color: "#204060",
    };
    expect(centre(drawLayout(read, pose, { blocks: [block] }, size).image)).toEqual([32, 64, 96]);
  });
  // The room holds a 4-unit wall; the figure is 1.7 tall, its eyes over the camera's.
  const figure: LayoutFigure = { look, pose: "stand", standAt: [0, 0, -3], facing: 0 };
  const whole = { crop: [0, 0, 640, 480] as [number, number, number, number] };
  const at = (out: RgbImage, x: number, y: number): number[] => {
    const k = (Math.floor(y * out.height) * out.width + Math.floor(x * out.width)) * 3;
    return Array.from(out.data.slice(k, k + 3));
  };
  const frame = { width: 320, height: 240 };

  it("stands a person in a window of the picture, sized by the room", () => {
    const read = pictureRoom(map, image, undefined);
    const { image: out, notes } = drawLayout(read, whole, {}, frame, [figure]);
    expect(notes).toEqual([]);
    // Its chest, 1.2 over the floor and 3 off, is 0.2 over the axis: y = 240 - 320 * 0.2 / 3.
    const [r, g, b] = at(out, 0.5, 219 / 480);
    expect(r).toBeGreaterThan(g! + 60);
    expect(r).toBeGreaterThan(b! + 60);
    expect(at(out, 0.1, 0.1)).toEqual([200, 200, 200]);
  });

  it("draws the same place in a narrower window", () => {
    const read = pictureRoom(map, image, undefined);
    const near = { crop: [240, 180, 160, 120] as [number, number, number, number] };
    const { image: out } = drawLayout(read, near, {}, frame, [figure]);
    const [r, g] = at(out, 0.5, (219 - 180) / 120);
    expect(r).toBeGreaterThan(g! + 60);
  });

  it("hides a person behind what the picture holds nearer", () => {
    const points = Float32Array.from(map.points);
    for (let y = 200; y < 300; y++) {
      for (let x = 280; x < 360; x++) {
        points.set(
          [((x + 0.5 - 320) / 320) * 2, ((y + 0.5 - 240) / 320) * 2, 2],
          (y * 640 + x) * 3,
        );
      }
    }
    const read = pictureRoom({ ...map, points }, image, undefined);
    const { image: out } = drawLayout(read, whole, {}, frame, [figure]);
    expect(at(out, 0.5, 219 / 480)).toEqual([200, 200, 200]);
  });

  it("says how far a hand falls short, and not when the body leans to it", () => {
    const read = pictureRoom(map, image, undefined);
    const reach = (z: number): string[] =>
      drawLayout(read, whole, {}, frame, [{ ...figure, hands: { R: [0, 1, z] } }]).notes;
    expect(reach(-2.4)).toEqual([]);
    expect(reach(-1)).toEqual([
      expect.stringMatching(/^figures\[0\]\.hands\.R ends \d+ cm short .* leaning 29°/),
    ]);
  });

  it("refuses feet over the horizon", () => {
    const read = pictureRoom(map, image, undefined);
    expect(() => drawLayout(read, whole, {}, frame, [{ ...figure, standAt: [320, 100] }])).toThrow(
      /not on the floor/,
    );
  });
});
