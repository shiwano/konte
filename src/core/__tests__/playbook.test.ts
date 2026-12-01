import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PLAYBOOKS, formatPlaybooks, playbookSkillName, playbooksForStatus } from "../playbook.js";
import type { ExportReadiness, LastExport } from "../status-sections.js";
import { LAYOUT_GUIDE } from "../suggested-actions.js";

function videoReadiness(over: Partial<ExportReadiness> = {}): ExportReadiness {
  return {
    label: "video",
    assets: 2,
    acceptedAssets: 2,
    missing: [],
    generatedAssets: 2,
    notGenerated: [],
    needsRegenerate: [],
    inFlight: 0,
    staleAwaitingReroll: [],
    staleAwaitingAccept: [],
    filesMissing: [],
    pendingShots: 0,
    unacceptedCast: [],
    deliveryUpscalerMissing: false,
    thumbnailUndecided: false,
    renditionsStarved: [],
    leavesUnsigned: false,
    refsUnaccepted: 0,
    reel: {
      shots: 2,
      acceptedShots: 2,
      soundtrackUnsigned: false,
      overlayUnsigned: false,
      thumbnailUnsigned: false,
    },
    ...over,
  };
}

function delivered(over: Partial<LastExport> = {}): LastExport {
  return {
    label: "video",
    noDelivery: false,
    outputFile: "dist/video/x/video.mp4",
    completedAt: null,
    outOfDate: false,
    ...over,
  };
}

function playbooks(over: Partial<Parameters<typeof playbooksForStatus>[0]> = {}) {
  return playbooksForStatus({
    directionEmpty: false,
    directionAccepted: true,
    readiness: [
      videoReadiness({
        reel: {
          shots: 2,
          acceptedShots: 1,
          soundtrackUnsigned: false,
          overlayUnsigned: false,
          thumbnailUnsigned: false,
        },
      }),
    ],
    lastExports: [],
    spendHeldStages: [],
    ...over,
  });
}

describe("playbooksForStatus", () => {
  it("names drafting while the direction is empty or unaccepted", () => {
    expect(playbooks({ directionEmpty: true })).toEqual(["drafting"]);
    expect(playbooks({ directionAccepted: false })).toEqual(["drafting"]);
  });

  it("names generation-loop from an accepted direction until the cut is accepted", () => {
    expect(playbooks()).toEqual(["generation-loop"]);
    expect(playbooks({ readiness: [] })).toEqual(["generation-loop"]);
    expect(playbooks({ readiness: [videoReadiness({ pendingShots: 3 })] })).toEqual([
      "generation-loop",
    ]);
  });

  it("leaves an accepted cut to the human: export or revision", () => {
    const readiness = [videoReadiness()];
    expect(playbooks({ readiness })).toEqual(["export", "revision"]);
    expect(playbooks({ readiness, lastExports: [delivered({ outOfDate: true })] })).toEqual([
      "export",
      "revision",
    ]);
    expect(playbooks({ readiness, lastExports: [delivered({ noDelivery: true })] })).toEqual([
      "export",
      "revision",
    ]);
  });

  it("names revision once the accepted cut's export is current", () => {
    expect(playbooks({ readiness: [videoReadiness()], lastExports: [delivered()] })).toEqual([
      "revision",
    ]);
  });

  it("does not call a cut accepted while the video spend is held", () => {
    expect(playbooks({ readiness: [videoReadiness()], spendHeldStages: ["video"] })).toEqual([
      "generation-loop",
    ]);
  });
});

describe("formatPlaybooks", () => {
  it("names the skill", () => {
    expect(formatPlaybooks(["drafting"])).toBe("Playbook: drafting-playbook");
  });

  it("says who picks between two", () => {
    expect(formatPlaybooks(["export", "revision"])).toBe(
      "Playbook: export-playbook | revision-playbook — the human's request picks",
    );
  });
});

describe("PLAYBOOKS", () => {
  const skills = new URL("../../cli/templates/workspace/dot.agents/skills/", import.meta.url);

  it("is exactly the shipped `-playbook` skills", () => {
    const shipped = readdirSync(skills).filter((name) => name.endsWith("-playbook"));
    expect(shipped.sort()).toEqual(PLAYBOOKS.map(playbookSkillName).sort());
  });

  it("names no other playbook in a playbook", () => {
    for (const skill of PLAYBOOKS.map(playbookSkillName)) {
      const body = readFileSync(new URL(`${skill}/SKILL.md`, skills), "utf8");
      const named = [...new Set(body.match(/[a-z-]+-playbook/g))].filter((name) => name !== skill);
      expect(named, skill).toEqual([]);
    }
  });

  it("names a shipped guide on the steps that write shots", () => {
    expect(readdirSync(skills)).toContain(LAYOUT_GUIDE);
  });
});
