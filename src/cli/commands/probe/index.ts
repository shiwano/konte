import type { Command } from "commander";
import { registerProbeAudioCommand } from "./audio.js";
import { registerProbeContactSheetCommand } from "./contact-sheet.js";
import { registerProbeCropCommand } from "./crop.js";
import { registerProbeExportCommand } from "./export.js";
import { registerProbeImageCommand } from "./image.js";
import { registerProbeJsxCommand } from "./jsx.js";
import { registerProbeMotionCommand } from "./motion.js";
import { registerProbePointsCommand } from "./points.js";
import { registerProbeThumbnailsCommand } from "./thumbnails.js";
import { registerProbeReelAudioCommand } from "./reel-audio.js";
import { registerProbeReelLinesCommand } from "./reel-lines.js";
import { registerProbeReelThumbnailsCommand } from "./reel-thumbnails.js";

export function registerProbeCommand(program: Command): void {
  const probe = program
    .command("probe")
    .description("Inspect a variant's, composition's or deliverable's media");

  registerProbeContactSheetCommand(probe);
  registerProbeImageCommand(probe);
  registerProbeCropCommand(probe);
  registerProbePointsCommand(probe);
  registerProbeJsxCommand(probe);
  registerProbeMotionCommand(probe);
  registerProbeAudioCommand(probe);
  registerProbeThumbnailsCommand(probe);
  registerProbeReelAudioCommand(probe);
  registerProbeReelLinesCommand(probe);
  registerProbeReelThumbnailsCommand(probe);
  registerProbeExportCommand(probe);
}
