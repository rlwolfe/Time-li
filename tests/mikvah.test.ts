import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, type CalendarDate, parseCalendarDate as d, daysBetween } from "../src/engine/calendarDate.ts";
import {
  assumedEnd,
  availableHefsekChanges,
  cleanDays,
  halachicStart,
  hefsekDate,
  isValidMinimumDays,
  mikvahDate,
  minimumDayDate,
  minimumDaysForSetting,
  planMikvah,
  planMikvahForHistory,
  predictedOnah,
  restartCleanDays,
} from "../src/engine/mikvah.ts";
import type { PeriodRecord } from "../src/engine/types.ts";

type TestPeriod = {
  start: CalendarDate;
  end: CalendarDate;
  startedAtNight: boolean;
  endConfirmed?: boolean;
  hefsekRestart?: CalendarDate;
};

function period(start: string, end: string, night = false): TestPeriod {
  return {
    start: d(start),
    end: d(end),
    startedAtNight: night,
  };
}

test("tradition settings map to minimum days", () => {
  assert.equal(minimumDaysForSetting({ tradition: "ashkenazi" }), 5);
  assert.equal(minimumDaysForSetting({ tradition: "sephardi" }), 4);
  assert.equal(minimumDaysForSetting({ tradition: "custom", minimumDays: 1 }), 1);
  assert.equal(minimumDaysForSetting({ tradition: "custom", minimumDays: 7 }), 7);
});

test("minimum days accepts only whole numbers from 1 to 7", () => {
  for (let value = 1; value <= 7; value += 1) assert.equal(isValidMinimumDays(value), true);
  for (const value of [0, 8, -1, 2.5, Number.NaN]) {
    assert.equal(isValidMinimumDays(value), false);
  }
  assert.throws(() => minimumDaysForSetting({ tradition: "custom", minimumDays: 0 }), RangeError);
});

test("a night start counts from the following day", () => {
  assert.equal(halachicStart(d("2026-11-07"), false), "2026-11-07");
  assert.equal(halachicStart(d("2026-11-07"), true), "2026-11-08");
  assert.equal(halachicStart(d("2026-12-31"), true), "2027-01-01");
});

test("minimum day date, with the start day as day 1", () => {
  assert.equal(minimumDayDate(d("2026-11-07"), false, 5), "2026-11-11");
  assert.equal(minimumDayDate(d("2026-11-07"), false, 4), "2026-11-10");
  assert.equal(minimumDayDate(d("2026-11-07"), true, 5), "2026-11-12");
  assert.equal(minimumDayDate(d("2026-11-07"), true, 4), "2026-11-11");
});

test("every allowed minimum counts correctly for daytime and night starts", () => {
  for (let minimum = 1; minimum <= 7; minimum += 1) {
    assert.equal(minimumDayDate(d("2026-11-07"), false, minimum), d(`2026-11-${String(6 + minimum).padStart(2, "0")}`));
    assert.equal(minimumDayDate(d("2026-11-07"), true, minimum), d(`2026-11-${String(7 + minimum).padStart(2, "0")}`));
  }
});

test("owner's screenshot: Ashkenazi, period 7 to 11 November", () => {
  const plan = planMikvah(period("2026-11-07", "2026-11-11"), 5);
  assert.equal(plan.hefsek, "2026-11-11");
  assert.deepEqual(plan.cleanDays.slice(0, 6), [
    "2026-11-12", "2026-11-13", "2026-11-14", "2026-11-15", "2026-11-16", "2026-11-17",
  ]);
  assert.equal(plan.cleanDays[6], "2026-11-18"); // the 7th clean day
  assert.equal(plan.mikvah, "2026-11-18");
});

test("a later period interrupts prior clean days and the prior Mikva date", () => {
  const first: PeriodRecord = {
    id: "first",
    start: d("2026-11-01"),
    end: d("2026-11-05"),
    endConfirmed: true,
    startedAtNight: false,
    timezoneId: "UTC",
    flow: [],
  };
  const second: PeriodRecord = {
    id: "second",
    start: d("2026-11-09"),
    end: d("2026-11-12"),
    endConfirmed: true,
    startedAtNight: false,
    timezoneId: "UTC",
    flow: [],
  };
  const timeline = planMikvahForHistory(first, [first, second], 5);

  assert.deepEqual(timeline.cleanDays, [
    d("2026-11-06"),
    d("2026-11-07"),
    d("2026-11-08"),
  ]);
  assert.equal(timeline.mikvah, d("2026-11-12"));
  assert.equal(timeline.mikvahActive, false);
});

test("owner's night-start example: begins the night of 7 Nov, Ashkenazi, end assumed", () => {
  const end = assumedEnd(d("2026-11-07"), true, 5);
  assert.equal(end, "2026-11-12");
  assert.equal(daysBetween(d("2026-11-07"), end) + 1, 6); // recorded as a 6-day period
  const plan = planMikvah(period("2026-11-07", end, true), 5);
  assert.equal(plan.hefsek, "2026-11-12");
  assert.equal(plan.mikvah, "2026-11-19");
});

test("a daytime assumed end is the minimum day, a 5-day period for Ashkenazi and 4 for Sephardi", () => {
  const a = assumedEnd(d("2026-11-07"), false, 5);
  const s = assumedEnd(d("2026-11-07"), false, 4);
  assert.equal(daysBetween(d("2026-11-07"), a) + 1, 5);
  assert.equal(daysBetween(d("2026-11-07"), s) + 1, 4);
});

test("a short period still waits for the minimum day", () => {
  assert.equal(hefsekDate(period("2026-06-01", "2026-06-03"), 5), "2026-06-05");
  assert.equal(hefsekDate(period("2026-06-01", "2026-06-03"), 4), "2026-06-04");
  assert.equal(hefsekDate(period("2026-06-01", "2026-06-01"), 5), "2026-06-05");
});

test("a period longer than the minimum has its Hefsek on its last day", () => {
  assert.equal(hefsekDate(period("2026-06-01", "2026-06-08"), 5), "2026-06-08");
  assert.equal(hefsekDate(period("2026-06-01", "2026-06-05"), 5), "2026-06-05");
  assert.equal(hefsekDate(period("2026-06-01", "2026-06-06"), 5), "2026-06-06");
});

test("a night start with an early confirmed end still waits for the shifted minimum day", () => {
  assert.equal(hefsekDate(period("2026-11-07", "2026-11-09", true), 5), "2026-11-12");
  assert.equal(hefsekDate(period("2026-11-07", "2026-11-14", true), 5), "2026-11-14");
});

test("custom 1 and 7 days drive Hefsek, clean days, and Mikva date", () => {
  const one = planMikvah(period("2026-11-07", "2026-11-07"), 1);
  assert.equal(one.hefsek, "2026-11-07");
  assert.deepEqual(one.cleanDays, cleanDays(d("2026-11-07")));
  assert.equal(one.mikvah, "2026-11-14");

  const seven = planMikvah(period("2026-11-07", "2026-11-07"), 7);
  assert.equal(seven.hefsek, "2026-11-13");
  assert.deepEqual(seven.cleanDays, cleanDays(d("2026-11-13")));
  assert.equal(seven.mikvah, "2026-11-20");
});

test("one minimum day with a night start assumes 7 to 8 November", () => {
  const end = assumedEnd(d("2026-11-07"), true, 1);
  assert.equal(end, "2026-11-08");
  assert.equal(daysBetween(d("2026-11-07"), end) + 1, 2);
  assert.equal(planMikvah(period("2026-11-07", end, true), 1).hefsek, "2026-11-08");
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
  assert.equal(minimumDayDate(d("2026-12-28"), true, 5), "2027-01-02");
  // leap year: start 25 Feb 2028, Ashkenazi, minimum day 29 Feb; non-leap: 1 Mar
  assert.equal(minimumDayDate(d("2028-02-25"), false, 5), "2028-02-29");
  assert.equal(minimumDayDate(d("2027-02-25"), false, 5), "2027-03-01");
  assert.equal(minimumDayDate(d("2026-12-31"), false, 1), "2026-12-31");
  assert.equal(minimumDayDate(d("2026-12-31"), true, 7), "2027-01-07");
  const plan = planMikvah(period("2026-12-28", "2026-12-30", true), 5);
  assert.equal(plan.hefsek, "2027-01-02");
  assert.equal(plan.cleanDays[0], "2027-01-03");
  assert.equal(plan.mikvah, "2027-01-09");
});

const nov = period("2026-11-07", "2026-11-11"); // Ashkenazi: Hefsek 11 Nov, clean days 12 to 18 Nov

test("restart on 14 Nov: Hefsek 14 Nov, clean days 15 to 21 Nov, Mikvah 21 Nov", () => {
  const r = restartCleanDays(nov, d("2026-11-14"), "hefsek", 5, d("2026-11-14"));
  assert.ok(r.ok);
  const plan = planMikvah(r.period, 5);
  assert.equal(plan.hefsek, "2026-11-14");
  assert.deepEqual(plan.cleanDays, cleanDays(d("2026-11-14")));
  assert.equal(plan.cleanDays[0], "2026-11-15");
  assert.equal(plan.cleanDays[6], "2026-11-21");
  assert.equal(plan.mikvah, "2026-11-21");
  assert.ok(!plan.cleanDays.includes(d("2026-11-14")), "the tapped day is the Hefsek day, not a clean day");
});

test("restart does not change the input period", () => {
  restartCleanDays(nov, d("2026-11-14"), "hefsek", 5, d("2026-11-14"));
  assert.equal("hefsekRestart" in nov, false);
});

test("restart on the first and on the seventh clean day", () => {
  const first = restartCleanDays(nov, d("2026-11-12"), "hefsek", 5, d("2026-11-20"));
  assert.ok(first.ok);
  assert.equal(planMikvah(first.period, 5).mikvah, "2026-11-19");
  const last = restartCleanDays(nov, d("2026-11-18"), "hefsek", 5, d("2026-11-20"));
  assert.ok(last.ok);
  assert.equal(planMikvah(last.period, 5).mikvah, "2026-11-25");
});

test("restart is refused inside the period and before the original Hefsek", () => {
  const p = { ...period("2026-06-01", "2026-06-03"), endConfirmed: true };
  const today = d("2026-06-20");
  for (const change of ["hefsek", "firstCleanDay"] as const) {
    assert.deepEqual(restartCleanDays(p, d("2026-06-02"), change, 5, today), {
      ok: false,
      error: "notACleanDay",
    });
    for (const day of ["2026-05-30", "2026-06-03", "2026-06-04"]) {
      assert.deepEqual(restartCleanDays(p, d(day), change, 5, today), {
        ok: false,
        error: "beforeOriginalHefsek",
      });
    }
  }
});

test("the last period day can be chosen as Hefsek when it is the original Hefsek", () => {
  const p = {
    ...period("2026-06-01", "2026-06-07"),
    endConfirmed: true,
    hefsekRestart: d("2026-06-10"),
  };
  const today = d("2026-06-12");
  assert.deepEqual(availableHefsekChanges(p, d("2026-06-07"), 5, today), ["hefsek"]);
  const result = restartCleanDays(p, d("2026-06-07"), "hefsek", 5, today);
  assert.ok(result.ok);
  assert.equal("hefsekRestart" in result.period, false);
  assert.equal(hefsekDate(result.period, 5), d("2026-06-07"));
});

test("restart is refused while the period end is unconfirmed", () => {
  assert.deepEqual(
    restartCleanDays({ ...nov, endConfirmed: false }, d("2026-11-14"), "hefsek", 5, d("2026-11-14")),
    { ok: false, error: "notACleanDay" },
  );
});

test("an unconfirmed period does not apply an earlier Hefsek restart", () => {
  const unconfirmed = {
    ...nov,
    endConfirmed: false,
    hefsekRestart: d("2026-11-14"),
  };
  assert.equal(hefsekDate(unconfirmed, 5), d("2026-11-11"));
});

test("restart is refused on a day after today", () => {
  assert.deepEqual(restartCleanDays(nov, d("2026-11-16"), "hefsek", 5, d("2026-11-15")), {
    ok: false,
    error: "inFuture",
  });
});

test("restart across a month and year boundary", () => {
  const dec = period("2026-12-24", "2026-12-28"); // Hefsek 28 Dec, clean days 29 Dec to 4 Jan
  const r = restartCleanDays(dec, d("2026-12-31"), "hefsek", 5, d("2027-01-02"));
  assert.ok(r.ok);
  const plan = planMikvah(r.period, 5);
  assert.equal(plan.cleanDays[0], "2027-01-01");
  assert.equal(plan.mikvah, "2027-01-07");
});

test("a restart that is not after the period's own Hefsek is ignored, e.g. after editing the end date", () => {
  const r = restartCleanDays(nov, d("2026-11-14"), "hefsek", 5, d("2026-11-14"));
  assert.ok(r.ok);
  const edited = { ...r.period, end: d("2026-11-16") }; // period now ends 16 Nov, Hefsek 16 Nov
  assert.equal(hefsekDate(edited, 5), "2026-11-16");
  const longer = { ...r.period, end: d("2026-11-20") };
  assert.equal(hefsekDate(longer, 5), "2026-11-20");
});

test("restart works for Sephardi and night-start periods", () => {
  // Night start 7 Nov counts from 8 Nov; Sephardi minimum 4 days ends 11 Nov, so Hefsek 11 Nov.
  const p = period("2026-11-07", "2026-11-09", true);
  assert.equal(hefsekDate(p, 4), "2026-11-11");
  const r = restartCleanDays(p, d("2026-11-13"), "hefsek", 4, d("2026-11-13"));
  assert.ok(r.ok);
  const plan = planMikvah(r.period, 4);
  assert.equal(plan.hefsek, "2026-11-13");
  assert.equal(plan.mikvah, "2026-11-20");
});

test("the edited-end test: a restart earlier than the new Hefsek is dropped", () => {
  const r = restartCleanDays(nov, d("2026-11-14"), "hefsek", 5, d("2026-11-14"));
  assert.ok(r.ok);
  const edited = { ...r.period, end: d("2026-11-14") }; // new Hefsek 14 Nov equals the restart: not after
  assert.equal(hefsekDate(edited, 5), "2026-11-14");
  assert.equal(planMikvah(edited, 5).mikvah, "2026-11-21");
});

test("restart works with a custom 7-day minimum", () => {
  const p = period("2026-11-07", "2026-11-13");
  const result = restartCleanDays(p, d("2026-11-16"), "hefsek", 7, d("2026-11-16"));
  assert.ok(result.ok);
  const plan = planMikvah(result.period, 7);
  assert.equal(plan.hefsek, "2026-11-16");
  assert.equal(plan.cleanDays[0], "2026-11-17");
  assert.equal(plan.mikvah, "2026-11-23");
});

test("marking the tapped date as first clean sets Hefsek to the day before and Mikva to F+6", () => {
  const firstCleanDay = d("2026-11-15");
  const result = restartCleanDays(nov, firstCleanDay, "firstCleanDay", 5, firstCleanDay);
  assert.ok(result.ok);
  assert.equal(result.period.hefsekRestart, d("2026-11-14"));
  const plan = planMikvah(result.period, 5);
  assert.equal(plan.hefsek, d("2026-11-14"));
  assert.equal(plan.cleanDays[0], firstCleanDay);
  assert.equal(plan.cleanDays[6], d("2026-11-21"));
  assert.equal(plan.mikvah, d("2026-11-21"));
});

test("choosing the original Hefsek removes a prior restart", () => {
  const original = {
    ...period("2026-06-01", "2026-06-03"),
    endConfirmed: true,
    hefsekRestart: d("2026-06-07"),
  };
  const result = restartCleanDays(original, d("2026-06-05"), "hefsek", 5, d("2026-06-05"));
  assert.ok(result.ok);
  assert.equal(hefsekDate(result.period, 5), d("2026-06-05"));
  assert.equal("hefsekRestart" in result.period, false);

  const firstClean = restartCleanDays(
    original,
    d("2026-06-06"),
    "firstCleanDay",
    5,
    d("2026-06-06"),
  );
  assert.ok(firstClean.ok);
  assert.equal("hefsekRestart" in firstClean.period, false);
});

test("a Hefsek before the original Hefsek is rejected", () => {
  const shortPeriod = { ...period("2026-06-01", "2026-06-03"), endConfirmed: true };
  assert.deepEqual(
    restartCleanDays(shortPeriod, d("2026-06-04"), "hefsek", 5, d("2026-06-10")),
    { ok: false, error: "beforeOriginalHefsek" },
  );
  assert.deepEqual(
    restartCleanDays(shortPeriod, d("2026-06-05"), "firstCleanDay", 5, d("2026-06-10")),
    { ok: false, error: "beforeOriginalHefsek" },
  );
});

test("today is allowed, but tomorrow is not, including a tomorrow first-clean-day tap", () => {
  assert.ok(restartCleanDays(nov, d("2026-11-20"), "hefsek", 5, d("2026-11-20")).ok);
  assert.deepEqual(
    restartCleanDays(nov, d("2026-11-21"), "hefsek", 5, d("2026-11-20")),
    { ok: false, error: "inFuture" },
  );
  assert.deepEqual(
    restartCleanDays(nov, d("2026-11-21"), "firstCleanDay", 5, d("2026-11-20")),
    { ok: false, error: "inFuture" },
  );
});

test("a first clean day after the current Mikva day is allowed when it is not after today", () => {
  const current = restartCleanDays(nov, d("2026-11-14"), "hefsek", 5, d("2026-11-14"));
  assert.ok(current.ok);
  assert.equal(planMikvah(current.period, 5).mikvah, d("2026-11-21"));

  const firstCleanDay = d("2026-11-22");
  const corrected = restartCleanDays(
    current.period,
    firstCleanDay,
    "firstCleanDay",
    5,
    firstCleanDay,
  );
  assert.ok(corrected.ok);
  assert.equal(corrected.period.hefsekRestart, d("2026-11-21"));
  assert.equal(planMikvah(corrected.period, 5).mikvah, d("2026-11-28"));
  assert.equal(planMikvah(corrected.period, 5).mikvah, addDays(firstCleanDay, 6));
});

test("a new choice can replace an earlier restart with an earlier valid Hefsek", () => {
  const first = restartCleanDays(nov, d("2026-11-14"), "hefsek", 5, d("2026-11-20"));
  assert.ok(first.ok);
  const replacement = restartCleanDays(
    first.period,
    d("2026-11-13"),
    "hefsek",
    5,
    d("2026-11-20"),
  );
  assert.ok(replacement.ok);
  assert.equal(replacement.period.hefsekRestart, d("2026-11-13"));
});

test("each tradition's original Hefsek bounds first-clean-day choices", () => {
  const p = { ...period("2026-11-07", "2026-11-08"), endConfirmed: true };
  for (const minimumDays of [5, 4, 1, 7]) {
    const original = hefsekDate(p, minimumDays);
    const tapped = addDays(original, 1);
    assert.deepEqual(
      availableHefsekChanges(p, tapped, minimumDays, tapped),
      ["hefsek", "firstCleanDay"],
    );
    const result = restartCleanDays(p, tapped, "firstCleanDay", minimumDays, tapped);
    assert.ok(result.ok);
    assert.equal(hefsekDate(result.period, minimumDays), original);
    assert.equal("hefsekRestart" in result.period, false);
  }
});

test("for an older period the tapped day cannot be after its Mikva day", () => {
  const p = { ...period("2026-06-01", "2026-06-03"), endConfirmed: true };
  const today = d("2026-06-30");
  const older = { isMostRecent: false };
  // Original Hefsek 5 June, Mikva day 12 June.
  assert.ok(restartCleanDays(p, d("2026-06-12"), "hefsek", 5, today, older).ok);
  assert.deepEqual(
    restartCleanDays(p, d("2026-06-13"), "hefsek", 5, today, older),
    { ok: false, error: "notACleanDay" },
  );
  assert.deepEqual(availableHefsekChanges(p, d("2026-06-13"), 5, today, older), []);
  // The most recent period (or no option given) keeps the limit of today.
  assert.deepEqual(
    availableHefsekChanges(p, d("2026-06-13"), 5, today),
    ["hefsek", "firstCleanDay"],
  );
  assert.ok(restartCleanDays(p, d("2026-06-13"), "hefsek", 5, today, { isMostRecent: true }).ok);
});

test("the predicted onah is the majority of the newest three periods, or the newest period when fewer than three", () => {
  const p = (start: string, night: boolean) => period(start, start, night);
  assert.equal(predictedOnah([]), undefined);
  assert.equal(predictedOnah([p("2026-10-01", true)]), "night");
  assert.equal(predictedOnah([p("2026-09-01", false), p("2026-10-01", true)]), "night");
  assert.equal(predictedOnah([p("2026-09-01", true), p("2026-10-01", false)]), "day");
  assert.equal(
    predictedOnah([p("2026-08-01", true), p("2026-09-01", true), p("2026-10-01", false)]),
    "night",
  );
  assert.equal(
    predictedOnah([p("2026-08-01", false), p("2026-09-01", false), p("2026-10-01", true)]),
    "day",
  );
  // Only the newest three count, whatever the input order.
  assert.equal(
    predictedOnah([
      p("2026-10-01", false),
      p("2026-05-01", true),
      p("2026-06-01", true),
      p("2026-07-01", false),
      p("2026-08-01", false),
    ]),
    "day",
  );
});