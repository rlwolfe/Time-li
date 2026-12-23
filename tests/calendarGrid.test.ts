import { test } from "node:test";
import assert from "node:assert/strict";

import { dayOfWeek, parseCalendarDate as d, toParts } from "../src/engine/calendarDate.ts";
import { buildCalendarGrid } from "../src/ui-logic/calendarGrid.ts";

test("month starts align to Sunday-first weeks", () => {
  const sundayStart = buildCalendarGrid(d("2026-03-18"));
  const wednesdayStart = buildCalendarGrid(d("2026-04-01"));

  assert.equal(sundayStart[0]?.date, d("2026-03-01"));
  assert.equal(dayOfWeek(sundayStart[0]!.date), 0);
  assert.equal(wednesdayStart[0]?.date, d("2026-03-29"));
  assert.equal(dayOfWeek(wednesdayStart[0]!.date), 0);
});

test("28-, 30-, and 31-day months contain complete calendar weeks", () => {
  const february = buildCalendarGrid(d("2026-02-01"));
  const april = buildCalendarGrid(d("2026-04-01"));
  const march = buildCalendarGrid(d("2026-03-01"));

  assert.equal(february.filter((cell) => cell.inMonth).length, 28);
  assert.equal(february.length, 28);
  assert.equal(april.filter((cell) => cell.inMonth).length, 30);
  assert.equal(april.length, 35);
  assert.equal(march.filter((cell) => cell.inMonth).length, 31);
  assert.equal(march.length, 35);
  assert.equal(buildCalendarGrid(d("2026-08-01")).length, 42);
});

test("leap February includes February 29 and adjacent month dates", () => {
  const grid = buildCalendarGrid(d("2024-02-15"));
  const leapDay = grid.find((cell) => cell.date === d("2024-02-29"));

  assert.equal(leapDay?.inMonth, true);
  assert.equal(grid[0]?.date, d("2024-01-28"));
  assert.equal(grid[grid.length - 1]?.date, d("2024-03-02"));
  assert.equal(grid.filter((cell) => cell.inMonth).length, 29);
});

test("grid uses the month containing the input date", () => {
  const grid = buildCalendarGrid(d("2026-12-23"));
  assert.ok(grid.some((cell) => cell.date === d("2026-12-01") && cell.inMonth));
  assert.ok(grid.some((cell) => cell.date === d("2027-01-01") && !cell.inMonth));
  assert.deepEqual(toParts(grid.find((cell) => cell.inMonth)!.date), {
    year: 2026,
    month: 12,
    day: 1,
  });
});
