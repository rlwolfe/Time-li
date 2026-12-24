import { test } from "node:test";
import assert from "node:assert/strict";

import { parseCalendarDate as d } from "../src/engine/calendarDate.ts";
import {
  formatCalendarDate,
  formatCardDate,
  formatCalendarMonth,
  formatCalendarMonthName,
} from "../src/ui-logic/dateFormatting.ts";

test("formats Gregorian dates and month names in English and French", () => {
  const date = d("2026-02-14");
  const month = d("2026-02-01");

  assert.match(formatCalendarDate(date, "en"), /Feb/);
  assert.match(formatCalendarDate(date, "fr"), /févr/i);
  assert.match(formatCalendarMonth(month, "en"), /February 2026/);
  assert.match(formatCalendarMonth(month, "fr"), /février 2026/i);
  assert.equal(formatCalendarMonthName(2, "en"), "February");
  assert.equal(formatCalendarMonthName(2, "fr"), "février");
});

test("formats all Russian Gregorian months and localized dates", () => {
  const monthNames = Array.from({ length: 12 }, (_, index) =>
    formatCalendarMonthName(index + 1, "ru"),
  );
  assert.deepEqual(monthNames, [
    "январь",
    "февраль",
    "март",
    "апрель",
    "май",
    "июнь",
    "июль",
    "август",
    "сентябрь",
    "октябрь",
    "ноябрь",
    "декабрь",
  ]);
  assert.doesNotMatch(monthNames.join(" "), /[a-z]/i);
  assert.equal(formatCalendarMonth(d("2026-12-01"), "ru"), "декабрь 2026 г.");
  assert.equal(formatCalendarDate(d("2026-12-24"), "ru"), "24 дек. 2026 г.");
});

test("formats all Hebrew Gregorian months and localized dates", () => {
  const monthNames = Array.from({ length: 12 }, (_, index) =>
    formatCalendarMonthName(index + 1, "he"),
  );
  assert.deepEqual(monthNames, [
    "ינואר",
    "פברואר",
    "מרץ",
    "אפריל",
    "מאי",
    "יוני",
    "יולי",
    "אוגוסט",
    "ספטמבר",
    "אוקטובר",
    "נובמבר",
    "דצמבר",
  ]);
  assert.doesNotMatch(monthNames.join(" "), /[a-z]/i);
  assert.equal(formatCalendarMonth(d("2026-12-01"), "he"), "דצמבר 2026");
  assert.equal(formatCalendarDate(d("2026-12-24"), "he"), "24 בדצמ׳ 2026");
});

test("card dates are localized Gregorian day and month without a year", () => {
  const date = d("2026-12-24");
  const formatted = ["en", "fr", "ru", "he"].map((locale) =>
    formatCardDate(date, locale),
  );

  assert.match(formatted[0] ?? "", /Dec/);
  assert.match(formatted[1] ?? "", /déc/i);
  assert.match(formatted[2] ?? "", /дек/i);
  assert.match(formatted[3] ?? "", /דצמ/);
  for (const value of formatted) {
    assert.match(value, /24/);
    assert.doesNotMatch(value, /2026/);
  }
});
