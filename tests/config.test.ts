import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { APP_NAME, FEEDBACK_EMAIL, FEEDBACK_SUBJECT, SUPPORT_URL } from "../src/config.ts";
import { SUPPORTED_LANGUAGES } from "../src/engine/types.ts";

test("feedback subject matches the agreed text", () => {
  assert.equal(FEEDBACK_SUBJECT, "feedback for Time-li");
});

test("the feedback address is still the placeholder (replace before release)", () => {
  assert.ok(FEEDBACK_EMAIL.startsWith("REPLACE_WITH"));
});

test("the header name is Time-li in every language", () => {
  assert.equal(APP_NAME, "Time-li");
  for (const lang of SUPPORTED_LANGUAGES) {
    const url = new URL(`../src/i18n/locales/${lang}.json`, import.meta.url);
    const name = (JSON.parse(readFileSync(url, "utf8")) as { app: { name: string } }).app.name;
    assert.equal(name, "Time-li", `app name in ${lang}`);
  }
});

test("the support link is the agreed address", () => {
  assert.equal(SUPPORT_URL, "https://buymeacoffee.com/rabr");
});
