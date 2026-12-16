import { type ReactNode, useId } from "react";

export function Section(props: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="section">
      <h2>{props.title}</h2>
      {props.note && <p className="section-note">{props.note}</p>}
      <div className="section-body">{props.children}</div>
    </section>
  );
}

export function Row(props: { children: ReactNode }) {
  return <div className="field-row">{props.children}</div>;
}

export function Field(props: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "number" | "password";
  placeholder?: string;
  note?: ReactNode;
  autoComplete?: string;
  /** Suggestions the input offers; any other value can still be typed. */
  suggestions?: { value: string; label?: string }[];
}) {
  const listId = useId();
  return (
    <label className="field">
      {props.label && <span className="field-label">{props.label}</span>}
      <input
        type={props.type ?? "text"}
        value={props.value}
        placeholder={props.placeholder}
        autoComplete={props.autoComplete ?? "off"}
        spellCheck={false}
        list={props.suggestions ? listId : undefined}
        onChange={(e) => props.onChange(e.target.value)}
      />
      {props.suggestions && (
        <datalist id={listId}>
          {props.suggestions.map((s) => (
            <option key={s.value} value={s.value} label={s.label} />
          ))}
        </datalist>
      )}
      {props.note && <span className="field-note">{props.note}</span>}
    </label>
  );
}

export function Toggle(props: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  note?: string;
}) {
  return (
    <label className="toggle">
      <input
        type="checkbox"
        checked={props.checked}
        onChange={(e) => props.onChange(e.target.checked)}
      />
      <span>
        {props.label}
        {props.note && <span className="field-note">{props.note}</span>}
      </span>
    </label>
  );
}

export function Select(props: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  note?: ReactNode;
}) {
  return (
    <label className="field">
      <span className="field-label">{props.label}</span>
      <select value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        {props.options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {props.note && <span className="field-note">{props.note}</span>}
    </label>
  );
}

export function Subsection(props: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <div className="subsection">
      <h3>{props.title}</h3>
      {props.note && <p className="field-note">{props.note}</p>}
      {props.children}
    </div>
  );
}
