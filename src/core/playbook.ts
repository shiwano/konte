import { cutAccepted } from "./suggested-actions.js";
import type { ExportReadiness, LastExport } from "./status-sections.js";

export const PLAYBOOKS = ["drafting", "generation-loop", "export", "revision"] as const;

export type Playbook = (typeof PLAYBOOKS)[number];

export function playbookSkillName(playbook: Playbook): string {
  return `${playbook}-playbook`;
}

export function playbooksForStatus(input: {
  directionEmpty: boolean;
  /** The direction has been signed off end to end once; a later change is an edit, not a draft. */
  directionAccepted: boolean;
  readiness: readonly ExportReadiness[];
  lastExports: readonly LastExport[];
  spendHeldStages: readonly string[];
}): Playbook[] {
  if (input.directionEmpty || !input.directionAccepted) return ["drafting"];

  const video = input.readiness.find((r) => r.label === "video");
  if (video && cutAccepted(video) && !input.spendHeldStages.includes("video")) {
    const delivered = input.lastExports.find((e) => e.label === "video");
    // Only the human knows whether an accepted cut is finished or reopened.
    return delivered && !delivered.noDelivery && !delivered.outOfDate
      ? ["revision"]
      : ["export", "revision"];
  }
  return ["generation-loop"];
}

export function formatPlaybooks(playbooks: readonly Playbook[]): string {
  const line = `Playbook: ${playbooks.map(playbookSkillName).join(" | ")}`;
  return playbooks.length > 1 ? `${line} — the human's request picks` : line;
}
