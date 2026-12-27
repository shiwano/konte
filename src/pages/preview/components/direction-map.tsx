import type React from "react";
import { useMemo } from "react";
import { formatTimecode } from "../format-time.js";
import {
  ZOOM_STEP,
  tickInterval,
  tickLabel,
  useTimelineZoom,
} from "../review/use-timeline-zoom.js";
import type { DirectionSequenceInfo, DirectionShotInfo } from "../../../core/types/review-state.js";
import { CommentIcon, FitIcon } from "./icons.js";
import { formatSeconds } from "../../../core/format-duration.js";
import { t } from "../../shared/locale.js";

const m = t.preview.direction.map;

const LABEL_W = 76;
const ACT_ROW_H = 20;
interface FlatShot {
  shot: DirectionShotInfo;
  start: number;
}

// One act as a span of the piece's time, at its level of the arc tree. `span` is how many act rows
// its box fills: one for an act that has children (they fill the rows below it), and all the way
// down to the shots for an act that has none — so every act's box ends flush on the shots it holds.
interface Band {
  key: string;
  seq: DirectionSequenceInfo;
  start: number;
  duration: number;
  depth: number;
  span: number;
}

// Every leaf shot under a node, in order — a leaf act yields its shots, a branch act flattens its
// children recursively, so the pacing strip reads the whole piece however deep the tree nests.
function collectShots(node: DirectionSequenceInfo): DirectionShotInfo[] {
  return node.shots ?? (node.sequences ?? []).flatMap(collectShots);
}

// How much of the strip a shot takes: its seconds, or its beats on a piece cut to a song no take of
// is read.
function shotLength(shot: DirectionShotInfo): number {
  return shot.duration ?? shot.beats ?? 0;
}

function shotLengthLabel(shot: DirectionShotInfo): string {
  return shot.duration !== null ? formatSeconds(shot.duration) : m.beats(shot.beats ?? 0);
}

function nodeDuration(node: DirectionSequenceInfo): number {
  return collectShots(node).reduce((acc, s) => acc + shotLength(s), 0);
}

// The act tree flattened to boxes over the piece's time — each act at the time it starts and the
// level it sits at, so an act brackets exactly the shots below it however deep it nests.
function actBands(
  nodes: readonly DirectionSequenceInfo[],
  start: number,
  depth: number,
  out: Band[],
): void {
  let acc = start;
  for (const seq of nodes) {
    const duration = nodeDuration(seq);
    out.push({ key: `${depth}:${acc}:${seq.id}`, seq, start: acc, duration, depth, span: 1 });
    if (seq.sequences) actBands(seq.sequences, acc, depth + 1, out);
    acc += duration;
  }
}

/**
 * The direction as a picture instead of a list, on the same zoomable time-proportional track the video
 * review's timeline uses. Top to bottom: a ruler, then the acts (one row per level of the arc tree) as boxes closed by
 * the shots they hold, each sized by its duration. Fit to width until the reviewer zooms, so the
 * whole shape reads at a glance and a long-form direction — where a shot would otherwise be a sliver —
 * can still be read up close. Media-less: nothing plays, so there is no playhead and clicking a
 * shot jumps to its row below.
 */
export function DirectionMap({
  kind,
  shots,
  sequences,
  focusedShotId,
  onSelectShot,
}: {
  kind: "flat" | "sequenced";
  shots?: DirectionShotInfo[];
  sequences?: DirectionSequenceInfo[];
  focusedShotId: string | null;
  onSelectShot: (id: string) => void;
}): React.ReactElement | null {
  const flatShots = useMemo<FlatShot[]>(() => {
    const source = kind === "sequenced" ? (sequences ?? []).flatMap(collectShots) : (shots ?? []);
    let acc = 0;
    return source.map((shot) => {
      const flatShot = { shot, start: acc };
      acc += shotLength(shot);
      return flatShot;
    });
  }, [kind, shots, sequences]);

  const totalDuration = useMemo(
    () => flatShots.reduce((acc, b) => acc + shotLength(b.shot), 0),
    [flatShots],
  );

  const { bands, actRowCount } = useMemo(() => {
    if (kind !== "sequenced") return { bands: [] as Band[], actRowCount: 0 };
    const out: Band[] = [];
    actBands(sequences ?? [], 0, 0, out);
    const rowCount = out.reduce((max, b) => Math.max(max, b.depth + 1), 0);
    for (const b of out) if (!b.seq.sequences) b.span = rowCount - b.depth;
    return { bands: out, actRowCount: rowCount };
  }, [kind, sequences]);

  const {
    scrollRef,
    effectivePxPerSec,
    timelineWidth,
    zoomBy,
    resetZoom,
    panHandlers,
    wasDragged,
  } = useTimelineZoom({
    totalDuration,
    labelWidth: LABEL_W,
    noPanSelector: ".direction-map-label",
  });

  // A strip laid out in beats has no seconds to rule.
  const inBeats = flatShots.some((b) => b.shot.duration === null);
  const ticks = useMemo(() => {
    if (totalDuration <= 0 || inBeats) return { step: 1, times: [] as number[] };
    const step = tickInterval(effectivePxPerSec);
    const times: number[] = [];
    for (let t = 0; t <= totalDuration + 0.001; t += step) times.push(t);
    return { step, times };
  }, [totalDuration, effectivePxPerSec, inBeats]);

  if (flatShots.length === 0 || totalDuration <= 0) return null;

  return (
    <div className="direction-map">
      <div className="direction-map-header">
        <span className="direction-map-title">{m.title}</span>
        <span className="direction-map-total">
          {m.total(flatShots.length, formatTimecode(totalDuration))}
        </span>
      </div>

      <div className="direction-map-scroll" ref={scrollRef} {...panHandlers}>
        <div className="direction-map-content" style={{ width: LABEL_W + timelineWidth }}>
          <div className="direction-map-row">
            <div className="direction-map-label direction-map-label--ruler" />
            <div className="direction-map-ruler" style={{ width: timelineWidth }}>
              {ticks.times.map((t) => (
                <div key={t} className="direction-map-tick" style={{ left: t * effectivePxPerSec }}>
                  <span className="direction-map-tick-label">{tickLabel(t, ticks.step)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Long-form only. One box per act, stacked by level and flush on the shot row below —
              so an act reads as holding its shots rather than as a lane beside them. */}
          {bands.length > 0 && (
            <div className="direction-map-row">
              <div className="direction-map-label">
                <span className="direction-map-label-text">{m.acts}</span>
              </div>
              <div
                className="direction-map-acts"
                style={{ width: timelineWidth, height: actRowCount * ACT_ROW_H }}
              >
                {bands.map((band) => (
                  <span
                    key={band.key}
                    className="direction-map-seq"
                    style={
                      {
                        left: band.start * effectivePxPerSec,
                        width: Math.max(band.duration * effectivePxPerSec, 8),
                        top: band.depth * ACT_ROW_H,
                        height: band.span * ACT_ROW_H,
                        "--dir-depth": band.depth,
                      } as React.CSSProperties
                    }
                    title={`${band.seq.id}: ${band.seq.synopsis}`}
                  >
                    <span className="direction-map-seq-id">{band.seq.id}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="direction-map-row">
            <div className="direction-map-label">
              <span className="direction-map-label-text">{m.shots}</span>
            </div>
            <div
              className={`direction-map-track${bands.length > 0 ? " direction-map-track--under-acts" : ""}`}
              style={{ width: timelineWidth }}
            >
              {flatShots.map(({ shot, start }) => {
                const commentCount = shot.feedback.length;
                return (
                  <button
                    key={shot.id}
                    type="button"
                    className={`direction-map-shot${shot.aside ? " direction-map-shot--aside" : ""}${
                      focusedShotId === shot.id ? " direction-map-shot--focused" : ""
                    }`}
                    style={{
                      left: start * effectivePxPerSec,
                      width: Math.max(shotLength(shot) * effectivePxPerSec, 8),
                    }}
                    title={`${shot.id}${shot.aside ? " · aside" : ""} · ${shotLengthLabel(shot)}: ${shot.action}`}
                    // A drag across the track pans it, so a pointer click that moved is the tail of
                    // that pan, not a pick. `detail === 0` is an activation with no pointer behind it
                    // (Enter/Space on the focused shot) — there was no drag to be the tail of, and
                    // asking would strand the keyboard on whatever the last mouse gesture left set.
                    onClick={(e) => {
                      if (e.detail !== 0 && wasDragged()) return;
                      onSelectShot(shot.id);
                    }}
                  >
                    <span className="direction-map-shot-head">
                      <span className="direction-map-shot-id">{shot.id}</span>
                    </span>
                    <span className="direction-map-shot-dur">{shotLengthLabel(shot)}</span>
                    <span className="direction-map-shot-flags">
                      {commentCount > 0 && (
                        <span className="direction-map-shot-comments">
                          <CommentIcon size={9} />
                          {commentCount}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Zoom floats over the bottom-right of the track, as it does on the video review's timeline. */}
      <div className="direction-map-zoom">
        <button
          type="button"
          className="ctrl-btn"
          title={t.preview.review.common.zoomOut}
          onClick={() => zoomBy(1 / ZOOM_STEP)}
        >
          −
        </button>
        <button
          type="button"
          className="ctrl-btn ctrl-btn--icon"
          title={t.preview.review.common.fitToWidth}
          aria-label={t.preview.review.common.fitToWidth}
          onClick={resetZoom}
        >
          <FitIcon size={13} />
        </button>
        <button
          type="button"
          className="ctrl-btn"
          title={t.preview.review.common.zoomIn}
          onClick={() => zoomBy(ZOOM_STEP)}
        >
          +
        </button>
      </div>
    </div>
  );
}
