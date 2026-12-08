import { KonteError } from "../errors.js";
import { formatSeconds } from "../format-duration.js";
import { estimateSpeechSec } from "../speech-duration.js";
import { GRID_HOLD_OVERRUN, OVERFLOW_FLOOR } from "./clip-length-collect.js";
import type { AdapterInputDefault, AdapterInputGrid, AdapterInputType } from "./comfy-asset.js";
import type { BuildFormat } from "./shot-context.js";
import { cutSpokenCues } from "./spoken-cues.js";

// What resolving an input's value reads of its declaration, whatever backend it is written to.
export interface ResolvableInput {
  type: AdapterInputType;
  default?: AdapterInputDefault;
  grid?: AdapterInputGrid;
  max?: number;
  clock?: number;
  fill?: "speech";
  required?: boolean;
}

const GRID_TYPES = new Set<AdapterInputType>([
  "number",
  "width",
  "height",
  "fps",
  "frames",
  "seconds",
]);

/**
 * How many of an input's units make one second of clip, or undefined when the input is not a clip
 * length.
 */
export function clipUnitsPerSecond(def: ResolvableInput): number | undefined {
  if (def.type === "seconds") return 1;
  if (def.type === "frames") return def.clock;
  return undefined;
}

// A grid on a non-numeric input and a clock on anything but a frame count never reach the resolved
// value, yet both are reported by `adapter show`. Rejected where the adapter is declared, as
// `fixed` inputs are.
export function assertResolvableInputs(inputs: Record<string, ResolvableInput>): void {
  // A clip has one length, however it is spelled. Two would leave which of them the shot is
  // measured against to the order they happen to be declared in.
  const lengths = Object.entries(inputs).filter(([, d]) => clipUnitsPerSecond(d) !== undefined);
  if (lengths.length > 1) {
    throw new KonteError(
      "VALIDATION_FAILED",
      `Inputs ${lengths.map(([k]) => `"${k}"`).join(" and ")} each give the clip's length, and a clip has one`,
    );
  }
  for (const [key, def] of Object.entries(inputs)) {
    if (def.clock !== undefined) {
      if (def.type !== "frames") {
        throw new KonteError(
          "VALIDATION_FAILED",
          `Input "${key}" is typed "${def.type}", so its clock is never read — only a "frames" input counts on one`,
        );
      }
      if (!Number.isFinite(def.clock) || def.clock <= 0) {
        throw new KonteError(
          "VALIDATION_FAILED",
          `Input "${key}" needs a positive clock, got ${def.clock}`,
        );
      }
    }
    if (def.fill !== undefined && clipUnitsPerSecond(def) === undefined) {
      throw new KonteError(
        "VALIDATION_FAILED",
        def.type === "frames"
          ? `Input "${key}" fills from the words, so it needs the clock they are counted on`
          : `Input "${key}" is typed "${def.type}", so it has nothing to fill — only a clip's length is derived`,
      );
    }
    if (def.max !== undefined) {
      if (!GRID_TYPES.has(def.type)) {
        throw new KonteError(
          "VALIDATION_FAILED",
          `Input "${key}" is typed "${def.type}", so its max is never enforced — only a number carries a ceiling`,
        );
      }
      if (!Number.isFinite(def.max)) {
        throw new KonteError(
          "VALIDATION_FAILED",
          `Input "${key}" needs a finite max, got ${def.max}`,
        );
      }
    }
    if (!def.grid) continue;
    if (!GRID_TYPES.has(def.type)) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Input "${key}" is typed "${def.type}", so its grid is never applied — only a number lands on one`,
      );
    }
    const { step, offset } = def.grid;
    if (!Number.isSafeInteger(step) || step <= 0) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Input "${key}" needs a positive integer grid step, got ${step}`,
      );
    }
    if (offset !== undefined && (!Number.isSafeInteger(offset) || offset < 0)) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Input "${key}" needs a non-negative integer grid offset, got ${offset}`,
      );
    }
  }
}

export function assertDerivedInputs(
  derive: Record<string, unknown>,
  inputs: Record<string, ResolvableInput>,
): void {
  for (const key of Object.keys(derive)) {
    const def = inputs[key];
    if (!def)
      throw new KonteError(
        "VALIDATION_FAILED",
        `Derive names input "${key}", which the adapter does not declare`,
      );
    if (def.type !== "string" && def.type !== "number" && def.type !== "boolean") {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Derived input "${key}" must be a string, number or boolean, not "${def.type}"`,
      );
    }
    if (def.required || def.default !== undefined) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `Derived input "${key}" cannot also be required or defaulted`,
      );
    }
  }
}

// Up, never down: a take under the canvas is enlarged when it is composed, and that costs detail
// no later stage can put back; a take under the shot leaves a gap the timeline cannot fill.
export function overMaxMessage(key: string, def: ResolvableInput, value: number): string {
  const seconds = (n: number): string =>
    def.clock ? ` (${formatSeconds(n / def.clock)} at ${def.clock}fps)` : "";
  return (
    `Input "${key}" resolves to ${value}${seconds(value)}, past this adapter's maximum of ` +
    `${def.max}${seconds(def.max!)}. Shorten the shot, or split it into segments and chain each ` +
    `one onto the frame the one before it ends on (adapters.videoFrame).`
  );
}

// The adapter must be able to read the words it derives a length from: either it takes them in an
// input of their own, or it marks where they are written inside its prompt.
export function assertSpeechFill(config: {
  inputs: Record<string, ResolvableInput>;
  spokenTextPattern?: RegExp;
}): void {
  const filled = Object.entries(config.inputs).filter(([, d]) => d.fill === "speech");
  if (filled.length === 0) return;
  const readable =
    config.spokenTextPattern !== undefined ||
    Object.values(config.inputs).some((d) => d.type === "spokenText");
  if (!readable) {
    throw new KonteError(
      "VALIDATION_FAILED",
      `Input "${filled[0]![0]}" fills from the words, but this adapter declares neither a ` +
        `"spokenText" input nor a spokenTextPattern, so it has no words to read`,
    );
  }
}

// The words one call hands the model: its `"spokenText"` inputs, else the lines marked inside its
// prompt (`spokenTextPattern`). Joined, because a call carrying two lines says both in one take.
export function spokenWordsOf(
  config: {
    inputs: Record<string, ResolvableInput>;
    spokenTextPattern?: RegExp;
    spokenCuePattern?: RegExp;
  },
  userInputs: Record<string, unknown>,
  resolveDefault: (d: AdapterInputDefault | undefined) => string | number | boolean | undefined,
): string {
  const valueOf = (key: string, def: ResolvableInput): string => {
    const raw = userInputs[key] ?? resolveDefault(def.default);
    return typeof raw === "string" ? raw : "";
  };
  const spoken = Object.entries(config.inputs)
    .filter(([, def]) => def.type === "spokenText")
    .map(([key, def]) => valueOf(key, def))
    .filter((v) => v !== "");
  if (spoken.length > 0) return cutSpokenCues(config.spokenCuePattern, spoken.join(" "));

  const pattern = config.spokenTextPattern;
  if (!pattern) return "";
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  const said: string[] = [];
  for (const [key, def] of Object.entries(config.inputs)) {
    if (def.type !== "prompt") continue;
    for (const match of valueOf(key, def).matchAll(new RegExp(pattern.source, flags))) {
      const line = (match[1] ?? "").trim();
      if (line !== "") said.push(line);
    }
  }
  return cutSpokenCues(config.spokenCuePattern, said.join(" "));
}

// The `width` and `height` inputs `minPixels` raises, or undefined where the adapter declares none.
export function assertMinPixels(config: {
  inputs: Record<string, ResolvableInput>;
  minPixels?: number;
}): readonly [string, string] | undefined {
  if (config.minPixels === undefined) return undefined;
  if (!Number.isFinite(config.minPixels) || config.minPixels <= 0) {
    throw new KonteError(
      "VALIDATION_FAILED",
      `minPixels needs a positive number, got ${config.minPixels}`,
    );
  }
  const keyOf = (type: "width" | "height"): string => {
    const keys = Object.entries(config.inputs)
      .filter(([, d]) => d.type === type)
      .map(([k]) => k);
    if (keys.length !== 1) {
      throw new KonteError(
        "VALIDATION_FAILED",
        `minPixels needs exactly one "${type}" input, found ${keys.length}`,
      );
    }
    return keys[0]!;
  };
  return [keyOf("width"), keyOf("height")];
}

// How far over `minPixels` a size may go to keep the aspect closer.
const MIN_PIXELS_SLACK = 1.1;

/**
 * A size of at least `minPixels` keeping the aspect, or undefined where `size` already holds that
 * many.
 */
export function raiseToPixels(
  size: { width: number; height: number },
  minPixels: number,
  grids: { width?: AdapterInputGrid; height?: AdapterInputGrid },
): { width: number; height: number } | undefined {
  if (!(size.width > 0 && size.height > 0)) {
    throw new KonteError(
      "INVALID_ADAPTER_INPUT",
      `The size resolves to ${size.width}×${size.height}, and a size raised to the adapter's ` +
        `${minPixels / 1_000_000}MP floor takes a positive width and height`,
    );
  }
  if (size.width * size.height >= minPixels) return undefined;
  const portrait = size.height > size.width;
  const [short, long] = portrait ? [size.width, size.height] : [size.height, size.width];
  const shortGrid = (portrait ? grids.width : grids.height) ?? { step: 1 };
  const longGrid = (portrait ? grids.height : grids.width) ?? { step: 1 };
  const aspect = long / short;
  let best: { s: number; l: number; stray: number } | undefined;
  for (let s = floorToGrid(Math.sqrt(minPixels / aspect), shortGrid); ; s += shortGrid.step) {
    const l = nearestOnGrid(s * aspect, longGrid);
    if (s * l < minPixels) continue;
    if (best && s * l > minPixels * MIN_PIXELS_SLACK) break;
    const stray = Math.abs(l / s - aspect);
    if (!best || stray < best.stray) best = { s, l, stray };
  }
  return portrait ? { width: best.s, height: best.l } : { width: best.l, height: best.s };
}

function nearestOnGrid(value: number, grid: AdapterInputGrid): number {
  const offset = grid.offset ?? 0;
  return Math.max(0, Math.round((value - offset) / grid.step)) * grid.step + offset;
}

// The largest grid point at or below `value` — how a derived count is held inside a window. The
// mirror of `snapToGrid`, which only ever raises.
export function floorToGrid(value: number, grid: AdapterInputGrid): number {
  const offset = grid.offset ?? 0;
  const steps = Math.max(0, Math.floor((value - offset) / grid.step));
  return steps * grid.step + offset;
}

/**
 * The clip length the words ask for, in the input's own unit, or undefined when there is no
 * language to rate them in. Held
 * inside the shot when one is in scope, so konte's own length never asks for a clip longer than the
 * span it plays in. Where the cue sits inside the shot is not known until the composition is built;
 * `tightenDerivedClipLengths` narrows it then.
 */
export function deriveSpeechLength(
  words: string,
  def: ResolvableInput,
  format: BuildFormat | undefined,
): { length: number; wantSec: number } | undefined {
  const perSecond = clipUnitsPerSecond(def);
  if (perSecond === undefined) return undefined;
  const wantSec = estimateSpeechSec(words, format?.typography?.lang);
  if (wantSec === null) return undefined;
  const grid = def.grid;
  const raw = wantSec * perSecond;
  let length = grid ? snapToGrid(raw, grid) : raw;
  if (format?.duration !== undefined) {
    const window = format.duration * perSecond;
    const limit = grid ? window + GRID_HOLD_OVERRUN * perSecond : window;
    const held = grid ? floorToGrid(limit, grid) : window;
    // A grid floors at its own offset, so the smallest count it can name may not fit either.
    // Nothing legal does then, and the words' own count stands: the load check reports the line the
    // author wrote rather than the stub konte would have shrunk it to.
    if (length > window + OVERFLOW_FLOOR * perSecond && held > 0 && held <= limit) length = held;
  }
  // A frame count is whole; seconds are not.
  return { length: def.type === "frames" ? Math.round(length) : length, wantSec };
}

export function snapToGrid(value: number, grid: AdapterInputGrid): number {
  const offset = grid.offset ?? 0;
  const steps = Math.max(0, Math.ceil((value - offset) / grid.step));
  return steps * grid.step + offset;
}

// The clip length a shot's duration asks for, in the input's own unit, or undefined when either is
// out of scope and the static default takes over. A frame count is whole; seconds are not.
export function resolveClipLength(
  perSecond: number | undefined,
  duration: number | undefined,
  def: ResolvableInput,
): number | undefined {
  if (perSecond === undefined || duration === undefined) return undefined;
  const length = duration * perSecond;
  return def.type === "frames" ? Math.round(length) : length;
}
