import { test } from "node:test";
import assert from "node:assert/strict";

import { parseCalendarDate as d } from "../src/engine/calendarDate.ts";
import type { PeriodRecord } from "../src/engine/types.ts";
import { emptyAppData } from "../src/storage/defaults.ts";
import { mapDayMarks } from "../src/ui-logic/dayMarks.ts";
import type { NextPeriodCardState } from "../src/ui-logic/nextPeriodCard.ts";

function period(id: string, start: string, end: string, endConfirmed: boolean): PeriodRecord {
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

test("confirmed period days are filled recorded marks", () => {
  const data = emptyAppData();
  data.periods.push(period("p1", "2026-12-01", "2026-12-03", true));
  const marks = mapDayMarks(data, [d("2026-11-30"), d("2026-12-01"), d("2026-12-03")], d("2026-12-03"));

  assert.equal(marks.get(d("2026-11-30"))?.period, null);
  assert.deepEqual(marks.get(d("2026-12-01"))?.period, { state: "recorded", periodId: "p1" });
  assert.deepEqual(marks.get(d("2026-12-03"))?.period, { state: "recorded", periodId: "p1" });
});

test("unconfirmed period days are filled through today and outlined afterward", () => {
  const data = emptyAppData();
  data.periods.push(period("p1", "2026-12-01", "2026-12-05", false));
  const days = [
    d("2026-12-01"),
    d("2026-12-03"),
    d("2026-12-04"),
    d("2026-12-05"),
    d("2026-12-06"),
  ];
  const marks = mapDayMarks(data, days, d("2026-12-03"));

  assert.equal(marks.get(d("2026-12-01"))?.period?.state, "recorded");
  assert.equal(marks.get(d("2026-12-03"))?.period?.state, "recorded");
  assert.equal(marks.get(d("2026-12-04"))?.period?.state, "assumed");
  assert.equal(marks.get(d("2026-12-05"))?.period?.state, "assumed");
  assert.equal(marks.get(d("2026-12-06"))?.period, null);
});

test("adjacent-month dates retain marks when requested in the grid", () => {
  const data = emptyAppData();
  data.periods.push(period("p1", "2026-11-30", "2026-12-02", true));
  const marks = mapDayMarks(
    data,
    [d("2026-11-29"), d("2026-11-30"), d("2026-12-01"), d("2026-12-02"), d("2026-12-03")],
    d("2026-12-03"),
  );

  assert.equal(marks.get(d("2026-11-30"))?.period?.periodId, "p1");
  assert.equal(marks.get(d("2026-12-01"))?.period?.periodId, "p1");
  assert.equal(marks.get(d("2026-12-03"))?.period, null);
});

test("confirmed periods show seven recorded clean days and a blue Mikva day", () => {
  const data = emptyAppData();
  data.settings.mikvahMode = true;
  data.periods.push(period("p1", "2026-11-07", "2026-11-11", true));
  const dates = [
    d("2026-11-11"),
    d("2026-11-12"),
    d("2026-11-17"),
    d("2026-11-18"),
    d("2026-11-19"),
  ];
  const marks = mapDayMarks(data, dates, d("2026-11-14"));

  assert.equal(marks.get(d("2026-11-12"))?.cleanDayNumber, 1);
  assert.equal(marks.get(d("2026-11-12"))?.cleanDayPeriodId, "p1");
  assert.equal(marks.get(d("2026-11-17"))?.cleanDayNumber, 6);
  assert.equal(marks.get(d("2026-11-18"))?.cleanDayNumber, 7);
  assert.deepEqual(marks.get(d("2026-11-18"))?.mikva, {
    state: "recorded",
    periodId: "p1",
  });
  assert.equal(marks.get(d("2026-11-19"))?.cleanDayNumber, null);
});

test("a confirmed future end immediately shows filled period and clean-day marks", () => {
  const data = emptyAppData();
  data.settings.mikvahMode = true;
  data.periods.push(period("p1", "2026-11-07", "2026-11-15", true));
  const dates = [
    d("2026-11-14"),
    d("2026-11-15"),
    d("2026-11-16"),
    d("2026-11-21"),
    d("2026-11-22"),
  ];

  const marks = mapDayMarks(data, dates, d("2026-11-14"));

  assert.deepEqual(marks.get(d("2026-11-14"))?.period, {
    state: "recorded",
    periodId: "p1",
  });
  assert.deepEqual(marks.get(d("2026-11-15"))?.period, {
    state: "recorded",
    periodId: "p1",
  });
  assert.equal(marks.get(d("2026-11-16"))?.cleanDayNumber, 1);
  assert.equal(marks.get(d("2026-11-21"))?.cleanDayNumber, 6);
  assert.equal(marks.get(d("2026-11-22"))?.cleanDayNumber, 7);
});

test("unconfirmed periods show only an outlined predicted Mikva marker", () => {
  const data = emptyAppData();
  data.settings.mikvahMode = true;
  data.periods.push(period("p1", "2026-11-07", "2026-11-11", false));
  const marks = mapDayMarks(data, [d("2026-11-12"), d("2026-11-18")], d("2026-11-14"));

  assert.equal(marks.get(d("2026-11-12"))?.cleanDayNumber, null);
  assert.deepEqual(marks.get(d("2026-11-18"))?.mikva, {
    state: "predicted",
    periodId: "p1",
  });
});

test("only the latest unconfirmed period changes display end with Mikva settings", () => {
  const data = emptyAppData();
  const older = period("p1", "2026-10-01", "2026-10-08", false);
  const latest = period("p2", "2026-11-07", "2026-11-11", false);
  data.periods.push(older, latest);
  data.settings.mikvahMode = true;
  data.settings.tradition = "sephardi";
  const dates = [
    d("2026-10-08"),
    d("2026-10-09"),
    d("2026-11-10"),
    d("2026-11-11"),
  ];

  const marks = mapDayMarks(data, dates, d("2026-09-01"));

  assert.deepEqual(marks.get(d("2026-10-08"))?.period, {
    state: "assumed",
    periodId: "p1",
  });
  assert.equal(marks.get(d("2026-10-09"))?.period, null);
  assert.deepEqual(marks.get(d("2026-11-10"))?.period, {
    state: "assumed",
    periodId: "p2",
  });
  assert.equal(marks.get(d("2026-11-11"))?.period, null);
  assert.equal(older.end, d("2026-10-08"));
  assert.equal(latest.end, d("2026-11-11"));
});

test("restarting clean days moves their marks and the Mikva day", () => {
  const data = emptyAppData();
  data.settings.mikvahMode = true;
  data.periods.push({
    ...period("p1", "2026-11-07", "2026-11-11", true),
    hefsekRestart: d("2026-11-14"),
  });
  const dates = [
    d("2026-11-12"),
    d("2026-11-14"),
    d("2026-11-15"),
    d("2026-11-20"),
    d("2026-11-21"),
    d("2026-11-22"),
  ];
  const marks = mapDayMarks(data, dates, d("2026-11-14"));

  assert.equal(marks.get(d("2026-11-12"))?.cleanDayNumber, null);
  assert.equal(marks.get(d("2026-11-14"))?.cleanDayNumber, null);
  assert.equal(marks.get(d("2026-11-15"))?.cleanDayNumber, 1);
  assert.equal(marks.get(d("2026-11-20"))?.cleanDayNumber, 6);
  assert.equal(marks.get(d("2026-11-21"))?.cleanDayNumber, 7);
  assert.equal(marks.get(d("2026-11-22"))?.cleanDayNumber, null);
  assert.deepEqual(marks.get(d("2026-11-21"))?.mikva, {
    state: "recorded",
    periodId: "p1",
  });
});

test("a later period interrupts earlier clean days and their Mikva marker", () => {
  const data = emptyAppData();
  data.settings.mikvahMode = true;
  data.periods.push(
    period("p1", "2026-11-01", "2026-11-05", true),
    period("p2", "2026-11-09", "2026-11-12", true),
  );
  const dates = [
    d("2026-11-08"),
    d("2026-11-09"),
    d("2026-11-12"),
    d("2026-11-14"),
    d("2026-11-20"),
  ];
  const marks = mapDayMarks(data, dates, d("2026-11-14"));

  assert.equal(marks.get(d("2026-11-08"))?.cleanDayNumber, 3);
  assert.equal(marks.get(d("2026-11-09"))?.period?.periodId, "p2");
  assert.equal(marks.get(d("2026-11-12"))?.mikva, null);
  assert.equal(marks.get(d("2026-11-14"))?.cleanDayNumber, 1);
  assert.deepEqual(marks.get(d("2026-11-20"))?.mikva, {
    state: "recorded",
    periodId: "p2",
  });
});

test("predicted period marks cover the predicted length, including past dates", () => {
  const state: NextPeriodCardState = {
    kind: "predicted",
    start: d("2026-11-10"),
    lengthDays: 3,
    dateStatus: "past",
  };
  const marks = mapDayMarks(
    emptyAppData(),
    [d("2026-11-09"), d("2026-11-10"), d("2026-11-11"), d("2026-11-12")],
    d("2026-11-20"),
    state,
  );

  assert.equal(marks.get(d("2026-11-09"))?.predictedPeriod, false);
  assert.equal(marks.get(d("2026-11-10"))?.predictedPeriod, true);
  assert.equal(marks.get(d("2026-11-11"))?.predictedPeriod, true);
  assert.equal(marks.get(d("2026-11-12"))?.predictedPeriod, true);
  assert.equal(marks.get(d("2026-11-12"))?.period, null);
});

test("recorded and assumed period marks take priority over predicted marks", () => {
  const data = emptyAppData();
  data.periods.push(
    period("recorded", "2026-11-06", "2026-11-10", true),
    period("assumed", "2026-11-11", "2026-11-12", false),
  );
  const state: NextPeriodCardState = {
    kind: "predicted",
    start: d("2026-11-10"),
    lengthDays: 3,
    dateStatus: "future",
  };
  const marks = mapDayMarks(
    data,
    [d("2026-11-10"), d("2026-11-11"), d("2026-11-12")],
    d("2026-11-10"),
    state,
  );

  assert.equal(marks.get(d("2026-11-10"))?.period?.state, "recorded");
  assert.equal(marks.get(d("2026-11-10"))?.predictedPeriod, false);
  assert.equal(marks.get(d("2026-11-11"))?.period?.state, "assumed");
  assert.equal(marks.get(d("2026-11-11"))?.predictedPeriod, false);
  assert.equal(marks.get(d("2026-11-12"))?.period?.state, "assumed");
  assert.equal(marks.get(d("2026-11-12"))?.predictedPeriod, false);
});

test("recorded clean-day and Mikva marks take priority over a predicted period", () => {
  const data = emptyAppData();
  data.settings.mikvahMode = true;
  data.periods.push(period("p1", "2026-11-07", "2026-11-11", true));
  const state: NextPeriodCardState = {
    kind: "predicted",
    start: d("2026-11-17"),
    lengthDays: 2,
    dateStatus: "future",
  };
  const marks = mapDayMarks(
    data,
    [d("2026-11-17"), d("2026-11-18")],
    d("2026-11-14"),
    state,
  );

  assert.equal(marks.get(d("2026-11-17"))?.cleanDayNumber, 6);
  assert.equal(marks.get(d("2026-11-17"))?.predictedPeriod, false);
  assert.equal(marks.get(d("2026-11-18"))?.mikva?.state, "recorded");
  assert.equal(marks.get(d("2026-11-18"))?.predictedPeriod, false);
});

test("empty, Last period, Next possible Veset and paused states have no predicted marks", () => {
  const states: (NextPeriodCardState | null)[] = [
    { kind: "none" },
    { kind: "lastPeriod", start: d("2026-11-10") },
    { kind: "nextVeset", date: d("2026-11-10"), onah: "day", dateStatus: "future" },
    null,
  ];
  for (const state of states) {
    const marks = mapDayMarks(
      emptyAppData(),
      [d("2026-11-10"), d("2026-11-11")],
      d("2026-11-01"),
      state,
    );
    assert.equal(marks.get(d("2026-11-10"))?.predictedPeriod, false);
    assert.equal(marks.get(d("2026-11-11"))?.predictedPeriod, false);
  }
});
