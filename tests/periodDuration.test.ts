import { test } from "node:test";
import assert from "node:assert/strict";

import { parseCalendarDate as d } from "../src/engine/calendarDate.ts";
import { assumedPeriodEnd, assumedPeriodLength, periodLengthDays } from "../src/engine/periodDuration.ts";
import type { PeriodRecord } from "../src/engine/types.ts";
import { emptyAppData } from "../src/storage/defaults.ts";

function period(id: string, start: string, end: string, endConfirmed = true): PeriodRecord {
  return {
    id,
    start: d(start),
    end: d(end),
    endConfirmed,
    startedAtNight: false,
    timezoneId: "UTC",
    flow: [],
  };
}

test("no confirmed periods use the five-day default", () => {
  assert.equal(assumedPeriodLength([]), 5);
});

test("one confirmed period supplies its own duration; unconfirmed periods are ignored", () => {
  assert.equal(
    assumedPeriodLength([
      period("assumed", "2026-06-01", "2026-06-10", false),
      period("confirmed", "2026-05-01", "2026-05-07"),
    ]),
    7,
  );
});

test("two confirmed periods average with an exact half rounded down", () => {
  assert.equal(
    assumedPeriodLength([
      period("five", "2026-05-01", "2026-05-05"),
      period("six", "2026-06-01", "2026-06-06"),
    ]),
    5,
  );
});

test("three confirmed periods round fractional averages to the nearest day", () => {
  assert.equal(
    assumedPeriodLength([
      period("four-a", "2026-04-01", "2026-04-04"),
      period("four-b", "2026-05-01", "2026-05-04"),
      period("five", "2026-06-01", "2026-06-05"),
    ]),
    4,
  );
  assert.equal(
    assumedPeriodLength([
      period("four", "2026-04-01", "2026-04-04"),
      period("five-a", "2026-05-01", "2026-05-05"),
      period("five-b", "2026-06-01", "2026-06-05"),
    ]),
    5,
  );
});

test("only the three most recent confirmed periods are used", () => {
  assert.equal(
    assumedPeriodLength([
      period("old", "2026-01-01", "2026-01-14"),
      period("four", "2026-03-01", "2026-03-04"),
      period("five-a", "2026-04-01", "2026-04-05"),
      period("five-b", "2026-05-01", "2026-05-05"),
    ]),
    5,
  );
});

test("period duration counts both endpoints across month boundaries", () => {
  assert.equal(periodLengthDays(d("2024-02-28"), d("2024-02-29")), 2);
  assert.equal(periodLengthDays(d("2024-02-29"), d("2024-03-01")), 2);
  assert.equal(periodLengthDays(d("2026-01-31"), d("2026-02-02")), 3);
});

test("confirmed durations accept one through fourteen days and reject invalid spans", () => {
  assert.equal(periodLengthDays(d("2026-06-01"), d("2026-06-01")), 1);
  assert.equal(periodLengthDays(d("2026-06-01"), d("2026-06-14")), 14);
  assert.throws(() => periodLengthDays(d("2026-06-02"), d("2026-06-01")), RangeError);
  assert.throws(() => periodLengthDays(d("2026-06-01"), d("2026-06-15")), RangeError);
});

test("assumed end uses the Mikva minimum and night-start rule only in Mikva mode", () => {
  const data = emptyAppData();
  const start = d("2026-11-07");
  assert.equal(assumedPeriodEnd(data, start, false), d("2026-11-11"));

  data.settings.mikvahMode = true;
  assert.equal(assumedPeriodEnd(data, start, false), d("2026-11-11"));
  assert.equal(assumedPeriodEnd(data, start, true), d("2026-11-12"));
  data.settings.tradition = "sephardi";
  assert.equal(assumedPeriodEnd(data, start, false), d("2026-11-10"));
  data.settings = { ...data.settings, tradition: "custom", customMinimumDays: 1 };
  assert.equal(assumedPeriodEnd(data, start, false), d("2026-11-07"));
  assert.equal(assumedPeriodEnd(data, start, true), d("2026-11-08"));
});
