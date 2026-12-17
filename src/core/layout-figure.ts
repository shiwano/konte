import { shadedMesh, type Mesh } from "./view-scene.js";
import {
  add,
  apply,
  cross,
  dot,
  length,
  lerp,
  mul,
  norm,
  rotationX,
  rotationY,
  rotationZ,
  scale,
  sub,
  type Mat3,
  type Vec3,
} from "./vec3.js";

// A person for a layout: a skeleton posed in figure space — +y up, +z where it faces, +x its own
// left, the floor at y = 0 — dressed from a fixed list of parts. Lengths of a build, and radii, are
// fractions of the figure's height.

type Build = {
  hip: number;
  hipWidth: number;
  shoulder: number;
  shoulderWidth: number;
  neck: number;
  head: number;
  arm: [number, number];
  leg: [number, number];
  ankle: number;
  hand: number;
  // How far the back rounds, in radians over its length.
  stoop: number;
  // How thick it is, against an adult.
  girth: number;
};

const ADULT: Build = {
  hip: 0.5,
  hipWidth: 0.048,
  shoulder: 0.31,
  shoulderWidth: 0.1,
  neck: 0.035,
  head: 0.066,
  arm: [0.165, 0.15],
  leg: [0.235, 0.225],
  ankle: 0.045,
  hand: 0.06,
  stoop: 0,
  girth: 1,
};

const BODY = {
  adult: ADULT,
  child: {
    ...ADULT,
    hip: 0.47,
    hipWidth: 0.045,
    shoulder: 0.29,
    shoulderWidth: 0.08,
    neck: 0.02,
    head: 0.088,
    arm: [0.15, 0.135],
    leg: [0.2, 0.19],
    ankle: 0.06,
    hand: 0.055,
  },
  elderly: { ...ADULT, stoop: 0.45, girth: 0.95 },
  stocky: { ...ADULT, hipWidth: 0.06, shoulderWidth: 0.115, neck: 0.02, girth: 1.45 },
} satisfies Record<string, Build>;

type Side = "L" | "R";
const SIDES = [
  ["L", 1],
  ["R", -1],
] as const;

const RAD = Math.PI / 180;
// The furthest a body leans by itself to reach, the step it tries, and the miss it accepts.
const MAX_REACH_LEAN = 0.5;
const LEAN_STEP = 0.05;
const REACHED = 0.03;
// The miss that shows in the picture.
const SHORT = 0.05;
// How far a head turns and dips from straight ahead, in radians.
const HEAD_YAW = 80 * RAD;
const HEAD_UP = 40 * RAD;
const HEAD_DOWN = 50 * RAD;

export type HeldThing = {
  /** Width, height and depth in metres. */
  size: Vec3;
  color: string;
  at: "chest" | "face";
};

// Where a foot goes and which way the knee points, [outward, up, forward]: `at` in lengths of the
// leg, from a sole flat on the ground under its own hip. `pitch` dips the toes, `toe` turns them out.
type Footing = { at: Vec3; knee?: Vec3; pitch?: number; toe?: number; off?: "seat" };
// `lift` raises the hips off the seat, in lengths of the leg.
type Stance = Record<Side, Footing> & { lift?: number };

const both = (footing: Footing): Stance => ({ L: footing, R: footing });
const AHEAD: Footing = { at: [0.15, 0, 0.3] };
const BEHIND: Footing = { at: [0, 0.07, -0.32], pitch: 32 };
const UNDER: Footing = { at: [-0.06, 0, 0.5] };
const OVER_KNEE: Footing = {
  at: [-0.3, -0.36, 0.72],
  knee: [0, 1, 0.3],
  pitch: 30,
  off: "seat",
};

const STAND = {
  together: { L: { at: [0, 0, 0.02] }, R: { at: [0, 0, -0.02] } },
  apart: both({ at: [0.2, 0, 0], toe: 10 }),
  stepL: { L: { ...AHEAD, at: [0, 0, 0.32] }, R: BEHIND },
  stepR: { L: BEHIND, R: { ...AHEAD, at: [0, 0, 0.32] } },
} satisfies Record<string, Stance>;

const SIT = {
  together: both({ at: [0, 0, 0.52] }),
  apart: both({ at: [0.22, 0, 0.5], knee: [0.6, 0.3, 1], toe: 15 }),
  crossedL: { L: OVER_KNEE, R: UNDER },
  crossedR: { L: UNDER, R: OVER_KNEE },
  stretched: both({ at: [0.02, 0, 2], pitch: -25 }),
  tucked: both({ at: [0, 0.06, 0.16], pitch: 32 }),
  crossLegged: {
    L: { at: [-0.26, -0.02, 0.42], knee: [1, 0.1, 0.45], toe: -75, off: "seat" },
    R: { at: [-0.26, -0.02, 0.28], knee: [1, 0.1, 0.45], toe: -75, off: "seat" },
  },
  kneeling: {
    ...both({ at: [-0.02, -0.02, -0.05], knee: [0.15, 0.1, 1], pitch: 165, off: "seat" }),
    lift: 0.2,
  },
  kneesUp: both({ at: [0, 0, 0.36], off: "seat" }),
} satisfies Record<string, Stance>;

export type StandLegs = keyof typeof STAND;
export type SitLegs = keyof typeof SIT;

type Shift = { out?: number; up?: number; forward?: number };
type BodyShift = { left?: number; up?: number; forward?: number };

/**
 * What a figure does beyond its named pose, each added to what the pose gives. Shifts are metres
 * and turns degrees, left and right its own. `hips` moves the body over feet that stay; `elbows` and
 * `knees` swing the joint outward while the hand or foot stays; `toes` turns them out. A `lean` is
 * forward, a `nod` down, a `turn` and a `tilt` to its left.
 */
export type FigureAdjust = {
  hips?: BodyShift;
  torso?: { lean?: number; turn?: number; tilt?: number };
  head?: { nod?: number; turn?: number; tilt?: number };
  held?: BodyShift;
  hands?: Partial<Record<Side, Shift>>;
  elbows?: Partial<Record<Side, number>>;
  feet?: Partial<Record<Side, Shift>>;
  knees?: Partial<Record<Side, number>>;
  toes?: Partial<Record<Side, number>>;
};

/** A pose in figure space, in metres: standing, or seated at the height of `seat`. */
export type FigurePose = {
  arms?: "down" | "lap";
  holds?: HeldThing;
  hands?: Partial<Record<Side, Vec3>>;
  // What each sole stands on.
  feet?: Partial<Record<Side, Vec3>>;
  looksAt?: Vec3;
  adjust?: FigureAdjust;
} & ({ seat?: undefined; legs?: StandLegs } | { seat: number; legs?: SitLegs });

type Limb = { root: Vec3; bend: Vec3; end: Vec3 };
type Spine = (t: number) => { p: Vec3; turn: Mat3 };
type Reach = `${"hands" | "feet"}.${Side}`;
type Joints = {
  build: Build;
  height: number;
  seated: boolean;
  hip: Vec3;
  spine: Spine;
  head: Vec3;
  headRotation: Mat3;
  // Which way the shoulders face.
  chestRotation: Mat3;
  arms: Record<Side, Limb & { tip: Vec3 }>;
  legs: Record<Side, Limb & { foot: Mat3 }>;
  grip: Vec3 | null;
  // How far each hand and foot that was given a place ends from it.
  misses: Partial<Record<Reach, number>>;
};

// The bend and end of a two-bone limb from `root` toward `target`, bending toward `pole`, then
// swung `swivel` radians about the line between its ends.
function limb(root: Vec3, target: Vec3, [l1, l2]: [number, number], pole: Vec3, swivel = 0): Limb {
  const reach = sub(target, root);
  const d = Math.min(Math.max(length(reach), Math.abs(l1 - l2) * 1.001, 1e-6), (l1 + l2) * 0.999);
  const dir = norm(reach);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const toPole = norm(sub(pole, scale(dir, dot(pole, dir))));
  const side = add(scale(toPole, Math.cos(swivel)), scale(cross(dir, toPole), Math.sin(swivel)));
  return {
    root,
    bend: add(add(root, scale(dir, a)), scale(side, h)),
    end: add(root, scale(dir, d)),
  };
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

const SPINE_STEPS = 12;

function stanceOf(pose: FigurePose): Stance {
  return pose.seat === undefined ? STAND[pose.legs ?? "together"] : SIT[pose.legs ?? "together"];
}

// `lean` is the body's whole bend at the hips, in radians.
function skeleton(look: FigureLook, pose: FigurePose, lean: number): Joints {
  const H = look.height;
  const build: Build = BODY[look.body];
  const m = (x: number): number => x * H;
  const { adjust = {}, seat, holds } = pose;
  // The legs reach the floor straight, whatever the build's lengths sum to.
  const straight = ((build.hip - 0.02 - build.ankle) * 1.003) / (build.leg[0] + build.leg[1]);
  const leg = build.leg.map((l) => m(l * straight)) as [number, number];
  const legLength = leg[0] + leg[1];
  const arm = build.arm.map(m) as [number, number];
  const stance = stanceOf(pose);
  const misses: Joints["misses"] = {};

  const thighDrop = seat === undefined ? m(0.02) : 0;
  const { left = 0, up: raised = 0, forward: ahead = 0 } = adjust.hips ?? {};
  const seated =
    seat === undefined ? null : seat + m(0.05) + (stance.lift ?? 0) * legLength + raised;
  const ankles = {} as Record<Side, Vec3>;
  for (const [side, k] of SIDES) {
    const { at, off } = stance[side];
    const ground = off === "seat" ? (seat ?? 0) : 0;
    const placed = pose.feet?.[side];
    const named: Vec3 = placed
      ? add(placed, [0, m(build.ankle), 0])
      : [
          k * (m(build.hipWidth * 1.15) + at[0] * legLength),
          Math.max(m(build.ankle) * 0.8, ground + m(build.ankle) + at[1] * legLength),
          at[2] * legLength,
        ];
    // Legs out to their full length end where the leg does.
    if (seated !== null && !placed) {
      const aside = named[0] - k * m(build.hipWidth) - left;
      const far = (legLength * 0.985) ** 2 - aside ** 2 - (named[1] - seated) ** 2;
      named[2] = Math.min(named[2], ahead + Math.sqrt(Math.max(0, far)));
    }
    const { out = 0, up = 0, forward = 0 } = adjust.feet?.[side] ?? {};
    const moved = add(named, [k * out, up, forward]);
    ankles[side] = [moved[0], Math.max(moved[1], Math.min(named[1], m(build.ankle))), moved[2]];
  }

  // Feet set wide bring the hips of a standing one down to them.
  let rise = seated ?? m(build.hip);
  if (seated === null) {
    for (const [side, k] of SIDES) {
      const [x, y, z] = ankles[side];
      const across = Math.hypot(x - k * m(build.hipWidth) - left, z - ahead);
      const tall = Math.sqrt(Math.max(0, (legLength * 0.998) ** 2 - across ** 2));
      rise = Math.min(rise, y + tall + thighDrop);
    }
    rise = Math.max(rise, m(build.hip * 0.55)) + raised;
  }
  const hip: Vec3 = [left, rise, ahead];

  const torso = adjust.torso ?? {};
  const tilt = (torso.tilt ?? 0) * RAD;
  const twist = (torso.turn ?? 0) * RAD;
  const bones: { p: Vec3; a: number }[] = [];
  let p = hip;
  for (let i = 0; i <= SPINE_STEPS; i++) {
    const a = lean + build.stoop * (i / SPINE_STEPS) * 1.6;
    bones.push({ p, a });
    const along = apply(rotationZ(-tilt), [0, Math.cos(a), Math.sin(a)]);
    p = add(p, scale(along, m(build.shoulder + 0.02) / SPINE_STEPS));
  }
  const spine: Spine = (t) => {
    const k = clamp(t * SPINE_STEPS, 0, SPINE_STEPS - 1e-6);
    const i = Math.floor(k);
    const [from, to] = [bones[i]!, bones[i + 1]!];
    const a = from.a + (to.a - from.a) * (k - i);
    const bent = mul(rotationZ(-tilt), rotationX(a));
    return { p: lerp(from.p, to.p, k - i), turn: mul(bent, rotationY(twist * clamp(t, 0, 1))) };
  };
  const chestRotation = rotationY(twist);
  const top = spine(1).p;
  const neck = bones[SPINE_STEPS]!.a * 0.9 + (build.stoop ? 0.25 : 0);
  const neckward = apply(rotationZ(-tilt * 0.9), [0, Math.cos(neck), Math.sin(neck)]);
  const head = add(top, scale(neckward, m(build.neck + build.head * 0.9)));
  const { p: chest, turn: chestTurn } = spine(build.shoulder / (build.shoulder + 0.02));

  let grip: Vec3 | null = null;
  if (holds) {
    const { left = 0, up = 0, forward = 0 } = adjust.held ?? {};
    const from: Vec3 = holds.at === "face" ? [0, -m(0.035), m(0.24)] : [0, -m(0.1), m(0.2)];
    grip = add(chest, apply(chestRotation, add(from, [left, up, forward])));
  }
  const arms = {} as Joints["arms"];
  const legs = {} as Joints["legs"];
  for (const [side, k] of SIDES) {
    const { knee = [0.12, 0.3, 1], pitch = 0, toe = 0 } = stance[side];
    const placedFoot = pose.feet?.[side];
    const thigh = add(hip, [k * m(build.hipWidth), -thighDrop, 0]);
    const ankle = ankles[side];
    const kneeOut = (adjust.knees?.[side] ?? 0) * RAD;
    const outward: Vec3 = [k * knee[0], knee[1], knee[2]];
    const toes = 9 + (placedFoot ? 0 : toe) + (adjust.toes?.[side] ?? 0);
    legs[side] = {
      ...limb(thigh, ankle, leg, outward, -k * kneeOut),
      foot: mul(rotationY(k * toes * RAD), rotationX(placedFoot ? 0 : pitch * RAD)),
    };
    if (placedFoot || adjust.feet?.[side] || (adjust.hips && seated === null)) {
      misses[`feet.${side}`] = length(sub(legs[side].end, ankle));
    }

    const shoulder = add(chest, apply(chestTurn, [k * m(build.shoulderWidth), 0, 0]));
    const whole = arm[0] + arm[1];
    const placed = pose.hands?.[side];
    const facing = (v: Vec3): Vec3 => apply(chestRotation, v);
    let target: Vec3;
    let pole = facing([k * 0.5, -0.8, -0.4]);
    let palm: Vec3 | null = null;
    if (placed) {
      target = placed;
      pole = facing([k, -0.3, -0.3]);
    } else if (holds && grip) {
      target = add(grip, facing([k * holds.size[0] * 0.5, -holds.size[1] * 0.3, 0]));
      palm = facing(norm([-k * 0.35, 0.45, 0.6]));
    } else if (pose.arms === "lap") {
      // Over a raised knee, the hands hold its front.
      const { root, bend } = legs[side];
      const raised = clamp(norm(sub(bend, root))[1], 0, 1);
      target = add(lerp(root, bend, 0.65 + 0.35 * raised), [
        0,
        m(0.05 - 0.09 * raised),
        m(0.05) * raised,
      ]);
      palm = norm([-k * 0.3, -0.2, 1]);
    } else {
      target = add(shoulder, facing([k * whole * 0.16, -whole * 0.97, whole * 0.1]));
    }
    const shift = adjust.hands?.[side];
    if (shift) {
      const { out = 0, up = 0, forward = 0 } = shift;
      target = add(target, facing([k * out, up, forward]));
    }
    const bones = limb(shoulder, target, arm, pole, k * (adjust.elbows?.[side] ?? 0) * RAD);
    if (placed || shift || holds) {
      misses[`hands.${side}`] = length(sub(bones.end, target));
    }
    arms[side] = {
      ...bones,
      tip: add(bones.end, scale(palm ?? norm(sub(bones.end, bones.bend)), m(build.hand))),
    };
  }

  let yaw = twist;
  let pitch = 0;
  if (pose.looksAt) {
    const [x, y, z] = sub(pose.looksAt, head);
    const aside = apply(rotationY(-twist), [x, y, z]);
    yaw = twist + clamp(Math.atan2(aside[0], aside[2]), -HEAD_YAW, HEAD_YAW);
    pitch = clamp(Math.atan2(-y, Math.hypot(x, z)), -HEAD_UP, HEAD_DOWN);
  } else if (grip) {
    const [x, y, z] = sub(grip, head);
    pitch = Math.min(0.5, Math.atan2(-y, Math.hypot(x, z)) * 0.75);
  }
  const { nod = 0, turn = 0, tilt: headTilt = 0 } = adjust.head ?? {};
  const headPitch = mul(rotationX(pitch + nod * RAD), rotationZ(-headTilt * RAD));
  return {
    build,
    height: H,
    seated: seat !== undefined,
    hip,
    spine,
    head,
    headRotation: mul(rotationY(yaw + turn * RAD), headPitch),
    chestRotation,
    arms,
    legs,
    grip,
    misses,
  };
}

// Draws parts onto a posed skeleton: smooth surfaces of one colour, in figure space.
type Surface = { positions: Vec3[]; normals: Vec3[]; indices: number[]; color: string };
type Ring = { p: Vec3; x: Vec3; z: Vec3; rx: number; rz: number };
// [place along the bone or drop, half-width, half-depth, shift forward]
type Profile = readonly (readonly [number, number, number?, number?])[];

const RING_POINTS = 32;
const X: Vec3 = [1, 0, 0];
const Y: Vec3 = [0, 1, 0];
const Z: Vec3 = [0, 0, 1];

class Dresser {
  readonly surfaces: Surface[] = [];
  private readonly m: (x: number) => number;

  constructor(readonly joints: Joints) {
    this.m = (x) => x * joints.height;
  }

  // A tube through `rings`, its front at each ring's `z`; `open` is the half-angle left out there.
  private tube(
    rings: readonly Ring[],
    color: string,
    { open = 0, cap = true }: { open?: number; cap?: boolean } = {},
  ): void {
    const positions: Vec3[] = [];
    const outward: Vec3[] = [];
    const indices: number[] = [];
    const closed = open === 0;
    const columns = closed ? RING_POINTS : RING_POINTS + 1;
    for (const [i, ring] of rings.entries()) {
      for (let k = 0; k < columns; k++) {
        const t = open + (k / RING_POINTS) * (Math.PI * 2 - 2 * open);
        const spoke = add(
          scale(ring.x, Math.sin(t) * ring.rx),
          scale(ring.z, Math.cos(t) * ring.rz),
        );
        positions.push(add(ring.p, spoke));
        outward.push(spoke);
        if (i === 0 || (!closed && k === RING_POINTS)) continue;
        const next = (k + 1) % columns;
        const [a, b] = [(i - 1) * columns, i * columns];
        indices.push(a + k, b + k, b + next, a + k, b + next, a + next);
      }
    }
    const normals = smoothNormals(positions, indices, outward);
    if (cap && closed) {
      for (const i of [0, rings.length - 1]) {
        const rim = positions.slice(i * columns, (i + 1) * columns);
        const centre = rings[i]!.p;
        const normal = norm(sub(centre, rings[i === 0 ? 1 : i - 1]!.p));
        const base = positions.length;
        positions.push(centre, ...rim);
        normals.push(normal, ...rim.map(() => normal));
        for (let k = 0; k < columns; k++) {
          indices.push(base, base + 1 + k, base + 1 + ((k + 1) % columns));
        }
      }
    }
    this.surfaces.push({ positions, normals, indices, color });
  }

  ellipsoid(centre: Vec3, radii: Vec3, color: string, turn?: Mat3): void {
    const positions: Vec3[] = [];
    const normals: Vec3[] = [];
    const indices: number[] = [];
    const [rows, columns] = [14, 22];
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const [u, v] = [(i / columns) * 2 * Math.PI, (j / rows) * Math.PI];
        const n: Vec3 = [Math.sin(v) * Math.sin(u), Math.cos(v), Math.sin(v) * Math.cos(u)];
        const p = n.map((c, k) => c * radii[k]!) as Vec3;
        const normal = norm(n.map((c, k) => c / radii[k]!) as Vec3);
        positions.push(add(centre, turn ? apply(turn, p) : p));
        normals.push(turn ? apply(turn, normal) : normal);
        if (i === columns || j === rows) continue;
        const a = j * (columns + 1) + i;
        indices.push(a, a + columns + 1, a + columns + 2, a, a + columns + 2, a + 1);
      }
    }
    this.surfaces.push({ positions, normals, indices, color });
  }

  bone(a: Vec3, b: Vec3, profile: Profile, color: string): void {
    const y = norm(sub(b, a));
    const across = cross(X, y);
    const z = length(across) < 0.1 ? ([0, 0, 1] as Vec3) : norm(across);
    const x = cross(y, z);
    this.tube(
      profile.map(([t, rx, rz = rx]) => ({
        p: lerp(a, b, t),
        x,
        z,
        rx: this.m(rx),
        rz: this.m(rz),
      })),
      color,
    );
  }

  // Rings from the hips (0) to the base of the neck (1); under 0 they hang below.
  torso(profile: Profile, color: string, open = 0): void {
    const { spine, build } = this.joints;
    this.tube(
      profile.map(([t, rx, rz = rx, forward = 0]) => {
        const { p, turn } = spine(t);
        const at = t < 0 ? add(p, apply(turn, [0, t * this.m(build.shoulder), 0])) : p;
        return {
          p: add(at, apply(turn, [0, 0, this.m(forward)])),
          x: apply(turn, X),
          z: apply(turn, Z),
          rx: this.m(rx),
          rz: this.m(rz),
        };
      }),
      color,
      { open },
    );
  }

  // Cloth from the hips, each ring a drop in heights below them.
  hang(profile: Profile, color: string, open = 0): void {
    const { hip, seated, legs, build } = this.joints;
    const girth = Math.sqrt(build.girth);
    const [L, R] = [legs.L, legs.R];
    if (!seated) {
      const leg = this.m(0.045 * girth);
      this.tube(
        profile.map(([drop, rx, rz = rx]) => {
          const level = add(hip, [0, -this.m(drop), 0]);
          const spots = [L, R].map((l) => sub(atHeight(l, level[1]), level));
          // A leg that swings past the cloth pushes that side of it out.
          const [x, z] = ([0, 2] as const).map((i) => {
            const half = this.m(i === 0 ? rx : rz);
            const ends = spots.map((p) => p[i]);
            const from = Math.min(-half, ...ends.map((v) => v - leg));
            const to = Math.max(half, ...ends.map((v) => v + leg));
            return { mid: (from + to) / 2, half: (to - from) / 2 };
          }) as [{ mid: number; half: number }, { mid: number; half: number }];
          return { p: add(level, [x.mid, 0, z.mid]), x: X, z: Z, rx: x.half, rz: z.half };
        }),
        color,
        { open, cap: false },
      );
      return;
    }
    // Seated, it lies along both thighs and falls from the knees, or over them when the shins
    // are folded under.
    const mid = (a: Vec3, b: Vec3): Vec3 => lerp(a, b, 0.5);
    const knee = mid(L.bend, R.bend);
    const ankle = mid(L.end, R.end);
    const thigh = length(sub(L.bend, L.root));
    const shin = length(sub(L.end, L.bend));
    const along = norm(sub(knee, hip));
    const folded = norm(sub(ankle, knee))[1] > -0.5;
    const down = folded ? scale(Y, -1) : norm(sub(ankle, knee));
    const long = this.m(profile[profile.length - 1]![0]) * 1.5;
    // An open coat is sat on and stays on the seat.
    const drop = open > 0 ? Math.min(long, thigh * 0.92) : long;
    const [round, thick] = [this.m(0.044 * girth), this.m(0.05 * girth)];
    const around = (a: Vec3, b: Vec3, dir: Vec3, wide = 1): Ring => {
      const x = norm(sub(X, scale(dir, dot(X, dir))));
      const z = norm(cross(dir, x));
      const gap = scale(sub(a, b), 0.5);
      return {
        p: mid(a, b),
        x,
        z,
        rx: (Math.abs(dot(gap, x)) + round) * wide,
        rz: (Math.abs(dot(gap, z)) + thick) * wide,
      };
    };
    const onThighs = (t: number, wide = 1): Ring =>
      around(lerp(L.root, L.bend, t), lerp(R.root, R.bend, t), along, wide);
    const below = (far: number, wide: number): Ring =>
      folded
        ? around(add(L.bend, scale(down, far)), add(R.bend, scale(down, far)), down, wide)
        : around(lerp(L.bend, L.end, far / shin), lerp(R.bend, R.end, far / shin), down, wide);
    const waist = {
      ...onThighs(0),
      p: add(hip, scale(along, -this.m(0.03))),
      rx: this.m(profile[0]![1]),
    };
    const rings = [waist, onThighs(this.m(0.05) / thigh)];
    if (drop < thigh) {
      rings.push(onThighs(drop / thigh, 1.04));
    } else {
      const room = folded ? Math.max(0, knee[1] - Math.min(L.end[1], R.end[1])) : shin * 0.9;
      const fall = Math.min(drop - thigh, room);
      const over = scale(sub(along, down), thick * 0.35);
      rings.push(onThighs(0.9));
      rings.push(around(add(L.bend, over), add(R.bend, over), norm(add(along, down)), 1.12));
      rings.push(below(folded ? fall : Math.max(thick, fall * 0.4), 1.12));
      if (!folded && fall > thick * 2) rings.push(below(fall, 1.3));
    }
    this.tube(rings, color, { open, cap: false });
  }

  limb({ root, bend, end }: Limb, upper: string, lower: string, r: number, ends: number): void {
    const round = (p: Vec3, radius: number, color: string): void =>
      this.ellipsoid(p, [this.m(radius), this.m(radius), this.m(radius)], color);
    round(root, r * 1.05, upper);
    this.bone(
      root,
      bend,
      [
        [0, r * 1.05],
        [0.5, r * 1.04],
        [1, r],
      ],
      upper,
    );
    round(bend, r, lower);
    this.bone(
      bend,
      end,
      [
        [0, r],
        [0.5, r * 0.97],
        [ends, r * 0.9],
      ],
      lower,
    );
  }

  hand(side: Side, color: string): void {
    const { end: wrist, tip, bend } = this.joints.arms[side];
    const r = 0.02;
    const along = norm(sub(tip, wrist));
    const back = norm(cross(sub(wrist, bend), [0, 0.2, 1]));
    const across = norm(cross(along, back));
    this.bone(
      wrist,
      lerp(tip, wrist, 0.35),
      [
        [0, r * 0.9],
        [0.6, r * 1.1],
        [1, r * 0.9],
      ],
      color,
    );
    for (let i = 0; i < 4; i++) {
      const off = scale(across, (i - 1.5) * this.m(r) * 0.5);
      this.bone(
        add(lerp(wrist, tip, 0.6), off),
        add(lerp(tip, wrist, i === 3 ? 0.1 : -0.1), off),
        [
          [0, r * 0.32],
          [1, r * 0.25],
        ],
        color,
      );
    }
  }

  shoe(side: Side, color: string): void {
    const { end: ankle, foot } = this.joints.legs[side];
    const sole = -this.joints.build.ankle;
    this.ellipsoid(
      add(ankle, apply(foot, [0, this.m(sole + 0.03), this.m(0.042)])),
      [this.m(0.0325), this.m(0.03), this.m(0.075)],
      color,
      foot,
    );
  }

  // In radii of the head from its centre, +x its left, +y up, +z where it faces.
  head(at: Vec3, radii: Vec3, color: string): void {
    const { head, headRotation, build } = this.joints;
    const r = this.m(build.head);
    this.ellipsoid(
      add(head, apply(headRotation, scale(at, r))),
      scale(radii, r),
      color,
      headRotation,
    );
  }

  // Rings about the head's own vertical, each [height, radius] in radii of the head.
  headRound(profile: readonly (readonly [number, number])[], back: number, color: string): void {
    const { head, headRotation: turn, build } = this.joints;
    const r = this.m(build.head);
    this.tube(
      profile.map(([y, radius]) => ({
        p: add(head, apply(turn, [0, y * r, back * r])),
        x: apply(turn, X),
        z: apply(turn, [0, 0, 1]),
        rx: radius * r,
        rz: radius * r,
      })),
      color,
    );
  }

  headHoop(at: Vec3, radius: number, thickness: number, color: string): void {
    const { head, headRotation: turn, build } = this.joints;
    const r = this.m(build.head);
    const rings: Ring[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = (i / 24) * 2 * Math.PI;
      const spoke: Vec3 = [Math.cos(t), Math.sin(t), 0];
      rings.push({
        p: add(head, apply(turn, scale(add(at, scale(spoke, radius)), r))),
        x: apply(turn, spoke),
        z: apply(turn, [0, 0, 1]),
        rx: thickness * r,
        rz: thickness * r,
      });
    }
    this.tube(rings, color, { cap: false });
  }

  // A flat strip down the front: each point [place along the spine, out from it].
  strip(points: readonly (readonly [number, number])[], half: number, color: string): void {
    const { spine } = this.joints;
    this.tube(
      points.map(([t, out]) => {
        const { p, turn } = spine(t);
        const z = apply(turn, Z);
        return {
          p: add(p, scale(z, this.m(out))),
          x: apply(turn, X),
          z,
          rx: this.m(half),
          rz: this.m(0.006),
        };
      }),
      color,
    );
  }

  held({ size, color, at }: HeldThing): void {
    const { grip, chestRotation } = this.joints;
    if (!grip) return;
    const turn = mul(chestRotation, rotationX(at === "face" ? 0.15 : 0.5));
    const centre = add(grip, apply(chestRotation, [0, size[1] * 0.15, 0.02]));
    const half = scale(size, 0.5);
    const positions: Vec3[] = [];
    const normals: Vec3[] = [];
    const indices: number[] = [];
    for (const axis of [0, 1, 2]) {
      for (const sign of [1, -1]) {
        const base = positions.length;
        for (const [a, b] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ] as const) {
          const corner: Vec3 = [0, 0, 0];
          corner[axis] = sign * half[axis]!;
          corner[(axis + 1) % 3] = a * half[(axis + 1) % 3]!;
          corner[(axis + 2) % 3] = b * half[(axis + 2) % 3]!;
          const normal: Vec3 = [0, 0, 0];
          normal[axis] = sign;
          positions.push(add(centre, apply(turn, corner)));
          normals.push(apply(turn, normal));
        }
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    this.surfaces.push({ positions, normals, indices, color });
  }
}

// Where a leg passes a height, its nearer end past either.
function atHeight({ root, bend, end }: Limb, y: number): Vec3 {
  const [a, b] = y > bend[1] ? [root, bend] : [bend, end];
  return lerp(a, b, clamp((a[1] - y) / (a[1] - b[1] || 1), 0, 1));
}

// Area-weighted vertex normals, all turned to the side `outward` points.
function smoothNormals(positions: Vec3[], indices: number[], outward: Vec3[]): Vec3[] {
  const sums = positions.map((): Vec3 => [0, 0, 0]);
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
    const n = cross(sub(positions[b]!, positions[a]!), sub(positions[c]!, positions[a]!));
    for (const i of [a, b, c]) {
      sums[i] = add(sums[i]!, dot(n, outward[i]!) < 0 ? scale(n, -1) : n);
    }
  }
  return sums.map(norm);
}

const widen = (profile: Profile, by: number): Profile =>
  profile.map(([t, rx, rz = rx, forward = 0]) => [t, rx * by, rz * by, forward]);

const fringe = (d: Dresser, color: string): void => {
  for (const [x, y, r] of [
    [-0.62, 0.62, 0.3],
    [-0.22, 0.7, 0.32],
    [0.22, 0.7, 0.32],
    [0.62, 0.62, 0.3],
  ] as const) {
    d.head([x, y, 0.86 - Math.abs(x) * 0.36], [r * 0.85, r * 1.15, r * 0.5], color);
  }
};

const EARS = [1, -1] as const;

type Draw = (d: Dresser, color: string) => void;
const shortHair: Draw = (d, color) => {
  d.head([0, 0.25, -0.16], [1.04, 0.98, 1], color);
  for (const e of EARS) d.head([e * 0.82, 0.1, 0.1], [0.15, 0.39, 0.33], color);
};
const bobHair: Draw = (d, color) => {
  d.head([0, 0.3, -0.24], [1.19, 1.08, 1.08], color);
  d.head([0, -0.3, -0.4], [1.12, 0.9, 0.81], color);
  for (const e of EARS) d.head([e * 0.98, -0.3, 0.12], [0.3, 0.76, 0.44], color);
  fringe(d, color);
};

const HAIR = {
  short: shortHair,
  balding: (d, color) => {
    d.head([0, -0.02, -0.4], [0.87, 0.585, 0.64], color);
    for (const e of EARS) d.head([e * 0.84, 0, -0.18], [0.15, 0.39, 0.36], color);
  },
  bob: bobHair,
  long: (d, color) => {
    bobHair(d, color);
    d.head([0, -1.5, -0.65], [0.95, 1.53, 0.45], color);
  },
  bun: (d, color) => {
    shortHair(d, color);
    d.head([0, 0.5, -1.05], [0.45, 0.45, 0.45], color);
  },
} satisfies Record<string, Draw>;

const TRUNK: Profile = [
  [-0.05, 0.08, 0.062],
  [0.2, 0.08, 0.062],
  [0.6, 0.092, 0.066],
  [0.88, 0.08, 0.056],
  [1, 0.036, 0.036],
];
const OVER: Profile = [
  [-0.04, 0.092, 0.074],
  [0.25, 0.092, 0.074],
  [0.6, 0.106, 0.078],
  [0.86, 0.098, 0.068],
  [0.98, 0.06, 0.05],
  [1.03, 0.044, 0.044],
];

const sleeves = (d: Dresser, color: string, r: number, cuff?: string): void => {
  for (const [side] of SIDES) {
    const arm = d.joints.arms[side];
    d.limb(arm, color, color, r, 0.95);
    if (cuff)
      d.bone(
        arm.bend,
        arm.end,
        [
          [0.9, r * 0.8],
          [1, r * 0.8],
        ],
        cuff,
      );
  }
};

const openCoat = (d: Dresser, color: string, inner: string, skirts: Profile): void => {
  const g = d.joints.build.girth;
  d.torso(widen(TRUNK, g), inner);
  d.torso(widen(OVER, g), color, 0.4);
  d.hang(widen(skirts, g), color, d.joints.seated ? 1.1 : 0.45);
  sleeves(d, color, 0.034 * Math.sqrt(g), inner);
};

const TOP = {
  shirt: (d, color) => {
    const g = d.joints.build.girth;
    d.torso(widen(TRUNK, g * 1.04), color);
    sleeves(d, color, 0.03 * Math.sqrt(g));
  },
  hoodie: (d, color) => {
    const g = d.joints.build.girth;
    d.torso(
      widen(
        [
          [-0.04, 0.1, 0.086],
          [0.1, 0.11, 0.092],
          [0.6, 0.1, 0.08],
          [0.88, 0.086, 0.066],
          [1, 0.044, 0.04],
        ],
        g,
      ),
      color,
    );
    d.torso(
      widen(
        [
          [0.82, 0.084, 0.068],
          [0.93, 0.092, 0.08, -0.008],
          [1.05, 0.064, 0.06, -0.012],
        ],
        g,
      ),
      color,
    );
    sleeves(d, color, 0.042 * Math.sqrt(g));
  },
  jacket: (d, color, inner) =>
    openCoat(d, color, inner, [
      [-0.02, 0.092, 0.074],
      [0.07, 0.1, 0.084],
    ]),
  longCoat: (d, color, inner) =>
    openCoat(d, color, inner, [
      [-0.02, 0.092, 0.074],
      [0.1, 0.102, 0.086],
      [0.27, 0.12, 0.102],
    ]),
} satisfies Record<string, (d: Dresser, color: string, inner: string) => void>;

const legs = (d: Dresser, thigh: string, shin: string, r: number): void => {
  for (const [side] of SIDES) {
    d.limb(d.joints.legs[side], thigh, shin, r * Math.sqrt(d.joints.build.girth), 1.1);
  }
};

const BOTTOM = {
  trousers: (d, color) => {
    const { hip, height, build } = d.joints;
    const radii: Vec3 = [0.08, 0.06, 0.063];
    d.ellipsoid(hip, scale(radii, height * build.girth), color);
    legs(d, color, color, 0.041);
  },
  skirt: (d, color, skin, shins) => {
    legs(d, skin, shins, 0.034);
    d.hang(
      widen(
        [
          [-0.03, 0.094, 0.08],
          [0.04, 0.114, 0.098],
          [0.095, 0.13, 0.112],
        ],
        d.joints.build.girth,
      ),
      color,
    );
  },
  longSkirt: (d, color, skin, shins) => {
    legs(d, skin, shins, 0.032);
    d.hang(
      widen(
        [
          [-0.03, 0.09, 0.075],
          [0.1, 0.12, 0.105],
          [0.4, 0.17, 0.15],
        ],
        d.joints.build.girth,
      ),
      color,
    );
  },
} satisfies Record<string, (d: Dresser, color: string, skin: string, shins: string) => void>;

const EXTRA = {
  roundGlasses: {
    color: "#1a1520",
    draw: (d, color) => {
      for (const e of EARS) d.headHoop([e * 0.36, 0, 0.98], 0.25, 0.04, color);
    },
  },
  hat: {
    color: "#2a2430",
    draw: (d, color) => {
      d.headRound(
        [
          [0.6, 1],
          [0.62, 1],
          [1.4, 0.95],
        ],
        -0.1,
        color,
      );
      d.headRound(
        [
          [0.58, 1.55],
          [0.62, 1.6],
          [0.66, 1.55],
        ],
        -0.1,
        color,
      );
    },
  },
  beard: {
    color: "#8a8a90",
    draw: (d, color) => d.head([0, -0.7, 0.45], [0.6, 0.48, 0.48], color),
  },
  tie: {
    color: "#14141f",
    draw: (d, color) => {
      const g = d.joints.build.girth;
      d.strip(
        [
          [0.97, 0.046 * g],
          [0.85, 0.068 * g],
          [0.6, 0.074 * g],
          [0.35, 0.07 * g],
        ],
        0.012,
        color,
      );
    },
  },
} satisfies Record<string, { color: string; draw: Draw }>;

type Names<T> = [keyof T & string, ...(keyof T & string)[]];
const names = <T extends object>(list: T): Names<T> => Object.keys(list) as Names<T>;

/** The parts a look is picked from. */
export const FIGURE_PARTS = {
  body: names(BODY),
  hair: names(HAIR),
  top: names(TOP),
  bottom: names(BOTTOM),
  extras: names(EXTRA),
};

/** The ways the legs of a pose are placed. */
export const FIGURE_LEGS = { stand: names(STAND), sit: names(SIT) };

/**
 * How a character reads as an outline and rough colours, one per character. Every colour is
 * `#rrggbb` and `height` is metres. A `top`'s third entry is what shows under a jacket or coat;
 * `legs` colours the legs under a skirt, `skin` when absent. `attach` adds an ellipsoid to the head
 * for an outline no part gives, `at` and `size` in radii of the head from its centre: +x its left,
 * +y up, +z where it faces.
 */
export type FigureLook = {
  body: keyof typeof BODY;
  height: number;
  skin: string;
  hair: readonly [keyof typeof HAIR, string];
  top: readonly [keyof typeof TOP, string, string?];
  bottom: readonly [keyof typeof BOTTOM, string];
  legs?: string;
  shoes?: string;
  extras?: readonly (readonly [keyof typeof EXTRA, string?])[];
  attach?: readonly { at: Vec3; size: Vec3; color: string }[];
};

function dress(look: FigureLook, joints: Joints, holds: HeldThing | undefined): Surface[] {
  const d = new Dresser(joints);
  const { skin } = look;
  TOP[look.top[0]](d, look.top[1], look.top[2] ?? "#e9e6da");
  BOTTOM[look.bottom[0]](d, look.bottom[1], skin, look.legs ?? skin);
  d.bone(
    joints.spine(0.97).p,
    joints.head,
    [
      [0, 0.03],
      [0.6, 0.026],
    ],
    skin,
  );
  for (const [side] of SIDES) {
    d.hand(side, skin);
    d.shoe(side, look.shoes ?? "#1a1a22");
  }
  d.head([0, 0.18, -0.05], [0.9, 0.98, 1], skin);
  d.head([0, -0.4, 0.14], [0.68, 0.68, 0.7], skin);
  d.head([0, -0.16, 0.98], [0.1, 0.18, 0.14], skin);
  d.head([0, -0.58, 0.86], [0.19, 0.033, 0.044], "#8a4f58");
  const covered = look.hair[0] === "bob" || look.hair[0] === "long";
  for (const e of EARS) {
    d.head([e * 0.36, -0.02, 0.9], [0.13, 0.15, 0.052], "#2a2230");
    if (!covered) d.head([e * 0.9, -0.1, 0.02], [0.09, 0.24, 0.16], skin);
  }
  HAIR[look.hair[0]](d, look.hair[1]);
  for (const [name, color] of look.extras ?? []) EXTRA[name].draw(d, color ?? EXTRA[name].color);
  for (const part of look.attach ?? []) d.head(part.at, part.size, part.color);
  if (holds) d.held(holds);
  return d.surfaces;
}

function posed(look: FigureLook, pose: FigurePose): { joints: Joints; lean: number } {
  const at = (lean: number) => ({ joints: skeleton(look, pose, lean), lean });
  const worst = ({ joints: { misses } }: { joints: Joints }): number =>
    Math.max(...SIDES.map(([side]) => (pose.hands?.[side] ? misses[`hands.${side}`]! : 0)));
  const rest = pose.seat === undefined ? 0 : LEAN_STEP;
  let best = at(rest);
  for (
    let lean = rest + LEAN_STEP;
    worst(best) > REACHED && lean <= MAX_REACH_LEAN;
    lean += LEAN_STEP
  ) {
    const next = at(lean);
    if (worst(next) < worst(best)) best = next;
  }
  const more = pose.adjust?.torso?.lean;
  return more ? at(best.lean + more * RAD) : best;
}

export type PosedFigure = {
  meshes: Mesh[];
  // The bend at the hips it settled on, in radians.
  lean: number;
  // The hands and feet that end short of where they were put, by metres.
  short: Partial<Record<Reach, number>>;
};

/** `look` in `pose`, its own origin at `at` in the room and turned `facing` radians from +z. */
export function poseFigure(
  look: FigureLook,
  pose: FigurePose,
  at: Vec3,
  facing: number,
): PosedFigure {
  const { joints, lean } = posed(look, pose);
  const turn = rotationY(facing);
  const short = Object.fromEntries(
    Object.entries(joints.misses).filter(([, miss]) => miss > SHORT),
  );
  return {
    lean,
    short,
    meshes: dress(look, joints, pose.holds).map(({ positions, normals, indices, color }) =>
      shadedMesh(
        positions.map((p) => add(apply(turn, p), at)),
        normals.map((n) => apply(turn, n)),
        indices,
        color,
      ),
    ),
  };
}
