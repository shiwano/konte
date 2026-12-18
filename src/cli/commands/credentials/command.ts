import type { Command } from "commander";
import { declareScope } from "../../scope.js";
import { launchCredentials } from "./index.js";

export function registerCredentialsCommand(program: Command): void {
  declareScope(
    program
      .command("credentials")
      .description("Set this workspace's API credentials in the browser")
      .option("--port <port>", "Server port (default: 4649, or a free port if it is taken)")
      .option("--no-open", "Print the URL without opening a browser")
      .addHelpText(
        "after",
        `
Writes konte.credentials.json — the API keys, which konte loads into the environment on every
run. A stored credential's value is never shown, only whether it is set; a real environment
variable of the same name always wins over the file.

Every other setting is in konte.config.json, or, for this machine only, konte.config.local.json.

The file belongs to the workspace, so the command needs no video.

Examples:
  konte credentials             Open the page
  konte credentials --no-open   Print the URL for a browser of your own`,
      )
      .action(async (options: { port?: string; open: boolean }) => {
        await launchCredentials({ port: options.port, open: options.open });
      }),
    { scope: "workspace" },
  );
}
