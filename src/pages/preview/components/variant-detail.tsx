import type React from "react";
import { useState } from "react";
import { formatRelativeTime } from "../format-time.js";
import type { MediaKind, VariantInfo } from "../../../core/types/review-state.js";
import { isNewVariant } from "../review/new-variant.js";
import { AuditionAudio } from "./audition-audio.js";
import { CheckIcon, VolumeIcon } from "./icons.js";
import { Modal } from "./modal.js";
import { SongTrack } from "./song-track.js";
import { t } from "../../shared/locale.js";

const m = t.preview.assets.variant;

function badgeOf(v: VariantInfo): keyof typeof m.badge | null {
  if (v.variantStatus === "accepted") return "accepted";
  if (v.stale) return "stale";
  if (v.dismissed) return "dismissed";
  if (v.before) return "patched";
  if (isNewVariant(v)) return "new";
  return null;
}

/**
 * One variant at full size, overlaid on the gallery: a video or audio take under native
 * transport controls, an image enlarged. The grid tile is a thumbnail to pick from; this is
 * where the take is actually watched, and where "Use" is decided from what was just played.
 */
export function VariantDetail({
  label,
  kind,
  variant,
  selected,
  onUse,
  onClose,
}: {
  label: string;
  kind: MediaKind;
  variant: VariantInfo;
  selected: boolean;
  onUse: () => void;
  onClose: () => void;
}): React.ReactElement {
  const before = variant.before ?? null;
  const [showBefore, setShowBefore] = useState(false);
  const viewingBefore = showBefore && before !== null;
  const badge = viewingBefore ? "before" : badgeOf(variant);
  const imageUrl = viewingBefore ? before.imageUrl : variant.imageUrl;
  const fileUrl = viewingBefore ? (before.fileUrl ?? null) : variant.fileUrl;
  const shownId = viewingBefore ? before.variantId : variant.variantId;

  return (
    <Modal
      className={`variant-detail${kind === "audio" && variant.song ? " variant-detail--song" : ""}`}
      closeLabel={m.backToGallery}
      onClose={onClose}
      title={
        <>
          {label} · <span className="variant-detail-id">{shownId}</span>
          {badge && (
            <span className={`variant-detail-badge variant-detail-badge--${badge}`}>
              {m.badge[badge]}
            </span>
          )}
          {variant.createdAt && (
            <span className="variant-detail-age" title={variant.createdAt}>
              {formatRelativeTime(variant.createdAt)}
            </span>
          )}
        </>
      }
      actions={
        <>
          {before && (
            <button
              type="button"
              className={`ctrl-btn${viewingBefore ? " ctrl-btn--active" : ""}`}
              title={m.showBefore(before.variantId)}
              aria-pressed={viewingBefore}
              onClick={() => setShowBefore((v) => !v)}
            >
              {m.before}
            </button>
          )}
          <button
            type="button"
            className={`ctrl-btn${selected ? " ctrl-btn--active" : ""}`}
            onClick={onUse}
            disabled={selected}
          >
            <CheckIcon size={13} /> {selected ? m.using : m.useThis}
          </button>
        </>
      }
    >
      <div className={`variant-detail-media variant-detail-media--${kind}`}>
        {kind === "audio" ? (
          fileUrl && variant.song && !viewingBefore ? (
            <SongTrack fileUrl={fileUrl} song={variant.song} />
          ) : fileUrl ? (
            <div className="variant-detail-audio">
              <span className="variant-detail-audio-glyph">
                <VolumeIcon size={48} />
              </span>
              <AuditionAudio
                src={fileUrl}
                gain={viewingBefore ? before.auditionGain : variant.auditionGain}
                controls
                autoPlay
                preload="auto"
              />
            </div>
          ) : (
            <span className="variant-detail-empty">?</span>
          )
        ) : kind === "video" ? (
          fileUrl ? (
            <video
              key={fileUrl}
              src={fileUrl}
              poster={imageUrl ?? undefined}
              controls
              loop
              autoPlay
              playsInline
              preload="auto"
            />
          ) : (
            <span className="variant-detail-empty">?</span>
          )
        ) : imageUrl ? (
          <img src={imageUrl} alt={shownId} />
        ) : (
          <span className="variant-detail-empty">?</span>
        )}
      </div>
    </Modal>
  );
}
