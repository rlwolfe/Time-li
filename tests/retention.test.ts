import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, parseCalendarDate as d } from "../src/engine/calendarDate.ts";
import { isExpired, MAX_PERIODS, purgeExpired, retentionCutoff } from "../src/engine/retention.ts";
import type { Pregnancy } from "../src/engine/veset.ts";
import type { PeriodRecord, TrackingRecords } from "../src/engine/types.ts";

function period(id: string, start: string, flowScale?: number): PeriodRecord {
  const s = d(start);
  return {
    id,
    start: s,
    end: addDays(s, 4),
    endConfirmed: true,
    startedAtNight: false,
    timezoneId: "Asia/Jerusalem",
    flow: flowScale === undefined ? [] : [{ date: s, scale: flowScale }],
  };
}

/** n periods 28 days apart. p1 is the newest, so p<n> is the oldest. */
function many(n: number, newestStart = "2026-12-01"): PeriodRecord[] {
  return Array.from({ length: n }, (_, i) => period(`p${i + 1}`, addDays(d(newestStart), -28 * i)));
}

function pregnancy(start: string, end: string | null): Pregnancy {
  return { start: d(start), end: end === null ? null : d(end) };
}

test("the limit is 50 periods", () => {
  assert.equal(MAX_PERIODS, 50);
});

test("no cutoff while fewer than 50 periods exist", () => {
  assert.equal(retentionCutoff([]), null);
  assert.equal(retentionCutoff(many(49)), null);
  assert.equal(isExpired(d("2000-01-01"), many(49)), false);
});

test("with exactly 50 periods the cutoff is the oldest period's start", () => {
  const periods = many(50);
  const oldest = periods[49]!.start;
  assert.equal(retentionCutoff(periods), oldest);
  assert.equal(isExpired(oldest, periods), false); // the cutoff day itself is kept
  assert.equal(isExpired(addDays(oldest, -1), periods), true);
});

test("with more than 50 periods the cutoff is the 50th newest", () => {
  const moreThanLimit = many(60);
  assert.equal(retentionCutoff(moreThanLimit), moreThanLimit[49]!.start);
});

test("a long gap such as a pregnancy does not shorten the history", () => {
  // 49 recent periods, then a gap of about two years, then 1 older period: still all 50 kept.
  const recent = many(49, "2026-12-01");
  const old = period("old", "2023-01-01");
  const { data, removed } = purgeExpired({
    periods: [old, ...recent],
    notes: [],
    bleeding: [],
    pregnancies: [],
  });
  assert.deepEqual(removed, { periods: 0, notes: 0, bleeding: 0, pregnancies: 0 });
  assert.equal(data.periods.length, 50);
});

test("the 51st period removes the oldest, with notes and bleeding before the new oldest start", () => {
  const periods = many(51);
  const keptOldest = periods[49]!; // 50th newest, the new oldest
  const dropped = periods[50]!; // 51st newest, removed
  const data: TrackingRecords = {
    periods,
    notes: [
      { date: addDays(dropped.start, 1), text: "belongs to the dropped period" },
      { date: keptOldest.start, text: "on the cutoff day" },
      { date: d("2026-12-10"), text: "recent" },
    ],
    bleeding: [
      { id: "b1", date: addDays(dropped.start, 2), text: "" },
      { id: "b2", date: addDays(keptOldest.start, 2), text: "" },
    ],
    pregnancies: [],
  };
  const { data: out, removed } = purgeExpired(data);
  assert.deepEqual(removed, { periods: 1, notes: 1, bleeding: 1, pregnancies: 0 });
  assert.equal(out.periods.length, 50);
  assert.ok(!out.periods.some((p) => p.id === dropped.id));
  assert.deepEqual(out.notes.map((n) => n.text), ["on the cutoff day", "recent"]);
  assert.deepEqual(out.bleeding.map((b) => b.id), ["b2"]);
});

test("flow stays with its kept period and goes with a removed one", () => {
  const periods = [period("kept", "2026-12-01", 3), ...many(50, "2026-11-01").map((p) => ({ ...p }))];
  const oldestStart = periods.map((p) => p.start).sort()[0]!;
  const oldest = periods.find((p) => p.start === oldestStart)!;
  const withFlow = periods.map((p) => (p.id === oldest.id ? { ...p, flow: [{ date: p.start, scale: 5 }] } : p));
  const { data } = purgeExpired({
    periods: withFlow,
    notes: [],
    bleeding: [],
    pregnancies: [],
  });
  assert.equal(data.periods.find((p) => p.id === "kept")?.flow[0]?.scale, 3);
  assert.ok(!data.periods.some((p) => p.id === oldest.id));
});

test("nothing is removed below 50 periods, however old the records are", () => {
  const data: TrackingRecords = {
    periods: many(49),
    notes: [{ date: d("2015-06-01"), text: "very old note" }],
    bleeding: [],
    pregnancies: [],
  };
  const result = purgeExpired(data);
  assert.equal(result.data, data);
  assert.deepEqual(result.removed, { periods: 0, notes: 0, bleeding: 0, pregnancies: 0 });
});

test("pregnancies are retained by their end date, with ongoing pregnancies never purged", () => {
  const periods = many(50);
  const cutoff = retentionCutoff(periods)!;
  const beforeStart = addDays(cutoff, -4);
  const beforeEnd = addDays(cutoff, -3);
  const exactStart = addDays(cutoff, -2);
  const after = addDays(cutoff, 1);
  const afterEnd = addDays(cutoff, 2);
  const ongoingStart = addDays(cutoff, 3);
  const data: TrackingRecords = {
    periods,
    notes: [],
    bleeding: [],
    pregnancies: [
      pregnancy(beforeStart, beforeEnd),
      pregnancy(exactStart, cutoff),
      pregnancy(after, afterEnd),
      pregnancy(ongoingStart, null),
    ],
  };

  const { data: result, removed } = purgeExpired(data);
  assert.deepEqual(removed, { periods: 0, notes: 0, bleeding: 0, pregnancies: 1 });
  assert.deepEqual(
    result.pregnancies,
    [pregnancy(exactStart, cutoff), pregnancy(after, afterEnd), pregnancy(ongoingStart, null)],
  );
  assert.equal(data.pregnancies.length, 4);
});

test("purge never mutates its input", () => {
  const data: TrackingRecords = { periods: many(27), notes: [], bleeding: [], pregnancies: [] };
  purgeExpired(data);
  assert.equal(data.periods.length, 27);
});
