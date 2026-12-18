import { z } from "zod";
import { ADAPTER_USES, type AdapterUse } from "./adapter-use.js";

// RFC 9110 field-name token.
const HEADER_NAME_RE = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
// A value that is one `${VAR}`, optionally introduced by an auth scheme (`Bearer ${TOKEN}`).
const CREDENTIAL_VALUE_RE = /^(?:[A-Za-z][A-Za-z0-9-]* )?\$\{[A-Za-z_][A-Za-z0-9_]*\}$/;

// konte builds these per request. A configured one would replace the multipart boundary
// `/upload/image` generates, or address the request at a different server than the one it opened.
const RESERVED_HEADERS = new Set(["content-type", "content-length", "host"]);

/**
 * The headers whose value IS the credential — held to a `${VAR}`, since `konte.config.json` is not
 * gitignored. Compared lowercased: HTTP field names are case-insensitive.
 */
const SECRET_HEADERS = new Set([
  "authorization",
  "proxy-authorization",
  "cookie",
  "x-api-key",
  "cf-access-client-secret",
]);

export function isSecretHeader(name: string): boolean {
  return SECRET_HEADERS.has(name.toLowerCase());
}

/** What is wrong with this header, or null if nothing is. The schema and the settings page share it. */
export function comfyHeaderIssue(name: string, value: string): string | null {
  if (!HEADER_NAME_RE.test(name)) return `"${name}" is not a valid HTTP header name`;
  const lower = name.toLowerCase();
  if (RESERVED_HEADERS.has(lower)) return `konte sets "${name}" itself`;
  if (SECRET_HEADERS.has(lower) && !CREDENTIAL_VALUE_RE.test(value)) {
    return (
      `"${name}" carries a credential, so its value must be a \${VAR} placeholder, alone or after ` +
      `an auth scheme (e.g. \${COMFYUI_TOKEN} or Bearer \${COMFYUI_TOKEN}). konte.config.json is ` +
      `not gitignored; store the value itself under Credentials in \`konte settings\` or as an environment variable.`
    );
  }
  return null;
}

/** What is wrong with this ComfyUI server URL, or null if nothing is. The schema and the settings page share it. */
export function comfyUrlIssue(raw: string): string | null {
  if (raw === "") return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return "The ComfyUI server URL is not a URL (e.g. http://127.0.0.1:8188)";
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return "The ComfyUI server URL must be an http:// or https:// URL";
  }
  if (url.username !== "" || url.password !== "" || url.search !== "") {
    return (
      `"${url.origin}${url.pathname}" carries a credential in its user info or query. Send it as a header instead — comfy.comfyui.headers with a \${VAR} value (e.g. Authorization: Bearer ` +
      `\${COMFYUI_TOKEN}), the value itself under Credentials in \`konte settings\` or as an environment variable.`
    );
  }
  return null;
}

const ComfyUIHeadersSchema = z.record(z.string(), z.string()).superRefine((headers, ctx) => {
  const seen = new Set<string>();
  for (const [name, value] of Object.entries(headers)) {
    const issue = comfyHeaderIssue(name, value);
    if (issue) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [name], message: issue });
    // Field names are case-insensitive, so two spellings are one header: fetch would join their
    // values with a comma and send a credential neither half meant.
    const lower = name.toLowerCase();
    if (seen.has(lower)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [name],
        message: `"${name}" is set twice (header names are case-insensitive)`,
      });
    }
    seen.add(lower);
  }
});

// A `preview.allowedHosts` entry is a bare host name with `*` for a label, never a URL: it is
// compared against the `Host` header, which carries no scheme and no path.
const ALLOWED_HOST_RE = /^(?:\*|(?:\*|[A-Za-z0-9-]+)(?:\.(?:\*|[A-Za-z0-9-]+))*)$/;

/** What is wrong with this allowed-host pattern, or null if nothing is. */
export function allowedHostIssue(pattern: string): string | null {
  const trimmed = pattern.trim();
  if (trimmed === "") return "An allowed host cannot be empty";
  if (trimmed.includes("://") || trimmed.includes("/")) {
    return `"${pattern}" is a URL — write the host name alone (e.g. review.example.com)`;
  }
  if (trimmed.includes(":")) {
    return `"${pattern}" carries a port — write the host name alone; the port is not compared`;
  }
  if (!ALLOWED_HOST_RE.test(trimmed)) {
    return `"${pattern}" is not a host name pattern (e.g. *.trycloudflare.com)`;
  }
  return null;
}

const COMFY_TARGET_RE = /^(?:comfyui|comfyapi:[A-Za-z0-9_-]+)$/;
// A deployment name becomes part of a Build name and a job id.
const DEPLOYMENT_NAME_RE = /^[A-Za-z0-9_-]+$/;
/** The reserved Comfy API deployment name for Comfy Cloud, the managed deployment. */
const COMFY_CLOUD_DEPLOYMENT = "cloud";
export const COMFY_CLOUD_TARGET = `comfyapi:${COMFY_CLOUD_DEPLOYMENT}` as const;

/** Where a comfy adapter runs: `comfyui`, `comfyapi:cloud`, or `comfyapi:<deployment>`. */
export const ComfyTargetSchema = z
  .string()
  .regex(COMFY_TARGET_RE, "must be comfyui, comfyapi:cloud or comfyapi:<deployment>");
export type ComfyTarget = "comfyui" | typeof COMFY_CLOUD_TARGET | `comfyapi:${string}`;

const ComfyApiDeploymentConfigSchema = z
  .object({
    // The ComfyUI release tag the Build runs (its `baseComfyVersion`).
    comfyVersion: z.string().min(1),
  })
  .strict();
export type ComfyApiDeploymentConfig = z.infer<typeof ComfyApiDeploymentConfigSchema>;

const ComfyConfigSchema = z
  .object({
    // Per adapter (its workflow file name without `.json`), the targets to try in order. `*` is the
    // default; an adapter's own key replaces it whole.
    adapters: z.record(z.string(), z.array(ComfyTargetSchema).min(1)).optional(),
    comfyui: z
      .object({
        url: z
          .string()
          .superRefine((url, ctx) => {
            const issue = comfyUrlIssue(url);
            if (issue) ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue });
          })
          .optional(),
        // Sent on every request to this server — a bearer token, a Basic credential, a Cloudflare
        // Access pair.
        headers: ComfyUIHeadersSchema.optional(),
        autoInstallModels: z.boolean().optional(),
        autoInstallNodes: z.boolean().optional(),
        autoRebootAfterNodeInstall: z.boolean().optional(),
        // How many minutes a generation job keeps polling a ComfyUI it cannot reach at all before
        // it is failed. 0 waits forever (the cloud backends' contract) — right for a remote ComfyUI
        // whose outages are network-side, wrong for a local one, whose prompts die with the process.
        unreachableTimeoutMinutes: z.number().int().nonnegative().optional(),
      })
      .optional(),
    comfyapi: z
      .object({
        deployments: z
          .record(
            z
              .string()
              .regex(DEPLOYMENT_NAME_RE)
              .refine((name) => name !== COMFY_CLOUD_DEPLOYMENT, {
                message: `"${COMFY_CLOUD_DEPLOYMENT}" is reserved for Comfy Cloud`,
              }),
            ComfyApiDeploymentConfigSchema,
          )
          .optional(),
      })
      .strict()
      .optional(),
  })
  .superRefine((comfy, ctx) => {
    const declared = new Set(Object.keys(comfy.comfyapi?.deployments ?? {}));
    for (const [adapter, targets] of Object.entries(comfy.adapters ?? {})) {
      for (const target of targets) {
        if (!target.startsWith("comfyapi:") || target === COMFY_CLOUD_TARGET) continue;
        const name = target.slice("comfyapi:".length);
        if (declared.has(name)) continue;
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["adapters", adapter],
          message: `"${target}" names no deployment under comfy.comfyapi.deployments`,
        });
      }
    }
  });

/** What is wrong with this `ggen serve` URL, or null if nothing is. */
export function ggenUrlIssue(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return "ggen.url is not a URL (e.g. http://gpu-host:8080)";
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return "ggen.url must be an http:// or https:// URL";
  }
  if (url.username !== "" || url.password !== "" || url.search !== "") {
    return (
      `"${url.origin}${url.pathname}" carries a credential in its user info or query. Store the ` +
      "server's key as GGEN_API_KEY under Credentials in `konte settings` or as an environment variable."
    );
  }
  return null;
}

const WeightUrlSchema = z.string().superRefine((raw, ctx) => {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "not a URL" });
    return;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "must be an http:// or https:// URL" });
  } else if (url.username !== "" || url.password !== "" || url.search !== "") {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `"${url.origin}${url.pathname}" carries a credential in its user info or query, and konte.config.json holds none`,
    });
  }
});

const WeightIdentity = {
  // Relative to ggen's model dir.
  file: z.string().min(1).optional(),
  url: WeightUrlSchema.optional(),
  sha256: z
    .string()
    .regex(/^[0-9a-f]{64}$/, "expected 64 lowercase hex digits")
    .optional(),
};

const GGenLoraSchema = z
  .object({ ...WeightIdentity, file: z.string().min(1), strength: z.number().optional() })
  .strict();

const GGenComponentSchema = z
  .object({ ...WeightIdentity, loras: z.array(GGenLoraSchema).min(1).optional() })
  .strict()
  .superRefine((slot, ctx) => {
    if (slot.file === undefined && (slot.url !== undefined || slot.sha256 !== undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["file"],
        message: "a url or sha256 needs file",
      });
    } else if (slot.file === undefined && slot.loras === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "expected file or loras",
      });
    }
  });

export const GGEN_BACKENDS = ["auto", "cuda", "rocm", "vulkan", "metal", "cpu"] as const;
export const RUNPOD_NAME_PATTERN = /^[a-z0-9-]{1,32}$/;
export const RUNPOD_MIN_UNUSED_TIMEOUT = 60;

const GGenRunpodConfigSchema = z
  .object({
    // GPU IDs such as "NVIDIA A40", tried in order until one can be placed.
    gpu: z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]),
    // The Pod is `ggen-<name>`, reused by every session of the same name; a name of this
    // workspace's own when omitted.
    name: z.string().regex(RUNPOD_NAME_PATTERN, "expected 1 to 32 of a-z, 0-9 and -").optional(),
    // GB of the Pod's container disk, which holds the weights.
    containerDisk: z.number().int().positive().optional(),
    // Seconds the Pod stays once no session uses it.
    unusedTimeout: z.number().int().min(RUNPOD_MIN_UNUSED_TIMEOUT).optional(),
  })
  .strict();

/** Where a ggen job runs: this machine, the `ggen serve` at `ggen.url`, or a Pod `ggen.runpod` starts. */
export const GGEN_TARGETS = ["local", "url", "runpod"] as const;
export type GGenTarget = (typeof GGEN_TARGETS)[number];

const GGenConfigSchema = z
  .object({
    // Per ggen model (`krea2`, `minimax_h3`), where its jobs run. `*` is the default; a model's own
    // key replaces it. Omitted, `url` if configured, else `runpod` if configured, else `local`.
    adapters: z
      .record(
        z.string().regex(/^(?:\*|[a-z0-9_]+)$/, "expected * or a ggen model such as minimax_h3"),
        z.enum(GGEN_TARGETS),
      )
      .optional(),
    // A `ggen serve`, authenticated by `GGEN_API_KEY`.
    url: z
      .string()
      .superRefine((url, ctx) => {
        const issue = ggenUrlIssue(url);
        if (issue) ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue });
      })
      .optional(),
    // A `ggen serve` on a Runpod Pod konte's session starts, authenticated by `RUNPOD_API_KEY`.
    runpod: GGenRunpodConfigSchema.optional(),
    // Per ggen model (`qwen3_tts`) or one variant of it (`qwen3_tts:voicedesign`, which then takes
    // the model's place), per component slot (`diffusionModel`, `vae`, …), the weights to load in
    // place of the operation's own; `loras` follow any the adapter loads.
    components: z
      .record(
        z
          .string()
          .regex(
            /^[a-z0-9_]+(?::[a-z0-9_]+)?$/,
            "expected a ggen model such as krea2, or one variant such as qwen3_tts:voicedesign",
          ),
        z.record(z.string().min(1), GGenComponentSchema),
      )
      .optional(),
    // Where weights are kept on this machine; `.konte/ggen/models/` when omitted.
    modelDir: z.string().min(1).optional(),
    backend: z.enum(GGEN_BACKENDS).optional(),
    // The index of a device of the backend, as `ggen devices` lists it.
    device: z.number().int().nonnegative().optional(),
  })
  .strict()
  .superRefine((ggen, ctx) => {
    for (const [model, target] of Object.entries(ggen.adapters ?? {})) {
      if (target === "local" || ggen[target] !== undefined) continue;
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["adapters", model],
        message: `"${target}" needs ggen.${target}`,
      });
    }
  });
export type GGenConfig = z.infer<typeof GGenConfigSchema>;

export const KonteConfigSchema = z.object({
  // Each production step's adapter, as `konte adapter list` names it; set by `konte adapter assign`.
  assignedAdapters: z
    .object(
      Object.fromEntries(ADAPTER_USES.map((use) => [use, z.string().min(1).optional()])) as Record<
        AdapterUse,
        z.ZodOptional<z.ZodString>
      >,
    )
    .strict()
    .optional(),
  comfy: ComfyConfigSchema.optional(),
  ggen: GGenConfigSchema.optional(),
  local: z
    .object({
      ffmpegPath: z.string().optional(),
      ffprobePath: z.string().optional(),
    })
    .optional(),
  preview: z
    .object({
      // The address the preview server binds. Loopback by default; `0.0.0.0` also listens on the
      // machine's LAN addresses, which is what a phone on the same network reaches it at. A tunnel
      // needs none of this: it connects to loopback and konte admits the host name it reports.
      host: z.string().trim().min(1).optional(),
      // Host names admitted on top of loopback and, when `host` listens off it, the private ranges.
      // `*` stands for one label; the bare `*` admits any name.
      allowedHosts: z
        .array(
          z
            .string()
            .trim()
            .superRefine((pattern, ctx) => {
              const issue = allowedHostIssue(pattern);
              if (issue) ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue });
            }),
        )
        .optional(),
    })
    .optional(),
});

export type KonteConfig = z.infer<typeof KonteConfigSchema>;

type ConfigPatch<T> = T extends readonly unknown[]
  ? T
  : T extends object
    ? { [K in keyof T]?: ConfigPatch<NonNullable<T[K]>> | null }
    : T;

/** One config file as written, merged onto the layer below it as a JSON Merge Patch (RFC 7396). */
export type KonteConfigPatch = ConfigPatch<KonteConfig>;
