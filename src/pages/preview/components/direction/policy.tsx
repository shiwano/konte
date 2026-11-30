import type React from "react";

import type { DirectionPolicyFieldInfo } from "../../../../core/types/review-state.js";
import { t } from "../../../shared/locale.js";
import { DirTable, type NotesRenderer } from "./dir-table.js";

const m = t.preview.direction.policy;

// The value cell for one policy field, rendered from its structured shape. Each pairs a plain
// value with a gloss a reviewer can take a position on — "any backend allowed", not a bare "all".
function policyValue(field: DirectionPolicyFieldInfo): React.ReactElement {
  switch (field.field) {
    case "format":
      return (
        <>
          {field.aspects.join(", ")}
          <span className="direction-policy-gloss">
            {field.base.width}×{field.base.height} ({field.megapixels} Mpx) → {field.delivery.width}
            ×{field.delivery.height}, {field.fps} fps
          </span>
        </>
      );
    case "lang": {
      const name = languageName(field.lang);
      return (
        <>
          {field.lang}
          {name ? <span className="direction-policy-gloss">{name}</span> : null}
        </>
      );
    }
    case "fonts": {
      if (field.fonts.length === 0) {
        return (
          <>
            {m.noFonts}
            <span className="direction-policy-gloss">{m.noFontsGloss}</span>
          </>
        );
      }
      return (
        <>
          {field.fonts.join(", ")}
          <span className="direction-policy-gloss">{m.fontsGloss}</span>
        </>
      );
    }
    case "song":
      return (
        <>
          reference:{field.song}
          <span className="direction-policy-gloss">{m.songGloss}</span>
        </>
      );
  }
}

// The tag spelled out for a reader who does not read BCP-47 ("ja" → "Japanese"). Null when the
// runtime cannot name it.
function languageName(tag: string): string | null {
  try {
    const name = new Intl.DisplayNames([t.preview.direction.intlLocale], { type: "language" }).of(
      tag,
    );
    return name && name !== tag ? name : null;
  } catch {
    return null;
  }
}

const POLICY_FIELD_LABELS: Record<DirectionPolicyFieldInfo["field"], string> = m.fields;

// The machine-checked constraints the piece renders under — canvas, language, fonts, song. Each is a
// deliberate choice in the acceptance hash (editing one re-blocks the direction), so each is reviewed
// on its own line: the reviewer can object to the fonts without touching the canvas.
export function DirectionPolicy({
  fields,
  renderNotes,
}: {
  fields: DirectionPolicyFieldInfo[];
  renderNotes: NotesRenderer;
}): React.ReactElement {
  return (
    <DirTable
      headers={[m.field, m.value]}
      rows={fields.map((f) => ({
        key: f.field,
        name: POLICY_FIELD_LABELS[f.field],
        value: policyValue(f),
        part: f,
      }))}
      renderNotes={renderNotes}
    />
  );
}
