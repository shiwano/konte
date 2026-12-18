import type { Command } from "commander";
import { isAdapterConfigured } from "../../backends/backend-policy.js";
import { unassignedUses } from "../../core/adapter-assignment.js";
import { buildProjectStatus } from "../../core/status-report.js";
import { printStatusReport } from "../print-status.js";
import { formatPlaybooks } from "../../core/playbook.js";
import { listVideos } from "../../core/roots.js";
import { declareScope } from "../scope.js";
import { currentRoots, requireVideoRoots, requireWorkspaceRoot } from "../context.js";

export function registerStatusCommand(program: Command): void {
  const status = program
    .command("status")
    .description("Show whole-project status")
    .addHelpText(
      "after",
      "\nEvery stage, in one whole-project view. To narrow to\n" +
        "one asset, use `konte inspect <address>`.\n" +
        "\nSections:\n" +
        "  Progress         The direction's acceptance, then per-stage counts\n" +
        "                   (the video stage is marked ready to export when all accepted)\n" +
        "  Findings         Every machine finding, grouped by the file it is fixed in, each by its\n" +
        "                   waiver key or code — and every waiver whose finding is gone\n" +
        "  Needs review     Anything awaiting a review and accept\n" +
        "  Problems         A dead variant, a failed job, or a declared file that is not on disk\n" +
        "  Needs regenerate Assets whose every take is stale and unaccepted — `generate` remakes them\n" +
        "  Stale            Accepted variants whose inputs or definition have changed, unless the accept stands\n" +
        "\nThe sections are `-v` only. Progress, Playbook, Next steps and Findings always print.\n" +
        "Playbook names the skill the video's state calls for — in a workspace with no\n" +
        "videos, the one that starts a piece.\n" +
        "\nRunning and pending jobs are not listed — `konte job list` reports them.",
    )
    .option("-v, --verbose", "Print the sections — every address behind the counts and steps above")
    .action(async (opts: { verbose?: boolean }, command: Command) => {
      const workspace = requireWorkspaceRoot();
      // A video `--video` names and the workspace lacks stays a refusal.
      const named = command.optsWithGlobals<{ video?: string }>().video !== undefined;
      if (
        !named &&
        currentRoots()?.video.kind !== "selected" &&
        (await listVideos(workspace)).length === 0
      ) {
        console.log("Video: none — this workspace has no videos.\n");
        console.log(formatPlaybooks(["drafting"]));
        return;
      }
      const roots = requireVideoRoots();
      const videoRoot = roots.video;
      const currentVideo = currentRoots()?.video;
      const videoName = currentVideo?.kind === "selected" ? currentVideo.name : null;
      const status = await buildProjectStatus(videoRoot, {
        unassignedUses: await unassignedUses(
          workspace,
          (config) => (meta) => isAdapterConfigured(meta, config),
        ),
      });
      if (videoName) console.log(`Video: ${videoName}\n`);
      printStatusReport(status.report, status.suggestedActions, {
        videoRoot,
        verbose: opts.verbose,
        directionAcceptance: status.directionAcceptance,
        directionEmpty: status.directionEmpty,
        findings: status.findings,
        staleWaivers: status.staleWaivers,
        playbooks: status.playbooks,
      });
    });
  // A workspace with no videos is a state status answers, not a refusal.
  declareScope(status, { scope: "workspace" });
}
