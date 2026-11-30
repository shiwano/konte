import type { StandInCause } from "../../../core/types/review-state.js";
import { t } from "../../shared/locale.js";

const m = t.preview.reel.standIn;

export function standInLabel(cause: StandInCause | null): string {
  switch (cause) {
    case "generating":
      return m.label.generating;
    case "stale":
      return m.label.stale;
    default:
      return m.label.missing;
  }
}

export function standInTitle(cause: StandInCause | null): string {
  switch (cause) {
    case "generating":
      return m.title.generating;
    case "stale":
      return m.title.stale;
    default:
      return m.title.missing;
  }
}
