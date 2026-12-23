import { test } from "node:test";
import assert from "node:assert/strict";

import { parseCalendarDate as d } from "../src/engine/calendarDate.ts";
import {
  clampWheelDateToRange,
  updateWheelDate,
  wheelYears,
} from "../src/ui-logic/wheelDate.ts";

test("wheel years include five years back through one year ahead", () => {
  assert.deepEqual(wheelYears(d("2026-12-23")), [
    2021, 2022, 2023, 2024, 2025, 2026, 2027,
  ]);
});

test("changing month or year clamps the day to that month's length", () => {
  assert.equal(updateWheelDate(d("2026-01-31"), "month", 2), d("2026-02-28"));
  assert.equal(updateWheelDate(d("2028-01-31"), "month", 2), d("2028-02-29"));
  assert.equal(updateWheelDate(d("2024-02-29"), "year", 2025), d("2025-02-28"));
  assert.equal(updateWheelDate(d("2026-03-31"), "month", 4), d("2026-04-30"));
});

test("wheel day selection and year bounds keep valid CalendarDate values", () => {
  assert.equal(updateWheelDate(d("2026-02-10"), "day", 28), d("2026-02-28"));
  assert.equal(
    clampWheelDateToRange(d("2019-02-28"), d("2026-12-23")),
    d("2021-02-28"),
  );
  assert.equal(
    clampWheelDateToRange(d("2028-12-23"), d("2026-12-23")),
    d("2027-12-23"),
  );
});
