import { Fragment, type ReactNode } from "react";
import {
  isLocale,
  type Locale,
  LOCALE_NAMES,
  LOCALES,
  matchLocale,
  messages,
} from "../../i18n/index.js";

const STORAGE_KEY = "konte.locale";

function storedLocale(): Locale | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return isLocale(value) ? value : null;
  } catch {
    return null;
  }
}

function browserLocale(): Locale {
  return matchLocale(typeof navigator === "undefined" ? null : navigator.language);
}

const locale: Locale = storedLocale() ?? browserLocale();
export const t = messages(locale);

if (typeof document !== "undefined") document.documentElement.lang = locale;

function setLocale(next: Locale): void {
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {}
  location.reload();
}

export function Rich({ parts }: { parts: readonly ReactNode[] }) {
  return parts.map((part, index) => <Fragment key={index}>{part}</Fragment>);
}

export function LocaleSelect({ label }: { label: string }) {
  return (
    <select
      className="locale-select"
      aria-label={label}
      value={locale}
      onChange={(e) => {
        if (isLocale(e.target.value)) setLocale(e.target.value);
      }}
    >
      {LOCALES.map((value) => (
        <option key={value} value={value}>
          {LOCALE_NAMES[value]}
        </option>
      ))}
    </select>
  );
}
