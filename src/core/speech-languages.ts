// The languages qwen3_asr times what it hears in.
const HEARD_LANGUAGES = [
  "de",
  "en",
  "es",
  "fr",
  "it",
  "ja",
  "ko",
  "pt",
  "ru",
  "yue",
  "zh",
] as const;

export type HeardLanguage = (typeof HEARD_LANGUAGES)[number];

/** The language speech in `lang` (a BCP 47 tag) is heard in, or null where it is not heard. */
export function heardLanguage(lang: string): HeardLanguage | null {
  const primary = lang.split("-")[0]!.toLowerCase();
  return HEARD_LANGUAGES.find((l) => l === primary) ?? null;
}

export function recognizesSpeechIn(lang: string): boolean {
  return heardLanguage(lang) !== null;
}
