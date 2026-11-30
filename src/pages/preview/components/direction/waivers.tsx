import type React from "react";

import type { DirectionWaiverInfo } from "../../../../core/types/review-state.js";
import { findingMessage } from "../../../../i18n/index.js";
import { t } from "../../../shared/locale.js";
import type { NotesRenderer } from "./dir-table.js";
import { PartMarkTag } from "./marks.js";

// The one place an agent overrules the checker on its own authority: each row is a rule the
// direction breaks, plus the author's argument for breaking it. Nothing here blocks generation — a
// waiver is what got the direction past the gate — so if the reviewer never reads this section, no
// one ever checked those arguments. Hence: the reasons lead, and the finding `code` (a machine
// contract, useless to a reader) is demoted to a footnote on the rule it names.
export function DirectionWaivers({
  waivers,
  renderNotes,
}: {
  waivers: DirectionWaiverInfo[];
  renderNotes: NotesRenderer;
}): React.ReactElement {
  return (
    <table className="dir-table">
      <thead>
        <tr>
          <th className="dir-col-syn">{t.preview.direction.waivers.flagged}</th>
          <th className="dir-col-syn">{t.preview.direction.waivers.argument}</th>
          <th className="dir-col-notes">{t.preview.direction.notes}</th>
        </tr>
      </thead>
      <tbody>
        {waivers.map((w) => (
          <tr key={w.address} className="dir-row" data-part={w.address}>
            <td className="dir-col-syn">
              {findingMessage(t, w.text) ?? w.message} <PartMarkTag address={w.address} />
              <span className="dir-waiver-code">
                {w.code}
                {w.subject && `: ${w.subject}`}
              </span>
            </td>
            <td className="dir-col-syn">{w.reason}</td>
            <td className="dir-col-notes">{renderNotes(w)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
