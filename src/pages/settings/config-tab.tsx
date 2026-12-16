import { useEffect, useState, type ReactNode } from "react";
import type { ConfigLayer, KonteConfigLayers } from "../../core/config.js";
import { isSecretHeader } from "../../core/types/config.js";
import {
  changedFields,
  type Draft,
  type Drafts,
  type FieldKey,
  ggenComponents,
  type HeaderRow,
  isBlank,
  isDirty,
  localPatch,
  type Overrides,
  sharedPatch,
  type TextKey,
  toDrafts,
  viewDraft,
} from "./config-draft.js";
import { fetchConfig, fetchCredentials, fetchGGenInfo, saveConfig } from "./api.js";
import { GGenSection } from "./ggen-section.js";
import type { CredentialEntry, GGenInfo } from "./types.js";
import { closePage } from "../shared/http.js";
import { useLeaveGuard } from "../shared/leave-guard.js";
import { Field, Row, Section, Toggle } from "./form.js";
import { Rich, t } from "../shared/locale.js";

const m = t.settings.config;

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

export function ConfigTab(props: {
  layer: ConfigLayer;
  onLayerChange: (layer: ConfigLayer) => void;
}) {
  const { layer } = props;
  const [layers, setLayers] = useState<KonteConfigLayers | null>(null);
  const [drafts, setDrafts] = useState<Drafts | null>(null);
  const [status, setStatus] = useState<{ kind: "error" | "saved"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [ggenInfo, setGGenInfo] = useState<GGenInfo | null>(null);
  const [keys, setKeys] = useState<CredentialEntry[] | null>(null);

  useEffect(() => {
    fetchConfig()
      .then((loaded) => {
        setLayers(loaded);
        setDrafts(toDrafts(loaded));
      })
      .catch((err: Error) => setStatus({ kind: "error", text: err.message }));
    // Optional: without them the ggen fields fall back to free text and hide the key states.
    fetchGGenInfo()
      .then(setGGenInfo)
      .catch(() => {});
    fetchCredentials()
      .then((res) => setKeys(res.entries))
      .catch(() => {});
  }, []);

  useLeaveGuard(
    drafts !== null &&
      layers !== null &&
      (isDirty(drafts, toDrafts(layers), "shared") || isDirty(drafts, toDrafts(layers), "local")),
  );

  if (!drafts || !layers) {
    return (
      <div className="tab-body">
        {status ? <p className="status status-error">{status.text}</p> : <p className="muted">…</p>}
      </div>
    );
  }

  const saved = toDrafts(layers);
  const shown = <K extends FieldKey>(key: K): Draft[K] =>
    layer === "shared"
      ? drafts.shared[key]
      : drafts.overrides[key]
        ? drafts.local[key]
        : saved.shared[key];

  // On this machine, an edit is what makes a field an override.
  const set = <K extends FieldKey>(key: K, value: Draft[K]) => {
    setDrafts(
      layer === "shared"
        ? { ...drafts, shared: { ...drafts.shared, [key]: value } }
        : {
            ...drafts,
            local: { ...drafts.local, [key]: value },
            overrides: { ...drafts.overrides, [key]: true },
          },
    );
    setStatus(null);
  };

  const reset = (key: FieldKey) => {
    setDrafts({
      ...drafts,
      local: { ...drafts.local, [key]: saved.shared[key] },
      overrides: { ...drafts.overrides, [key]: false },
    });
    setStatus(null);
  };

  // One shape whether the field is inherited or overridden, so the first keystroke that makes it an
  // override does not remount the input under the cursor.
  const layered = (key: FieldKey, node: ReactNode) => {
    if (layer === "shared") {
      return (
        <div className="layered">
          {node}
          {saved.overrides[key] && (
            <span className="field-note layered-note">{m.layer.overridden}</span>
          )}
        </div>
      );
    }
    const overridden = drafts.overrides[key];
    return (
      <div className={overridden ? "layered layered-override" : "layered layered-inherited"}>
        {node}
        <div className="layered-bar">
          {overridden && (
            <>
              <span className="layered-badge">
                {isBlank(drafts.local[key]) ? m.layer.badgeUnset : m.layer.badge}
              </span>
              <button type="button" className="link" onClick={() => reset(key)}>
                {m.layer.reset}
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  const field = (
    key: TextKey,
    props: { label: string; placeholder?: string; note?: ReactNode; type?: "number" },
  ) => layered(key, <Field {...props} value={shown(key)} onChange={(v) => set(key, v)} />);

  const toggle = (
    key: "autoInstallModels" | "autoInstallNodes" | "autoRebootAfterNodeInstall",
    props: { label: string; note?: string },
  ) =>
    layered(
      key,
      <Toggle {...props} checked={shown(key) as boolean} onChange={(v) => set(key, v)} />,
    );

  const save = async (closeAfterSave = false) => {
    setSaving(true);
    try {
      const patch = layer === "shared" ? sharedPatch(drafts, layers) : localPatch(drafts, layers);
      const next = await saveConfig(layer, patch);
      const nextSaved = toDrafts(next);
      // The layer not saved keeps the fields it changed; the rest follow what was saved.
      const other: ConfigLayer = layer === "shared" ? "local" : "shared";
      const kept = new Set(changedFields(drafts, saved, other));
      const follow = <T extends Draft | Overrides>(mine: T, theirs: T): T => ({
        ...theirs,
        ...Object.fromEntries([...kept].map((key) => [key, mine[key]])),
      });
      setLayers(next);
      setDrafts(
        layer === "shared"
          ? {
              shared: nextSaved.shared,
              local: follow(drafts.local, nextSaved.local),
              overrides: follow(drafts.overrides, nextSaved.overrides),
            }
          : {
              ...nextSaved,
              shared: follow(drafts.shared, nextSaved.shared),
            },
      );
      if (kept.size > 0) {
        setStatus({ kind: "error", text: m.layer.otherUnsaved(m.layer.names[other]) });
        return;
      }
      setStatus({ kind: "saved", text: m.layer.saved[layer] });
      if (closeAfterSave) await closePage();
    } catch (err) {
      setStatus({ kind: "error", text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="tab-body">
      <div className="layer-switch">
        {(["shared", "local"] as const).map((name) => (
          <button
            key={name}
            type="button"
            className={name === layer ? "tab tab-active" : "tab"}
            onClick={() => {
              props.onLayerChange(name);
              setStatus(null);
            }}
          >
            {m.layer.names[name]}
          </button>
        ))}
      </div>
      <p className="section-note">{m.layer.notes[layer]}</p>

      <GGenSection
        shown={shown}
        set={set}
        layered={layered}
        view={viewDraft(shown)}
        info={ggenInfo}
        keys={keys}
        components={ggenComponents(layers, layer)}
      />

      <Section title="ComfyUI" note={m.comfy.note}>
        {field("comfyUrl", { label: m.comfy.serverUrl, placeholder: "http://127.0.0.1:8188" })}
        {layered(
          "comfyHeaders",
          <HeaderRows
            rows={shown("comfyHeaders") as HeaderRow[]}
            onChange={(rows) => set("comfyHeaders", rows)}
          />,
        )}
        {toggle("autoInstallModels", { label: m.comfy.autoInstallModels })}
        {toggle("autoInstallNodes", { label: m.comfy.autoInstallNodes })}
        {toggle("autoRebootAfterNodeInstall", {
          label: m.comfy.autoReboot,
          note: m.comfy.autoRebootNote,
        })}
        {field("unreachableTimeoutMinutes", {
          label: m.comfy.unreachableTimeoutLabel,
          type: "number",
          placeholder: "15",
          note: m.comfy.unreachableTimeoutNote,
        })}
      </Section>

      <Section title={m.local.title} note={m.local.note}>
        {field("ffmpegPath", { label: m.local.ffmpegPath })}
        {field("ffprobePath", { label: m.local.ffprobePath })}
      </Section>

      <Section title={m.preview.title} note={m.preview.note}>
        {field("previewHost", {
          label: m.preview.host,
          placeholder: "127.0.0.1",
          note: m.preview.hostNote,
        })}
        {field("previewAllowedHosts", {
          label: m.preview.allowedHosts,
          placeholder: "review.example.com",
          note: m.preview.allowedHostsNote,
        })}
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
