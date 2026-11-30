import type React from "react";
import { useEffect, useRef, useState } from "react";
import type {
  KeepDecision,
  KeepPrompt,
  KeepPromptRow,
  KeepStage,
} from "../review/keep-or-regenerate.js";
import { Modal } from "./modal.js";
import { t } from "../../shared/locale.js";

const m = t.preview.assets.keepOrRegenerate;

/**
 * The one question an accept that moves an upstream asks, one row per accepted unit made from what
 * it changes: keep it as it is, or regenerate it from the new take. Each row starts on its
 * `initial` answer; the reviewer changes it row by row.
 */
export function KeepOrRegenerateModal({
  prompt,
  accepting,
  onAnswer,
}: {
  prompt: KeepPrompt;
  // How many units the interrupted accept settles: one names itself on the button, more is
  // "Accept all".
  accepting: number;
  onAnswer: (decisions: Record<string, KeepDecision> | null) => void;
}): React.ReactElement {
  const [decisions, setDecisions] = useState<Record<string, KeepDecision>>({});
  // Focus lands on the button that completes the accept: with every row on its initial answer,
  // Enter is enough.
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => confirmRef.current?.focus(), []);
  const rows = prompt.stages.flatMap((s) => s.rows);
  const initialOf = new Map(rows.map((r) => [r.unit, r.initial]));
  const decisionOf = (unit: string): KeepDecision =>
    decisions[unit] ?? initialOf.get(unit) ?? "keep";
  const total = rows.length;
  const regenerating = rows.filter((r) => decisionOf(r.unit) === "regenerate").length;
  const cancel = () => onAnswer(null);
  const setAll = (units: readonly string[], decision: KeepDecision) =>
    setDecisions((prev) => ({
      ...prev,
      ...Object.fromEntries(units.map((u) => [u, decision])),
    }));

  // What the row's current answer means beyond itself, given the answers around it.
  const consequence = (row: KeepPromptRow, stage: KeepStage): string | null => {
    const regenerated = row.madeFrom.filter((from) => decisionOf(from.unit) === "regenerate");
    if (decisionOf(row.unit) === "keep") {
      return regenerated.length > 0 ? m.keptNote(regenerated.map((from) => from.label)) : null;
    }
    const across = regenerated.filter((from) => from.stage !== stage);
    return row.follows.length > 0 || across.length > 0
      ? m.regeneratedNote(
          row.follows,
          across.map((from) => from.label),
        )
      : null;
  };

  const origin = prompt.origins.length === 1 ? prompt.origins[0]! : null;
  return (
    <Modal className="keep-modal" title={m.title} onClose={cancel}>
      <p className="keep-modal-note">{m.note(prompt.origins, total)}</p>
      <ul className="keep-modal-stages">
        {prompt.stages.map((s) => (
          <li key={s.stage}>
            <div className="keep-modal-stage-head">
              <span className="keep-modal-stage">{s.stage}</span>
              {s.rows.length > 1 && (
                <span className="keep-modal-bulk">
                  <button
                    type="button"
                    className="keep-modal-bulk-btn"
                    onClick={() =>
                      setAll(
                        s.rows.map((r) => r.unit),
                        "keep",
                      )
                    }
                  >
                    {m.keepAll}
                  </button>
                  <button
                    type="button"
                    className="keep-modal-bulk-btn"
                    onClick={() =>
                      setAll(
                        s.rows.map((r) => r.unit),
                        "regenerate",
                      )
                    }
                  >
                    {m.regenerateAll}
                  </button>
                </span>
              )}
            </div>
            <ul className="keep-modal-rows">
              {s.rows.map((row) => {
                const decision = decisionOf(row.unit);
                const note = consequence(row, s.stage);
                return (
                  <li key={row.unit} className={`keep-modal-row keep-modal-row--${decision}`}>
                    <div className="keep-modal-row-text">
                      <span className="keep-modal-row-label">
                        {row.label}
                        {row.variants.length > 0 && (
                          <span className="keep-modal-row-takes"> {row.variants.join(", ")}</span>
                        )}
                      </span>
                      {note && <span className="keep-modal-row-note">{note}</span>}
                    </div>
                    <div className="keep-seg" role="radiogroup" aria-label={m.rowChoice(row.label)}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={decision === "keep"}
                        className={`keep-seg-btn keep-seg-btn--keep ${decision === "keep" ? "keep-seg-btn--on" : ""}`}
                        onClick={() => setAll([row.unit], "keep")}
                      >
                        {m.keep}
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={decision === "regenerate"}
                        className={`keep-seg-btn keep-seg-btn--regenerate ${decision === "regenerate" ? "keep-seg-btn--on" : ""}`}
                        onClick={() => setAll([row.unit], "regenerate")}
                      >
                        {m.regenerate}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
      <div className="keep-modal-actions">
        <span className="keep-modal-tally">
          {regenerating === 0 ? m.everythingKept : m.toRegenerate(regenerating, total)}
        </span>
        <button type="button" className="ctrl-btn" onClick={cancel}>
          {t.preview.review.common.cancel} <kbd>Esc</kbd>
        </button>
        <button
          type="button"
          className="ctrl-btn ctrl-btn--primary keep-modal-confirm"
          // The accept this prompt interrupted: confirming is what completes it.
          onClick={() =>
            onAnswer(Object.fromEntries(rows.map((r) => [r.unit, decisionOf(r.unit)])))
          }
          ref={confirmRef}
        >
          {accepting === 1 && origin ? m.acceptOne(origin) : t.preview.review.common.acceptAll}
        </button>
      </div>
    </Modal>
  );
}
