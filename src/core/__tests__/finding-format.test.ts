import { describe, expect, it } from "vitest";
import { type Finding, formatFindingBlockLines, formatFindingBlocks } from "../finding.js";

const unposed = (id: string): Finding => ({
  code: "panel-unposed",
  subject: id,
  key: `panel-unposed_${id}`,
  fixIn: { stage: "direction" },
  message: `shot ${id} shows someone with no figure in its layout`,
  judgedBy: [`animatic:shot.${id}.key`],
});

const action: Finding = {
  code: "multi-sentence-action",
  subject: "01",
  key: "multi-sentence-action_01",
  fixIn: { stage: "direction" },
  message: "shot 01's action is two sentences",
};

describe("formatFindingBlocks", () => {
  it("prints each code's remedy once over its findings", () => {
    const lines = formatFindingBlockLines(
      formatFindingBlocks([unposed("05"), action, unposed("28")]),
    );
    expect(lines).toHaveLength(5);
    expect(lines[0]).toMatch(/^panel-unposed ×2 — ./);
    expect(lines[1]).toBe(
      "  [panel-unposed_05] shot 05 shows someone with no figure in its layout",
    );
    expect(lines[2]).toMatch(/^ {2}\[panel-unposed_28\] shot 28/);
    expect(lines[3]).toMatch(/^multi-sentence-action — /);
    expect(lines[4]).toBe("  [multi-sentence-action_01] shot 01's action is two sentences");
  });

  it("omits the count for a lone finding", () => {
    const [head] = formatFindingBlockLines(formatFindingBlocks([unposed("05")]));
    expect(head).toMatch(/^panel-unposed — /);
  });
});
