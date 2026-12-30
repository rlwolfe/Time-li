import {
  addDays,
  compareDates,
  daysBetween,
  type CalendarDate,
} from "./calendarDate.ts";
import { createHebrewCalendar } from "./hebrewCalendar.ts";
import {
  halachicStart,
  minimumDaysForSetting,
  type MinimumDaysSetting,
} from "./mikvah.ts";
import { assumedPeriodLength } from "./periodDuration.ts";
import type { PeriodRecord, Settings } from "./types.ts";
import {
  classifyCycleIntervals,
  evaluateVeset,
  normalizePregnancies,
  type CycleInterval,
  type Pregnancy,
  type VesetCandidate,
  type VesetDecision,
  type VesetType,
} from "./veset.ts";

export function effectiveFuturePeriodCount(
  settings: Settings,
  vesetDecision?: VesetDecision,
): 1 | 6 {
  const locked =
    settings.mikvahMode &&
    settings.vesetSelection === "trackAll" &&
    vesetDecision?.kind !== "established";
  return locked || !settings.showMultipleFuturePeriods ? 1 : 6;
}

type PredictionSettings = Pick<Settings, "mikvahMode" | "vesetSelection"> &
  (
    | { tradition: "ashkenazi" | "sephardi" }
    | { tradition: "custom"; customMinimumDays: number }
  );

export interface PredictCyclesInput {
  periods: readonly PeriodRecord[];
  pregnancies: readonly Pregnancy[];
  settings: PredictionSettings;
  vesetDecision?: VesetDecision;
  count: 1 | 6;
  ovulationOffsetDays?: number;
  fertileDaysBefore?: number;
  fertileDaysAfter?: number;
}

export interface PredictedCycle {
  start: CalendarDate;
  lengthDays: number;
  source: "average" | VesetType;
  ovulation: CalendarDate | null;
  fertileWindow?: { start: CalendarDate; end: CalendarDate };
  fallbackFrom?: "haflaga";
  intervalBasis?: "average" | "default28" | "latest";
}

export type PredictionResult =
  | { kind: "none" }
  | { kind: "paused"; reason: "pregnancyOngoing" | "awaitingNewPeriod" }
  | { kind: "undetermined"; candidates: VesetCandidate[] }
  | { kind: "predicted"; cycles: PredictedCycle[] };

const DEFAULT_CYCLE_LENGTH = 28;
const DEFAULT_HAFLAGA_LENGTH = 28;

function roundedAverageHalfDown(values: readonly number[]): number {
  const total = values.reduce((sum, value) => sum + value, 0);
  return Math.floor((2 * total + values.length - 1) / (2 * values.length));
}

function usableIntervals(intervals: readonly CycleInterval[]): CycleInterval[] {
  return intervals.filter(
    (interval) =>
      interval.status === "eligible" || interval.status === "includedByUser",
  );
}

function validateOvulationInputs(input: PredictCyclesInput): {
  offset: number;
  before: number;
  after: number;
} {
  const offset = input.ovulationOffsetDays ?? 14;
  const before = input.fertileDaysBefore ?? 5;
  const after = input.fertileDaysAfter ?? 2;
  if (!Number.isInteger(offset) || offset < 1) {
    throw new RangeError("Ovulation offset must be a whole number of at least 1.");
  }
  if (!Number.isInteger(before) || before < 1 || before > 10) {
    throw new RangeError("Fertile days before ovulation must be a whole number from 1 to 10.");
  }
  if (!Number.isInteger(after) || after < 0 || after > 5) {
    throw new RangeError("Fertile days after ovulation must be a whole number from 0 to 5.");
  }
  return { offset, before, after };
}

function latestPeriod(periods: readonly PeriodRecord[]): PeriodRecord | undefined {
  return periods
    .slice()
    .sort((left, right) => compareDates(right.start, left.start))[0];
}

function candidateDate(
  candidates: readonly VesetCandidate[],
  type: VesetType,
): CalendarDate | undefined {
  return candidates.find((candidate) => candidate.type === type)?.date;
}

function normalizedStart(period: PeriodRecord): CalendarDate {
  return halachicStart(period.start, period.startedAtNight);
}

function beinonitCandidate(
  periods: readonly PeriodRecord[],
  pregnancies: readonly Pregnancy[],
): CalendarDate {
  const decision = evaluateVeset(
    periods,
    "beinonit",
    pregnancies,
    createHebrewCalendar(),
  );
  const date = candidateDate(decision.candidates, "beinonit");
  if (date === undefined) {
    throw new RangeError("The latest period is required for a Beinonit prediction.");
  }
  return date;
}

export function predictCycles(input: PredictCyclesInput): PredictionResult {
  if (input.count !== 1 && input.count !== 6) {
    throw new RangeError("Prediction count must be 1 or 6.");
  }
  const ovulation = validateOvulationInputs(input);
  const normalizedPregnancies = normalizePregnancies(input.pregnancies).pregnancies;
  if (input.periods.length === 0) return { kind: "none" };

  const latest = latestPeriod(input.periods);
  if (latest === undefined) return { kind: "none" };

  const ongoingPregnancy = normalizedPregnancies.find(
    (pregnancy) => pregnancy.end === null,
  );
  if (ongoingPregnancy !== undefined) {
    return { kind: "paused", reason: "pregnancyOngoing" };
  }

  const latestPregnancy = normalizedPregnancies[normalizedPregnancies.length - 1];
  if (
    latestPregnancy !== undefined &&
    latestPregnancy.end !== null &&
    compareDates(latest.start, latestPregnancy.end) <= 0 &&
    daysBetween(latest.start, latestPregnancy.end) > 60
  ) {
    return { kind: "paused", reason: "awaitingNewPeriod" };
  }

  const intervals = classifyCycleIntervals(input.periods, normalizedPregnancies);
  let lengthDays: number;
  let firstStart: CalendarDate;
  let source: PredictedCycle["source"];
  let fallbackFrom: PredictedCycle["fallbackFrom"];
  let intervalBasis: PredictedCycle["intervalBasis"];
  let nextStart: (previous: CalendarDate) => CalendarDate;

  if (!input.settings.mikvahMode) {
    const recentUsable = usableIntervals(intervals).slice(-3);
    const intervalDays =
      recentUsable.length > 0
        ? roundedAverageHalfDown(recentUsable.map((interval) => interval.lengthDays))
        : DEFAULT_CYCLE_LENGTH;
    lengthDays = assumedPeriodLength(input.periods);
    firstStart = addDays(normalizedStart(latest), intervalDays);
    source = "average";
    nextStart = (previous) => addDays(previous, intervalDays);
  } else {
    const decision = input.vesetDecision;
    if (decision === undefined) {
      throw new RangeError("A Veset decision is required when Mikva mode is on.");
    }
    if (decision.kind === "undetermined") {
      return { kind: "undetermined", candidates: decision.candidates.slice() };
    }

    const selection = decision.selection;
    const latestInterval = intervals[intervals.length - 1];
    const latestUsable =
      latestInterval !== undefined &&
      (latestInterval.status === "eligible" ||
        latestInterval.status === "includedByUser");
    const calendar = createHebrewCalendar();

    if (selection === "haflaga") {
      if (latestUsable && latestInterval.lengthDays === 30) {
        firstStart = beinonitCandidate(input.periods, normalizedPregnancies);
        source = "beinonit";
        fallbackFrom = "haflaga";
        nextStart = (previous) => addDays(previous, 30);
      } else if (latestUsable) {
        const haflaga = candidateDate(decision.candidates, "haflaga");
        if (haflaga === undefined) {
          throw new RangeError("The established Haflaga decision has no usable candidate.");
        }
        firstStart = haflaga;
        source = "haflaga";
        intervalBasis = "latest";
        nextStart = (previous) => addDays(previous, latestInterval.lengthDays);
      } else {
        const earlierUsable = usableIntervals(intervals.slice(0, -1)).slice(-3);
        const assumedInterval =
          earlierUsable.length > 0
            ? roundedAverageHalfDown(
                earlierUsable.map((interval) => interval.lengthDays),
              )
            : DEFAULT_HAFLAGA_LENGTH;
        intervalBasis = earlierUsable.length > 0 ? "average" : "default28";
        if (assumedInterval === 30) {
          firstStart = beinonitCandidate(input.periods, normalizedPregnancies);
          source = "beinonit";
          fallbackFrom = "haflaga";
          nextStart = (previous) => addDays(previous, 30);
        } else {
          firstStart = addDays(normalizedStart(latest), assumedInterval);
          source = "haflaga";
          nextStart = (previous) => addDays(previous, assumedInterval);
        }
      }
    } else {
      const selectedCandidate = candidateDate(decision.candidates, selection);
      if (selectedCandidate === undefined) {
        throw new RangeError(`The established ${selection} decision has no candidate.`);
      }
      firstStart = selectedCandidate;
      source = selection;
      nextStart =
        selection === "beinonit"
          ? (previous) => addDays(previous, 30)
          : (previous) => calendar.nextMonthDate(previous);
    }
    lengthDays = minimumDaysForSetting(
      input.settings.tradition === "custom"
        ? {
            tradition: "custom",
            minimumDays: input.settings.customMinimumDays,
          }
        : ({ tradition: input.settings.tradition } satisfies MinimumDaysSetting),
    );
  }

  const previousStarts = [latest.start];
  const cycles: PredictedCycle[] = [];
  let start = firstStart;
  for (let index = 0; index < input.count; index += 1) {
    const previous = previousStarts[previousStarts.length - 1];
    if (previous === undefined) throw new Error("Missing preceding cycle start.");
    const ovulationDate = addDays(start, -ovulation.offset);
    const canPredictOvulation = compareDates(ovulationDate, previous) > 0;
    cycles.push({
      start,
      lengthDays,
      source,
      ovulation: canPredictOvulation ? ovulationDate : null,
      ...(canPredictOvulation
        ? {
            fertileWindow: {
              start: addDays(ovulationDate, -ovulation.before),
              end: addDays(ovulationDate, ovulation.after),
            },
          }
        : {}),
      ...(fallbackFrom === undefined ? {} : { fallbackFrom }),
      ...(intervalBasis === undefined ? {} : { intervalBasis }),
    });
    previousStarts.push(start);
    start = nextStart(start);
  }

  return { kind: "predicted", cycles };
}
