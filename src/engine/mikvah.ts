// Mikvah calculation (spec 9.1, 9.2, 10). Pure functions of recorded dates: nothing here stores a
// status. Restarting the clean days records a new Hefsek day on the period (spec 10.2).

import { addDays, compareDates, type CalendarDate } from "./calendarDate.ts";
import type { PeriodRecord, Tradition } from "./types.ts";

/** Number of clean days after Hefsek (spec 10.2). */
export const CLEAN_DAYS = 7;

/** Minimum days before Hefsek: Ashkenazi custom 5, Sephardi 4 (spec 10.1). */
export function minimumDays(tradition: Tradition): number {
  return tradition === "ashkenazi" ? 5 : 4;
}

/** A period that began at night counts from the following day (spec 9.1). */
export function halachicStart(start: CalendarDate, startedAtNight: boolean): CalendarDate {
  return startedAtNight ? addDays(start, 1) : start;
}

/**
 * Date of the last minimum day, counting the first counted day as day 1 (spec 10.1).
 * Ashkenazi, start 7 Nov: 11 Nov. Same period begun at night: 12 Nov.
 */
export function minimumDayDate(
  start: CalendarDate,
  startedAtNight: boolean,
  tradition: Tradition,
): CalendarDate {
  return addDays(halachicStart(start, startedAtNight), minimumDays(tradition) - 1);
}

/**
 * End date assumed for a period whose end the user has not confirmed (spec 9.2, Mikvah mode):
 * the minimum day. For a night start this makes the period 6 days long, as the owner described.
 */
export function assumedEnd(start: CalendarDate, startedAtNight: boolean, tradition: Tradition): CalendarDate {
  return minimumDayDate(start, startedAtNight, tradition);
}

type PeriodDates = Pick<PeriodRecord, "start" | "end" | "startedAtNight"> & Pick<Partial<PeriodRecord>, "hefsekRestart">;

/**
 * Hefsek is assumed when the period is marked as ended (spec 10.2): the later of the end date and
 * the minimum day. A short period still waits for the minimum day; a longer one ends on its last
 * day. The minimum day is not an assertion that bleeding continued until then.
 */
export function hefsekDate(period: PeriodDates, tradition: Tradition): CalendarDate {
  const base = baseHefsekDate(period, tradition);
  const restart = period.hefsekRestart;
  return restart !== undefined && compareDates(restart, base) > 0 ? restart : base;
}

/** Hefsek from the period's own dates, ignoring any restart. */
function baseHefsekDate(period: PeriodDates, tradition: Tradition): CalendarDate {
  const minimum = minimumDayDate(period.start, period.startedAtNight, tradition);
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

/** Everything derived from one period's recorded dates. */
export function planMikvah(period: PeriodDates, tradition: Tradition): MikvahPlan {
  const hefsek = hefsekDate(period, tradition);
  return { hefsek, cleanDays: cleanDays(hefsek), mikvah: mikvahDate(hefsek) };
}

export type RestartError =
  | "notACleanDay" // the day is not one of the current clean days
  | "inFuture"; // Hefsek is something already done, so it cannot be on a later day

/**
 * "New Hefsek on this day" (spec 10.2). The tapped clean day becomes the new Hefsek day, so the
 * new clean days are the 7 days after it and the tapped day itself is no longer marked. Marks on
 * earlier days since the period ended disappear because clean days are derived, not stored.
 * Example: clean days 12 to 18 Nov, restart on 14 Nov: Hefsek 14 Nov, clean days 15 to 21 Nov,
 * Mikvah 21 Nov. Returns a copy of the period; the caller saves it.
 */
export function restartCleanDays<P extends PeriodDates>(
  period: P,
  day: CalendarDate,
  tradition: Tradition,
  today: CalendarDate,
): { ok: true; period: P } | { ok: false; error: RestartError } {
  if (!cleanDays(hefsekDate(period, tradition)).includes(day)) return { ok: false, error: "notACleanDay" };
  if (compareDates(day, today) > 0) return { ok: false, error: "inFuture" };
  return { ok: true, period: { ...period, hefsekRestart: day } };
}
