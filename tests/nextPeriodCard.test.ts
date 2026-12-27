import assert from "node:assert/strict";
import { test } from "node:test";

import { parseCalendarDate as d } from "../src/engine/calendarDate.ts";
import type { PeriodRecord } from "../src/engine/types.ts";
import type { VesetCandidate } from "../src/engine/veset.ts";
import { emptyAppData } from "../src/storage/defaults.ts";
import {
  getNextPeriodCardState,
  nextPeriodCardTitleKey,
  selectNextVesetCandidate,
} from "../src/ui-logic/nextPeriodCard.ts";

function period(
  id: string,
  start: string,
  options: { end?: string; startedAtNight?: boolean } = {},
): PeriodRecord {
  const startDate = d(start);
  return {
    id,
    start: startDate,
    end: d(options.end ?? start),
    endConfirmed: false,
    startedAtNight: options.startedAtNight ?? false,
    timezoneId: "UTC",
    flow: [],
  };
}

function candidate(
  type: VesetCandidate["type"],
  date: string,
  onah: VesetCandidate["onah"],
): VesetCandidate {
  return {
    type,
    date: d(date),
    onah,
    markerDate: d("2026-01-01"),
    suggested: true,
  };
}

test("no periods show the neutral empty card state", () => {
  assert.deepEqual(getNextPeriodCardState(emptyAppData(), d("2026-11-01")), {
    kind: "none",
  });
});

test("period predictions report future, today, and past dates with their length", () => {
  const data = emptyAppData();
  data.periods.push(period("p1", "2026-11-01"));

  assert.deepEqual(getNextPeriodCardState(data, d("2026-11-20")), {
    kind: "predicted",
    start: d("2026-11-29"),
    lengthDays: 5,
    dateStatus: "future",
  });
  assert.deepEqual(getNextPeriodCardState(data, d("2026-11-29")), {
    kind: "predicted",
    start: d("2026-11-29"),
    lengthDays: 5,
    dateStatus: "today",
  });
  assert.deepEqual(getNextPeriodCardState(data, d("2026-12-01")), {
    kind: "predicted",
    start: d("2026-11-29"),
    lengthDays: 5,
    dateStatus: "past",
  });
});

test("Haflaga predictions carry fallback and interval-basis flags", () => {
  const fallbackData = emptyAppData();
  fallbackData.settings.mikvahMode = true;
  fallbackData.settings.vesetSelection = "haflaga";
  fallbackData.periods.push(
    period("p1", "2026-10-01"),
    period("p2", "2026-10-31"),
  );
  const fallback = getNextPeriodCardState(fallbackData, d("2026-11-01"));
  assert.equal(fallback?.kind, "predicted");
  if (fallback?.kind === "predicted") {
    assert.equal(fallback.fallbackFrom, "haflaga");
  }

  const averageFallbackData = emptyAppData();
  averageFallbackData.settings.mikvahMode = true;
  averageFallbackData.settings.vesetSelection = "haflaga";
  averageFallbackData.periods.push(
    period("p1", "2026-01-01"),
    period("p2", "2026-01-31"),
    period("p3", "2026-03-02"),
    period("p4", "2026-05-15"),
  );
  const averageFallback = getNextPeriodCardState(
    averageFallbackData,
    d("2026-05-16"),
  );
  assert.equal(averageFallback?.kind, "predicted");
  if (averageFallback?.kind === "predicted") {
    assert.equal(averageFallback.fallbackFrom, "haflaga");
    assert.equal(averageFallback.intervalBasis, "average");
  }

  const basisData = emptyAppData();
  basisData.settings.mikvahMode = true;
  basisData.settings.vesetSelection = "haflaga";
  basisData.periods.push(period("p1", "2026-10-01"));
  const basis = getNextPeriodCardState(basisData, d("2026-10-02"));
  assert.equal(basis?.kind, "predicted");
  if (basis?.kind === "predicted") {
    assert.equal(basis.intervalBasis, "default28");
  }
});

test("card headers distinguish an undetermined Track all onah from an established period", () => {
  assert.equal(nextPeriodCardTitleKey({
    kind: "nextVeset",
    date: d("2026-11-26"),
    onah: "night",
    dateStatus: "future",
  }), "nextOnah");
  assert.equal(nextPeriodCardTitleKey({
    kind: "predicted",
    start: d("2026-11-26"),
    lengthDays: 5,
    dateStatus: "future",
  }), "title");
});

test("an ongoing pregnancy keeps the latest pre-pregnancy period date", () => {
  const data = emptyAppData();
  data.periods.push(
    period("before", "2026-10-01"),
    period("during", "2026-11-05"),
  );
  data.pregnancies.push({ start: d("2026-11-01"), end: null });

  assert.deepEqual(getNextPeriodCardState(data, d("2026-12-01")), {
    kind: "lastPeriod",
    start: d("2026-10-01"),
  });
});

test("Last period falls back to the latest period if none predates pregnancy", () => {
  const data = emptyAppData();
  data.periods.push(period("during", "2026-11-05"));
  data.pregnancies.push({ start: d("2026-11-01"), end: null });

  assert.deepEqual(getNextPeriodCardState(data, d("2026-12-01")), {
    kind: "lastPeriod",
    start: d("2026-11-05"),
  });
});

test("an undetermined Veset card uses the earliest candidate whose displayed day is today or later", () => {
  const data = emptyAppData();
  data.settings.mikvahMode = true;
  data.periods.push(
    period("p1", "2026-09-30"),
    period("p2", "2026-10-28", { startedAtNight: true }),
  );

  assert.deepEqual(getNextPeriodCardState(data, d("2026-11-26")), {
    kind: "nextVeset",
    date: d("2026-11-26"),
    onah: "night",
    dateStatus: "today",
  });
});

test("Veset selection skips passed candidates, uses the latest when all passed, and prefers day ties", () => {
  const candidates = [
    candidate("beinonit", "2026-11-25", "day"),
    candidate("chodesh", "2026-11-28", "night"),
    candidate("haflaga", "2026-11-29", "day"),
  ];

  assert.deepEqual(selectNextVesetCandidate(candidates, d("2026-11-26")), {
    date: d("2026-11-27"),
    onah: "night",
    dateStatus: "future",
  });
  assert.deepEqual(selectNextVesetCandidate(candidates, d("2026-11-28")), {
    date: d("2026-11-29"),
    onah: "day",
    dateStatus: "future",
  });
  assert.deepEqual(selectNextVesetCandidate(candidates, d("2026-11-30")), {
    date: d("2026-11-29"),
    onah: "day",
    dateStatus: "past",
  });
  assert.deepEqual(
    selectNextVesetCandidate(
      [candidate("beinonit", "2026-12-01", "night")],
      d("2026-11-30"),
    ),
    { date: d("2026-11-30"), onah: "night", dateStatus: "today" },
  );
  assert.deepEqual(
    selectNextVesetCandidate(
      [
        candidate("beinonit", "2026-12-11", "night"),
        candidate("chodesh", "2026-12-10", "day"),
      ],
      d("2026-12-10"),
    ),
    { date: d("2026-12-10"), onah: "day", dateStatus: "today" },
  );
});

test("awaiting a new period and an engine RangeError produce no card", () => {
  const paused = emptyAppData();
  paused.periods.push(period("p1", "2026-07-01"));
  paused.pregnancies.push({
    start: d("2026-10-01"),
    end: d("2026-10-10"),
  });
  assert.equal(getNextPeriodCardState(paused, d("2026-12-01")), null);

  const outOfRange = emptyAppData();
  outOfRange.periods.push(period("p1", "9999-12-31"));
  assert.equal(getNextPeriodCardState(outOfRange, d("9999-12-31")), null);
});

test("with Mikva on and a Veset type selected, the card carries the onah of the latest period start", () => {
  const night = emptyAppData();
  night.settings.mikvahMode = true;
  night.settings.vesetSelection = "beinonit";
  night.periods.push(period("p1", "2026-11-01", { startedAtNight: true }));
  const nightCard = getNextPeriodCardState(night, d("2026-11-02"));
  assert.equal(nightCard?.kind, "predicted");
  if (nightCard?.kind === "predicted") assert.equal(nightCard.onah, "night");

  const day = emptyAppData();
  day.settings.mikvahMode = true;
  day.settings.vesetSelection = "beinonit";
  day.periods.push(period("p1", "2026-11-01"));
  const dayCard = getNextPeriodCardState(day, d("2026-11-02"));
  assert.equal(dayCard?.kind, "predicted");
  if (dayCard?.kind === "predicted") assert.equal(dayCard.onah, "day");
});

test("with Mikva off the card carries no onah", () => {
  const data = emptyAppData();
  data.periods.push(period("p1", "2026-11-01", { startedAtNight: true }));
  const card = getNextPeriodCardState(data, d("2026-11-02"));
  assert.equal(card?.kind, "predicted");
  if (card?.kind === "predicted") assert.equal(card.onah, undefined);
});