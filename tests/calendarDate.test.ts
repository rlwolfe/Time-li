import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  addMonthsClamped,
  addYears,
  calendarDate,
  compareDates,
  dayOfWeek,
  daysBetween,
  daysInMonth,
  isLeapYear,
  localDateFrom,
  parseCalendarDate,
  tryParseCalendarDate,
} from "../src/engine/calendarDate.ts";

const d = parseCalendarDate;

test("leap years follow the Gregorian rule", () => {
  assert.equal(isLeapYear(2024), true);
  assert.equal(isLeapYear(2100), false);
  assert.equal(isLeapYear(2000), true);
  assert.equal(isLeapYear(2026), false);
});

test("days in month", () => {
  assert.equal(daysInMonth(2024, 2), 29);
  assert.equal(daysInMonth(2026, 2), 28);
  assert.equal(daysInMonth(2026, 4), 30);
  assert.equal(daysInMonth(2026, 12), 31);
});

test("parsing accepts real dates and rejects everything else", () => {
  assert.equal(tryParseCalendarDate("2026-12-20"), "2026-12-20");
  assert.equal(tryParseCalendarDate("2026-02-30"), null);
  assert.equal(tryParseCalendarDate("2026-13-01"), null);
  assert.equal(tryParseCalendarDate("2026-1-1"), null);
  assert.equal(tryParseCalendarDate("2026-12-20T10:00:00Z"), null);
  assert.equal(tryParseCalendarDate(20261220), null);
  assert.throws(() => parseCalendarDate("nope"), RangeError);
  assert.throws(() => calendarDate(2026, 2, 29), RangeError);
});

test("addDays crosses month, year and leap-day boundaries", () => {
  assert.equal(addDays(d("2026-12-31"), 1), "2027-01-01");
  assert.equal(addDays(d("2024-02-28"), 1), "2024-02-29");
  assert.equal(addDays(d("2024-02-28"), 2), "2024-03-01");
  assert.equal(addDays(d("2026-03-01"), -1), "2026-02-28");
  assert.equal(addDays(d("2026-06-15"), 0), "2026-06-15");
  assert.equal(addDays(d("2026-01-01"), -365), "2025-01-01");
});

test("addDays is not affected by daylight saving transitions", () => {
  // Israel DST begins 2026-03-27 and ends 2026-10-25; US begins 2026-03-08, ends 2026-11-01.
  for (const start of ["2026-03-26", "2026-03-07", "2026-10-24", "2026-10-31"]) {
    assert.equal(daysBetween(d(start), addDays(d(start), 3)), 3);
  }
  assert.equal(addDays(d("2026-03-26"), 2), "2026-03-28");
});

test("daysBetween is signed", () => {
  assert.equal(daysBetween(d("2026-12-20"), d("2026-12-25")), 5);
  assert.equal(daysBetween(d("2026-12-25"), d("2026-12-20")), -5);
  assert.equal(daysBetween(d("2024-01-01"), d("2025-01-01")), 366);
});

test("compareDates orders chronologically", () => {
  assert.equal(compareDates(d("2026-01-02"), d("2026-01-10")), -1);
  assert.equal(compareDates(d("2026-01-10"), d("2026-01-02")), 1);
  assert.equal(compareDates(d("2026-01-10"), d("2026-01-10")), 0);
  assert.equal(compareDates(d("2025-12-31"), d("2026-01-01")), -1);
});

test("addYears clamps 29 February", () => {
  assert.equal(addYears(d("2024-02-29"), 1), "2025-02-28");
  assert.equal(addYears(d("2024-02-29"), -2), "2022-02-28");
  assert.equal(addYears(d("2024-02-29"), 4), "2028-02-29");
  assert.equal(addYears(d("2026-12-20"), -2), "2024-12-20");
});

test("day of week: Sunday is 0", () => {
  assert.equal(dayOfWeek(d("2026-12-20")), 0); // a Sunday
  assert.equal(dayOfWeek(d("2026-12-21")), 1);
  assert.equal(dayOfWeek(d("2026-12-26")), 6);
  assert.equal(dayOfWeek(d("1999-12-31")), 5); // a Friday
});

test("localDateFrom uses the device's local calendar date", () => {
  assert.equal(localDateFrom(new Date(2026, 11, 20, 23, 59, 59)), "2026-12-20");
  assert.equal(localDateFrom(new Date(2026, 0, 1, 0, 0, 0)), "2026-01-01");
});

test("addMonthsClamped uses the last day of a shorter month (spec 19)", () => {
  assert.equal(addMonthsClamped(d("2026-01-31"), 1), "2026-02-28");
  assert.equal(addMonthsClamped(d("2028-01-31"), 1), "2028-02-29");
  assert.equal(addMonthsClamped(d("2026-03-31"), 1), "2026-04-30");
  assert.equal(addMonthsClamped(d("2026-01-31"), 3), "2026-04-30");
});

test("addMonthsClamped crosses years, in both directions", () => {
  assert.equal(addMonthsClamped(d("2026-12-15"), 1), "2027-01-15");
  assert.equal(addMonthsClamped(d("2026-01-15"), -1), "2025-12-15");
  assert.equal(addMonthsClamped(d("2026-06-10"), 12), "2027-06-10");
  assert.equal(addMonthsClamped(d("2026-06-10"), 0), "2026-06-10");
});

test("addMonthsClamped for the three-year Pap smear interval", () => {
  assert.equal(addMonthsClamped(d("2024-02-29"), 36), "2027-02-28");
  assert.equal(addMonthsClamped(d("2026-12-20"), 36), "2029-12-20");
});

test("the day stays at the clamped value when completion is recorded on that day", () => {
  const next = addMonthsClamped(d("2026-01-31"), 1); // 28 February
  assert.equal(addMonthsClamped(next, 1), "2026-03-28");
});
