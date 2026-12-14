import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { StateManager } from "../state/index.js";
import type { AnimaticDefinition } from "../types/index.js";
import { acceptStandsCause, staleRefreshAction, staleRefreshStep } from "../stale-refresh.js";

const ADDRESS = "animatic:shot.01.first";
let tmpDir: string;
let manager: StateManager;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "konte-refresh-step-"));
  manager = await StateManager.init(tmpDir);
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

// `v-old` was made under the definition that is current again (a reverted edit); `v-new` under the
// edit that has since been undone.
function twoVariants(): void {
  const target = manager.ensureAssetState(ADDRESS);
  target.variants = {
    "v-old": {
      status: "none",
      file: "old.png",
      definitionHash: "CURRENT",
      outputHash: "old",
      createdAt: "2026-01-01T00:00:01.000Z",
      readyAt: "2026-01-01T00:00:01.000Z",
      inputFingerprints: {},
      metadata: {},
    },
    "v-new": {
      status: "none",
      file: "new.png",
      definitionHash: "EDITED",
      outputHash: "new",
      createdAt: "2026-01-01T00:00:02.000Z",
      readyAt: "2026-01-01T00:00:02.000Z",
      inputFingerprints: {},
      metadata: {},
    },
  };
  manager.useResolutionDefinitions({
    definitionHash: () => "CURRENT",
    isDeterministic: () => false,
  });
}

// A board whose one panel has its movement written — what the accept branch demands.
function boardWithMovement(blocking: string | undefined): AnimaticDefinition {
  return {
    shots: [
      {
        id: "01",
        duration: 3,
        assets: {},
        panels: [{ address: ADDRESS, blocking, camera: "holds" }],
      },
    ],
  } as unknown as AnimaticDefinition;
}

describe("staleRefreshStep", () => {
  it("names the take that matches the current definition", () => {
    twoVariants();
    expect(
      staleRefreshStep({
        manager,
        address: ADDRESS,
        variantId: "v-new",
        animatic: boardWithMovement("steps in"),
      }),
    ).toEqual({ kind: "accept", variantId: "v-old" });
  });

  it("names what the accept is owed rather than an accept that would be refused", () => {
    // The panel is still owed its `blocking`. Neither an accept nor a reroll is the step: the
    // material exists, and paying for another take would not write the movement.
    twoVariants();
    expect(
      staleRefreshStep({
        manager,
        address: ADDRESS,
        variantId: "v-new",
        animatic: boardWithMovement(undefined),
      }),
    ).toEqual({
      kind: "prerequisite",
      variantId: "v-old",
      missing: ["blocking"],
      writeIn: "animatic.tsx",
    });
  });

  it("offers no accept over a board that could not be read", () => {
    // undefined, not null: `konte accept` loads the board strictly and would refuse.
    twoVariants();
    expect(
      staleRefreshStep({ manager, address: ADDRESS, variantId: "v-new", animatic: undefined }),
    ).toEqual({ kind: "reroll" });
  });

  // A deterministic asset has one outcome, so `reroll` refuses it; the stage generate is what
  // re-bakes it, over its accept included.
  it("re-bakes a deterministic take with generate rather than a reroll it would be refused", () => {
    twoVariants();
    delete manager.getAssetState(ADDRESS).variants!["v-old"];
    manager.useResolutionDefinitions({
      definitionHash: () => "CURRENT",
      isDeterministic: () => true,
    });
    expect(
      staleRefreshStep({ manager, address: ADDRESS, variantId: "v-new", animatic: undefined }),
    ).toEqual({ kind: "generate", stage: "animatic" });
  });

  it("asks no accept of a deterministic take whose match already resolves", () => {
    twoVariants();
    manager.setAccepted(ADDRESS, "v-new");
    manager.useResolutionDefinitions({
      definitionHash: () => "CURRENT",
      isDeterministic: () => true,
    });
    expect(
      staleRefreshStep({
        manager,
        address: ADDRESS,
        variantId: "v-new",
        animatic: boardWithMovement("steps in"),
      }),
    ).toEqual({ kind: "none" });
  });

  it("asks for nothing when the address's accepted take is itself current", () => {
    twoVariants();
    manager.setAccepted(ADDRESS, "v-old");
    expect(
      staleRefreshStep({
        manager,
        address: ADDRESS,
        variantId: "v-new",
        animatic: boardWithMovement("steps in"),
      }),
    ).toEqual({ kind: "none" });
  });

  it("re-applies a patch output's correction rather than rerolling its original", () => {
    twoVariants();
    manager.getAssetState(ADDRESS).variants!["v-new"]!.derivedFrom = "v-old";
    expect(
      staleRefreshStep({
        manager,
        address: ADDRESS,
        variantId: "v-new",
        patchHashes: new Map([["v-old", "h"]]),
        animatic: boardWithMovement("steps in"),
      }),
    ).toEqual({ kind: "patch-apply", sourceVariantId: "v-old" });
  });

  it("still re-applies a correction beside a healthy accept — `status` lists it either way", () => {
    twoVariants();
    manager.getAssetState(ADDRESS).variants!["v-new"]!.derivedFrom = "v-old";
    manager.setAccepted(ADDRESS, "v-old");
    expect(
      staleRefreshStep({
        manager,
        address: ADDRESS,
        variantId: "v-new",
        patchHashes: new Map([["v-old", "h"]]),
        animatic: boardWithMovement("steps in"),
      }),
    ).toEqual({ kind: "patch-apply", sourceVariantId: "v-old" });
  });

  it("routes to clean once the patch script it was made by is gone", () => {
    twoVariants();
    manager.getAssetState(ADDRESS).variants!["v-new"]!.derivedFrom = "v-old";
    expect(
      staleRefreshStep({
        manager,
        address: ADDRESS,
        variantId: "v-new",
        patchHashes: new Map(),
        animatic: boardWithMovement("steps in"),
      }),
    ).toEqual({ kind: "clean" });
  });
});

describe("acceptStandsCause", () => {
  // `v-new` accepted, made under a definition since edited.
  function editedAccept(opts: {
    videoTakesHold: boolean;
    adapterSwitched?: boolean;
    patchHashes?: Map<string, string>;
  }) {
    twoVariants();
    manager.setAccepted(ADDRESS, "v-new");
    manager.useResolutionDefinitions({
      definitionHash: () => "CURRENT",
      isDeterministic: () => false,
      videoTakesHold: () => opts.videoTakesHold,
      adapterSwitched: () => opts.adapterSwitched ?? false,
      patchHashes: opts.patchHashes,
    });
  }

  it("stands an edited accept every video take built on holds", () => {
    editedAccept({ videoTakesHold: true });
    expect(acceptStandsCause(manager, ADDRESS)).toBe("built-on");
  });

  it("stands an accept whose call site switched adapters, offering a take of the new one", () => {
    editedAccept({ videoTakesHold: false, adapterSwitched: true });
    expect(acceptStandsCause(manager, ADDRESS)).toBe("switched");
    const step = staleRefreshStep({
      manager,
      address: ADDRESS,
      variantId: "v-new",
      animatic: undefined,
    });
    expect(step).toEqual({ kind: "stands", cause: "switched" });
    expect(staleRefreshAction(step, ADDRESS)?.alternative).toContain(`konte reroll ${ADDRESS}`);
  });

  it("does not stand an edited accept a video take still awaits", () => {
    editedAccept({ videoTakesHold: false });
    expect(acceptStandsCause(manager, ADDRESS)).toBeNull();
  });

  it("does not stand a patch output whose script moved", () => {
    editedAccept({ videoTakesHold: true, patchHashes: new Map([["v-old", "edited"]]) });
    Object.assign(manager.getAssetState(ADDRESS).variants!["v-new"]!, {
      derivedFrom: "v-old",
      patchHash: "applied",
      definitionHash: "CURRENT",
    });
    expect(acceptStandsCause(manager, ADDRESS)).toBeNull();
  });
});

describe("staleRefreshAction", () => {
  it("names the owed movement before the accept it unblocks", () => {
    const action = staleRefreshAction(
      { kind: "prerequisite", variantId: "v-old", missing: ["blocking"], writeIn: "animatic.tsx" },
      ADDRESS,
    );
    expect(action?.command).toBeNull();
    expect(action?.note).toMatch(/^write blocking in animatic\.tsx, then `konte accept v-old`/);
  });

  it("keeps the reroll off the restore step and offers it as the alternative", () => {
    const action = staleRefreshAction(
      { kind: "restore", variantId: "v-old", file: "animatic.tsx" },
      ADDRESS,
    );
    expect(action?.command).toBeNull();
    expect(action?.note).not.toContain("konte reroll");
    expect(action?.alternative).toContain(`konte reroll ${ADDRESS}`);
  });
});
