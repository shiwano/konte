import type React from "react";
import type { VariantInfo } from "../../../core/types/review-state.js";
import { isNewVariant } from "../review/new-variant.js";
import { CheckIcon, GridIcon } from "./icons.js";
import { t } from "../../shared/locale.js";

const m = t.preview.assets.variant;

/**
 * Visual-only label: the variant count plus new/accepted signals at a
 * glance. Carries no wrapper or click behavior so it can be dropped into any
 * trigger — a frame action, or the video track lane.
 *
 * `compact` drops the words next to the counts (a timeline clip has only a few
 * pixels to spare), leaving icon + number; the titles carry the meaning.
 */
export function VariantSummaryLabel({
  variants,
  compact,
}: {
  variants: VariantInfo[];
  compact?: boolean;
}): React.ReactElement {
  const newCount = variants.filter(isNewVariant).length;
  const accepted = variants.some((v) => v.variantStatus === "accepted");

  return (
    <>
      <span className="variant-summary-icon">
        <GridIcon size={compact ? 11 : 13} />
      </span>
      <span
        className="variant-summary-count"
        title={compact ? m.takeTotal(variants.length) : undefined}
      >
        {compact ? variants.length : m.takeCount(variants.length)}
      </span>
      {newCount > 0 && (
        <span className="variant-summary-tag variant-summary-tag--new" title={m.undecidedTitle}>
          {m.newCount(newCount)}
        </span>
      )}
      {accepted && (
        <span className="variant-summary-tag variant-summary-tag--accepted" title={m.acceptedTitle}>
          <CheckIcon size={11} />
        </span>
      )}
    </>
  );
}
