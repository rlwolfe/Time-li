import { test } from "node:test";
import assert from "node:assert/strict";
import { HDate } from "@hebcal/core";
import {
  dayNumber,
  parseCalendarDate as d,
} from "../src/engine/calendarDate.ts";
import {
  calendarDateFromHebrew,
  createHebrewCalendar,
} from "../src/engine/hebrewCalendar.ts";

// Generated table values appear in docs/veset-test-tables.md; owner-approved 2026-12-23.
const calendar = createHebrewCalendar();

function findHebrewYear(leap: boolean): number {
  for (let year = 5000; ; year++) {
    if (HDate.isLeapYear(year) === leap) return year;
  }
}

test("Hebrew date fields generate Gregorian dates through the adapter", () => {
  const date = calendarDateFromHebrew(5779, "Elul", 1);
  assert.deepEqual(calendar.dateFromGregorian(date), {
    year: 5779,
    month: 6,
    monthName: "Elul",
    day: 1,
  });
  assert.throws(() => calendarDateFromHebrew(5779, "Elul", 30), RangeError);
});

test("Hebrew Adar dates validate and convert correctly in leap years", () => {
  const year = findHebrewYear(true);
  const firstAdarI = calendarDateFromHebrew(year, "Adar I", 1);
  const firstAdarII = calendarDateFromHebrew(year, "Adar II", 1);

  assert.doesNotThrow(() => calendarDateFromHebrew(year, "Adar I", 30));
  assert.throws(() => calendarDateFromHebrew(year, "Adar I", 31), RangeError);
  assert.doesNotThrow(() => calendarDateFromHebrew(year, "Adar II", 29));
  assert.throws(() => calendarDateFromHebrew(year, "Adar II", 30), RangeError);
  assert.throws(() => calendarDateFromHebrew(year, "Adar", 1), RangeError);
  assert.equal(dayNumber(firstAdarII) - dayNumber(firstAdarI), 30);
});

test("Hebrew Adar dates validate correctly in non-leap years", () => {
  const year = findHebrewYear(false);

  assert.doesNotThrow(() => calendarDateFromHebrew(year, "Adar", 29));
  assert.throws(() => calendarDateFromHebrew(year, "Adar", 30), RangeError);
  assert.throws(() => calendarDateFromHebrew(year, "Adar I", 1), RangeError);
  assert.throws(() => calendarDateFromHebrew(year, "Adar II", 1), RangeError);
});

test("Hebrew conversion is timezone and DST independent", () => {
  const originalTimezone = process.env.TZ;
  const zones = ["Pacific/Kiritimati", "America/Los_Angeles", "Europe/Jerusalem"];
  try {
    for (const zone of zones) {
      process.env.TZ = zone;
      assert.deepEqual(calendar.dateFromGregorian(d("2024-02-29")), {
        year: 5784,
        month: 12,
        monthName: "Adar I",
        day: 20,
      });
      assert.deepEqual(calendar.dateFromGregorian(d("2026-03-27")), {
        year: 5786,
        month: 1,
        monthName: "Nisan",
        day: 9,
      });
    }
  } finally {
    if (originalTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimezone;
  }
});

test("next Hebrew month preserves the day and applies the 30th fallback", () => {
  assert.equal(calendar.nextMonthDate(d("2019-10-29")), "2019-11-28"); // 30 Tishrei -> 30 Cheshvan
  assert.equal(calendar.nextMonthDate(d("2019-12-28")), "2020-01-26"); // 30 Kislev -> 29 Tevet
});

test("next month follows Adar I, Adar II, and Nisan in a leap year", () => {
  assert.equal(calendar.nextMonthDate(d("2024-02-09")), "2024-03-10"); // 30 Shevat -> 30 Adar I
  assert.equal(calendar.nextMonthDate(d("2024-03-10")), "2024-04-08"); // 30 Adar I -> 29 Adar II
  assert.equal(calendar.nextMonthDate(d("2024-04-08")), "2024-05-07"); // 29 Adar II -> 29 Nisan
});

test("Elul advances to Tishrei of the following Hebrew year", () => {
  assert.equal(calendar.nextMonthDate(d("2024-10-02")), "2024-10-31");
  assert.deepEqual(calendar.dateFromGregorian(d("2024-10-31")), {
    year: 5785,
    month: 7,
    monthName: "Tishrei",
    day: 29,
  });
});
