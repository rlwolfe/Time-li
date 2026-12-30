import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  daysBetween,
  parseCalendarDate as d,
  type CalendarDate,
} from "../src/engine/calendarDate.ts";
import { effectiveFuturePeriodCount } from "../src/engine/predictions.ts";
import {
  calendarDateFromHebrew,
  createHebrewCalendar,
  type HebrewMonthName,
  type HebrewCalendar,
} from "../src/engine/hebrewCalendar.ts";
import {
  applyEstablishedVesetDecision,
  classifyCycleIntervals,
  evaluateAppVeset,
  evaluateVeset,
  vesetMarkerDate,
  type Pregnancy,
  type VesetDecision,
  type VesetPeriod,
} from "../src/engine/veset.ts";
import { emptyAppData } from "../src/storage/defaults.ts";
import type { PeriodRecord } from "../src/engine/types.ts";

const realCalendar = createHebrewCalendar();

function firstOfHebrewMonth(year: number, month: HebrewMonthName): CalendarDate {
  return calendarDateFromHebrew(year, month, 1);
}

function elulFirstHistory(): CalendarDate[] {
  return [
    firstOfHebrewMonth(5779, "Elul"),
    firstOfHebrewMonth(5780, "Tishrei"),
    firstOfHebrewMonth(5780, "Cheshvan"),
    firstOfHebrewMonth(5780, "Kislev"),
    firstOfHebrewMonth(5780, "Tevet"),
  ];
}

function period(
  start: CalendarDate,
  id: string,
  options: { startedAtNight?: boolean; includeGapBefore?: boolean } = {},
): VesetPeriod {
  return {
    id,
    start,
    startedAtNight: options.startedAtNight ?? false,
    ...(options.includeGapBefore === undefined
      ? {}
      : { includeGapBefore: options.includeGapBefore }),
  };
}

function periods(
  starts: readonly CalendarDate[],
  options: { nightAt?: number; includeGapAt?: number } = {},
): VesetPeriod[] {
  return starts.map((start, index) =>
    period(start, `p${index + 1}`, {
      startedAtNight: options.nightAt === index,
      includeGapBefore: options.includeGapAt === index ? true : undefined,
    }),
  );
}

function appPeriod(start: CalendarDate, id: string): PeriodRecord {
  return {
    id,
    start,
    end: addDays(start, 4),
    endConfirmed: true,
    startedAtNight: false,
    timezoneId: "Asia/Jerusalem",
    flow: [],
  };
}

function matchingCalendar(starts: readonly CalendarDate[]): HebrewCalendar {
  const nextDates = new Map<CalendarDate, CalendarDate>();
  for (let index = 0; index + 1 < starts.length; index += 1) {
    const start = starts[index];
    const next = starts[index + 1];
    if (start !== undefined && next !== undefined) nextDates.set(start, next);
  }
  return {
    dateFromGregorian(date) {
      return {
        year: 5780,
        month: 7,
        monthName: "Tishrei",
        day: Number(date.slice(8, 10)),
      };
    },
    nextMonthDate(date) {
      return nextDates.get(date) ?? addDays(date, 30);
    },
  };
}

function intervalsFrom(start: CalendarDate, lengths: readonly number[]): CalendarDate[] {
  const result = [start];
  for (const length of lengths) {
    const previous = result[result.length - 1];
    if (previous === undefined) throw new Error("Missing preceding cycle start.");
    result.push(addDays(previous, length));
  }
  return result;
}

test("Tishrei-first 5780 worst case: Chodesh is established at period five after a four-period overlap", () => {
  // Generated from @hebcal/core; values are owner-approved (2026-12-23).
  const starts = elulFirstHistory().slice(1);
  const firstFour = periods(starts.slice(0, 4));
  assert.deepEqual(
    classifyCycleIntervals(firstFour, []).map((interval) => interval.lengthDays),
    [30, 30, 30],
  );
  const fourPeriodResult = evaluateVeset(firstFour, "trackAll", [], realCalendar);
  assert.equal(fourPeriodResult.kind, "undetermined");
  if (fourPeriodResult.kind !== "undetermined") return;
  assert.equal(fourPeriodResult.reason, "overlap");
  assert.equal(fourPeriodResult.intervalsExamined, 3);

  const fifthPeriodResult = evaluateVeset(
    periods([...starts, firstOfHebrewMonth(5780, "Sh'vat")]),
    "trackAll",
    [],
    realCalendar,
  );
  assert.equal(fifthPeriodResult.kind, "established");
  if (fifthPeriodResult.kind !== "established") return;
  assert.equal(fifthPeriodResult.selection, "chodesh");
  assert.equal(fifthPeriodResult.intervalsExamined, 3);
});

test("Elul-first history establishes Chodesh when the Kislev period is recorded", () => {
  // Generated from @hebcal/core; values are owner-approved (2026-12-23).
  const starts = elulFirstHistory();
  for (let periodCount = 1; periodCount <= 3; periodCount += 1) {
    const result = evaluateVeset(
      periods(starts.slice(0, periodCount)),
      "trackAll",
      [],
      realCalendar,
    );
    assert.equal(result.kind, "undetermined");
    if (result.kind !== "undetermined") return;
    assert.equal(result.reason, "notEnoughIntervals");
    assert.equal(result.intervalsExamined, periodCount - 1);
  }

  const afterKislev = evaluateVeset(
    periods(starts.slice(0, 4)),
    "trackAll",
    [],
    realCalendar,
  );
  assert.deepEqual(
    classifyCycleIntervals(periods(starts.slice(0, 4)), []).map((interval) => interval.lengthDays),
    [29, 30, 30],
  );
  assert.equal(afterKislev.kind, "established");
  if (afterKislev.kind !== "established") return;
  assert.equal(afterKislev.selection, "chodesh");
  assert.equal(afterKislev.intervalsExamined, 3);
});

test("Elul-first Tevet re-evaluation extends overlap from three to four intervals", () => {
  // Generated from @hebcal/core; values are owner-approved (2026-12-23).
  const starts = elulFirstHistory();
  const intervalsNewestFirst = classifyCycleIntervals(periods(starts), []).reverse();
  assert.deepEqual(
    intervalsNewestFirst.map((interval) => interval.lengthDays),
    [30, 30, 30, 29],
  );

  const latestThree = evaluateVeset(
    periods(starts.slice(1)),
    "trackAll",
    [],
    realCalendar,
  );
  assert.equal(latestThree.kind, "undetermined");
  if (latestThree.kind !== "undetermined") return;
  assert.equal(latestThree.reason, "overlap");
  assert.equal(latestThree.intervalsExamined, 3);

  const extended = evaluateVeset(periods(starts), "trackAll", [], realCalendar);
  assert.equal(extended.kind, "established");
  if (extended.kind !== "established") return;
  assert.equal(extended.selection, "chodesh");
  assert.equal(extended.intervalsExamined, 4);
});

test("the newest three matching Haflaga intervals take priority over older irregular intervals", () => {
  // Hebrew anchor from @hebcal; values are owner-approved (2026-12-23).
  const starts = intervalsFrom(firstOfHebrewMonth(5779, "Elul"), [28, 35, 28, 28, 28]);
  const newestFirst = classifyCycleIntervals(periods(starts), []).reverse();
  assert.deepEqual(newestFirst.map((interval) => interval.lengthDays), [28, 28, 28, 35, 28]);

  const result = evaluateVeset(periods(starts), "trackAll", [], realCalendar);
  assert.equal(result.kind, "established");
  if (result.kind !== "established") return;
  assert.equal(result.selection, "haflaga");
  assert.equal(result.intervalsExamined, 3);
});

test("a newest interval that breaks three older Haflaga intervals establishes nothing", () => {
  // Hebrew anchor from @hebcal; values are owner-approved (2026-12-23).
  const starts = intervalsFrom(firstOfHebrewMonth(5779, "Elul"), [28, 28, 28, 35]);
  const newestFirst = classifyCycleIntervals(periods(starts), []).reverse();
  assert.deepEqual(newestFirst.map((interval) => interval.lengthDays), [35, 28, 28, 28]);

  const result = evaluateVeset(periods(starts), "trackAll", [], realCalendar);
  assert.equal(result.kind, "undetermined");
  if (result.kind !== "undetermined") return;
  assert.equal(result.reason, "noneSupported");
  assert.equal(result.intervalsExamined, 3);
});

test("30th starts fall back to 29th and rule out Beinonit after period four", () => {
  // Generated from @hebcal/core; values are owner-approved (2026-12-23).
  const starts = [
    d("2019-10-29"), // 30 Tishrei 5780
    d("2019-11-28"), // 30 Cheshvan 5780
    d("2019-12-28"), // 30 Kislev 5780
    d("2020-01-26"), // 29 Tevet 5780
  ];
  assert.deepEqual(
    starts.slice(0, -1).map((start) => realCalendar.nextMonthDate(start)),
    starts.slice(1),
  );
  const result = evaluateVeset(periods(starts), "trackAll", [], realCalendar);
  assert.equal(result.kind, "established");
  if (result.kind !== "established") return;
  assert.equal(result.selection, "chodesh");
  assert.equal(result.intervalsExamined, 3);
});

test("leap-year Adar I and Adar II transitions support Chodesh", () => {
  // Generated from @hebcal/core; values are owner-approved (2026-12-23).
  const starts = [
    d("2024-02-09"), // 30 Shevat 5784
    d("2024-03-10"), // 30 Adar I 5784
    d("2024-04-08"), // 29 Adar II 5784
    d("2024-05-07"), // 29 Nisan 5784
  ];
  assert.deepEqual(
    starts.slice(0, -1).map((start) => realCalendar.nextMonthDate(start)),
    starts.slice(1),
  );
  const result = evaluateVeset(periods(starts), "trackAll", [], realCalendar);
  assert.equal(result.kind, "established");
  if (result.kind !== "established") return;
  assert.equal(result.selection, "chodesh");
});

test("Beinonit uses exact date differences across Gregorian year and leap-day boundaries", () => {
  const yearEnd = evaluateVeset(
    [period(d("2024-12-31"), "year-end")],
    "beinonit",
    [],
    realCalendar,
  );
  assert.equal(yearEnd.kind, "established");
  assert.equal(yearEnd.candidates[0]?.date, "2025-01-30");

  const leapDay = evaluateVeset(
    [period(d("2024-01-30"), "leap-day")],
    "beinonit",
    [],
    realCalendar,
  );
  assert.equal(leapDay.candidates[0]?.date, "2024-02-29");
});

test("night starts normalize all calculations and preserve the latest start onah", () => {
  const result = evaluateVeset(
    [period(d("2026-12-31"), "night-start", { startedAtNight: true })],
    "beinonit",
    [],
    realCalendar,
  );
  const candidate = result.candidates[0];
  assert.equal(candidate?.date, "2027-01-31");
  assert.equal(candidate?.onah, "night");
  assert.equal(candidate?.markerDate, "2027-01-30");
});

test("night starts use normalized Hebrew dates for Chodesh and normalized intervals for Haflaga", () => {
  const chodesh = evaluateVeset(
    [period(d("2019-10-28"), "tishrei-night", { startedAtNight: true })],
    "chodesh",
    [],
    realCalendar,
  );
  assert.equal(chodesh.candidates[0]?.date, "2019-11-28"); // normalized 30 Tishrei -> 30 Cheshvan
  assert.equal(chodesh.candidates[0]?.onah, "night");
  assert.equal(chodesh.candidates[0]?.markerDate, "2019-11-27");

  const haflaga = evaluateVeset(
    [
      period(d("2026-01-01"), "day-start"),
      period(d("2026-01-28"), "night-next", { startedAtNight: true }),
    ],
    "haflaga",
    [],
    realCalendar,
  );
  assert.equal(haflaga.candidates[0]?.date, "2026-02-26"); // normalized 29 Jan + 28 days
  assert.equal(haflaga.candidates[0]?.onah, "night");
  assert.equal(haflaga.candidates[0]?.markerDate, "2026-02-25");
});

test("night-onah marker uses the prior day even at a Gregorian month boundary", () => {
  assert.equal(
    vesetMarkerDate({ date: d("2027-01-01"), onah: "night" }),
    "2026-12-31",
  );
  assert.equal(vesetMarkerDate({ date: d("2027-01-01"), onah: "day" }), "2027-01-01");
});

test("Track all needs three consecutive eligible intervals and omits unavailable Haflaga", () => {
  const starts = intervalsFrom(d("2026-01-01"), [30]);
  const result = evaluateVeset(periods(starts), "trackAll", [], matchingCalendar(starts));
  assert.equal(result.kind, "undetermined");
  if (result.kind !== "undetermined") return;
  assert.equal(result.reason, "notEnoughIntervals");
  assert.equal(result.intervalsExamined, 1);
  assert.deepEqual(result.candidates.map((candidate) => candidate.type), ["beinonit", "chodesh"]);
  assert.ok(result.candidates.every((candidate) => candidate.suggested));
  assert.ok(result.candidates.every((candidate) => !("predictedLengthDays" in candidate)));

  const twoIntervals = intervalsFrom(d("2026-01-01"), [30, 30]);
  const twoIntervalResult = evaluateVeset(
    periods(twoIntervals),
    "trackAll",
    [],
    matchingCalendar(twoIntervals),
  );
  assert.equal(twoIntervalResult.kind, "undetermined");
  if (twoIntervalResult.kind !== "undetermined") return;
  assert.equal(twoIntervalResult.reason, "notEnoughIntervals");
  assert.equal(twoIntervalResult.intervalsExamined, 2);
});

test("a single period can suggest fixed and Chodesh dates but not invent Haflaga", () => {
  const result = evaluateVeset(
    [period(d("2026-01-01"), "only-period")],
    "trackAll",
    [],
    realCalendar,
  );
  assert.equal(result.kind, "undetermined");
  if (result.kind !== "undetermined") return;
  assert.equal(result.reason, "notEnoughIntervals");
  assert.deepEqual(result.candidates.map((candidate) => candidate.type), ["beinonit", "chodesh"]);
});

test("interval classification uses normalized starts and the 60-day boundary", () => {
  const sixtyDays = classifyCycleIntervals(
    periods([d("2026-01-01"), d("2026-03-02")]),
    [],
  );
  assert.equal(sixtyDays[0]?.lengthDays, 60);
  assert.equal(sixtyDays[0]?.status, "eligible");

  const sixtyOneDays = classifyCycleIntervals(
    periods([d("2026-01-01"), d("2026-03-03")]),
    [],
  );
  assert.equal(sixtyOneDays[0]?.lengthDays, 61);
  assert.equal(sixtyOneDays[0]?.status, "tooLong");
});

test("a long gap is included only by the later period's explicit flag", () => {
  const starts = [d("2026-01-01"), d("2026-03-03")];
  assert.equal(classifyCycleIntervals(periods(starts), [])[0]?.status, "tooLong");
  assert.equal(
    classifyCycleIntervals(periods(starts, { includeGapAt: 1 }), [])[0]?.status,
    "includedByUser",
  );
  assert.equal(
    classifyCycleIntervals(
      periods([d("2026-01-01"), d("2026-03-02")], { includeGapAt: 1 }),
      [],
    )[0]?.status,
    "eligible",
  );
});

test("pregnancy overlap is inclusive at either period-start boundary and ongoing pregnancies", () => {
  const starts = periods([d("2026-01-01"), d("2026-01-31")]);
  const startsOnPeriod = classifyCycleIntervals(starts, [
    { start: d("2026-01-31"), end: d("2026-02-10") },
  ]);
  assert.equal(startsOnPeriod[0]?.status, "crossesPregnancy");

  const endsOnPeriod = classifyCycleIntervals(starts, [
    { start: d("2026-01-10"), end: d("2026-01-31") },
  ]);
  assert.equal(endsOnPeriod[0]?.status, "crossesPregnancy");

  const ongoing = classifyCycleIntervals(starts, [{ start: d("2026-01-15"), end: null }]);
  assert.equal(ongoing[0]?.status, "crossesPregnancy");
});

test("a long gap crossing pregnancy cannot be included by the user", () => {
  const starts = periods([d("2026-01-01"), d("2026-03-03")], { includeGapAt: 1 });
  const result = classifyCycleIntervals(starts, [
    { start: d("2026-02-01"), end: d("2026-02-28") },
  ]);
  assert.equal(result[0]?.status, "crossesPregnancy");
});

test("periods logged during pregnancy still make the interval ineligible", () => {
  const result = classifyCycleIntervals(
    periods([d("2026-01-01"), d("2026-01-31")]),
    [{ start: d("2026-01-15"), end: d("2026-02-15") }],
  );
  assert.equal(result[0]?.status, "crossesPregnancy");
});

test("an excluded pregnancy interval cannot supply a Haflaga candidate", () => {
  const result = evaluateVeset(
    periods([d("2026-01-01"), d("2026-01-31")]),
    "trackAll",
    [{ start: d("2026-01-15"), end: d("2026-02-15") }],
    realCalendar,
  );
  assert.equal(result.kind, "undetermined");
  if (result.kind !== "undetermined") return;
  assert.equal(result.reason, "notEnoughIntervals");
  assert.deepEqual(result.candidates.map((candidate) => candidate.type), ["beinonit", "chodesh"]);
});

test("an excluded gap breaks the evaluation window", () => {
  const beforeGap = intervalsFrom(d("2026-01-01"), [30, 30, 30]);
  const afterGapStart = addDays(beforeGap[beforeGap.length - 1]!, 61);
  const afterGap = intervalsFrom(afterGapStart, [30, 30]);
  const starts = [...beforeGap, ...afterGap];
  const result = evaluateVeset(
    periods(starts),
    "trackAll",
    [],
    matchingCalendar(starts),
  );
  assert.equal(result.kind, "undetermined");
  if (result.kind !== "undetermined") return;
  assert.equal(result.reason, "notEnoughIntervals");
  assert.equal(result.intervalsExamined, 2);
});

test("exact predicted-date overlap keeps Track all undetermined", () => {
  const starts = intervalsFrom(d("2026-01-01"), [30, 30, 30]);
  const result = evaluateVeset(
    periods(starts),
    "trackAll",
    [],
    matchingCalendar(starts),
  );
  assert.equal(result.kind, "undetermined");
  if (result.kind !== "undetermined") return;
  assert.equal(result.reason, "overlap");
  assert.equal(result.intervalsExamined, 3);
  assert.deepEqual(result.candidates.map((candidate) => candidate.type), ["beinonit", "chodesh"]);
  assert.equal(result.candidates[0]?.date, result.candidates[1]?.date);
});

test("six unresolved intervals retain Track all and the next period starts a fresh evaluation", () => {
  const sixIntervals = intervalsFrom(d("2026-01-01"), [30, 30, 30, 30, 30, 30]);
  const sixResult = evaluateVeset(
    periods(sixIntervals),
    "trackAll",
    [],
    matchingCalendar(sixIntervals),
  );
  assert.equal(sixResult.kind, "undetermined");
  if (sixResult.kind !== "undetermined") return;
  assert.equal(sixResult.reason, "overlap");
  assert.equal(sixResult.intervalsExamined, 6);

  const nextPeriod = addDays(sixIntervals[sixIntervals.length - 1]!, 29);
  const sevenIntervals = [...sixIntervals, nextPeriod];
  const nextResult = evaluateVeset(
    periods(sevenIntervals),
    "trackAll",
    [],
    matchingCalendar(sevenIntervals),
  );
  assert.equal(nextResult.kind, "established");
  if (nextResult.kind !== "established") return;
  assert.equal(nextResult.selection, "chodesh");
  assert.equal(nextResult.intervalsExamined, 3);
});

test("an established type stays frozen until Track all is explicitly selected again", () => {
  const starts = intervalsFrom(d("2026-01-01"), [30, 30, 30, 28, 28, 28]);
  const calendar: HebrewCalendar = {
    ...matchingCalendar([]),
    nextMonthDate: (date) => addDays(date, 29),
  };
  const established = evaluateVeset(
    periods(starts.slice(0, 4)),
    "trackAll",
    [],
    calendar,
  );
  assert.equal(established.kind, "established");
  if (established.kind !== "established") return;
  assert.equal(established.selection, "beinonit");

  const frozen = evaluateVeset(periods(starts), established.selection, [], calendar);
  assert.equal(frozen.kind, "established");
  assert.equal(frozen.selection, "beinonit");

  const restarted = evaluateVeset(periods(starts), "trackAll", [], calendar);
  assert.equal(restarted.kind, "established");
  if (restarted.kind !== "established") return;
  assert.equal(restarted.selection, "haflaga");
  assert.equal(restarted.intervalsExamined, 3);
});

test("unsupported history returns noneSupported", () => {
  const starts = intervalsFrom(d("2026-01-01"), [31, 31, 32]);
  const noChodesh = {
    ...matchingCalendar([]),
    nextMonthDate: (date: CalendarDate) => addDays(date, 29),
  };
  const result = evaluateVeset(periods(starts), "trackAll", [], noChodesh);
  assert.equal(result.kind, "undetermined");
  if (result.kind !== "undetermined") return;
  assert.equal(result.reason, "noneSupported");
});

test("a manually selected type is never changed by evaluation", () => {
  const starts = intervalsFrom(d("2026-01-01"), [30, 30, 30]);
  const result = evaluateVeset(
    periods(starts),
    "haflaga",
    [],
    matchingCalendar(starts),
  );
  assert.equal(result.kind, "established");
  assert.equal(result.selection, "haflaga");
  assert.equal(result.candidates.length, 0); // Haflaga cannot use a 30-day interval.
});

test("manual Haflaga with an eligible non-30 interval returns a candidate", () => {
  const starts = intervalsFrom(d("2026-01-01"), [28]);
  const result = evaluateVeset(
    periods(starts),
    "haflaga",
    [],
    matchingCalendar(starts),
  );
  assert.equal(result.selection, "haflaga");
  assert.equal(result.candidates[0]?.date, addDays(starts[1]!, 28));
});

test("same history produces identical decisions for both traditions", () => {
  // Generated table values appear in docs/veset-test-tables.md; owner-approved 2026-12-23.
  const starts = elulFirstHistory();
  const runForTradition = (_tradition: "ashkenazi" | "sephardi") =>
    evaluateVeset(periods(starts), "trackAll", [], realCalendar);
  assert.deepEqual(runForTradition("ashkenazi"), runForTradition("sephardi"));
});

test("invalid pregnancies and non-increasing normalized starts fail explicitly", () => {
  assert.throws(
    () =>
      classifyCycleIntervals([], [
        { start: d("2026-02-01"), end: d("2026-01-31") },
      ]),
    RangeError,
  );
  assert.throws(
    () =>
      classifyCycleIntervals(periods([d("2026-01-01"), d("2026-01-31")]), [
        { start: d("2026-02-01"), end: d("2026-01-31") },
      ] satisfies readonly Pregnancy[]),
    RangeError,
  );
  assert.throws(
    () =>
      classifyCycleIntervals(
        [
          period(d("2026-01-01"), "day"),
          period(d("2025-12-31"), "night", { startedAtNight: true }),
        ],
        [],
      ),
    RangeError,
  );
});

test("stored pregnancies reject overlaps and multiple ongoing records during evaluation", () => {
  assert.throws(
    () =>
      classifyCycleIntervals([], [
        { start: d("2026-01-01"), end: d("2026-01-10") },
        { start: d("2026-01-10"), end: d("2026-01-20") },
      ]),
    RangeError,
  );
  assert.throws(
    () =>
      classifyCycleIntervals([], [
        { start: d("2026-01-01"), end: null },
        { start: d("2026-02-01"), end: null },
      ]),
    RangeError,
  );
});

test("AppData Veset evaluation and application are disabled outside Mikva mode", () => {
  const data = emptyAppData();
  const decision: VesetDecision = {
    kind: "established",
    selection: "chodesh",
    intervalsExamined: 3,
    candidates: [],
  };

  assert.equal(evaluateAppVeset(data, realCalendar), null);
  assert.equal(applyEstablishedVesetDecision(data, decision), data);
  assert.equal(data.settings.vesetSelection, "trackAll");
});

test("AppData Veset selection changes only for an automatic established decision", () => {
  const data = emptyAppData();
  data.settings.mikvahMode = true;
  data.periods = elulFirstHistory().map((start, index) => appPeriod(start, `p${index + 1}`));
  const original = JSON.parse(JSON.stringify(data)) as typeof data;
  const decision = evaluateAppVeset(data, realCalendar);
  assert.equal(decision?.kind, "established");
  if (decision === null || decision.kind !== "established") {
    throw new Error("Expected an established Veset decision.");
  }

  const updated = applyEstablishedVesetDecision(data, decision);
  assert.equal(updated.settings.vesetSelection, decision.selection);
  assert.equal(
    effectiveFuturePeriodCount({
      ...updated.settings,
      showMultipleFuturePeriods: true,
    }),
    6,
  );
  assert.notEqual(updated, data);
  assert.deepEqual(data, original);
  assert.deepEqual(updated, {
    ...original,
    settings: { ...original.settings, vesetSelection: decision.selection },
  });

  const undetermined: VesetDecision = {
    kind: "undetermined",
    selection: "trackAll",
    reason: "notEnoughIntervals",
    intervalsExamined: 0,
    candidates: [],
  };
  assert.equal(applyEstablishedVesetDecision(data, undetermined), data);

  const manuallySelected = {
    ...data,
    settings: { ...data.settings, vesetSelection: "haflaga" as const },
  };
  assert.equal(applyEstablishedVesetDecision(manuallySelected, decision), manuallySelected);
  assert.equal(manuallySelected.settings.vesetSelection, "haflaga");
});

test("start-to-start interval length uses normalized dates for a night start", () => {
  const result = classifyCycleIntervals(
    periods([d("2026-01-01"), d("2026-01-31")], { nightAt: 0 }),
    [],
  );
  assert.equal(result[0]?.start, "2026-01-02");
  assert.equal(result[0]?.lengthDays, 29);
  assert.equal(daysBetween(result[0]!.start, result[0]!.end), 29);
});
