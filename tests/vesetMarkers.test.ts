import { test } from "node:test";
import assert from "node:assert/strict";

import { addDays, parseCalendarDate as d } from "../src/engine/calendarDate.ts";
import {
  calendarDateFromHebrew,
  createHebrewCalendar,
} from "../src/engine/hebrewCalendar.ts";
import type { AppData, PeriodRecord } from "../src/engine/types.ts";
import {
  evaluateAppVeset,
  vesetMarkerDate,
  type VesetCandidate,
} from "../src/engine/veset.ts";
import { emptyAppData } from "../src/storage/defaults.ts";
import { mapDayMarks } from "../src/ui-logic/dayMarks.ts";
import { getNextPeriodCardState } from "../src/ui-logic/nextPeriodCard.ts";
import {
  getVesetMarkers,
  markersFromCandidates,
  shouldDrawPredictedPeriodCircle,
  shouldShowVesetMarker,
  uniqueVesetMarkers,
} from "../src/ui-logic/vesetMarkers.ts";

function period(
  id: string,
  start: ReturnType<typeof d>,
  startedAtNight = false,
): PeriodRecord {
  return {
    id,
    start,
    end: addDays(start, 4),
    endConfirmed: true,
    startedAtNight,
    timezoneId: "UTC",
    flow: [],
  };
}

function selectedData(
  selection: AppData["settings"]["vesetSelection"],
): AppData {
  const data = emptyAppData();
  data.settings.mikvahMode = true;
  data.settings.vesetSelection = selection;
  return data;
}

function establishedHistory(): AppData {
  const data = selectedData("trackAll");
  data.periods = [
    calendarDateFromHebrew(5779, "Elul", 1),
    calendarDateFromHebrew(5780, "Tishrei", 1),
    calendarDateFromHebrew(5780, "Cheshvan", 1),
    calendarDateFromHebrew(5780, "Kislev", 1),
  ].map((start, index) => period(`p${index + 1}`, start));
  return data;
}

test("day and night onah use the shared marker-date mapping", () => {
  const day = { date: d("2026-11-02"), onah: "day" as const };
  const night = { date: d("2026-11-02"), onah: "night" as const };
  assert.deepEqual(markersFromCandidates([day, night]), [
    { date: d("2026-11-02"), onah: "day" },
    { date: d("2026-11-01"), onah: "night" },
  ]);
  assert.equal(vesetMarkerDate(day), d("2026-11-02"));
  assert.equal(vesetMarkerDate(night), d("2026-11-01"));
});

test("Track all draws one, two, or three candidates even when they are past", () => {
  const candidates: VesetCandidate[] = [
    {
      type: "beinonit",
      date: d("2020-01-31"),
      markerDate: d("2020-01-31"),
      onah: "day",
      suggested: true,
    },
    {
      type: "chodesh",
      date: d("2020-02-01"),
      markerDate: d("2020-01-31"),
      onah: "night",
      suggested: true,
    },
    {
      type: "haflaga",
      date: d("2020-02-02"),
      markerDate: d("2020-02-02"),
      onah: "day",
      suggested: true,
    },
  ];

  assert.equal(markersFromCandidates(candidates.slice(0, 1)).length, 1);
  assert.equal(markersFromCandidates(candidates.slice(0, 2)).length, 2);
  assert.deepEqual(markersFromCandidates(candidates).map(({ date }) => date), [
    d("2020-01-31"),
    d("2020-01-31"),
    d("2020-02-02"),
  ]);
});

test("same displayed day and onah is drawn once but different onah remains distinct", () => {
  assert.deepEqual(
    uniqueVesetMarkers([
      { date: d("2026-11-01"), onah: "night" },
      { date: d("2026-11-01"), onah: "night" },
      { date: d("2026-11-01"), onah: "day" },
    ]),
    [
      { date: d("2026-11-01"), onah: "night" },
      { date: d("2026-11-01"), onah: "day" },
    ],
  );
});

test("an established Track all decision marks its next predicted period", () => {
  const data = establishedHistory();
  const today = d("2026-12-24");
  const next = getNextPeriodCardState(data, today);
  const decision = evaluateAppVeset(data, createHebrewCalendar());
  assert.equal(decision?.kind, "established");
  assert.equal(next?.kind, "predicted");
  if (next?.kind !== "predicted" || decision?.kind !== "established") {
    assert.fail("Expected an established Veset prediction.");
  }
  const candidate = decision.candidates.find(
    (item) => item.type === decision.selection,
  );
  assert.ok(candidate);
  assert.deepEqual(getVesetMarkers(data, next), [
    {
      date: vesetMarkerDate({ date: next.start, onah: candidate.onah }),
      onah: candidate.onah,
    },
  ]);
});

test("a manually selected type marks its next predicted date", () => {
  const data = selectedData("chodesh");
  data.periods.push(period("p1", d("2026-01-01")));
  const next = getNextPeriodCardState(data, d("2026-12-24"));
  assert.equal(next?.kind, "predicted");
  if (next?.kind !== "predicted") assert.fail("Expected a predicted period.");
  const markers = getVesetMarkers(data, next);
  assert.equal(markers.length, 1);
  assert.equal(markers[0]?.date, next.start);
  assert.equal(markers[0]?.onah, "day");
});

test("Haflaga fallback marks the Beinonit date using the latest period onah", () => {
  const data = selectedData("haflaga");
  data.periods.push(
    period("p1", d("2026-01-01"), true),
    period("p2", d("2026-01-31"), true),
  );
  const next = getNextPeriodCardState(data, d("2026-12-24"));
  assert.equal(next?.kind, "predicted");
  if (next?.kind !== "predicted") assert.fail("Expected a predicted period.");
  assert.equal(next.fallbackFrom, "haflaga");
  assert.equal(next.start, d("2026-03-03"));
  const markers = getVesetMarkers(data, next);
  assert.deepEqual(markers, [
    {
      date: d("2026-03-02"),
      onah: "night",
    },
  ]);
  const marks = mapDayMarks(
    data,
    [markers[0]!.date, next.start],
    d("2026-12-24"),
    next,
  );
  assert.equal(marks.get(markers[0]!.date)?.vesetOnah, "night");
  assert.equal(marks.get(markers[0]!.date)?.predictedPeriod, false);
  assert.equal(marks.get(next.start)?.vesetOnah, null);
  assert.equal(marks.get(next.start)?.predictedPeriod, true);
  assert.equal(
    shouldDrawPredictedPeriodCircle(
      marks.get(next.start)?.predictedPeriod ?? false,
      marks.get(next.start)?.vesetOnah ?? null,
    ),
    true,
  );
});

test("Track all candidates recalculate from the current history after add, edit, and delete", () => {
  const data = selectedData("trackAll");
  data.periods.push(period("p1", d("2026-01-01")));
  const before = getVesetMarkers(
    data,
    getNextPeriodCardState(data, d("2026-12-24")),
  );
  data.periods.push(period("p2", d("2026-03-01")));
  const after = getVesetMarkers(
    data,
    getNextPeriodCardState(data, d("2026-12-24")),
  );

  assert.equal(before.length, 2);
  assert.equal(after.length, 3);
  assert.notDeepEqual(after, before);
  const decision = evaluateAppVeset(data, createHebrewCalendar());
  assert.equal(decision?.kind, "undetermined");
  if (decision?.kind !== "undetermined") assert.fail("Expected Track all candidates.");
  assert.deepEqual(after, markersFromCandidates(decision.candidates));

  data.periods[1] = { ...data.periods[1]!, startedAtNight: true };
  const afterEdit = getVesetMarkers(
    data,
    getNextPeriodCardState(data, d("2026-12-24")),
  );
  const editedDecision = evaluateAppVeset(data, createHebrewCalendar());
  assert.equal(editedDecision?.kind, "undetermined");
  if (editedDecision?.kind !== "undetermined") {
    assert.fail("Expected Track all candidates after edit.");
  }
  assert.deepEqual(afterEdit, markersFromCandidates(editedDecision.candidates));
  assert.notDeepEqual(afterEdit, after);

  data.periods.pop();
  const afterDelete = getVesetMarkers(
    data,
    getNextPeriodCardState(data, d("2026-12-24")),
  );
  const deletedDecision = evaluateAppVeset(data, createHebrewCalendar());
  assert.equal(deletedDecision?.kind, "undetermined");
  if (deletedDecision?.kind !== "undetermined") {
    assert.fail("Expected Track all candidates after delete.");
  }
  assert.deepEqual(afterDelete, markersFromCandidates(deletedDecision.candidates));
});

test("entered marks hide Veset markers while predicted marks remain visible", () => {
  const emptyMikva = { period: null, cleanDayNumber: null, mikva: null };
  assert.equal(
    shouldShowVesetMarker({ ...emptyMikva, period: { state: "recorded" } }),
    false,
  );
  assert.equal(
    shouldShowVesetMarker({ ...emptyMikva, period: { state: "assumed" } }),
    false,
  );
  assert.equal(
    shouldShowVesetMarker({ ...emptyMikva, cleanDayNumber: 3 }),
    false,
  );
  assert.equal(
    shouldShowVesetMarker({
      ...emptyMikva,
      mikva: { state: "recorded" },
    }),
    false,
  );
  assert.equal(
    shouldShowVesetMarker({
      ...emptyMikva,
      mikva: { state: "predicted" },
    }),
    true,
  );

  const data = selectedData("beinonit");
  data.periods.push(period("p1", d("2026-01-01")));
  const next = getNextPeriodCardState(data, d("2026-12-24"));
  assert.equal(next?.kind, "predicted");
  if (next?.kind !== "predicted") assert.fail("Expected a predicted period.");
  const mark = getVesetMarkers(data, next)[0];
  assert.ok(mark);
  const followingDate = addDays(mark.date, 1);
  const marks = mapDayMarks(
    data,
    [mark.date, followingDate],
    d("2026-12-24"),
    next,
  );
  assert.equal(marks.get(mark.date)?.vesetOnah, "day");
  assert.equal(marks.get(mark.date)?.predictedPeriod, true);
  assert.equal(
    shouldDrawPredictedPeriodCircle(
      marks.get(mark.date)?.predictedPeriod ?? false,
      marks.get(mark.date)?.vesetOnah ?? null,
    ),
    false,
  );
  assert.equal(marks.get(followingDate)?.vesetOnah, null);
  assert.equal(marks.get(followingDate)?.predictedPeriod, true);
  assert.equal(
    shouldDrawPredictedPeriodCircle(
      marks.get(followingDate)?.predictedPeriod ?? false,
      marks.get(followingDate)?.vesetOnah ?? null,
    ),
    true,
  );
});

test("no markers are returned with Mikva off, paused predictions, or no periods", () => {
  const data = selectedData("trackAll");
  data.periods.push(period("p1", d("2026-01-01")));
  const off = { ...data, settings: { ...data.settings, mikvahMode: false } };
  assert.deepEqual(
    getVesetMarkers(off, getNextPeriodCardState(off, d("2026-12-24"))),
    [],
  );
  assert.deepEqual(
    getVesetMarkers(data, { kind: "lastPeriod", start: d("2026-01-01") }),
    [],
  );
  assert.deepEqual(getVesetMarkers(data, null), []);
  assert.deepEqual(getVesetMarkers(selectedData("trackAll"), null), []);
});
