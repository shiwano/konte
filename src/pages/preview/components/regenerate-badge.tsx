import type React from "react";
import type { RegenerateMark } from "../review/keep-or-regenerate.js";
import { XIcon } from "./icons.js";
import { t } from "../../shared/locale.js";

const m = t.preview.assets.regenerateBadge;

/**
 * The Regenerate mark on a list item, and the way back from it. A row's mark is a chip with an x:
 * click it to keep the unit after all. A follow's mark reads the same word; its title names the row
 * it follows and a click jumps there, since that row's answer is the only one to change.
 */
export function RegenerateBadge({
  mark,
  onKeep,
  onJumpToRow,
}: {
  mark: RegenerateMark;
  onKeep: () => void;
  onJumpToRow: (id: string) => void;
}): React.ReactElement {
  if (mark.follows) {
    const { id, label } = mark.follows;
    return (
      <button
        type="button"
        className="status-badge status-badge--regenerate status-badge--action"
        title={m.followsTitle(label, mark.variants)}
        onClick={(e) => {
          e.stopPropagation();
          onJumpToRow(id);
        }}
      >
        {m.label}
      </button>
    );
  }
  return (
    <button
      type="button"
      className="status-badge status-badge--regenerate status-badge--action"
      title={m.originTitle(mark.origin, mark.variants)}
      onClick={(e) => {
        e.stopPropagation();
        onKeep();
      }}
    >
      {m.label} <XIcon size={10} />
    </button>
  );
}
