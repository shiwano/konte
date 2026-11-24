import { minRenditionMegabytes, roundUpTenth } from "./rendition.js";
import { mixedSoundtracks } from "./song-bed.js";
import type { VideoDefinition } from "./types/index.js";

export type StarvedRendition = { name: string; minMegabytes: number };

// The renditions whose cap cannot hold the cut. Sound is counted when the definition settles it — a
// bed or the song; any other sound is settled by the render, which reads the deliverable.
export function starvedRenditions(video: VideoDefinition): StarvedRendition[] {
  const durationSec = video.shots.reduce((sum, s) => sum + s.duration, 0);
  const hasAudio = mixedSoundtracks(video, video.timelineSoundtracks).length > 0;
  const min = minRenditionMegabytes(durationSec, hasAudio);
  return (video.export?.renditions ?? [])
    .filter((r) => r.maxMegabytes < min)
    .map((r) => ({ name: r.name, minMegabytes: roundUpTenth(min) }));
}
