import { useEffect, useState } from "react";
import { fetchCredentials, saveCredentials } from "./api.js";
import { closePage } from "../shared/http.js";
import { useLeaveGuard } from "../shared/leave-guard.js";
import { Field, Section } from "./form.js";
import type { CredentialsPatch, KnownCredentialKey } from "../../core/types/credentials.js";
import { t } from "../shared/locale.js";
import type { CredentialEntry } from "./types.js";

const m = t.settings.credentials;

const KNOWN: Record<KnownCredentialKey, { label: string; help: string }> = m.known;
const KNOWN_TEXT: Record<string, { label: string; help: string }> = KNOWN;

const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

function CredentialRow(props: {
  entry: CredentialEntry;
  value: string | undefined;
  onChange: (value: string) => void;
  onClear: () => void;
  cleared: boolean;
}) {
  const { entry } = props;
  const known = Object.hasOwn(KNOWN_TEXT, entry.key) ? KNOWN_TEXT[entry.key] : undefined;
  const state = props.cleared
    ? { className: "badge badge-muted", text: m.state.cleared }
    : entry.fromEnvironment
      ? { className: "badge badge-warn", text: m.state.fromEnvironment }
      : entry.isSet
        ? { className: "badge badge-ok", text: m.state.set }
        : { className: "badge badge-muted", text: m.state.unset };

  return (
    <div className="credential">
      <div className="credential-head">
        <code>{entry.key}</code>
        <span className={state.className}>{state.text}</span>
      </div>
      {known && <p className="credential-label">{known.label}</p>}
      <Field
        label={entry.isSet ? m.replaceValue : t.settings.value}
        type="password"
        value={props.value ?? ""}
        placeholder={entry.isSet ? m.keepPlaceholder : ""}
        autoComplete="new-password"
        onChange={props.onChange}
        note={
          <>
            {known?.help}
            {entry.obtainUrl && (
              <>
                {" "}
                <a href={entry.obtainUrl} target="_blank" rel="noreferrer">
                  {entry.obtainUrl}
                </a>
              </>
            )}
            {entry.fromEnvironment && ` ${m.environmentWins}`}
          </>
        }
      />
      {entry.isSet && !props.cleared && (
        <button type="button" className="link" onClick={props.onClear}>
          {m.removeStored}
        </button>
      )}
    </div>
  );
}

export function CredentialsTab() {
  const [entries, setEntries] = useState<CredentialEntry[] | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [cleared, setCleared] = useState<string[]>([]);
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");
  const [status, setStatus] = useState<{ kind: "error" | "saved"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const load = () =>
    fetchCredentials()
      .then((res) => setEntries(res.entries))
      .catch((err: Error) => setStatus({ kind: "error", text: err.message }));

  useEffect(() => {
    void load();
  }, []);

  useLeaveGuard(
    cleared.length > 0 ||
      newKey.trim() !== "" ||
      newValue !== "" ||
      Object.values(values).some((value) => value !== ""),
  );

  if (!entries) {
    return (
      <div className="tab-body">
        {status ? <p className="status status-error">{status.text}</p> : <p className="muted">…</p>}
      </div>
    );
  }

  const reset = (next: CredentialEntry[]) => {
    setEntries(next);
    setValues({});
    setCleared([]);
    setNewKey("");
    setNewValue("");
  };

  const save = async (closeAfterSave = false) => {
    const patch: CredentialsPatch = { set: {}, unset: [...cleared] };
    for (const [key, value] of Object.entries(values)) {
      if (value !== "") patch.set![key] = value;
    }
    const key = newKey.trim();
    if (key !== "") {
      if (!KEY_PATTERN.test(key)) {
        setStatus({
          kind: "error",
          text: m.invalidKey(key),
        });
        return;
      }
      if (newValue !== "") patch.set![key] = newValue;
    }

    setSaving(true);
    try {
      const res = await saveCredentials(patch);
      reset(res.entries);
      setStatus({ kind: "saved", text: t.settings.savedTo("konte.credentials.json") });
      if (closeAfterSave) await closePage();
    } catch (err) {
      setStatus({ kind: "error", text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const known = entries.filter((e) => e.known);
  const custom = entries.filter((e) => !e.known);

  return (
    <div className="tab-body">
      <p className="section-note">{m.intro}</p>

      <Section title={m.backends}>
        {known.map((entry) => (
          <CredentialRow
            key={entry.key}
            entry={entry}
            value={values[entry.key]}
            cleared={cleared.includes(entry.key)}
            onChange={(v) => {
              setValues({ ...values, [entry.key]: v });
              setStatus(null);
            }}
            onClear={() => setCleared([...cleared, entry.key])}
          />
        ))}
      </Section>

      {custom.length > 0 && (
        <Section title={m.otherKeys} note={m.otherKeysNote}>
          {custom.map((entry) => (
            <CredentialRow
              key={entry.key}
              entry={entry}
              value={values[entry.key]}
              cleared={cleared.includes(entry.key)}
              onChange={(v) => {
                setValues({ ...values, [entry.key]: v });
                setStatus(null);
              }}
              onClear={() => setCleared([...cleared, entry.key])}
            />
          ))}
        </Section>
      )}

      <Section title={m.addKey} note={m.addKeyNote}>
        <Field label={t.settings.name} value={newKey} placeholder="MY_TOKEN" onChange={setNewKey} />
        <Field
          label={t.settings.value}
          type="password"
          value={newValue}
          autoComplete="new-password"
          onChange={setNewValue}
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
