import type { ConfigLayer } from "../../core/config.js";
import type { BackendKind } from "../../core/types/job.js";
import type { GGenDevice } from "@shiwano/ggen";

export const SETTINGS_TABS = ["config", "credentials"] as const;
export type SettingsTab = (typeof SETTINGS_TABS)[number];

export const CONFIG_FILES: Record<ConfigLayer, string> = {
  shared: "konte.config.json",
  local: "konte.config.local.json",
};

/** The page shows whether a key is set, never what it is set to. */
export interface CredentialEntry {
  key: string;
  isSet: boolean;
  /** A real environment variable of this name is in effect, and overrides the stored one. */
  fromEnvironment: boolean;
  /** konte ships a source for this key, and a label and help in the dictionary. */
  known: boolean;
  obtainUrl?: string;
  backend?: BackendKind;
}

export interface CredentialsResponse {
  entries: CredentialEntry[];
}

export const REDEEM_TOKEN_PATH = "/api/redeem-token";
export const SESSION_HEADER = "X-Konte-Settings-Session";

export interface RedeemTokenResponse {
  session: string;
}

export interface GGenInfo {
  /** The ggen models konte's own adapters run. */
  models: string[];
  /** This machine's devices, or null when no installed ggen binary could list them. */
  devices: GGenDevice[] | null;
  /** The backend `auto` picks on this machine. */
  autoBackend: string | null;
}
