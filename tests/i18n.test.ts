import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SUPPORTED_LANGUAGES } from "../src/engine/types.ts";
import { isRtl } from "../src/i18n/direction.ts";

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

function getText(tree: Tree, ...path: string[]): string {
  let value: string | Tree = tree;
  for (const key of path) {
    if (typeof value === "string" || !(key in value)) {
      throw new Error(`Missing translation: ${path.join(".")}`);
    }
    value = value[key]!;
  }
  if (typeof value !== "string") {
    throw new Error(`Translation is not a string: ${path.join(".")}`);
  }
  return value;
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

test("the updated onah and minimum-period wording is available in every language", () => {
  for (const lang of SUPPORTED_LANGUAGES) {
    const locale = load(lang);
    assert.ok(getText(locale, "nextPeriod", "nextOnah"), `missing Next Onah in ${lang}`);
    assert.ok(getText(locale, "settings", "tradition", "minimumDays"), `missing minimum label in ${lang}`);
    const nextPeriod = locale.nextPeriod;
        assert.ok(
      nextPeriod !== undefined &&
        typeof nextPeriod !== "string" &&
        !("nextPossibleVeset" in nextPeriod),
      `old card header remains in ${lang}`,
    );
  }
  assert.equal(getText(load("en"), "nextPeriod", "nextOnah"), "Next Onah");
  assert.equal(getText(load("en"), "settings", "tradition", "minimumDays"), "Minimum period days");
});
