import { z } from "zod";
import { KonteError } from "../core/errors.js";
import { FIGURE_LEGS, FIGURE_PARTS } from "../core/layout-figure.js";
import type { LocalAssetDefinition } from "../core/types/index.js";

const dependency = z.string();
const picturePoint = z.tuple([z.number(), z.number()]);
const roomPoint = z.tuple([z.number(), z.number(), z.number()]);

const layoutPoint = z.union([picturePoint, roomPoint]);
const tinted = <T extends [string, ...string[]]>(names: T) =>
  z.union([
    z.tuple([z.enum(names), z.string()]),
    z.tuple([z.enum(names), z.string(), z.string().optional()]),
  ]);

const sided = <T extends z.ZodTypeAny>(value: T) =>
  z.object({ L: value.optional(), R: value.optional() }).optional();
const amounts = <K extends string>(...keys: K[]) =>
  z
    .object(
      Object.fromEntries(keys.map((key) => [key, z.number().optional()])) as Record<
        K,
        z.ZodOptional<z.ZodNumber>
      >,
    )
    .strict();

const figureAdjust = z
  .object({
    hips: amounts("left", "up", "forward").optional(),
    torso: amounts("lean", "turn", "tilt").optional(),
    head: amounts("nod", "turn", "tilt").optional(),
    held: amounts("left", "up", "forward").optional(),
    hands: sided(amounts("out", "up", "forward")),
    elbows: sided(z.number()),
    feet: sided(amounts("out", "up", "forward")),
    knees: sided(z.number()),
    toes: sided(z.number()),
  })
  .strict();

const layoutFigure = z.intersection(
  z.object({
    look: z.object({
      body: z.enum(FIGURE_PARTS.body),
      height: z.number(),
      skin: z.string(),
      hair: z.tuple([z.enum(FIGURE_PARTS.hair), z.string()]),
      top: tinted(FIGURE_PARTS.top),
      bottom: z.tuple([z.enum(FIGURE_PARTS.bottom), z.string()]),
      legs: z.string().optional(),
      shoes: z.string().optional(),
      extras: z
        .array(
          z.union([
            z.tuple([z.enum(FIGURE_PARTS.extras)]),
            z.tuple([z.enum(FIGURE_PARTS.extras), z.string().optional()]),
          ]),
        )
        .optional(),
      attach: z.array(z.object({ at: roomPoint, size: roomPoint, color: z.string() })).optional(),
    }),
    facing: z.number(),
    holds: z
      .object({ size: roomPoint, color: z.string(), at: z.enum(["chest", "face"]) })
      .optional(),
    hands: sided(layoutPoint),
    feet: sided(layoutPoint),
    looksAt: layoutPoint.optional(),
    adjust: figureAdjust.optional(),
  }),
  z.union([
    z.object({
      pose: z.literal("stand"),
      standAt: layoutPoint,
      legs: z.enum(FIGURE_LEGS.stand).optional(),
      arms: z.literal("down").optional(),
    }),
    z.object({
      pose: z.literal("sit"),
      seatAt: layoutPoint,
      legs: z.enum(FIGURE_LEGS.sit).optional(),
      arms: z.enum(["down", "lap"]).optional(),
    }),
  ]),
);

const LOCAL_INPUTS = {
  resize: z.object({ image: dependency, width: z.number(), height: z.number() }),
  crop: z.object({
    image: dependency,
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number(),
    outWidth: z.number(),
    outHeight: z.number(),
  }),
  blank: z.object({ width: z.number(), height: z.number(), color: z.string().optional() }),
  trim: z.object({
    source: dependency,
    start: z.union([z.number(), z.literal("tail")]),
    duration: z.number(),
  }),
  retime: z.object({ source: dependency, duration: z.number(), waiver: z.string().optional() }),
  concat: z.object({ sources: z.array(dependency), crossfade: z.number() }),
  frame: z.object({ source: dependency, at: z.union([z.number(), z.literal("last")]) }),
  cutFrame: z.object({ shot: z.string(), at: z.number() }),
  layout: z.object({
    picture: dependency,
    // The depth model a moved camera or a crop with figures reads the picture by.
    depth: z.string().optional(),
    camera: z.union([
      z.object({ crop: z.tuple([z.number(), z.number(), z.number(), z.number()]) }),
      z.object({
        about: layoutPoint,
        yaw: z.number(),
        distance: z.number(),
        eye: z.number().optional(),
        aim: z.number().optional(),
        fovY: z.number(),
        near: z.number().optional(),
      }),
    ]),
    set: z
      .object({
        measure: z.object({ from: picturePoint, to: picturePoint, metres: z.number() }).optional(),
        drop: z.array(z.object({ min: roomPoint, max: roomPoint })).optional(),
        blocks: z
          .array(
            z.object({
              min: roomPoint,
              max: roomPoint,
              color: z.string(),
              yaw: z.number().optional(),
            }),
          )
          .optional(),
      })
      .optional(),
    figures: z.array(layoutFigure).optional(),
    width: z.number(),
    height: z.number(),
  }),
} satisfies Partial<Record<LocalAssetDefinition["operation"], z.ZodTypeAny>>;

type LocalOperation = keyof typeof LOCAL_INPUTS;

export type LocalInputs<O extends LocalOperation> = z.infer<(typeof LOCAL_INPUTS)[O]>;

// A definition built outside the DSL is refused here.
export function localInputs<O extends LocalOperation>(
  def: LocalAssetDefinition,
  operation: O,
): LocalInputs<O> {
  const result = LOCAL_INPUTS[operation].safeParse(def.inputs);
  if (!result.success) {
    throw new KonteError(
      "VALIDATION_FAILED",
      `A local ${operation} asset's inputs do not match it: ${result.error.message}`,
    );
  }
  return result.data as LocalInputs<O>;
}
