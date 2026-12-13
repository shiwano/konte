import { z } from "zod";
import type { BackendKind } from "./job.js";

// A credential is keyed by the environment variable it becomes, so the same name works from a
// shell, from CI, and inside an adapter's `${VAR}` model URL.
const CREDENTIAL_KEY_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

// A name the loader, the runtime or konte itself reads as a path or an option is no credential:
// stored, it would be injected into every later process.
const STEERING_KEY_RE = /^(LD_|DYLD_|NODE_|BUN_|KONTE_|PATH$)/i;

const CredentialKeySchema = z
  .string()
  .regex(CREDENTIAL_KEY_RE)
  .refine((key) => !STEERING_KEY_RE.test(key), {
    message: "names a variable the runtime or konte reads as configuration, not a credential",
  });

export const KonteCredentialsSchema = z.record(CredentialKeySchema, z.string());
export type KonteCredentials = z.infer<typeof KonteCredentialsSchema>;

/**
 * What the settings page sends: only the keys the human touched. It never held the stored values,
 * so it cannot send back a document that keeps the ones it did not see.
 */
// Strict: a misspelled field would otherwise be stripped, and the save would report success
// having done nothing.
export const CredentialsPatchSchema = z
  .object({
    set: z.record(CredentialKeySchema, z.string()).optional(),
    unset: z.array(CredentialKeySchema).optional(),
  })
  .strict();
export type CredentialsPatch = z.infer<typeof CredentialsPatchSchema>;

export interface KnownCredential {
  key: string;
  /** Where the user obtains the value. */
  obtainUrl: string;
  /** The vendor this authenticates; absent for a model-host credential. */
  backend?: BackendKind;
}

/**
 * The credentials konte knows by name: where to get them and the vendor each authenticates. The
 * settings page builds its form from this, `doctor` and the backends name a missing one from it.
 * The set is not closed: a custom adapter may write any `${VAR}` into a model URL.
 */
export const KNOWN_CREDENTIALS = [
  {
    // No `backend`: ggen needs it only under `ggen.runpod`.
    key: "RUNPOD_API_KEY",
    obtainUrl: "https://console.runpod.io/user/settings",
  },
  { key: "FAL_KEY", obtainUrl: "https://fal.ai/dashboard/keys", backend: "fal" },
  {
    key: "COMFY_API_KEY",
    obtainUrl: "https://platform.comfy.org/profile/api-keys",
    backend: "comfy-api",
  },
  { key: "HF_TOKEN", obtainUrl: "https://huggingface.co/settings/tokens" },
  {
    // No `backend`: ggen runs on this machine without one, and it only authenticates `ggen.url`.
    key: "GGEN_API_KEY",
    obtainUrl: "https://github.com/shiwano/ggen#where-it-runs",
  },
  {
    // No `backend`: what authorizes comfy spend on a ComfyUI is `comfy.comfyui.url`.
    key: "COMFYUI_TOKEN",
    obtainUrl: "https://docs.comfy.org/development/comfyui-server/comms_overview",
  },
  { key: "CIVITAI_TOKEN", obtainUrl: "https://civitai.com/user/account" },
] as const satisfies readonly KnownCredential[];

export type KnownCredentialKey = (typeof KNOWN_CREDENTIALS)[number]["key"];

export function knownCredential(key: string): KnownCredential | undefined {
  return KNOWN_CREDENTIALS.find((c: KnownCredential) => c.key === key);
}

/** The credential a vendor backend authenticates with; absent for one that needs none. */
export function backendCredential(backend: BackendKind): KnownCredential | undefined {
  return KNOWN_CREDENTIALS.find((c: KnownCredential) => c.backend === backend);
}
