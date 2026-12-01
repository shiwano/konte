import { existsSync } from "node:fs";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { isDeliveryAddress, tryParseAddress } from "./address.js";
import { parsePlaceholder } from "./dsl/shot-context.js";
import { mixedSoundtracks } from "./song-bed.js";
import { resolveCompositionRef } from "./composition-refs.js";
import type { StateManager } from "./state/index.js";
import type { LastExport } from "./status-sections.js";
import {
  EXPORT_MANIFEST_FILE,
  type ExportManifest,
  ExportManifestSchema,
  type VideoDefinition,
} from "./types/index.js";

// The manifest beside a deliverable: its path when the file is there, its contents when they still
// parse. One konte no longer understands never fails a read of the bytes themselves.
export async function readExportManifest(deliverableAbs: string): Promise<{
  path: string;
  manifest: ExportManifest | null;
} | null> {
  const manifestAbs = path.join(path.dirname(deliverableAbs), EXPORT_MANIFEST_FILE);
  if (!existsSync(manifestAbs)) return null;
  const parsed = await fs
    .readFile(manifestAbs, "utf-8")
    .then((raw) => ExportManifestSchema.safeParse(JSON.parse(raw)))
    .catch(() => null);
  return { path: manifestAbs, manifest: parsed?.success ? parsed.data : null };
}

/**
 * Whether an address the export rendered resolves to another take now. The export signature hashes
 * definitions, so a take accepted in place of the one delivered moves nothing there. Read: the
 * video's own addresses — an upstream take reaches the picture through a video leaf, whose re-accept
 * is a new take here — and the beds the mux reads straight off their source, the song among them. A
 * `#delivery` derivative is the export's own output.
 */
export function exportTakesMoved(
  manifest: ExportManifest,
  manager: StateManager,
  video: VideoDefinition | null,
): boolean {
  const beds = new Set(
    video
      ? mixedSoundtracks(video, video.timelineSoundtracks).map((bed) =>
          parsePlaceholder(bed.src.src),
        )
      : [],
  );
  return Object.entries(manifest.variants).some(([address, delivered]) => {
    const stage = tryParseAddress(address)?.stage;
    if (!stage || isDeliveryAddress(address)) return false;
    if (stage !== "video" && !beds.has(address)) return false;
    const now = resolveCompositionRef(manager, address);
    return now !== null && now.variantId !== delivered.variantId;
  });
}

/** Marks a delivery out of date when a take it rendered has since been replaced. */
export async function withMovedTakes(
  lastExports: LastExport[],
  videoRoot: string,
  manager: StateManager,
  video: VideoDefinition | null,
): Promise<LastExport[]> {
  return Promise.all(
    lastExports.map(async (last) => {
      if (last.outOfDate || last.noDelivery) return last;
      const found = await readExportManifest(path.resolve(videoRoot, last.outputFile));
      return found?.manifest && exportTakesMoved(found.manifest, manager, video)
        ? { ...last, outOfDate: true }
        : last;
    }),
  );
}
