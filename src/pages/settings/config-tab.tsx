import { useEffect, useState } from "react";
import {
  allowedHostIssue,
  comfyHeaderIssue,
  comfyUrlIssue,
  isSecretHeader,
  type KonteConfig,
} from "../../core/types/config.js";
import { fetchConfig, saveConfig } from "./api.js";
import { closePage } from "../shared/http.js";
import { useLeaveGuard } from "../shared/leave-guard.js";
import { Field, Row, Section, Toggle } from "./form.js";
import { Rich, t } from "../shared/locale.js";

const m = t.settings.config;

// Rows, not a record: a header being renamed passes through states with a duplicate or empty
// name, which a record would silently collapse mid-keystroke.
type HeaderRow = { name: string; value: string };

interface Draft {
  comfyUrl: string;
  comfyHeaders: HeaderRow[];
  autoInstallModels: boolean;
  autoInstallNodes: boolean;
  autoRebootAfterNodeInstall: boolean;
  unreachableTimeoutMinutes: string;
  ffmpegPath: string;
  ffprobePath: string;
  previewHost: string;
  previewAllowedHosts: string;
}

function num(value: number | undefined): string {
  return value === undefined ? "" : String(value);
}

function toDraft(config: KonteConfig): Draft {
  return {
    comfyUrl: config.comfy?.comfyui?.url ?? "",
    comfyHeaders: Object.entries(config.comfy?.comfyui?.headers ?? {}).map(([name, value]) => ({
      name,
      value,
    })),
    autoInstallModels: config.comfy?.comfyui?.autoInstallModels ?? true,
    autoInstallNodes: config.comfy?.comfyui?.autoInstallNodes ?? true,
    autoRebootAfterNodeInstall: config.comfy?.comfyui?.autoRebootAfterNodeInstall ?? true,
    unreachableTimeoutMinutes: num(config.comfy?.comfyui?.unreachableTimeoutMinutes),
    ffmpegPath: config.local?.ffmpegPath ?? "",
    ffprobePath: config.local?.ffprobePath ?? "",
    previewHost: config.preview?.host ?? "",
    previewAllowedHosts: (config.preview?.allowedHosts ?? []).join(", "),
  };
}

class DraftError extends Error {}

function integer(label: string, raw: string): number | undefined {
  const trimmed = raw.trim();
  if (trimmed === "") return undefined;
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed)) throw new DraftError(m.wholeNumber(label));
  return parsed;
}

function text(raw: string): string | undefined {
  const trimmed = raw.trim();
  return trimmed === "" ? undefined : trimmed;
}

function comfyUrl(raw: string): string | undefined {
  const url = text(raw);
  const issue = url === undefined ? null : comfyUrlIssue(url);
  if (issue) throw new DraftError(issue);
  return url;
}

// Mirrors the schema's own rule (comfyHeaderIssue), so a bad header is caught before the save.
function headers(rows: HeaderRow[]): Record<string, string> | undefined {
  const out: Record<string, string> = {};
  for (const row of rows) {
    const name = row.name.trim();
    const value = row.value.trim();
    if (name === "" && value === "") continue;
    if (name === "") throw new DraftError(m.headerNeedsName);
    // Case-insensitive: two spellings of one field name would be joined into one value.
    if (Object.keys(out).some((k) => k.toLowerCase() === name.toLowerCase())) {
      throw new DraftError(m.headerSetTwice(name));
    }
    const issue = comfyHeaderIssue(name, value);
    if (issue) throw new DraftError(issue);
    out[name] = value;
  }
  return Object.keys(out).length === 0 ? undefined : out;
}

// Mirrors the schema's own rule (allowedHostIssue), so a bad pattern is caught before the save.
function allowedHosts(raw: string): string[] | undefined {
  const patterns = raw
    .split(/[,\s]+/)
    .map((p) => p.trim())
    .filter((p) => p !== "");
  for (const pattern of patterns) {
    const issue = allowedHostIssue(pattern);
    if (issue) throw new DraftError(issue);
  }
  return patterns.length === 0 ? undefined : patterns;
}

// `base` is the config as loaded: what this page has no field for — comfy.adapters, the Comfy API
// deployments — is kept as it is.
function fromDraft(draft: Draft, base: KonteConfig): KonteConfig {
  return {
    ...base,
    comfy: {
      ...base.comfy,
      comfyui: {
        url: comfyUrl(draft.comfyUrl),
        headers: headers(draft.comfyHeaders),
        autoInstallModels: draft.autoInstallModels,
        autoInstallNodes: draft.autoInstallNodes,
        autoRebootAfterNodeInstall: draft.autoRebootAfterNodeInstall,
        unreachableTimeoutMinutes: integer(
          m.comfy.unreachableTimeout,
          draft.unreachableTimeoutMinutes,
        ),
      },
    },
    local: section({
      ffmpegPath: text(draft.ffmpegPath),
      ffprobePath: text(draft.ffprobePath),
    }),
    preview: section({
      host: text(draft.previewHost),
      allowedHosts: allowedHosts(draft.previewAllowedHosts),
    }),
  };
}

function section<T extends object>(fields: T): T | undefined {
  return Object.values(fields).some((v) => v !== undefined) ? fields : undefined;
}

function HeaderRows(props: { rows: HeaderRow[]; onChange: (rows: HeaderRow[]) => void }) {
  const update = (index: number, patch: Partial<HeaderRow>) =>
    props.onChange(props.rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  return (
    <div className="field">
      <span className="field-label">{m.comfy.headers}</span>
      <span className="field-note">
        <Rich parts={m.comfy.headersNote(<code>{"${VAR}"}</code>)} />
      </span>
      {props.rows.map((row, index) => (
        // Positional key: one derived from the name would remount the input on every keystroke.
        <Row key={index}>
          <Field
            label={t.settings.name}
            value={row.name}
            placeholder="Authorization"
            onChange={(v) => update(index, { name: v })}
          />
          <Field
            label={t.settings.value}
            value={row.value}
            placeholder={
              isSecretHeader(row.name) ? "${COMFYUI_TOKEN}" : m.comfy.headerValuePlaceholder
            }
            onChange={(v) => update(index, { value: v })}
          />
          <button
            type="button"
            className="link"
            onClick={() => props.onChange(props.rows.filter((_, i) => i !== index))}
          >
            {t.settings.remove}
          </button>
        </Row>
      ))}
      <div>
        <button
          type="button"
          className="link"
          onClick={() => props.onChange([...props.rows, { name: "", value: "" }])}
        >
          {m.comfy.addHeader}
        </button>
      </div>
    </div>
  );
}

export function ConfigTab() {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [base, setBase] = useState<KonteConfig>({});
  const [status, setStatus] = useState<{ kind: "error" | "saved"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchConfig()
      .then((config) => {
        setBase(config);
        setDraft(toDraft(config));
      })
      .catch((err: Error) => setStatus({ kind: "error", text: err.message }));
  }, []);

  useLeaveGuard(draft !== null && JSON.stringify(draft) !== JSON.stringify(toDraft(base)));

  if (!draft) {
    return (
      <div className="tab-body">
        {status ? <p className="status status-error">{status.text}</p> : <p className="muted">…</p>}
      </div>
    );
  }

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft({ ...draft, [key]: value });
    setStatus(null);
  };

  const save = async (closeAfterSave = false) => {
    setSaving(true);
    try {
      const saved = await saveConfig(fromDraft(draft, base));
      setBase(saved);
      setDraft(toDraft(saved));
      setStatus({ kind: "saved", text: t.settings.savedTo("konte.config.json") });
      if (closeAfterSave) await closePage();
    } catch (err) {
      setStatus({ kind: "error", text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="tab-body">
      <Section title="ComfyUI" note={m.comfy.note}>
        <Field
          label={m.comfy.serverUrl}
          value={draft.comfyUrl}
          placeholder="http://127.0.0.1:8188"
          onChange={(v) => set("comfyUrl", v)}
        />
        <HeaderRows rows={draft.comfyHeaders} onChange={(rows) => set("comfyHeaders", rows)} />
        <Toggle
          label={m.comfy.autoInstallModels}
          checked={draft.autoInstallModels}
          onChange={(v) => set("autoInstallModels", v)}
        />
        <Toggle
          label={m.comfy.autoInstallNodes}
          checked={draft.autoInstallNodes}
          onChange={(v) => set("autoInstallNodes", v)}
        />
        <Toggle
          label={m.comfy.autoReboot}
          note={m.comfy.autoRebootNote}
          checked={draft.autoRebootAfterNodeInstall}
          onChange={(v) => set("autoRebootAfterNodeInstall", v)}
        />
        <Field
          label={m.comfy.unreachableTimeoutLabel}
          type="number"
          value={draft.unreachableTimeoutMinutes}
          placeholder="15"
          note={m.comfy.unreachableTimeoutNote}
          onChange={(v) => set("unreachableTimeoutMinutes", v)}
        />
      </Section>

      <Section title={m.local.title} note={m.local.note}>
        <Field
          label={m.local.ffmpegPath}
          value={draft.ffmpegPath}
          onChange={(v) => set("ffmpegPath", v)}
        />
        <Field
          label={m.local.ffprobePath}
          value={draft.ffprobePath}
          onChange={(v) => set("ffprobePath", v)}
        />
      </Section>

      <Section title={m.preview.title} note={m.preview.note}>
        <Field
          label={m.preview.host}
          value={draft.previewHost}
          placeholder="127.0.0.1"
          note={m.preview.hostNote}
          onChange={(v) => set("previewHost", v)}
        />
        <Field
          label={m.preview.allowedHosts}
          value={draft.previewAllowedHosts}
          placeholder="review.example.com"
          note={m.preview.allowedHostsNote}
          onChange={(v) => set("previewAllowedHosts", v)}
        />
      </Section>

      <footer className="tab-footer">
        {status && <span className={`status status-${status.kind}`}>{status.text}</span>}
        <button type="button" className="primary" disabled={saving} onClick={() => save()}>
          {saving ? t.settings.saving : m.save}
        </button>
        <button type="button" className="primary" disabled={saving} onClick={() => save(true)}>
          {t.settings.saveAndClose}
        </button>
      </footer>
    </div>
  );
}
