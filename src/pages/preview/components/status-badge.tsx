import type React from "react";
import { t } from "../../shared/locale.js";

const STATUS_LABELS: Record<string, string> = t.preview.assets.status;

export function StatusBadge({
  status,
  label,
  title,
}: {
  status: string;
  label?: string;
  title?: string;
}): React.ReactElement {
  return (
    <span className={`status-badge status-badge--${status}`} title={title}>
      {label ?? STATUS_LABELS[status] ?? status}
    </span>
  );
}
