import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isRtl } from "../src/i18n/direction.ts";
import { SUPPORTED_LANGUAGES } from "../src/engine/types.ts";

type Tree = { [key: string]: string | Tree };

function load(lang: string): Tree {
  const url = new URL(`../src/i18n/locales/${lang}.json`, import.meta.url);
  return JSON.parse(readFileSync(url, "utf8")) as Tree;
}

function leafKeys(tree: Tree, prefix = ""): string[] {
  return Object.entries(tree).flatMap(([k, v]) =>
    typeof v === "string" ? [prefix + k] : leafKeys(v, `${prefix}${k}.`),
  );
}

test("every supported language has exactly the same keys as English", () => {
  const reference = leafKeys(load("en")).sort();
  for (const lang of SUPPORTED_LANGUAGES) {
    assert.deepEqual(leafKeys(load(lang)).sort(), reference, `keys differ in ${lang}`);
  }
});

test("no translation is empty", () => {
  for (const lang of SUPPORTED_LANGUAGES) {
    const flat = JSON.stringify(load(lang));
    assert.ok(!flat.includes('""'), `empty string in ${lang}`);
  }
});

test("only Hebrew is right-to-left", () => {
  assert.deepEqual(SUPPORTED_LANGUAGES.filter(isRtl), ["he"]);
});

test("the notification text avoids the word 'due'", () => {
  assert.ok(!/\bdue\b|overdue/i.test(JSON.stringify(load("en"))));
});
