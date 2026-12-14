import { useEffect, useState } from "react";
import { ConfigTab } from "./config-tab.js";
import { CredentialsTab } from "./credentials-tab.js";
import { SESSION_LOST_EVENT, type SessionState } from "./session.js";
import { LocaleSelect, Rich, t } from "../shared/locale.js";
import type { ConfigLayer } from "../../core/config.js";
import { CONFIG_FILES, SETTINGS_TABS, type SettingsTab } from "./types.js";

const m = t.settings;

function initialTab(): SettingsTab {
  const requested = new URLSearchParams(location.search).get("tab");
  return SETTINGS_TABS.includes(requested as SettingsTab) ? (requested as SettingsTab) : "config";
}

export function App({ initialSession }: { initialSession: SessionState }) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [configLayer, setConfigLayer] = useState<ConfigLayer>("shared");
  const [ended, setEnded] = useState(false);
  const [session, setSession] = useState(initialSession);

  useEffect(() => {
    const onEnded = () => setEnded(true);
    const onLost = () => setSession("expired");
    window.addEventListener("konte:session-ended", onEnded);
    window.addEventListener(SESSION_LOST_EVENT, onLost);
    return () => {
      window.removeEventListener("konte:session-ended", onEnded);
      window.removeEventListener(SESSION_LOST_EVENT, onLost);
    };
  }, []);

  if (ended) {
    return (
      <div className="app">
        <h1>{m.session.closedTitle}</h1>
        <p>{m.session.closedBody}</p>
      </div>
    );
  }

  if (session === "unreachable") {
    return (
      <div className="app">
        <h1>{m.session.unreachableTitle}</h1>
        <p>{m.session.unreachableBody}</p>
      </div>
    );
  }

  if (session === "expired") {
    return (
      <div className="app">
        <h1>{m.session.expiredTitle}</h1>
        <p>
          <Rich parts={m.session.expiredBody(<code>konte settings</code>)} />
        </p>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>{m.title}</h1>
        <nav className="tabs">
          {SETTINGS_TABS.map((name) => (
            <button
              key={name}
              type="button"
              className={name === tab ? "tab tab-active" : "tab"}
              onClick={() => setTab(name)}
            >
              {m.tabs[name]}
            </button>
          ))}
        </nav>
        <code className="app-file">
          {tab === "config" ? CONFIG_FILES[configLayer] : "konte.credentials.json"}
        </code>
        <LocaleSelect label={m.language} />
      </header>
      {tab === "config" ? (
        <ConfigTab layer={configLayer} onLayerChange={setConfigLayer} />
      ) : (
        <CredentialsTab />
      )}
    </div>
  );
}
