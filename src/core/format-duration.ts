// Compact elapsed-time formatter for CLI display: "M:SS" under an hour, else
// "H:MM:SS". Negative inputs clamp to zero.
export function formatDuration(ms: number): string {
  return formatClock(ms / 1000);
}

// `m:ss`, or `h:mm:ss` from an hour, in whole seconds.
export function formatClock(sec: number): string {
  const totalSec = Math.floor(Math.max(0, sec));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

// Seconds, the unit the whole project speaks — shot durations, cue offsets, silence warnings and the
// track table are all in it, so an m:ss timecode here would only force the reader to convert back.
export function formatSeconds(seconds: number, digits = 1): string {
  return `${Number(seconds.toFixed(digits))}s`;
}

export function formatSecondsRange(start: number, end: number, digits = 1): string {
  return `${Number(start.toFixed(digits))}–${formatSeconds(end, digits)}`;
}

// Elapsed time for a job, measured from actual processing start: live (now − start)
// while running, final (completedAt − start) once terminal, or "-" if it never started.
// The basis is processingStartedAt when set (comfy and ggen, after their serial-queue wait) and
// startedAt otherwise (cloud/local, whose startedAt already is the real start) — so the
// value is queue-independent per-job runtime across every backend, not inflated by jobs
// queued ahead of it. Total submit-to-now is read from createdAt instead.
export function jobElapsed(
  job: {
    startedAt: string | null;
    processingStartedAt: string | null;
    completedAt: string | null;
  },
  now: number = Date.now(),
): string {
  const startAt = job.processingStartedAt ?? job.startedAt;
  if (!startAt) return "-";
  const start = new Date(startAt).getTime();
  const end = job.completedAt ? new Date(job.completedAt).getTime() : now;
  return formatDuration(end - start);
}

// A shot's span as a reader names it: its seconds on the timeline, and on the song the beats it was
// written as, with the bars those make in the meter the take is read to play in. Seconds and bars are
// absent while no take of the song is read.
export function formatShotSpan(
  seconds: number | null,
  beats: number | null,
  beatsPerBar: number | null | undefined,
): string {
  const sec = seconds === null ? null : formatSeconds(seconds, 3);
  if (beats === null) return sec ?? "";
  const bars = beatsPerBar ? beats / beatsPerBar : null;
  const barText = bars === null ? "" : ` (${Number(bars.toFixed(2))} bar${bars === 1 ? "" : "s"})`;
  return `${beats} beat${beats === 1 ? "" : "s"}${barText}${sec === null ? "" : `, ${sec}`}`;
}
