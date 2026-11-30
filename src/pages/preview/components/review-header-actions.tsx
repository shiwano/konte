import type React from "react";
import { useEffect, useRef, useState } from "react";
import { t } from "../../shared/locale.js";
import { CheckIcon, ResetIcon } from "./icons.js";
import { Modal } from "./modal.js";

const m = t.preview.review.headerActions;
const common = t.preview.review.common;

// "Next" with the count of what still needs a verdict — the same progress signal on every review
// page (remaining, not a fraction). Un-accepting raises it.
type NextToReview = { count: number; onClick: () => void } & ({ noun: string } | { title: string });

export function NextUnreviewedButton(next: NextToReview): React.ReactElement {
  const { count, onClick } = next;
  return (
    <button
      type="button"
      className="ctrl-btn vp-next-unreviewed"
      onClick={onClick}
      disabled={count === 0}
      title={"title" in next ? next.title : m.nextTitle(next.noun)}
    >
      {m.nextToReview}
      {count > 0 && <span className="vp-shots-action-count">{count}</span>}
    </button>
  );
}

/**
 * The header's review actions: Next (optional — the video review seats it in its shot list),
 * Accept one, Accept all, Reset. Nothing persists until Submit, so Accept all takes no confirm
 * dialog — each mark stays individually reversible, and Reset drops the lot after a confirm.
 */
export function ReviewHeaderActions({
  next,
  acceptCurrent,
  acceptAll,
  reset,
}: {
  next?: NextToReview;
  // The one thing the page is pointed at. The full-screen review has no shot list beside the
  // frame to reach for, so its verdict is taken here — what the A key signs off, as a button.
  acceptCurrent?: {
    accepted: boolean;
    what: string;
    disabled?: boolean;
    disabledTitle?: string;
    onClick: () => void;
  };
  acceptAll?: { done: boolean; what: string; onClick: () => void };
  reset: ResetAction;
}): React.ReactElement {
  return (
    <>
      {next && <NextUnreviewedButton {...next} />}
      {acceptAll && (
        <button
          type="button"
          className={`ctrl-btn${acceptAll.done ? " ctrl-btn--accepted" : ""}`}
          onClick={acceptAll.onClick}
          title={m.acceptAllTitle(acceptAll.what)}
        >
          <CheckIcon size={13} /> {acceptAll.done ? common.allAccepted : common.acceptAll}
        </button>
      )}
      <ResetButton reset={reset} />
      {acceptCurrent && (
        <button
          type="button"
          className={`ctrl-btn vp-accept-current${acceptCurrent.accepted ? " ctrl-btn--accepted" : ""}`}
          onClick={acceptCurrent.onClick}
          disabled={acceptCurrent.disabled}
          title={
            acceptCurrent.disabled
              ? (acceptCurrent.disabledTitle ?? m.nothingToAccept(acceptCurrent.what))
              : acceptCurrent.accepted
                ? m.markedToAccept(acceptCurrent.what)
                : m.acceptTitle(acceptCurrent.what)
          }
        >
          <CheckIcon size={13} /> {acceptCurrent.accepted ? common.accepted : common.accept}
        </button>
      )}
    </>
  );
}

export interface ResetAction {
  disabled: boolean;
  discards?: string;
  onClick: () => void;
}

export function ResetButton({ reset }: { reset: ResetAction }): React.ReactElement {
  const [confirming, setConfirming] = useState(false);
  const discards = reset.discards ?? m.resetDiscards;
  return (
    <>
      <button
        type="button"
        className="ctrl-btn vp-reset"
        onClick={() => setConfirming(true)}
        disabled={reset.disabled}
        title={m.resetTitle(discards)}
      >
        <ResetIcon size={13} /> {common.reset}
      </button>
      {confirming && (
        <ResetConfirmModal
          discards={discards}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            reset.onClick();
          }}
        />
      )}
    </>
  );
}

function ResetConfirmModal({
  discards,
  onCancel,
  onConfirm,
}: {
  discards: string;
  onCancel: () => void;
  onConfirm: () => void;
}): React.ReactElement {
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => confirmRef.current?.focus(), []);
  return (
    <Modal className="reset-modal" title={m.resetConfirmTitle} onClose={onCancel}>
      <p className="keep-modal-note">{m.resetConfirmNote(discards)}</p>
      <div className="keep-modal-actions">
        <button type="button" className="ctrl-btn" onClick={onCancel}>
          {common.cancel} <kbd>Esc</kbd>
        </button>
        <button
          type="button"
          className="ctrl-btn ctrl-btn--primary"
          onClick={onConfirm}
          ref={confirmRef}
        >
          <ResetIcon size={13} /> {common.reset}
        </button>
      </div>
    </Modal>
  );
}
