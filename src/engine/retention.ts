// Data retention (spec section 6): the app keeps the 25 most recent periods and their connected
// data. There is no time limit, so a long gap (for example a pregnancy) does not shorten the history.
// Connected data: the daily flow stored in each kept period, notes and bleeding entries dated on
// or after the oldest kept period's start, and pregnancies that are ongoing or end on/after it.
// The purge runs only when a new entry is added (see entries.ts). Settings and reminder anchors
// are not tracking records and are never touched here.

import { compareDates, type CalendarDate } from "./calendarDate.ts";
import type { TrackingRecords } from "./types.ts";

export const MAX_PERIODS = 25;

type HasStart = { start: CalendarDate };

/**
 * Start date of the oldest period that is kept, or null while fewer than MAX_PERIODS periods exist
 * (nothing is deleted then). Records dated before the cutoff are expired.
 */
export function retentionCutoff(periods: readonly HasStart[]): CalendarDate | null {
  if (periods.length < MAX_PERIODS) return null;
  const newestFirst = periods.map((p) => p.start).sort((a, b) => compareDates(b, a));
  return newestFirst[MAX_PERIODS - 1] ?? null;
}

/** True when `date` is before the cutoff. A record dated exactly on the cutoff is kept. */
export function isExpired(date: CalendarDate, periods: readonly HasStart[]): boolean {
  const cutoff = retentionCutoff(periods);
  return cutoff !== null && compareDates(date, cutoff) < 0;
}

export interface PurgeResult<T extends TrackingRecords> {
  data: T;
  removed: {
    periods: number;
    notes: number;
    bleeding: number;
    pregnancies: number;
  };
}

/**
 * Keeps the MAX_PERIODS most recent periods (judged by start date), dated notes and bleeding, and
 * pregnancies that are ongoing or end on or after the oldest kept period's start.
 * Returns the same object when nothing is removed, and never mutates its input.
 */
export function purgeExpired<T extends TrackingRecords>(data: T): PurgeResult<T> {
  const keptIds = new Set(
    [...data.periods]
      .sort((a, b) => compareDates(b.start, a.start))
      .slice(0, MAX_PERIODS)
      .map((p) => p.id),
  );
  const periods = data.periods.filter((p) => keptIds.has(p.id));
  const cutoff = retentionCutoff(periods);
  const keep = (date: CalendarDate): boolean => cutoff === null || compareDates(date, cutoff) >= 0;
  const notes = data.notes.filter((n) => keep(n.date));
  const bleeding = data.bleeding.filter((b) => keep(b.date));
  const pregnancies = data.pregnancies.filter(
    (pregnancy) => pregnancy.end === null || keep(pregnancy.end),
  );
  const removed = {
    periods: data.periods.length - periods.length,
    notes: data.notes.length - notes.length,
    bleeding: data.bleeding.length - bleeding.length,
    pregnancies: data.pregnancies.length - pregnancies.length,
  };
  if (
    removed.periods + removed.notes + removed.bleeding + removed.pregnancies ===
    0
  ) {
    return { data, removed };
  }
  return { data: { ...data, periods, notes, bleeding, pregnancies }, removed };
}
