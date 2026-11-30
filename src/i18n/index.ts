import { en, type Messages } from "./en.js";
import { ja } from "./ja.js";

export type { Messages };

export const LOCALES = ["en", "ja"] as const;
export type Locale = (typeof LOCALES)[number];

export const LOCALE_NAMES: Record<Locale, string> = { en: "English", ja: "日本語" };

const DICTIONARIES: Record<Locale, Messages> = { en, ja };

export function messages(locale: Locale): Messages {
  return DICTIONARIES[locale];
}

export function isLocale(value: unknown): value is Locale {
  return LOCALES.some((locale) => locale === value);
}

export function matchLocale(tag: string | null | undefined): Locale {
  return tag?.toLowerCase().startsWith("ja") ? "ja" : "en";
}

/** A finding's message in `m`'s language; undefined for a key this build does not know. */
export function findingMessage(
  m: Messages,
  text: { key: string; params: unknown } | null | undefined,
): string | undefined {
  if (!text || !Object.hasOwn(m.findingMessages, text.key)) return undefined;
  const render = m.findingMessages[text.key as keyof Messages["findingMessages"]] as (
    params: unknown,
  ) => string;
  return render(text.params);
}
