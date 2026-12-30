import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  parseCalendarDate as d,
} from "../src/engine/calendarDate.ts";
import type { PeriodRecord, Settings } from "../src/engine/types.ts";
import {
  evaluateVeset,
  type Pregnancy,
  type VesetDecision,
  type VesetPeriod,
} from "../src/engine/veset.ts";
import { createHebrewCalendar } from "../src/engine/hebrewCalendar.ts";
import {
  effectiveFuturePeriodCount,
  predictCycles,
} from "../src/engine/predictions.ts";

const calendar = createHebrewCalendar();

function period(start: string, index: number, options: {
  night?: boolean;
  includeGapBefore?: boolean;
} = {}): PeriodRecord {
  const date = d(start);
  return {
    id: `p${index}`,
    start: date,
    end: addDays(date, 4),
    endConfirmed: true,
    startedAtNight: options.night ?? false,
    timezoneId: "UTC",
    flow: [],
    ...(options.includeGapBefore ? { includeGapBefore: true } : {}),
  };
}

function periodsFrom(start: string, lengths: readonly number[]): PeriodRecord[] {
  const starts = [d(start)];
  for (const length of lengths) {
    const previous = starts[starts.length - 1];
    if (previous === undefined) throw new Error("Missing preceding start.");
    starts.push(addDays(previous, length));
  }
  return starts.map((value, index) => period(value, index));
}

function settings(
  mikvahMode = false,
  vesetSelection: Settings["vesetSelection"] = "trackAll",
): Settings {
  return {
    language: "en",
    themeMode: "system",
    showHebrewDates: false,
    showMultipleFuturePeriods: false,
    mikvahMode,
    vesetSelection,
    tradition: "ashkenazi",
  };
}

function vesetDecision(
  items: readonly PeriodRecord[],
  selection: Settings["vesetSelection"],
  pregnancies: readonly Pregnancy[] = [],
): VesetDecision {
  const vesetPeriods: VesetPeriod[] = items.map((item) => ({
    id: item.id,
    start: item.start,
    startedAtNight: item.startedAtNight,
    ...(item.includeGapBefore === undefined
      ? {}
      : { includeGapBefore: item.includeGapBefore }),
  }));
  return evaluateVeset(vesetPeriods, selection, pregnancies, calendar);
}

function predict(
  items: readonly PeriodRecord[],
  options: {
    pregnancies?: readonly Pregnancy[];
    mikvahMode?: boolean;
    vesetSelection?: Settings["vesetSelection"];
    decision?: VesetDecision;
    count?: 1 | 6;
    ovulationOffsetDays?: number;
    fertileDaysBefore?: number;
    fertileDaysAfter?: number;
  } = {},
) {
  const selectedSettings = settings(
    options.mikvahMode ?? false,
    options.vesetSelection ?? "trackAll",
  );
  const decision =
    options.decision ??
    (selectedSettings.mikvahMode
      ? vesetDecision(items, selectedSettings.vesetSelection, options.pregnancies)
      : undefined);
  return predictCycles({
    periods: items,
    pregnancies: options.pregnancies ?? [],
    settings: selectedSettings,
    ...(decision === undefined ? {} : { vesetDecision: decision }),
    count: options.count ?? 1,
    ...(options.ovulationOffsetDays === undefined
      ? {}
      : { ovulationOffsetDays: options.ovulationOffsetDays }),
    ...(options.fertileDaysBefore === undefined
      ? {}
      : { fertileDaysBefore: options.fertileDaysBefore }),
    ...(options.fertileDaysAfter === undefined
      ? {}
      : { fertileDaysAfter: options.fertileDaysAfter }),
  });
}

test("Mikva off uses 28 days only when there are no usable intervals", () => {
  const items = periodsFrom("2026-01-01", []);
  const result = predict(items);
  assert.equal(result.kind, "predicted");
  if (result.kind === "predicted") {
    assert.equal(result.cycles[0]?.start, "2026-01-29");
    assert.equal(result.cycles[0]?.lengthDays, 5);
  }
});

test("Mikva off averages one, two, or three usable intervals", () => {
  const cases = [
    { lengths: [25], expectedInterval: 25 },
    { lengths: [25, 30], expectedInterval: 27 },
    { lengths: [25, 27, 29], expectedInterval: 27 },
  ];
  for (const { lengths, expectedInterval } of cases) {
    const items = periodsFrom("2026-01-01", lengths);
    const result = predict(items);
    assert.equal(result.kind, "predicted");
    if (result.kind === "predicted") {
      assert.equal(
        result.cycles[0]?.start,
        addDays(items[items.length - 1]!.start, expectedInterval),
      );
      assert.equal(result.cycles[0]?.lengthDays, 5);
    }
  }
});

test("Mikva off averages exactly the newest three eligible intervals", () => {
  const exactlyThree = predict(periodsFrom("2026-01-01", [25, 27, 29]));
  assert.equal(exactlyThree.kind, "predicted");
  if (exactlyThree.kind === "predicted") {
    assert.equal(exactlyThree.cycles[0]?.start, "2026-04-19");
  }

  const moreThanThree = predict(periodsFrom("2026-01-01", [40, 25, 27, 29]));
  assert.equal(moreThanThree.kind, "predicted");
  if (moreThanThree.kind === "predicted") {
    assert.equal(moreThanThree.cycles[0]?.start, "2026-05-29");
  }
});

test("Mikva-off interval filter includes 60 days and excludes 61 days", () => {
  const exactlySixty = predict(periodsFrom("2026-01-01", [30, 30, 60]));
  assert.equal(exactlySixty.kind, "predicted");
  if (exactlySixty.kind === "predicted") {
    assert.equal(exactlySixty.cycles[0]?.start, "2026-06-10");
  }

  const sixtyOne = predict(periodsFrom("2026-01-01", [30, 30, 61]));
  assert.equal(sixtyOne.kind, "predicted");
  if (sixtyOne.kind === "predicted") {
    assert.equal(sixtyOne.cycles[0]?.start, "2026-06-01");
  }
});

test("Mikva-off average accepts a user-included long interval", () => {
  const items = [
    period("2026-01-01", 0),
    period("2026-01-31", 1),
    period("2026-04-02", 2, { includeGapBefore: true }),
    period("2026-05-02", 3),
  ];
  const result = predict(items);
  assert.equal(result.kind, "predicted");
  if (result.kind === "predicted") {
    assert.equal(result.cycles[0]?.start, "2026-06-11");
  }
});

test("Mikva-off excludes an interval crossing pregnancy", () => {
  const items = periodsFrom("2026-01-01", [28, 32, 34, 29]);
  const pregnancies = [
    {
      start: addDays(items[3]!.start, 1),
      end: addDays(items[3]!.start, 2),
    },
  ];
  const result = predict(items, { pregnancies });
  assert.equal(result.kind, "predicted");
  if (result.kind === "predicted") {
    assert.equal(result.cycles[0]?.start, addDays(items[4]!.start, 31));
  }
});

test("Mikva-off skips an excluded long gap when earlier usable intervals exist", () => {
  const items = periodsFrom("2026-01-01", [28, 32, 34, 61]);
  const result = predict(items);
  assert.equal(result.kind, "predicted");
  if (result.kind === "predicted") {
    assert.equal(result.cycles[0]?.start, addDays(items[4]!.start, 31));
  }
});

test("Mikva-off starts from the normalized latest night start", () => {
  const items = [
    period("2026-01-01", 0),
    period("2026-01-29", 1, { night: true }),
  ];
  const result = predict(items);
  assert.equal(result.kind, "predicted");
  if (result.kind === "predicted") {
    assert.equal(result.cycles[0]?.start, "2026-02-28");
  }
});

test("assumed Haflaga averages round exact halves down", () => {
  const items = periodsFrom("2026-01-01", [29, 30, 29]);
  const pregnancies = [
    {
      start: addDays(items[2]!.start, 1),
      end: addDays(items[2]!.start, 2),
    },
  ];
  const result = predict(items, {
    pregnancies,
    mikvahMode: true,
    vesetSelection: "haflaga",
  });
  assert.equal(result.kind, "predicted");
  if (result.kind === "predicted") {
    assert.equal(result.cycles[0]?.start, addDays(items[3]!.start, 29));
    assert.equal(result.cycles[0]?.intervalBasis, "average");
  }
});

test("count returns one or six chained predictions", () => {
  const items = periodsFrom("2026-01-01", [28, 30, 29]);
  const one = predict(items);
  const six = predict(items, { count: 6 });
  assert.equal(one.kind, "predicted");
  assert.equal(six.kind, "predicted");
  if (one.kind === "predicted" && six.kind === "predicted") {
    assert.equal(one.cycles.length, 1);
    assert.equal(six.cycles.length, 6);
    assert.deepEqual(
      six.cycles.map((cycle) => cycle.start),
      Array.from({ length: 6 }, (_, index) => addDays(d("2026-04-27"), index * 29)),
    );
    assert.deepEqual(six.cycles[0]?.fertileWindow, {
      start: d("2026-04-08"),
      end: d("2026-04-15"),
    });
  }
});

test("effective future count respects the setting and Track all lock", () => {
  assert.equal(effectiveFuturePeriodCount(settings(false)), 1);
  assert.equal(
    effectiveFuturePeriodCount({
      ...settings(false),
      showMultipleFuturePeriods: true,
    }),
    6,
  );
  assert.equal(
    effectiveFuturePeriodCount({
      ...settings(true),
      showMultipleFuturePeriods: true,
      vesetSelection: "beinonit",
    }),
    6,
  );
  assert.equal(
    effectiveFuturePeriodCount({
      ...settings(true),
      vesetSelection: "beinonit",
    }),
    1,
  );

  const trackAll = { ...settings(true), showMultipleFuturePeriods: true };
  const undetermined = vesetDecision([], "trackAll");
  assert.equal(effectiveFuturePeriodCount(trackAll, undetermined), 1);
  assert.equal(effectiveFuturePeriodCount(trackAll), 1);

  const established: VesetDecision = {
    kind: "established",
    selection: "beinonit",
    intervalsExamined: 3,
    candidates: [],
  };
  assert.equal(effectiveFuturePeriodCount(trackAll, established), 6);
  assert.equal(
    effectiveFuturePeriodCount(
      { ...trackAll, showMultipleFuturePeriods: false },
      established,
    ),
    1,
  );
});

test("Mikva established Beinonit and Haflaga predictions chain from their selected date", () => {
  const beinonitPeriods = periodsFrom("2026-01-01", [30]);
  const beinonit = predict(beinonitPeriods, {
    mikvahMode: true,
    vesetSelection: "beinonit",
    count: 6,
  });
  assert.equal(beinonit.kind, "predicted");
  if (beinonit.kind === "predicted") {
    assert.equal(beinonit.cycles[0]?.start, "2026-03-02");
    assert.ok(beinonit.cycles.every((cycle) => cycle.lengthDays === 5));
    assert.ok(beinonit.cycles.every((cycle) => cycle.source === "beinonit"));
  }

  const haflagaPeriods = periodsFrom("2026-01-01", [28]);
  const haflaga = predict(haflagaPeriods, {
    mikvahMode: true,
    vesetSelection: "haflaga",
    count: 6,
  });
  assert.equal(haflaga.kind, "predicted");
  if (haflaga.kind === "predicted") {
    assert.equal(haflaga.cycles[0]?.start, "2026-02-26");
    assert.ok(haflaga.cycles.every((cycle) => cycle.source === "haflaga"));
    assert.ok(haflaga.cycles.every((cycle) => cycle.intervalBasis === "latest"));
  }
});

test("Mikva Chodesh chain follows the Hebrew leap-year month sequence", () => {
  const items = [period("2024-02-09", 0)];
  const decision: VesetDecision = {
    kind: "established",
    selection: "chodesh",
    intervalsExamined: 0,
    candidates: [
      {
        type: "chodesh",
        date: d("2024-03-10"),
        onah: "day",
        markerDate: d("2024-03-10"),
        suggested: false,
      },
    ],
  };
  const result = predict(items, {
    mikvahMode: true,
    vesetSelection: "chodesh",
    decision,
    count: 6,
  });
  assert.equal(result.kind, "predicted");
  if (result.kind === "predicted") {
    assert.deepEqual(
      result.cycles.slice(0, 3).map((cycle) => cycle.start),
      [d("2024-03-10"), d("2024-04-08"), d("2024-05-07")],
    );
    assert.equal(result.cycles.length, 6);
    assert.ok(result.cycles.every((cycle) => cycle.source === "chodesh"));
  }
});

test("undetermined Veset returns candidates and no starts", () => {
  const items = [period("2026-01-01", 0)];
  const decision = vesetDecision(items, "trackAll");
  assert.equal(decision.kind, "undetermined");
  const result = predict(items, { mikvahMode: true, decision });
  assert.equal(result.kind, "undetermined");
  if (result.kind === "undetermined") {
    assert.deepEqual(result.candidates, decision.candidates);
    assert.equal("cycles" in result, false);
  }
});

test("returns none when no periods exist", () => {
  assert.deepEqual(predict([]), { kind: "none" });
});

test("predictions in the past are returned as calculated", () => {
  const result = predict([period("2020-01-01", 0)]);
  assert.equal(result.kind, "predicted");
  if (result.kind === "predicted") {
    assert.equal(result.cycles[0]?.start, "2020-01-29");
  }
});

test("pregnancy pauses while ongoing and only after more than 60 days", () => {
  const ongoing = predict([period("2026-01-01", 0)], {
    pregnancies: [{ start: d("2026-02-01"), end: null }],
  });
  assert.deepEqual(ongoing, { kind: "paused", reason: "pregnancyOngoing" });

  const exactlySixty = predict([period("2026-01-01", 0)], {
    pregnancies: [{ start: d("2026-02-01"), end: d("2026-03-02") }],
  });
  assert.equal(exactlySixty.kind, "predicted");

  const sixtyOne = predict([period("2026-01-01", 0)], {
    pregnancies: [{ start: d("2026-02-01"), end: d("2026-03-03") }],
  });
  assert.deepEqual(sixtyOne, { kind: "paused", reason: "awaitingNewPeriod" });
});

test("a period logged during pregnancy becomes the latest period for resuming", () => {
  const items = [period("2026-01-01", 0), period("2026-03-15", 1)];
  const result = predict(items, {
    pregnancies: [{ start: d("2026-02-01"), end: d("2026-05-01") }],
  });
  assert.equal(result.kind, "predicted");
});

test("predictions resume if a new period starts after pregnancy ends", () => {
  const items = [period("2026-01-01", 0), period("2026-04-01", 1)];
  const result = predict(items, {
    pregnancies: [{ start: d("2026-02-01"), end: d("2026-03-01") }],
  });
  assert.equal(result.kind, "predicted");
});

test("rejects prediction counts other than one or six", () => {
  assert.throws(
    () => predict([period("2026-01-01", 0)], { count: 3 as never }),
    RangeError,
  );
});

test("ovulation boundary is null on or before the previous cycle start", () => {
  const items = [period("2026-01-01", 0)];
  const equalBoundary = predict(items, { ovulationOffsetDays: 28 });
  assert.equal(equalBoundary.kind, "predicted");
  if (equalBoundary.kind === "predicted") {
    assert.equal(equalBoundary.cycles[0]?.ovulation, null);
    assert.equal("fertileWindow" in equalBoundary.cycles[0]!, false);
  }
  const beforeBoundary = predict(items, { ovulationOffsetDays: 29 });
  assert.equal(beforeBoundary.kind, "predicted");
  if (beforeBoundary.kind === "predicted") {
    assert.equal(beforeBoundary.cycles[0]?.ovulation, null);
  }
});

test("ovulation and fertile-window parameters are validated", () => {
  const items = [period("2026-01-01", 0)];
  for (const ovulationOffsetDays of [0, -1, 1.5, Number.NaN]) {
    assert.throws(() => predict(items, { ovulationOffsetDays }), RangeError);
  }
  for (const fertileDaysBefore of [0, 11, 1.5, Number.NaN]) {
    assert.throws(() => predict(items, { fertileDaysBefore }), RangeError);
  }
  for (const fertileDaysAfter of [-1, 6, 1.5, Number.NaN]) {
    assert.throws(() => predict(items, { fertileDaysAfter }), RangeError);
  }
});

test("Haflaga with one period uses default 28 and reports its basis", () => {
  const result = predict([period("2026-01-01", 0)], {
    mikvahMode: true,
    vesetSelection: "haflaga",
    count: 6,
  });
  assert.equal(result.kind, "predicted");
  if (result.kind === "predicted") {
    assert.equal(result.cycles.length, 6);
    assert.equal(result.cycles[0]?.start, "2026-01-29");
    assert.equal(result.cycles[1]?.start, "2026-02-26");
    assert.equal(result.cycles[0]?.source, "haflaga");
    assert.equal(result.cycles[0]?.intervalBasis, "default28");
  }
});

test("Haflaga with an excluded pregnancy interval averages earlier usable intervals", () => {
  const items = periodsFrom("2026-01-01", [28, 32, 34, 29]);
  const pregnancies = [
    {
      start: addDays(items[3]!.start, 1),
      end: addDays(items[3]!.start, 2),
    },
  ];
  const result = predict(items, {
    pregnancies,
    mikvahMode: true,
    vesetSelection: "haflaga",
  });
  assert.equal(result.kind, "predicted");
  if (result.kind === "predicted") {
    assert.equal(result.cycles[0]?.start, addDays(items[4]!.start, 31));
    assert.equal(result.cycles[0]?.source, "haflaga");
    assert.equal(result.cycles[0]?.intervalBasis, "average");
  }
});

test("Haflaga with a gap over 60 days and no earlier interval defaults to 28", () => {
  const items = periodsFrom("2026-01-01", [61]);
  const result = predict(items, {
    mikvahMode: true,
    vesetSelection: "haflaga",
  });
  assert.equal(result.kind, "predicted");
  if (result.kind === "predicted") {
    assert.equal(result.cycles[0]?.start, addDays(items[1]!.start, 28));
    assert.equal(result.cycles[0]?.intervalBasis, "default28");
  }
});

test("Haflaga at 30 days falls back to Beinonit", () => {
  const result = predict(periodsFrom("2026-01-01", [30]), {
    mikvahMode: true,
    vesetSelection: "haflaga",
  });
  assert.equal(result.kind, "predicted");
  if (result.kind === "predicted") {
    assert.equal(result.cycles[0]?.source, "beinonit");
    assert.equal(result.cycles[0]?.fallbackFrom, "haflaga");
    assert.equal(result.cycles[0]?.start, "2026-03-02");
  }
});

test("an assumed Haflaga average of 30 falls back to Beinonit", () => {
  const items = periodsFrom("2026-01-01", [30, 30]);
  const pregnancies = [
    {
      start: addDays(items[1]!.start, 1),
      end: addDays(items[1]!.start, 2),
    },
  ];
  const result = predict(items, {
    pregnancies,
    mikvahMode: true,
    vesetSelection: "haflaga",
  });
  assert.equal(result.kind, "predicted");
  if (result.kind === "predicted") {
    assert.equal(result.cycles[0]?.source, "beinonit");
    assert.equal(result.cycles[0]?.fallbackFrom, "haflaga");
    assert.equal(result.cycles[0]?.intervalBasis, "average");
  }
});

test("inputs are not mutated", () => {
  const items = periodsFrom("2026-01-01", [28, 30, 29]);
  const pregnancies: Pregnancy[] = [
    { start: d("2026-05-01"), end: d("2026-05-10") },
  ];
  const decision = vesetDecision(items, "haflaga", pregnancies);
  const before = structuredClone({ items, pregnancies, decision });
  predict(items, {
    pregnancies,
    mikvahMode: true,
    vesetSelection: "haflaga",
    decision,
    count: 6,
  });
  assert.deepEqual({ items, pregnancies, decision }, before);
});
