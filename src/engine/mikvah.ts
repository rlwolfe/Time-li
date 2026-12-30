// Mikvah calculation (spec 9.1, 9.2, 10). Pure functions of recorded dates: nothing here stores a
// status. Restarting the clean days records a new Hefsek day on the period (spec 10.2).

import { addDays, compareDates, type CalendarDate } from "./calendarDate.ts";
import type { PeriodRecord } from "./types.ts";

/** Number of clean days after Hefsek (spec 10.2). */
export const CLEAN_DAYS = 7;

export type MinimumDaysSetting =
  | { tradition: "ashkenazi" }
  | { tradition: "sephardi" }
  | { tradition: "custom"; minimumDays: number };

/** Whether a custom minimum-day count is an allowed whole number (spec 10.1). */
export function isValidMinimumDays(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 7;
}

/** Map the selected tradition to its minimum days; Custom is limited to 1–7 (spec 10.1). */
export function minimumDaysForSetting(setting: MinimumDaysSetting): number {
  if (setting.tradition === "ashkenazi") return 5;
  if (setting.tradition === "sephardi") return 4;
  if (!isValidMinimumDays(setting.minimumDays)) {
    throw new RangeError("Custom minimum days must be a whole number from 1 to 7.");
  }
  return setting.minimumDays;
}

/** A period that began at night counts from the following day (spec 9.1). */
export function halachicStart(start: CalendarDate, startedAtNight: boolean): CalendarDate {
  return startedAtNight ? addDays(start, 1) : start;
}

/** Onah of a predicted period start: the majority of the newest three recorded
 *  periods, or the newest period's onah when fewer than three are recorded. */
export function predictedOnah(
  periods: readonly Pick<PeriodRecord, "start" | "startedAtNight">[],
): "day" | "night" | undefined {
  const newest = [...periods]
    .sort((left, right) => compareDates(right.start, left.start))
    .slice(0, 3);
  const latest = newest[0];
  if (latest === undefined) return undefined;
  if (newest.length < 3) return latest.startedAtNight ? "night" : "day";
  const nights = newest.filter((period) => period.startedAtNight).length;
  return nights >= 2 ? "night" : "day";
}

/**
 * Date of the last minimum day, counting the first counted day as day 1 (spec 10.1).
 * Ashkenazi, start 7 Nov: 11 Nov. Same period begun at night: 12 Nov.
 */
export function minimumDayDate(
  start: CalendarDate,
  startedAtNight: boolean,
  minimumDays: number,
): CalendarDate {
  return addDays(halachicStart(start, startedAtNight), minimumDays - 1);
}

/**
 * End date assumed for a period whose end the user has not confirmed (spec 9.2, Mikvah mode):
 * the minimum day. For a night start this makes the period 6 days long, as the owner described.
 */
export function assumedEnd(start: CalendarDate, startedAtNight: boolean, minimumDays: number): CalendarDate {
  return minimumDayDate(start, startedAtNight, minimumDays);
}

type PeriodDates = Pick<PeriodRecord, "start" | "end" | "startedAtNight"> &
  Pick<Partial<PeriodRecord>, "endConfirmed" | "hefsekRestart">;

/**
 * Hefsek is assumed when the period is marked as ended (spec 10.2): the later of the end date and
 * the minimum day. A short period still waits for the minimum day; a longer one ends on its last
 * day. The minimum day is not an assertion that bleeding continued until then.
 */
export function hefsekDate(period: PeriodDates, minimumDays: number): CalendarDate {
  const base = originalHefsekDate(period, minimumDays);
  const restart = period.endConfirmed === false ? undefined : period.hefsekRestart;
  return restart !== undefined && compareDates(restart, base) > 0 ? restart : base;
}

/** Hefsek from the period's own dates, ignoring any restart (spec 10.1). */
export function originalHefsekDate(period: PeriodDates, minimumDays: number): CalendarDate {
  const minimum = minimumDayDate(period.start, period.startedAtNight, minimumDays);
  return compareDates(period.end, minimum) >= 0 ? period.end : minimum;
}

/** The seven clean days: the 7 days after the Hefsek date (spec 10.2). */
export function cleanDays(hefsek: CalendarDate): CalendarDate[] {
  return Array.from({ length: CLEAN_DAYS }, (_, i) => addDays(hefsek, i + 1));
}

/** The 7th clean day is the Mikvah day; the Mikvah is that evening (spec 10.2). */
export function mikvahDate(hefsek: CalendarDate): CalendarDate {
  return addDays(hefsek, CLEAN_DAYS);
}

export interface MikvahPlan {
  hefsek: CalendarDate;
  cleanDays: CalendarDate[];
  mikvah: CalendarDate;
}

export interface PeriodMikvahTimeline extends MikvahPlan {
  mikvahActive: boolean;
}

/** Everything derived from one period's recorded dates. */
export function planMikvah(period: PeriodDates, minimumDays: number): MikvahPlan {
  const hefsek = hefsekDate(period, minimumDays);
  return { hefsek, cleanDays: cleanDays(hefsek), mikvah: mikvahDate(hefsek) };
}

/** Applies later-period interruption and confirmation to a period's derived Mikvah dates. */
export function planMikvahForHistory(
  period: PeriodRecord,
  periods: readonly PeriodRecord[],
  minimumDays: number,
): PeriodMikvahTimeline {
  const plan = planMikvah(period, minimumDays);
  const laterPeriods = periods.filter(
    (candidate) => compareDates(candidate.start, period.start) > 0,
  );
  return {
    ...plan,
    cleanDays: period.endConfirmed
      ? plan.cleanDays.filter((day) =>
        laterPeriods.every((later) => compareDates(later.start, day) > 0),
      )
      : [],
    mikvahActive: laterPeriods.every((later) => compareDates(later.start, plan.mikvah) > 0),
  };
}

export type HefsekChange = "hefsek" | "firstCleanDay";

export type RestartError =
  | "notACleanDay"
  | "inFuture" // The tapped date or Hefsek is after today (spec 10.2).
  | "beforeOriginalHefsek";

function isPeriodDay(period: PeriodDates, day: CalendarDate): boolean {
  return compareDates(day, period.start) >= 0 && compareDates(day, period.end) < 0;
}

function hefsekForChange(day: CalendarDate, change: HefsekChange): CalendarDate {
  return change === "hefsek" ? day : addDays(day, -1);
}

export interface HefsekChangeOptions {
  /** False for an older period: the tapped day may not be after its Mikva day. */
  isMostRecent?: boolean;
}

function afterMikvahOfOlderPeriod<P extends PeriodDates>(
  period: P,
  day: CalendarDate,
  minimumDays: number,
  options: HefsekChangeOptions,
): boolean {
  if (options.isMostRecent !== false) return false;
  return compareDates(day, planMikvah(period, minimumDays).mikvah) > 0;
}

/** Available choices for a tapped non-period date (spec 10.2). */
export function availableHefsekChanges<P extends PeriodDates>(
  period: P,
  day: CalendarDate,
  minimumDays: number,
  today: CalendarDate,
  options: HefsekChangeOptions = {},
): HefsekChange[] {
  if (period.endConfirmed === false || isPeriodDay(period, day) ||
    afterMikvahOfOlderPeriod(period, day, minimumDays, options)) return [];
  const original = originalHefsekDate(period, minimumDays);
  return (["hefsek", "firstCleanDay"] as const).filter((change) => {
    if (change === "firstCleanDay" && compareDates(day, today) > 0) return false;
    const hefsek = hefsekForChange(day, change);
    return compareDates(hefsek, original) >= 0 && compareDates(hefsek, today) <= 0;
  });
}

/**
 * Records a Hefsek chosen from a tapped non-period date. A "first clean day" choice is the day
 * after Hefsek; all clean days and the Mikva date are then derived from that single Hefsek.
 */
export function restartCleanDays<P extends PeriodDates>(
  period: P,
  day: CalendarDate,
  change: HefsekChange,
  minimumDays: number,
  today: CalendarDate,
  options: HefsekChangeOptions = {},
): { ok: true; period: P } | { ok: false; error: RestartError } {
  if (period.endConfirmed === false || isPeriodDay(period, day) ||
    afterMikvahOfOlderPeriod(period, day, minimumDays, options)) {
    return { ok: false, error: "notACleanDay" };
  }
  if (compareDates(day, today) > 0) return { ok: false, error: "inFuture" };
  const hefsek = hefsekForChange(day, change);
  const original = originalHefsekDate(period, minimumDays);
  if (compareDates(hefsek, original) < 0) {
    return { ok: false, error: "beforeOriginalHefsek" };
  }
  if (compareDates(hefsek, today) > 0) return { ok: false, error: "inFuture" };
  const updated = { ...period };
  if (compareDates(hefsek, original) === 0) {
    delete updated.hefsekRestart;
  } else {
    updated.hefsekRestart = hefsek;
  }
  return { ok: true, period: updated };
}
