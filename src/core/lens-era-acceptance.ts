import { shortHash } from "./content-hash.js";
import {
  DIRECTION_ROOT_PATH,
  directionChildNodePath,
  formatDirectionSequenceAddress,
  formatDirectionShotAddress,
} from "./address.js";
import { directionParts } from "./direction-parts.js";
import type { Direction, DirectionNode } from "./dsl/direction.js";
import { isAsideShot } from "./dsl/shot-kind.js";
import type { DirectionAcceptance } from "./types/index.js";

// SUNSET(0.7.0): a sign-off made while every node named a `lens` and every item a `role`, both of
// which its hash covered. The hash is searched for over the built-in lenses' names and roles: one
// found means nothing else in the part has moved, so the sign-off carries to the hash without them.
// One made under a lens of the workspace's own is not found and is owed again.
const LENS_ROLES: Readonly<Record<string, readonly string[]>> = {
  "mini-drama": ["ordinary", "disruption", "pressure", "hero", "release"],
  comedy: ["setup", "violation", "escalation", "button"],
  "satisfying-process": ["before", "method", "rhythm", "completion", "after-glow"],
  "mood-piece": ["atmosphere", "motif", "variation", "peak", "fade"],
  transformation: ["before", "process", "reveal", "after-glow"],
  "product-demo": ["problem", "solution", "demonstration", "result", "call-to-action"],
  kishotenketsu: ["ki", "sho", "ten", "ketsu"],
  "three-act": ["setup-act", "confrontation-act", "climax-act", "resolution-act"],
};
const LENSES = Object.keys(LENS_ROLES);
const ROLES = [...new Set(Object.values(LENS_ROLES).flat())];
const NODE_PAIRS = LENSES.flatMap((lens) => ROLES.map((role) => ({ lens, role })));

type Shape = Record<string, unknown>;

export function carryLensEraAcceptance(
  direction: Direction,
  acceptance: DirectionAcceptance | null,
): DirectionAcceptance | null {
  if (!acceptance) return acceptance;
  const recorded = Object.fromEntries(
    Object.entries(acceptance.parts).map(([address, p]) => [address, p.partHash]),
  );
  const hashes = carryLensEraHashes(direction, recorded);
  if (Object.keys(recorded).every((address) => hashes[address] === recorded[address])) {
    return acceptance;
  }
  return {
    ...acceptance,
    parts: Object.fromEntries(
      Object.entries(acceptance.parts).map(([address, p]) => [
        address,
        { ...p, partHash: hashes[address]! },
      ]),
    ),
  };
}

// SUNSET(0.7.0): every hash a shot or an act had under a built-in lens, for a comment that
// recorded one alone. The root's hash covers all of its shots' roles, so it has no entry.
export function lensEraSubjectHashes(direction: Direction): Map<string, ReadonlySet<string>> {
  const out = new Map<string, ReadonlySet<string>>();
  const inputs = directionParts(direction);
  const walk = (node: DirectionNode, path: readonly string[]) => {
    for (const s of node.shots ?? []) {
      if (isAsideShot(s)) continue;
      const address = formatDirectionShotAddress(path, s.id);
      const input = inputs.get(address)?.hashInput as Shape;
      out.set(address, new Set(ROLES.map((role) => shortHash({ ...input, role }))));
    }
    for (const c of node.sequences ?? []) {
      const childPath = directionChildNodePath(path, c.id ?? "");
      const address = formatDirectionSequenceAddress(childPath);
      const input = inputs.get(address)?.hashInput as Shape;
      out.set(address, new Set(NODE_PAIRS.map((p) => shortHash({ ...input, ...p }))));
      walk(c, childPath);
    }
  };
  walk(direction.sequence, DIRECTION_ROOT_PATH);
  return out;
}

// SUNSET(0.7.0): recorded part hashes, each one of the lens era moved to its live hash.
export function carryLensEraHashes(
  direction: Direction,
  recorded: Readonly<Record<string, string>>,
): Record<string, string> {
  const inputs = directionParts(direction);
  const hashes = { ...recorded };

  // The part as it was hashed then, from whichever candidate reproduces the recorded hash.
  const find = <T>(address: string, candidates: Iterable<T>, then: (c: T) => unknown): T | null => {
    const prior = recorded[address];
    const live = inputs.get(address);
    if (!prior || !live) return null;
    const liveHash = shortHash(live.hashInput);
    if (prior === liveHash) return null;
    for (const c of candidates) {
      if (shortHash(then(c)) !== prior) continue;
      hashes[address] = liveHash;
      return c;
    }
    return null;
  };

  const shotRoles = new Map<string, string>();
  const nodes = new Map<string, { lens: string; role: string }>();
  const walk = (node: DirectionNode, path: readonly string[]) => {
    for (const s of node.shots ?? []) {
      if (isAsideShot(s)) continue;
      const address = formatDirectionShotAddress(path, s.id);
      const input = inputs.get(address)?.hashInput as Shape;
      const role = find(address, ROLES, (r) => ({ ...input, role: r }));
      if (role) shotRoles.set(s.id, role);
    }
    for (const c of node.sequences ?? []) {
      const childPath = directionChildNodePath(path, c.id ?? "");
      const address = formatDirectionSequenceAddress(childPath);
      const input = inputs.get(address)?.hashInput as Shape;
      const found = find(address, NODE_PAIRS, (p) => ({ ...input, ...p }));
      if (found) nodes.set(c.id ?? "", found);
      walk(c, childPath);
    }
  };
  walk(direction.sequence, DIRECTION_ROOT_PATH);

  const root = formatDirectionSequenceAddress(DIRECTION_ROOT_PATH);
  const shape = inputs.get(root)?.hashInput as Shape & { sequence: Shape };
  const thenShot = (s: Shape): Shape =>
    s.kind === "aside" ? s : { ...s, role: shotRoles.get(s.id as string) };
  const thenNode = (n: Shape, own: { lens?: string; role: string | null }): Shape => ({
    ...n,
    ...own,
    ...(Array.isArray(n.shots) ? { shots: (n.shots as Shape[]).map(thenShot) } : {}),
    ...(Array.isArray(n.sequences)
      ? {
          sequences: (n.sequences as Shape[]).map((c) =>
            thenNode(c, nodes.get(c.id as string) ?? { role: null }),
          ),
        }
      : {}),
  });
  find(root, LENSES, (lens) => ({
    ...shape,
    lenses: [],
    sequence: thenNode(shape.sequence, { lens, role: null }),
  }));

  return hashes;
}
