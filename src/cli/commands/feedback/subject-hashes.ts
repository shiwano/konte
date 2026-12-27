import type { FeedbackStaleContext } from "../../../core/feedback/index.js";
import { directionPartHashes } from "../../../core/direction-hash.js";
import { lensEraSubjectHashes } from "../../../core/lens-era-acceptance.js";
import { loadDirectionIfPresent } from "../../../core/stage-definitions.js";

/**
 * The current content hash of every direction feedback target — what a direction comment's snapshot
 * is compared against to decide staleness. Empty when direction.ts is absent or unloadable:
 * staleness is then left unevaluated rather than reported wholesale, since a read-only listing must
 * not turn a broken direction into "every comment is stale".
 */
export async function directionSubjectHashes(
  videoRoot: string,
): Promise<Pick<FeedbackStaleContext, "subjectHashes" | "lensEraHashes">> {
  const direction = await loadDirectionIfPresent(videoRoot).catch(() => null);
  if (!direction) return {};
  return {
    subjectHashes: directionPartHashes(direction),
    // SUNSET(0.7.0): comments written against a lens or role
    lensEraHashes: lensEraSubjectHashes(direction),
  };
}
