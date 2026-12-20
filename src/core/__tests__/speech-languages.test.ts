import { describe, expect, it } from "vitest";
import { heardLanguage, recognizesSpeechIn } from "../speech-languages.js";

describe("recognizesSpeechIn", () => {
  it("recognizes the languages qwen3_asr times", () => {
    for (const lang of [
      "ja",
      "en-US",
      "zh-Hans",
      "ko",
      "yue",
      "fr",
      "de-CH",
      "es",
      "pt-BR",
      "ru",
    ]) {
      expect(recognizesSpeechIn(lang), lang).toBe(true);
    }
  });

  it("recognizes no other language", () => {
    for (const lang of ["hi", "ar", "th", "tr", "nl", "pl"]) {
      expect(recognizesSpeechIn(lang), lang).toBe(false);
    }
  });
});

describe("heardLanguage", () => {
  it("is the tag's primary subtag", () => {
    expect(heardLanguage("zh-Hant-TW")).toBe("zh");
    expect(heardLanguage("EN")).toBe("en");
  });
});
