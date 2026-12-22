import { test } from "node:test";
import assert from "node:assert/strict";
import { daysBetween, parseCalendarDate as d } from "../src/engine/calendarDate.ts";
import {
  assumedEnd,
  cleanDays,
  halachicStart,
  hefsekDate,
  mikvahDate,
  minimumDayDate,
  minimumDays,
  planMikvah,
} from "../src/engine/mikvah.ts";

const period = (start: string, end: string, night = false) => ({
  start: d(start),
  end: d(end),
  startedAtNight: night,
});

test("minimum days: Ashkenazi 5, Sephardi 4", () => {
  assert.equal(minimumDays("ashkenazi"), 5);
  assert.equal(minimumDays("sephardi"), 4);
});

test("a night start counts from the following day", () => {
  assert.equal(halachicStart(d("2026-11-07"), false), "2026-11-07");
  assert.equal(halachicStart(d("2026-11-07"), true), "2026-11-08");
  assert.equal(halachicStart(d("2026-12-31"), true), "2027-01-01");
});

test("minimum day date, with the start day as day 1", () => {
  assert.equal(minimumDayDate(d("2026-11-07"), false, "ashkenazi"), "2026-11-11");
  assert.equal(minimumDayDate(d("2026-11-07"), false, "sephardi"), "2026-11-10");
  assert.equal(minimumDayDate(d("2026-11-07"), true, "ashkenazi"), "2026-11-12");
  assert.equal(minimumDayDate(d("2026-11-07"), true, "sephardi"), "2026-11-11");
});

test("owner's screenshot: Ashkenazi, period 7 to 11 November", () => {
  const plan = planMikvah(period("2026-11-07", "2026-11-11"), "ashkenazi");
  assert.equal(plan.hefsek, "2026-11-11");
  assert.deepEqual(plan.cleanDays.slice(0, 6), [
    "2026-11-12", "2026-11-13", "2026-11-14", "2026-11-15", "2026-11-16", "2026-11-17",
  ]);
  assert.equal(plan.cleanDays[6], "2026-11-18"); // the 7th clean day
  assert.equal(plan.mikvah, "2026-11-18");
});

test("owner's night-start example: begins the night of 7 Nov, Ashkenazi, end assumed", () => {
  const end = assumedEnd(d("2026-11-07"), true, "ashkenazi");
  assert.equal(end, "2026-11-12");
  assert.equal(daysBetween(d("2026-11-07"), end) + 1, 6); // recorded as a 6-day period
  const plan = planMikvah(period("2026-11-07", end, true), "ashkenazi");
  assert.equal(plan.hefsek, "2026-11-12");
  assert.equal(plan.mikvah, "2026-11-19");
});

test("a daytime assumed end is the minimum day, a 5-day period for Ashkenazi and 4 for Sephardi", () => {
  const a = assumedEnd(d("2026-11-07"), false, "ashkenazi");
  const s = assumedEnd(d("2026-11-07"), false, "sephardi");
  assert.equal(daysBetween(d("2026-11-07"), a) + 1, 5);
  assert.equal(daysBetween(d("2026-11-07"), s) + 1, 4);
});

test("a short period still waits for the minimum day", () => {
  assert.equal(hefsekDate(period("2026-06-01", "2026-06-03"), "ashkenazi"), "2026-06-05");
  assert.equal(hefsekDate(period("2026-06-01", "2026-06-03"), "sephardi"), "2026-06-04");
  assert.equal(hefsekDate(period("2026-06-01", "2026-06-01"), "ashkenazi"), "2026-06-05");
});

test("a period longer than the minimum has its Hefsek on its last day", () => {
  assert.equal(hefsekDate(period("2026-06-01", "2026-06-08"), "ashkenazi"), "2026-06-08");
  assert.equal(hefsekDate(period("2026-06-01", "2026-06-05"), "ashkenazi"), "2026-06-05");
  assert.equal(hefsekDate(period("2026-06-01", "2026-06-06"), "ashkenazi"), "2026-06-06");
});

test("a night start with an early confirmed end still waits for the shifted minimum day", () => {
  assert.equal(hefsekDate(period("2026-11-07", "2026-11-09", true), "ashkenazi"), "2026-11-12");
  assert.equal(hefsekDate(period("2026-11-07", "2026-11-14", true), "ashkenazi"), "2026-11-14");
});

test("the seven clean days and the Mikvah date follow the Hefsek date", () => {
  const days = cleanDays(d("2026-06-05"));
  assert.equal(days.length, 7);
  assert.equal(days[0], "2026-06-06");
  assert.equal(days[6], "2026-06-12");
  assert.equal(mikvahDate(d("2026-06-05")), "2026-06-12");
});

test("month, year and leap-day boundaries", () => {
  // night start 28 Dec, Ashkenazi: counts from 29 Dec, minimum day 2 Jan
  assert.equal(minimumDayDate(d("2026-12-28"), true, "ashkenazi"), "2027-01-02");
  // leap year: start 25 Feb 2028, Ashkenazi, minimum day 29 Feb; non-leap: 1 Mar
  assert.equal(minimumDayDate(d("2028-02-25"), false, "ashkenazi"), "2028-02-29");
  assert.equal(minimumDayDate(d("2027-02-25"), false, "ashkenazi"), "2027-03-01");
  const plan = planMikvah(period("2026-12-28", "2026-12-30", true), "ashkenazi");
  assert.equal(plan.hefsek, "2027-01-02");
  assert.equal(plan.cleanDays[0], "2027-01-03");
  assert.equal(plan.mikvah, "2027-01-09");
});

// Restarting the clean days: the tapped day becomes the new Hefsek day (spec 10.2).
import { restartCleanDays } from "../src/engine/mikvah.ts";

const nov = period("2026-11-07", "2026-11-11"); // Ashkenazi: Hefsek 11 Nov, clean days 12 to 18 Nov

test("restart on 14 Nov: Hefsek 14 Nov, clean days 15 to 21 Nov, Mikvah 21 Nov", () => {
  const r = restartCleanDays(nov, d("2026-11-14"), "ashkenazi", d("2026-11-14"));
  assert.ok(r.ok);
  const plan = planMikvah(r.period, "ashkenazi");
  assert.equal(plan.hefsek, "2026-11-14");
  assert.deepEqual(plan.cleanDays, cleanDays(d("2026-11-14")));
  assert.equal(plan.cleanDays[0], "2026-11-15");
  assert.equal(plan.cleanDays[6], "2026-11-21");
  assert.equal(plan.mikvah, "2026-11-21");
  assert.ok(!plan.cleanDays.includes(d("2026-11-14")), "the tapped day is the Hefsek day, not a clean day");
});

test("restart does not change the input period", () => {
  restartCleanDays(nov, d("2026-11-14"), "ashkenazi", d("2026-11-14"));
  assert.equal("hefsekRestart" in nov, false);
});

test("restart on the first and on the seventh clean day", () => {
  const first = restartCleanDays(nov, d("2026-11-12"), "ashkenazi", d("2026-11-20"));
  assert.ok(first.ok);
  assert.equal(planMikvah(first.period, "ashkenazi").mikvah, "2026-11-19");
  const last = restartCleanDays(nov, d("2026-11-18"), "ashkenazi", d("2026-11-20"));
  assert.ok(last.ok);
  assert.equal(planMikvah(last.period, "ashkenazi").mikvah, "2026-11-25");
});

test("a second restart works on the new clean days and replaces the first", () => {
  const a = restartCleanDays(nov, d("2026-11-14"), "ashkenazi", d("2026-11-20"));
  assert.ok(a.ok);
  const b = restartCleanDays(a.period, d("2026-11-17"), "ashkenazi", d("2026-11-20"));
  assert.ok(b.ok);
  assert.equal(planMikvah(b.period, "ashkenazi").hefsek, "2026-11-17");
  // the 14 Nov Hefsek day is no longer a clean day
  const c = restartCleanDays(b.period, d("2026-11-14"), "ashkenazi", d("2026-11-20"));
  assert.deepEqual(c, { ok: false, error: "notACleanDay" });
});

test("restart is refused on days that are not clean days", () => {
  for (const day of ["2026-11-11", "2026-11-19", "2026-11-05"]) {
    assert.deepEqual(restartCleanDays(nov, d(day), "ashkenazi", d("2026-12-01")), { ok: false, error: "notACleanDay" });
  }
});

test("restart is refused on a day after today", () => {
  assert.deepEqual(restartCleanDays(nov, d("2026-11-16"), "ashkenazi", d("2026-11-15")), { ok: false, error: "inFuture" });
});

test("restart across a month and year boundary", () => {
  const dec = period("2026-12-24", "2026-12-28"); // Hefsek 28 Dec, clean days 29 Dec to 4 Jan
  const r = restartCleanDays(dec, d("2026-12-31"), "ashkenazi", d("2027-01-02"));
  assert.ok(r.ok);
  const plan = planMikvah(r.period, "ashkenazi");
  assert.equal(plan.cleanDays[0], "2027-01-01");
  assert.equal(plan.mikvah, "2027-01-07");
});

test("a restart that is not after the period's own Hefsek is ignored, e.g. after editing the end date", () => {
  const r = restartCleanDays(nov, d("2026-11-14"), "ashkenazi", d("2026-11-14"));
  assert.ok(r.ok);
  const edited = { ...r.period, end: d("2026-11-16") }; // period now ends 16 Nov, Hefsek 16 Nov
  assert.equal(hefsekDate(edited, "ashkenazi"), "2026-11-16");
  const longer = { ...r.period, end: d("2026-11-20") };
  assert.equal(hefsekDate(longer, "ashkenazi"), "2026-11-20");
});

test("restart works for Sephardi and night-start periods", () => {
  // Night start 7 Nov counts from 8 Nov; Sephardi minimum 4 days ends 11 Nov, so Hefsek 11 Nov.
  const p = period("2026-11-07", "2026-11-09", true);
  assert.equal(hefsekDate(p, "sephardi"), "2026-11-11");
  const r = restartCleanDays(p, d("2026-11-13"), "sephardi", d("2026-11-13"));
  assert.ok(r.ok);
  const plan = planMikvah(r.period, "sephardi");
  assert.equal(plan.hefsek, "2026-11-13");
  assert.equal(plan.mikvah, "2026-11-20");
});

test("the edited-end test: a restart earlier than the new Hefsek is dropped", () => {
  const r = restartCleanDays(nov, d("2026-11-14"), "ashkenazi", d("2026-11-14"));
  assert.ok(r.ok);
  const edited = { ...r.period, end: d("2026-11-14") }; // new Hefsek 14 Nov equals the restart: not after
  assert.equal(hefsekDate(edited, "ashkenazi"), "2026-11-14");
  assert.equal(planMikvah(edited, "ashkenazi").mikvah, "2026-11-21");
});
