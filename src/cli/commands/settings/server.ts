import {
  type ConfigLayer,
  loadKonteConfigLayers,
  saveKonteConfigLayer,
} from "../../../core/config.js";
import { isJsonObject } from "../../../core/merge-patch.js";
import type { KonteConfigPatch } from "../../../core/types/config.js";
import {
  REDEEM_TOKEN_PATH,
  type CredentialsResponse,
  type GGenInfo,
} from "../../../pages/settings/types.js";
import { builtInGGenOperations } from "../../../core/dsl/adapters/models.js";
import { ggenModelOf } from "../../../core/ggen-components.js";
import { chosenBackend, ggenHost, installedDevices } from "../../../ggen/devices.js";
import { UI_ASSETS } from "../../../core/generated/ui-assets.js";
import { createAssetHandler } from "../../page-host/assets.js";
import {
  checkRequestOrigin,
  denyFraming,
  errorResponse,
  jsonResponse,
  listenWithPortFallback,
  NativeResponse,
  parseJsonBody,
} from "../../page-host/http.js";
import { createPageLifecycle } from "../../page-host/lifecycle.js";
import type { PageServerHandle } from "../../page-host/run.js";
import { CredentialsPatchSchema } from "../../../core/types/credentials.js";
import { createSettingsSession } from "./session.js";
import { credentialEntries, saveCredentialsPatch } from "./state.js";
import { KonteError, errorMessage } from "../../../core/errors.js";

interface SettingsServerOptions {
  workspaceRoot: string;
  port: number;
  token: string;
  /** Retry on an ephemeral port when `port` is taken (set when the port was not explicitly asked for). */
  allowPortFallback?: boolean;
  autoClose?: boolean;
}

const serveSpa = createAssetHandler(UI_ASSETS.settings);

async function ggenInfo(): Promise<GGenInfo> {
  const models = [...new Set(builtInGGenOperations.map(ggenModelOf))].sort();
  const devices = await installedDevices().catch(() => null);
  return {
    models,
    devices,
    autoBackend:
      devices === null ? null : (chosenBackend(devices, undefined, ggenHost.platform) ?? null),
  };
}

export async function createSettingsServer(opts: SettingsServerOptions): Promise<PageServerHandle> {
  const { workspaceRoot, port } = opts;

  const lifecycle = createPageLifecycle({ autoClose: opts.autoClose ?? true });
  const session = createSettingsSession(opts.token);

  const serve = (listenPort: number) =>
    Bun.serve({
      hostname: "127.0.0.1",
      port: listenPort,
      fetch: denyFraming(async (req, server) => {
        const pathname = new URL(req.url).pathname;

        // No access policy and no gate: the settings page shows which credential keys are set, so
        // it is loopback-only by construction and can never be fronted by a tunnel.
        const admitted = checkRequestOrigin(
          req,
          server.port ?? port,
          undefined,
          server.requestIP(req)?.address ?? null,
        );
        if (!admitted.ok) return admitted.response;

        if (pathname === "/ws") {
          if (server.upgrade(req)) return undefined;
          return errorResponse("WebSocket upgrade failed", "WS_UPGRADE_FAILED", 400);
        }

        if (pathname === "/api/close" && req.method === "POST") {
          lifecycle.requestClose();
          return new NativeResponse(null, { status: 204 });
        }

        try {
          if (pathname === REDEEM_TOKEN_PATH && req.method === "POST") {
            return await session.redeem(req);
          }

          if (pathname.startsWith("/api/")) {
            const refused = session.refuse(req);
            if (refused) return refused;
          }

          if (req.method === "PUT" && lifecycle.isShuttingDown()) {
            return errorResponse(
              "Settings is shutting down — nothing was saved",
              "PAGE_SHUTTING_DOWN",
              503,
            );
          }

          if (pathname === "/api/config") {
            if (req.method === "GET")
              return jsonResponse(await loadKonteConfigLayers(workspaceRoot));
            if (req.method === "PUT") {
              const layer = new URL(req.url).searchParams.get("layer");
              if (layer !== "shared" && layer !== "local") {
                return errorResponse('layer must be "shared" or "local"', "VALIDATION_FAILED", 400);
              }
              const body = await parseJsonBody<unknown>(req);
              if (!isJsonObject(body)) {
                return errorResponse("expected a JSON object", "VALIDATION_FAILED", 400);
              }
              // Tracked: a window closed on the save must not take the write with it.
              return await lifecycle.track(async () => {
                try {
                  return jsonResponse(
                    await saveKonteConfigLayer(
                      workspaceRoot,
                      layer satisfies ConfigLayer,
                      body as KonteConfigPatch,
                    ),
                  );
                } catch (err) {
                  if (err instanceof KonteError && err.code === "VALIDATION_FAILED") {
                    return errorResponse(err.message, err.code, 400);
                  }
                  throw err;
                }
              });
            }
          }

          if (pathname === "/api/ggen" && req.method === "GET") {
            return jsonResponse(await ggenInfo());
          }

          if (pathname === "/api/credentials") {
            if (req.method === "GET") {
              return jsonResponse({
                entries: await credentialEntries(workspaceRoot),
              } satisfies CredentialsResponse);
            }
            if (req.method === "PUT") {
              const patch = CredentialsPatchSchema.safeParse(await parseJsonBody<unknown>(req));
              if (!patch.success) {
                return errorResponse(patch.error.message, "VALIDATION_FAILED", 400);
              }
              return await lifecycle.track(async () =>
                jsonResponse({
                  entries: await saveCredentialsPatch(workspaceRoot, patch.data),
                } satisfies CredentialsResponse),
              );
            }
          }

          if (pathname.startsWith("/api/")) {
            return errorResponse("Not found", "NOT_FOUND", 404);
          }

          return serveSpa(pathname);
        } catch (err) {
          // Never the error object: a credential write failure can carry the payload it failed on.
          const message = errorMessage(err);
          console.error(`[settings] ${req.method} ${pathname} → ${message}`);
          return errorResponse(message, "INTERNAL_ERROR", 500);
        }
      }),
      websocket: lifecycle.websocket,
    });

  const server = listenWithPortFallback(serve, port, opts.allowPortFallback ?? false);
  lifecycle.attach(server);

  return {
    port: server.port ?? port,
    shutdown: lifecycle.shutdown,
    triggerShutdown: lifecycle.triggerShutdown,
  };
}
