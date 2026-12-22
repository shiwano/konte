import * as path from "node:path";
import type { Command } from "commander";
import { listAddresses, getAssetEntry } from "../../../core/definition-addresses.js";
import type { StageDefinitions } from "../../../core/definition-hashes.js";
import { parsePlaceholder } from "../../../core/dsl/shot-context.js";
import { KonteError } from "../../../core/errors.js";
import { ensureFfmpeg } from "../../../core/ffmpeg.js";
import {
  MEASURE_METRES,
  readPictureRoom,
  type LayoutMeasure,
  type LayoutSet,
  type PicturePoint,
} from "../../../core/image-layout.js";
import { inferMediaType } from "../../../core/media-type.js";
import { pointMapDir } from "../../../core/video-cache.js";
import { openProbeTargets } from "./resolve-arg.js";

function numbers(value: string, count: number): number[] | null {
  const parts = value.split(",").map((part) => part.trim());
  if (parts.length !== count || parts.some((part) => !/^\d+(\.\d+)?$/.test(part))) return null;
  return parts.map(Number);
}

export function parsePoint(value: string): PicturePoint {
  const point = numbers(value, 2);
  if (!point) {
    throw new KonteError(
      "INVALID_OPTION",
      `A point is x,y in the picture's pixels, got "${value}"`,
    );
  }
  return point as PicturePoint;
}

export function parseMeasure(value: string): LayoutMeasure {
  const parts = numbers(value, 5);
  if (!parts || parts[4]! < MEASURE_METRES.min || parts[4]! > MEASURE_METRES.max) {
    throw new KonteError(
      "INVALID_OPTION",
      `--measure takes fromX,fromY,toX,toY,metres (850,1092,850,764,0.78), the metres from ` +
        `${MEASURE_METRES.min} to ${MEASURE_METRES.max}, got "${value}"`,
    );
  }
  const [fromX, fromY, toX, toY, metres] = parts as [number, number, number, number, number];
  return { from: [fromX, fromY], to: [toX, toY], metres };
}

/** The measures the loaded stages' layouts of the picture at `address` are drawn to, by address. */
export function layoutMeasures(
  definitions: StageDefinitions,
  address: string,
): { address: string; measure: LayoutMeasure | undefined }[] {
  const out: { address: string; measure: LayoutMeasure | undefined }[] = [];
  for (const stage of ["reference", "animatic", "video"] as const) {
    const definition = definitions[stage];
    if (!definition) continue;
    for (const layout of listAddresses(definition, stage)) {
      const entry = getAssetEntry(definition, layout);
      if (entry.kind !== "local" || entry.operation !== "layout") continue;
      const { picture, set } = entry.inputs as { picture: string; set?: LayoutSet };
      if (set && parsePlaceholder(picture) === address)
        out.push({ address: layout, measure: set.measure });
    }
  }
  return out;
}

const measureKey = (m: LayoutMeasure | undefined): string =>
  m ? [...m.from, ...m.to, m.metres].join(",") : "";

export function agreedMeasure(
  definitions: StageDefinitions | null,
  address: string,
): { address: string; measure: LayoutMeasure } | null {
  const layouts = definitions ? layoutMeasures(definitions, address) : [];
  if (new Set(layouts.map((l) => measureKey(l.measure))).size > 1) {
    throw new KonteError(
      "INVALID_OPTION",
      `The layouts of ${address} measure it differently (${layouts.map((l) => l.address).join(", ")}). ` +
        "Give them one set, or pass --measure.",
    );
  }
  const first = layouts[0];
  return first?.measure ? { address: first.address, measure: first.measure } : null;
}

export function registerProbePointsCommand(program: Command): void {
  program
    .command("points <image> <x,y...>")
    .description("Read where the pixels of a location's picture lie in its room, in metres")
    .option(
      "--measure <fromX,fromY,toX,toY,metres>",
      "One real height to scale the room by: a pixel on the floor, one straight above it, the metres between",
    )
    .addHelpText(
      "after",
      `
Prints x, y and z in metres per pixel, in the frame an imageLayout's set is written in: x to the
picture's right, y up from the floor, z toward the picture's camera, which stands at x 0, z 0 — so
all it shows has a negative z. Writes nothing to the definition or state.

<image> is a variant id (v-…) or an address, standing for the take it resolves to. Each <x,y> is in
that image's own pixels. The room is scaled by --measure, else by the set.measure of the imageLayouts
drawn from the image, else left as the depth model reads it. A pixel on the edge of a thing is
marked: it may read what stands behind.

Examples:
  konte probe points reference:study 850,764 --measure 850,1092,850,764,0.78
                                                   A desk's top edge, the desk 0.78 m high
  konte probe points reference:study 203,671 560,900
                                                   Two pixels, at the scale its layouts are drawn to`,
    )
    .action(async (image: string, points: string[], opts: { measure?: string }) => {
      const pixels = points.map(parsePoint);
      const given = opts.measure === undefined ? null : parseMeasure(opts.measure);
      const { videoRoot, manager, definitions, variantIds, resolved } = await openProbeTargets(
        [image],
        { mediaKinds: ["image"], definitions: true },
      );
      if (resolved.some((entry) => entry.scope !== undefined)) {
        throw new KonteError(
          "INVALID_OPTION",
          `"${image}" is a scope — probe points takes one image, a variant id or an address`,
        );
      }
      const variantId = variantIds[0]!;
      const address = manager.resolveVariantAddress(variantId);
      const file = manager.getAssetState(address).variants?.[variantId]?.file;
      if (!file || inferMediaType(file) !== "image") {
        throw new KonteError(
          "INVALID_ASSET_TYPE",
          `${address} (${variantId}) is not a still image`,
        );
      }
      const declared = given ? null : agreedMeasure(definitions, address);
      await ensureFfmpeg();
      const room = await readPictureRoom({
        within: videoRoot,
        pictureFile: path.resolve(videoRoot, file),
        measure: given ?? declared?.measure,
        cacheDir: pointMapDir(videoRoot),
      });
      const rows = pixels.map((pixel) => ({ pixel, ...room.at(pixel) }));
      const label = Math.max(...pixels.map((p) => p.join(",").length));
      for (const { pixel, position, edge } of rows) {
        const [x, y, z] = position.map((v) => v.toFixed(2).padStart(6));
        console.log(
          `${pixel.join(",").padEnd(label)}  x ${x}  y ${y}  z ${z}` +
            (edge
              ? `  on an edge, surfaces ${edge.near.toFixed(2)} to ${edge.far.toFixed(2)} m away`
              : ""),
        );
      }
      if (!given && !declared) {
        console.log(
          "UNSCALED: these are not metres. Run it again with --measure before writing them.",
        );
      }
      console.error(
        `${address} is ${room.width}x${room.height}, its camera ${room.eye.toFixed(2)} m up, ` +
          (given
            ? "scaled by --measure — write the same pixels and metres as set.measure"
            : declared
              ? `scaled by the set.measure of ${declared.address}`
              : "unscaled"),
      );
    });
}
