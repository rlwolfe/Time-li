import { test } from "node:test";
import assert from "node:assert/strict";

import {
  resolveLanguage,
  resolveLanguagePreference,
} from "../src/i18n/locale.ts";

test("device languages supported by the app are selected", () => {
  assert.equal(resolveLanguage("en"), "en");
  assert.equal(resolveLanguage("fr"), "fr");
  assert.equal(resolveLanguage("ru"), "ru");
  assert.equal(resolveLanguage("he"), "he");
});

test("regional locale tags resolve to their supported base language", () => {
  assert.equal(resolveLanguage("fr-CA"), "fr");
  assert.equal(resolveLanguage("ru_RU"), "ru");
  assert.equal(resolveLanguage("he-IL"), "he");
});

test("unknown or absent locales fall back to English", () => {
  assert.equal(resolveLanguage("de-DE"), "en");
  assert.equal(resolveLanguage(undefined), "en");
  assert.equal(resolveLanguage(null), "en");
});

test("language preferences resolve system locale and preserve explicit choices", () => {
  assert.equal(resolveLanguagePreference("system", "he-IL"), "he");
  assert.equal(resolveLanguagePreference("system", "de-DE"), "en");
  assert.equal(resolveLanguagePreference("en", "he-IL"), "en");
  assert.equal(resolveLanguagePreference("fr", undefined), "fr");
  assert.equal(resolveLanguagePreference("ru", "en-US"), "ru");
  assert.equal(resolveLanguagePreference("he", "fr-FR"), "he");
});
