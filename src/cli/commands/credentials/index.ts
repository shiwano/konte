import { requireWorkspaceRoot } from "../../context.js";
import { newSessionToken } from "../../page-host/auth.js";
import { runPage } from "../../page-host/run.js";
import { parseNumberOption } from "../../parse-option.js";
import { createCredentialsServer } from "./server.js";

// The same default as `konte preview`, with the same fallback.
const DEFAULT_CREDENTIALS_PORT = 4649;

export async function launchCredentials(opts: { port?: string; open: boolean }): Promise<void> {
  const workspaceRoot = requireWorkspaceRoot();
  const requestedPort = parseNumberOption("--port", opts.port, {
    integer: true,
    min: 0,
    max: 65535,
  });

  const token = newSessionToken();
  await runPage({
    path: `/#token=${token}`,
    openBrowser: opts.open,
    startupLine: (url) =>
      opts.open
        ? `Credentials at ${url} — opening browser (Ctrl+C to stop)`
        : `Credentials at ${url} — open it in a browser (Ctrl+C to stop)`,
    start: () =>
      createCredentialsServer({
        workspaceRoot,
        token,
        port: requestedPort ?? DEFAULT_CREDENTIALS_PORT,
        allowPortFallback: requestedPort == null,
      }),
  });
}
