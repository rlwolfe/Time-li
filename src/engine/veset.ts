// Veset interval evaluation and predictions (spec section 11).

import {
  addDays,
  compareDates,
  daysBetween,
  tryParseCalendarDate,
  type CalendarDate,
} from "./calendarDate.ts";
import type { HebrewCalendar } from "./hebrewCalendar.ts";
import { halachicStart } from "./mikvah.ts";
import type { AppData, PeriodRecord } from "./types.ts";

export type VesetType = "beinonit" | "chodesh" | "haflaga";
export type VesetSelection = "trackAll" | VesetType;
export type Onah = "day" | "night";

export type VesetPeriod = Pick<PeriodRecord, "id" | "start" | "startedAtNight"> &
  Pick<Partial<PeriodRecord>, "includeGapBefore">;

export interface Pregnancy {
  start: CalendarDate;
  end: CalendarDate | null;
}

export interface NormalizedPregnancies {
  pregnancies: Pregnancy[];
  repaired: boolean;
}

interface IndexedPregnancy {
  pregnancy: Pregnancy;
  index: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Removes invalid or overlapping stored pregnancies without mutating the input. */
export function normalizePregnancies(value: unknown): NormalizedPregnancies {
  if (!Array.isArray(value)) return { pregnancies: [], repaired: true };

  let repaired = false;
  let valid: IndexedPregnancy[] = [];
  value.forEach((valueAtIndex: unknown, index: number) => {
    if (!isRecord(valueAtIndex)) {
      repaired = true;
      return;
    }
    const start = tryParseCalendarDate(valueAtIndex.start);
    const end =
      valueAtIndex.end === null ? null : tryParseCalendarDate(valueAtIndex.end);
    if (
      start === null ||
      (valueAtIndex.end !== null && end === null) ||
      (end !== null && compareDates(start, end) > 0)
    ) {
      repaired = true;
      return;
    }
    valid.push({ pregnancy: { start, end }, index });
  });

  const ongoing = valid.filter(({ pregnancy }) => pregnancy.end === null);
  if (ongoing.length > 1) {
    let latest = ongoing[0];
    for (const candidate of ongoing.slice(1)) {
      if (
        latest !== undefined &&
        compareDates(candidate.pregnancy.start, latest.pregnancy.start) > 0
      ) {
        latest = candidate;
      }
    }
    const latestIndex = latest?.index;
    valid = valid.filter(
      ({ pregnancy, index }) => pregnancy.end !== null || index === latestIndex,
    );
    repaired = true;
  }

  valid.sort(
    (left, right) =>
      compareDates(left.pregnancy.start, right.pregnancy.start) ||
      left.index - right.index,
  );
  const kept: IndexedPregnancy[] = [];
  for (const candidate of valid) {
    const overlapsEarlier = kept.some(
      ({ pregnancy }) =>
        pregnancy.end === null ||
        compareDates(candidate.pregnancy.start, pregnancy.end) <= 0,
    );
    if (overlapsEarlier) {
      repaired = true;
    } else {
      kept.push(candidate);
    }
  }

  return {
    pregnancies: kept.map(({ pregnancy }) => pregnancy),
    repaired,
  };
}

export type CycleIntervalStatus = "eligible" | "tooLong" | "includedByUser" | "crossesPregnancy";

export interface CycleInterval {
  fromPeriodId: string;
  toPeriodId: string;
  start: CalendarDate;
  end: CalendarDate;
  lengthDays: number;
  status: CycleIntervalStatus;
}

export interface VesetCandidate {
  type: VesetType;
  /** Normalized Gregorian scheduled date calculated from the latest period. */
  date: CalendarDate;
  onah: Onah;
  /** Shared calendar/reminder/text date from vesetMarkerDate. */
  markerDate: CalendarDate;
  suggested: boolean;
}

export type VesetUndeterminedReason =
  | "notEnoughIntervals"
  | "noneSupported"
  | "severalSupported"
  | "overlap";

export type VesetDecision =
  | {
      kind: "established";
      selection: VesetType;
      intervalsExamined: number;
      candidates: VesetCandidate[];
    }
  | {
      kind: "undetermined";
      selection: "trackAll";
      reason: VesetUndeterminedReason;
      intervalsExamined: number;
      candidates: VesetCandidate[];
    };

type NormalizedPeriod = {
  period: VesetPeriod;
  start: CalendarDate;
};

function normalizedPeriods(periods: readonly VesetPeriod[]): NormalizedPeriod[] {
  const result = periods
    .map((period) => ({
      period,
      start: halachicStart(period.start, period.startedAtNight),
    }))
    .sort((a, b) => compareDates(a.start, b.start));

  for (let index = 1; index < result.length; index += 1) {
    const previous = result[index - 1];
    const current = result[index];
    if (previous === undefined || current === undefined) continue;
    if (daysBetween(previous.start, current.start) <= 0) {
      throw new RangeError("Period halachic starts must be strictly increasing.");
    }
  }
  return result;
}

function intervalCrossesPregnancy(
  start: CalendarDate,
  end: CalendarDate,
  pregnancies: readonly Pregnancy[],
): boolean {
  return pregnancies.some((pregnancy) => {
    return (
      compareDates(pregnancy.start, end) <= 0 &&
      (pregnancy.end === null || compareDates(start, pregnancy.end) <= 0)
    );
  });
}

function validatePregnancies(pregnancies: readonly Pregnancy[]): void {
  const sorted = [...pregnancies].sort((a, b) => compareDates(a.start, b.start));
  let ongoingCount = 0;
  for (let index = 0; index < sorted.length; index += 1) {
    const pregnancy = sorted[index];
    const previous = sorted[index - 1];
    if (pregnancy === undefined) continue;
    if (pregnancy.end !== null && compareDates(pregnancy.end, pregnancy.start) < 0) {
      throw new RangeError("Pregnancy end cannot precede its start.");
    }
    if (pregnancy.end === null) ongoingCount += 1;
    if (
      previous !== undefined &&
      (previous.end === null || compareDates(pregnancy.start, previous.end) <= 0)
    ) {
      throw new RangeError("Pregnancies cannot overlap.");
    }
  }
  if (ongoingCount > 1) {
    throw new RangeError("Only one pregnancy may be ongoing.");
  }
}

/** Classifies each adjacent period pair using normalized start dates (spec 11.5). */
export function classifyCycleIntervals(
  periods: readonly VesetPeriod[],
  pregnancies: readonly Pregnancy[],
): CycleInterval[] {
  validatePregnancies(pregnancies);
  const normalized = normalizedPeriods(periods);
  const intervals: CycleInterval[] = [];

  for (let index = 1; index < normalized.length; index += 1) {
    const previous = normalized[index - 1];
    const current = normalized[index];
    if (previous === undefined || current === undefined) continue;

    const lengthDays = daysBetween(previous.start, current.start);
    const crossesPregnancy = intervalCrossesPregnancy(
      previous.start,
      current.start,
      pregnancies,
    );
    let status: CycleIntervalStatus;
    if (crossesPregnancy) {
      status = "crossesPregnancy";
    } else if (lengthDays > 60) {
      status = current.period.includeGapBefore === true ? "includedByUser" : "tooLong";
    } else {
      status = "eligible";
    }

    intervals.push({
      fromPeriodId: previous.period.id,
      toPeriodId: current.period.id,
      start: previous.start,
      end: current.start,
      lengthDays,
      status,
    });
  }
  return intervals;
}

/** Date on which calendar markers, reminder dates, and scheduled-date text are shown. */
export function vesetMarkerDate(candidate: Pick<VesetCandidate, "date" | "onah">): CalendarDate {
  return candidate.onah === "night" ? addDays(candidate.date, -1) : candidate.date;
}

function canUseForHaflaga(interval: CycleInterval | undefined): interval is CycleInterval {
  return interval !== undefined && (interval.status === "eligible" || interval.status === "includedByUser");
}

function candidateFor(
  type: VesetType,
  latest: NormalizedPeriod | undefined,
  latestInterval: CycleInterval | undefined,
  calendar: HebrewCalendar,
  suggested: boolean,
): VesetCandidate | undefined {
  if (latest === undefined) return undefined;
  let date: CalendarDate;
  if (type === "beinonit") {
    date = addDays(latest.start, 30);
  } else if (type === "chodesh") {
    date = calendar.nextMonthDate(latest.start);
  } else {
    if (!canUseForHaflaga(latestInterval) || latestInterval.lengthDays === 30) return undefined;
    date = addDays(latest.start, latestInterval.lengthDays);
  }
  const onah: Onah = latest.period.startedAtNight ? "night" : "day";
  const candidate = { type, date, onah, markerDate: date, suggested };
  return { ...candidate, markerDate: vesetMarkerDate(candidate) };
}

function candidateForInterval(
  type: VesetType,
  interval: CycleInterval,
  calendar: HebrewCalendar,
): CalendarDate {
  if (type === "beinonit") return addDays(interval.start, 30);
  if (type === "chodesh") return calendar.nextMonthDate(interval.start);
  return addDays(interval.start, interval.lengthDays);
}

function supportedTypes(window: readonly CycleInterval[], calendar: HebrewCalendar): VesetType[] {
  const first = window[0];
  if (first === undefined) return [];
  const supported: VesetType[] = [];
  if (window.every((interval) => interval.lengthDays === 30)) supported.push("beinonit");
  if (
    first.lengthDays !== 30 &&
    window.every((interval) => interval.lengthDays === first.lengthDays)
  ) {
    supported.push("haflaga");
  }
  if (window.every((interval) => calendar.nextMonthDate(interval.start) === interval.end)) {
    supported.push("chodesh");
  }
  return supported;
}

/** Checks same-date predictions within the supported types and the examined intervals. */
function predictionsOverlap(
  types: readonly VesetType[],
  window: readonly CycleInterval[],
  calendar: HebrewCalendar,
): boolean {
  for (const interval of window) {
    const dates = new Set(types.map((type) => candidateForInterval(type, interval, calendar)));
    if (dates.size < types.length) return true;
  }
  return false;
}

function latestEligibleRun(intervals: readonly CycleInterval[]): CycleInterval[] {
  let first = intervals.length;
  while (first > 0) {
    const interval = intervals[first - 1];
    if (!canUseForHaflaga(interval)) break;
    first -= 1;
  }
  return intervals.slice(first);
}

function candidateList(
  types: readonly VesetType[],
  latest: NormalizedPeriod | undefined,
  latestInterval: CycleInterval | undefined,
  calendar: HebrewCalendar,
  suggested: boolean,
): VesetCandidate[] {
  return types.flatMap((type) => {
    const candidate = candidateFor(type, latest, latestInterval, calendar, suggested);
    return candidate === undefined ? [] : [candidate];
  });
}

/**
 * Evaluates Track all without mutating or persisting selection. Manually selected types bypass
 * automatic evaluation; Track all examines 3 through 6 consecutive eligible intervals (spec 11).
 */
export function evaluateVeset(
  periods: readonly VesetPeriod[],
  selection: VesetSelection,
  pregnancies: readonly Pregnancy[],
  calendar: HebrewCalendar,
): VesetDecision {
  const normalized = normalizedPeriods(periods);
  const intervals = classifyCycleIntervals(periods, pregnancies);
  const latest = normalized[normalized.length - 1];
  const latestInterval = intervals[intervals.length - 1];

  if (selection !== "trackAll") {
    return {
      kind: "established",
      selection,
      intervalsExamined: 0,
      candidates: candidateList([selection], latest, latestInterval, calendar, false),
    };
  }

  const candidates = candidateList(
    ["beinonit", "chodesh", "haflaga"],
    latest,
    latestInterval,
    calendar,
    true,
  );
  const run = latestEligibleRun(intervals);
  if (run.length < 3) {
    return {
      kind: "undetermined",
      selection: "trackAll",
      reason: "notEnoughIntervals",
      intervalsExamined: run.length,
      candidates,
    };
  }

  const maximumWindow = Math.min(run.length, 6);
  let finalReason: VesetUndeterminedReason = "severalSupported";
  for (let count = 3; count <= maximumWindow; count += 1) {
    const window = run.slice(-count);
    const supported = supportedTypes(window, calendar);
    if (supported.length === 0) {
      return {
        kind: "undetermined",
        selection: "trackAll",
        reason: "noneSupported",
        intervalsExamined: count,
        candidates,
      };
    }

    const overlap = predictionsOverlap(supported, window, calendar);
    if (supported.length === 1 && !overlap) {
      const type = supported[0];
      if (type === undefined) continue;
      return {
        kind: "established",
        selection: type,
        intervalsExamined: count,
        candidates: candidateList([type], latest, latestInterval, calendar, false),
      };
    }
    finalReason = overlap ? "overlap" : "severalSupported";
  }

  return {
    kind: "undetermined",
    selection: "trackAll",
    reason: finalReason,
    intervalsExamined: maximumWindow,
    candidates,
  };
}

/** Builds Veset inputs from stored data; evaluation is disabled outside Mikva mode. */
export function evaluateAppVeset(
  data: AppData,
  calendar: HebrewCalendar,
): VesetDecision | null {
  if (!data.settings.mikvahMode) return null;
  return evaluateVeset(
    data.periods,
    data.settings.vesetSelection,
    data.pregnancies,
    calendar,
  );
}

/** Persists only an established automatic selection while Mikva mode and Track all are active. */
export function applyEstablishedVesetDecision(
  data: AppData,
  decision: VesetDecision | null,
): AppData {
  if (
    !data.settings.mikvahMode ||
    decision === null ||
    decision.kind !== "established" ||
    data.settings.vesetSelection !== "trackAll"
  ) {
    return data;
  }
  return {
    ...data,
    settings: { ...data.settings, vesetSelection: decision.selection },
  };
}
