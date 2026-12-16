import type { ConfigLayer, KonteConfigLayers } from "../../core/config.js";
import type { KonteConfigPatch } from "../../core/types/config.js";
import type { CredentialsPatch } from "../../core/types/credentials.js";
import { jsonBody, requestJson } from "../shared/http.js";
import { reportSessionLoss, withSession } from "./session.js";
import type { CredentialsResponse, GGenInfo } from "./types.js";

function call<T>(url: string, init?: RequestInit): Promise<T> {
  return requestJson<T>(url, withSession(init)).catch(reportSessionLoss);
}

export function fetchConfig(): Promise<KonteConfigLayers> {
  return call<KonteConfigLayers>("/api/config");
}

export function saveConfig(
  layer: ConfigLayer,
  patch: KonteConfigPatch,
): Promise<KonteConfigLayers> {
  return call<KonteConfigLayers>(`/api/config?layer=${layer}`, jsonBody("PUT", patch));
}

export function fetchCredentials(): Promise<CredentialsResponse> {
  return call<CredentialsResponse>("/api/credentials");
}

export function saveCredentials(patch: CredentialsPatch): Promise<CredentialsResponse> {
  return call<CredentialsResponse>("/api/credentials", jsonBody("PUT", patch));
}

export function fetchGGenInfo(): Promise<GGenInfo> {
  return call<GGenInfo>("/api/ggen");
}
