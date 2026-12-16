import type { Command } from "commander";
import { KonteError } from "../../../core/errors.js";
import { SETTINGS_TABS, type SettingsTab } from "../../../pages/settings/types.js";
import { declareScope } from "../../scope.js";
import { launchSettings } from "./index.js";

export function registerSettingsCommand(program: Command): void {
  declareScope(
    program
      .command("settings")
      .description("Edit this workspace's config and API credentials in the browser")
      .option("--tab <name>", `Tab to open (${SETTINGS_TABS.join(", ")})`, "config")
      .option("--port <port>", "Server port (default: 4649, or a free port if it is taken)")
      .option("--no-open", "Print the URL without opening a browser")
      .addHelpText(
        "after",
        `
Opens one page with two tabs. Config edits where ggen models run, the ComfyUI connection, the
local ffmpeg paths and preview network access, in konte.config.json or, for this machine only, konte.config.local.json.
Credentials writes konte.credentials.json — the API keys, which konte loads into the
environment on every run. A stored credential's value is never shown, only whether it is set;
a real environment variable of the same name always wins over the file.

Every file belongs to the workspace, so the command needs no video.

Examples:
  konte settings                      Open on the Config tab
  konte settings --tab credentials    Open on the Credentials tab
  konte settings --no-open            Print the URL for a browser of your own`,
      )
      .action(async (options: { tab: string; port?: string; open: boolean }) => {
        if (!(SETTINGS_TABS as readonly string[]).includes(options.tab)) {
          throw new KonteError(
            "INVALID_OPTION",
            `Unknown --tab "${options.tab}". Use one of: ${SETTINGS_TABS.join(", ")}`,
          );
        }
        await launchSettings({
          port: options.port,
          tab: options.tab as SettingsTab,
          open: options.open,
        });
      }),
    { scope: "workspace" },
  );
}
