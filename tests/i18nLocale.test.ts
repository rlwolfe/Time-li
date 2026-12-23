import { test } from "node:test";
import assert from "node:assert/strict";

import { resolveLanguage } from "../src/i18n/locale.ts";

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
