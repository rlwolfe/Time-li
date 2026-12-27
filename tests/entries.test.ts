import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, parseCalendarDate as d } from "../src/engine/calendarDate.ts";
import { addBleeding, clearPeriodEnd, deletePeriod, saveNote, savePeriod } from "../src/engine/entries.ts";
import { MAX_PERIODS } from "../src/engine/retention.ts";
import { planMikvah } from "../src/engine/mikvah.ts";
import { validateNote, validatePeriod } from "../src/engine/validation.ts";
import type { AppData, PeriodRecord } from "../src/engine/types.ts";
import { emptyAppData } from "../src/storage/defaults.ts";

const today = d("2026-12-20");

function period(id: string, start: string, end: string): PeriodRecord {
  return {
    id,
    start: d(start),
    end: d(end),
    endConfirmed: false,
    startedAtNight: false,
    timezoneId: "Asia/Jerusalem",
    flow: [],
  };
}

/** n periods 28 days apart, newest first (p1 newest, p<n> oldest). */
function many(n: number, newestStart = "2026-12-01"): PeriodRecord[] {
  return Array.from({ length: n }, (_, i) => {
    const start = addDays(d(newestStart), -28 * i);
    return period(`p${i + 1}`, start, addDays(start, 4));
  });
}

function withPeriods(periods: PeriodRecord[]): AppData {
  return { ...emptyAppData(), periods };
}

test("valid period passes", () => {
  assert.deepEqual(validatePeriod(period("a", "2026-12-01", "2026-12-05"), [], today), { ok: true });
});

test("start after today is rejected, but an assumed end in the future is fine", () => {
  const future = validatePeriod(period("a", "2026-12-21", "2026-12-25"), [], today);
  assert.deepEqual(future, { ok: false, errors: ["startInFuture"] });
  assert.deepEqual(validatePeriod(period("a", "2026-12-19", "2026-12-23"), [], today), { ok: true });
});

test("end before start is rejected", () => {
  const r = validatePeriod(period("a", "2026-12-05", "2026-12-04"), [], today);
  assert.deepEqual(r, { ok: false, errors: ["endBeforeStart"] });
});

test("duration limit: 14 days allowed, 15 rejected (start and end day both count)", () => {
  assert.deepEqual(validatePeriod(period("a", "2026-12-01", "2026-12-14"), [], today), { ok: true });
  const r = validatePeriod(period("a", "2026-12-01", "2026-12-15"), [], today);
  assert.deepEqual(r, { ok: false, errors: ["tooLong"] });
});

test("overlap detection, including touching days and the period itself when editing", () => {
  const existing = [period("a", "2026-11-01", "2026-11-05")];
  const touching = validatePeriod(period("b", "2026-11-05", "2026-11-08"), existing, today);
  assert.deepEqual(touching, { ok: false, errors: ["overlapsExisting"] });
  const inside = validatePeriod(period("b", "2026-11-02", "2026-11-03"), existing, today);
  assert.deepEqual(inside, { ok: false, errors: ["overlapsExisting"] });
  assert.deepEqual(validatePeriod(period("b", "2026-11-06", "2026-11-09"), existing, today), { ok: true });
  assert.deepEqual(validatePeriod(period("a", "2026-11-02", "2026-11-06"), existing, today), { ok: true });
});

test("a period older than the 50 most recent is rejected, but is fine with 49 stored", () => {
  const stored = many(MAX_PERIODS);
  const oldest = stored[MAX_PERIODS - 1]!;
  const older = period("new", addDays(oldest.start, -40), addDays(oldest.start, -37));
  assert.deepEqual(validatePeriod(older, stored, today), { ok: false, errors: ["outsideRetention"] });
  assert.deepEqual(validatePeriod(older, stored.slice(0, MAX_PERIODS - 1), today), { ok: true });
});

test("a period newer than the oldest kept one is accepted even with 50 stored", () => {
  const stored = many(MAX_PERIODS);
  const newer = period("new", "2026-12-10", "2026-12-14");
  assert.deepEqual(validatePeriod(newer, stored, today), { ok: true });
});

test("editing the oldest kept period does not count as a 51st", () => {
  const stored = many(MAX_PERIODS);
  const oldest = stored[MAX_PERIODS - 1]!;
  const edited = period(oldest.id, addDays(oldest.start, 1), addDays(oldest.start, 3));
  assert.deepEqual(validatePeriod(edited, stored, today), { ok: true });
});

test("note validation: empty and length limit", () => {
  assert.deepEqual(validateNote({ date: d("2026-12-01"), text: "   " }, []), {
    ok: false,
    errors: ["noteEmpty"],
  });
  assert.deepEqual(validateNote({ date: d("2026-12-01"), text: "x".repeat(1000) }, []), { ok: true });
  assert.deepEqual(validateNote({ date: d("2026-12-01"), text: "x".repeat(1001) }, []), {
    ok: false,
    errors: ["noteTooLong"],
  });
});

test("a note before the oldest kept period is rejected only once 50 periods are stored", () => {
  const stored = many(MAX_PERIODS);
  const oldest = stored[MAX_PERIODS - 1]!;
  const early = { date: addDays(oldest.start, -1), text: "hi" };
  assert.deepEqual(validateNote(early, stored), { ok: false, errors: ["outsideRetention"] });
  assert.deepEqual(validateNote({ date: oldest.start, text: "hi" }, stored), { ok: true });
  assert.deepEqual(validateNote(early, stored.slice(0, MAX_PERIODS - 1)), { ok: true });
  assert.deepEqual(validateNote({ date: d("2010-01-01"), text: "hi" }, []), { ok: true });
});

test("savePeriod adds, keeps periods sorted, and replaces on edit", () => {
  let data = emptyAppData();
  for (const p of [period("b", "2026-10-01", "2026-10-05"), period("a", "2026-08-01", "2026-08-05")]) {
    const r = savePeriod(data, p, today);
    assert.equal(r.ok, true);
    if (r.ok) data = r.data;
  }
  assert.deepEqual(data.periods.map((p) => p.id), ["a", "b"]);
  const edited = savePeriod(data, { ...period("a", "2026-08-01", "2026-08-06"), endConfirmed: true }, today);
  assert.equal(edited.ok, true);
  if (edited.ok) {
    assert.equal(edited.data.periods.length, 2);
    assert.equal(edited.data.periods[0]?.end, "2026-08-06");
  }
});

test("savePeriod does not change data when validation fails", () => {
  const data = emptyAppData();
  const r = savePeriod(data, period("a", "2027-01-01", "2027-01-03"), today);
  assert.equal(r.ok, false);
  assert.equal(data.periods.length, 0);
});

test("editing an end beyond its restart removes the restart", () => {
  const entered: PeriodRecord = {
    ...period("a", "2026-11-07", "2026-11-11"),
    endConfirmed: true,
    hefsekRestart: d("2026-11-14"),
  };
  const saved = savePeriod(withPeriods([entered]), { ...entered, end: d("2026-11-15") }, today);

  assert.equal(saved.ok, true);
  if (saved.ok) {
    assert.equal("hefsekRestart" in saved.data.periods[0]!, false);
    assert.equal(planMikvah(saved.data.periods[0]!, 5).hefsek, d("2026-11-15"));
  }
});

test("moving a period start earlier preserves a restart that remains after the original Hefsek", () => {
  const entered: PeriodRecord = {
    ...period("a", "2026-11-07", "2026-11-09"),
    endConfirmed: true,
    hefsekRestart: d("2026-11-12"),
  };
  const saved = savePeriod(withPeriods([entered]), { ...entered, start: d("2026-11-05") }, today);

  assert.equal(saved.ok, true);
  if (saved.ok) {
    assert.equal(saved.data.periods[0]?.hefsekRestart, d("2026-11-12"));
    assert.equal(planMikvah(saved.data.periods[0]!, 5).hefsek, d("2026-11-12"));
  }
});

test("toggling startedAtNight removes a restart only when it reaches the new original Hefsek", () => {
  const changesOriginal: PeriodRecord = {
    ...period("a", "2026-11-07", "2026-11-10"),
    endConfirmed: true,
    hefsekRestart: d("2026-11-12"),
  };
  const changed = savePeriod(
    withPeriods([changesOriginal]),
    { ...changesOriginal, startedAtNight: true },
    today,
  );
  assert.equal(changed.ok, true);
  if (changed.ok) {
    assert.equal("hefsekRestart" in changed.data.periods[0]!, false);
    assert.equal(planMikvah(changed.data.periods[0]!, 5).hefsek, d("2026-11-12"));
  }

  const doesNotChangeOriginal: PeriodRecord = {
    ...period("b", "2026-11-07", "2026-11-14"),
    endConfirmed: true,
    hefsekRestart: d("2026-11-15"),
  };
  const unchanged = savePeriod(
    withPeriods([doesNotChangeOriginal]),
    { ...doesNotChangeOriginal, startedAtNight: true },
    today,
  );
  assert.equal(unchanged.ok, true);
  if (unchanged.ok) {
    assert.equal(unchanged.data.periods[0]?.hefsekRestart, d("2026-11-15"));
  }
});

test("a Hefsek can be corrected after its predicted Mikva date has passed", () => {
  const entered: PeriodRecord = {
    ...period("a", "2026-11-07", "2026-11-11"),
    endConfirmed: true,
    hefsekRestart: d("2026-11-14"),
  };
  assert.equal(planMikvah(entered, 5).mikvah, d("2026-11-21"));
  const saved = savePeriod(
    withPeriods([entered]),
    { ...entered, hefsekRestart: d("2026-11-22") },
    today,
  );

  assert.equal(saved.ok, true);
  if (saved.ok) {
    assert.equal(planMikvah(saved.data.periods[0]!, 5).mikvah, d("2026-11-29"));
  }
});

test("editing a period does not run the retention purge", () => {
  const stored = many(MAX_PERIODS + 1);
  const oldest = stored[MAX_PERIODS]!;
  const data: AppData = {
    ...withPeriods(stored),
    notes: [{ date: addDays(oldest.start, 1), text: "keep on edit" }],
  };
  const edited = savePeriod(
    data,
    { ...stored[0]!, end: addDays(stored[0]!.end, 1) },
    today,
  );

  assert.equal(edited.ok, true);
  if (edited.ok) {
    assert.equal(edited.data.periods.length, MAX_PERIODS + 1);
    assert.deepEqual(edited.data.notes, data.notes);
  }
});

test("deletePeriod removes only the requested period and reports a missing id", () => {
  const data: AppData = {
    ...withPeriods([
      { ...period("a", "2026-12-01", "2026-12-05"), hefsekRestart: d("2026-12-06") },
      period("b", "2026-11-01", "2026-11-05"),
    ]),
    notes: [{ date: d("2026-12-01"), text: "keep" }],
  };

  const deleted = deletePeriod(data, "a");
  assert.equal(deleted.ok, true);
  if (deleted.ok) {
    assert.deepEqual(deleted.data.periods.map((entry) => entry.id), ["b"]);
    assert.deepEqual(deleted.data.notes, data.notes);
  }
  assert.deepEqual(deletePeriod(data, "missing"), { ok: false, error: "notFound" });
});

test("clearing a Mikva period end restores the assumed end and removes its restart", () => {
  const entered: PeriodRecord = {
    ...period("a", "2026-11-07", "2026-11-15"),
    endConfirmed: true,
    hefsekRestart: d("2026-11-16"),
  };
  const data = withPeriods([entered]);
  data.settings.mikvahMode = true;

  const cleared = clearPeriodEnd(data, entered);

  assert.equal(cleared.end, d("2026-11-11"));
  assert.equal(cleared.endConfirmed, false);
  assert.equal("hefsekRestart" in cleared, false);
  assert.deepEqual(entered, {
    ...period("a", "2026-11-07", "2026-11-15"),
    endConfirmed: true,
    hefsekRestart: d("2026-11-16"),
  });
});

test("clearing a non-Mikva end calculates the assumed length without that period", () => {
  const confirmed = period("a", "2026-11-01", "2026-11-10");
  confirmed.endConfirmed = true;
  const history = period("b", "2026-10-01", "2026-10-04");
  history.endConfirmed = true;
  const data = withPeriods([history, confirmed]);

  const cleared = clearPeriodEnd(data, confirmed);

  assert.equal(cleared.end, d("2026-11-04"));
  assert.equal(cleared.endConfirmed, false);
});

test("a 51st period removes the oldest one and the notes and bleeding before the new oldest start", () => {
  const stored = many(MAX_PERIODS, "2026-11-01");
  const oldest = stored[MAX_PERIODS - 1]!;
  const secondOldest = stored[MAX_PERIODS - 2]!;
  const data: AppData = {
    ...withPeriods(stored),
    notes: [
      { date: addDays(oldest.start, 1), text: "belongs to the oldest period" },
      { date: secondOldest.start, text: "kept" },
    ],
    bleeding: [{ id: "x", date: addDays(oldest.start, 2), text: "" }],
  };
  data.settings.mikvahMode = true;
  const r = savePeriod(data, period("new", "2026-12-10", "2026-12-14"), today);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.data.periods.length, MAX_PERIODS);
    assert.ok(!r.data.periods.some((p) => p.id === oldest.id));
    assert.ok(r.data.periods.some((p) => p.id === "new"));
    assert.deepEqual(r.data.notes.map((n) => n.text), ["kept"]);
    assert.equal(r.data.bleeding.length, 0);
    assert.equal(r.data.settings.mikvahMode, true); // settings are never purged
  }
});

test("adding below 50 periods deletes nothing, even very old notes", () => {
  const data: AppData = {
    ...withPeriods(many(MAX_PERIODS - 2)),
    notes: [{ date: d("2015-01-01"), text: "old but kept" }],
  };
  const r = savePeriod(data, period("new", "2026-12-10", "2026-12-14"), today);
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.data.notes.length, 1);
});

test("saveNote keeps one note per day and sorts by date", () => {
  let data = emptyAppData();
  const steps = [
    { date: d("2026-12-10"), text: "first" },
    { date: d("2026-12-05"), text: "earlier day" },
    { date: d("2026-12-10"), text: "replaced" },
  ];
  for (const n of steps) {
    const r = saveNote(data, n);
    assert.equal(r.ok, true);
    if (r.ok) data = r.data;
  }
  assert.deepEqual(data.notes.map((n) => `${n.date}:${n.text}`), [
    "2026-12-05:earlier day",
    "2026-12-10:replaced",
  ]);
});

test("addBleeding stores an entry with empty text and rejects dates before the oldest kept period", () => {
  const ok = addBleeding(emptyAppData(), { id: "x", date: d("2026-12-10"), text: "" });
  assert.equal(ok.ok, true);
  const stored = many(MAX_PERIODS);
  const early = addBleeding(withPeriods(stored), {
    id: "y",
    date: addDays(stored[MAX_PERIODS - 1]!.start, -5),
    text: "",
  });
  assert.deepEqual(early, { ok: false, errors: ["outsideRetention"] });
});
