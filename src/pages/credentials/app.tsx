import { useEffect, useState } from "react";
import { CredentialsForm } from "./credentials-form.js";
import { SESSION_LOST_EVENT, type SessionState } from "./session.js";
import { LocaleSelect, Rich, t } from "../shared/locale.js";

const m = t.credentials;

export function App({ initialSession }: { initialSession: SessionState }) {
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
          <Rich parts={m.session.expiredBody(<code>konte credentials</code>)} />
        </p>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>{m.title}</h1>
        <code className="app-file">konte.credentials.json</code>
        <LocaleSelect label={m.language} />
      </header>
      <CredentialsForm />
    </div>
  );
}
