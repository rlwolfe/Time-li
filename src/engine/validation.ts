// Validation rules for new or edited entries (spec 9.4, 15, 17, 6).

import { compareDates, daysBetween, type CalendarDate } from "./calendarDate.ts";
import { isExpired, MAX_PERIODS } from "./retention.ts";
import { NOTE_MAX_LENGTH, type PeriodRecord } from "./types.ts";

export const MAX_PERIOD_DAYS = 14;

export type ValidationError =
  | "startInFuture" // a period cannot start after today
  | "endBeforeStart"
  | "tooLong" // longer than MAX_PERIOD_DAYS
  | "overlapsExisting"
  | "outsideRetention" // older than the 25 most recent periods: would be deleted immediately
  | "noteTooLong"
  | "noteEmpty";

export type ValidationResult = { ok: true } | { ok: false; errors: ValidationError[] };

function result(errors: ValidationError[]): ValidationResult {
  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}

type PeriodSpan = Pick<PeriodRecord, "id" | "start" | "end">;

/**
 * Checks a period against the agreed rules. `existing` may include the period itself when
 * editing: it is excluded by id here. Duration counts both the start and end day
 * (assumption, see open-questions): start 1 June to end 14 June is 14 days.
 * The end date may be in the future because an assumed end date is allowed.
 * A period older than the 25 most recent periods is rejected, because the retention rule would
 * delete it at once.
 */
export function validatePeriod(
  candidate: PeriodSpan,
  existing: readonly PeriodSpan[],
  today: CalendarDate,
): ValidationResult {
  const errors: ValidationError[] = [];
  const others = existing.filter((o) => o.id !== candidate.id);
  if (compareDates(candidate.start, today) > 0) errors.push("startInFuture");
  if (compareDates(candidate.end, candidate.start) < 0) {
    errors.push("endBeforeStart");
  } else if (daysBetween(candidate.start, candidate.end) + 1 > MAX_PERIOD_DAYS) {
    errors.push("tooLong");
  }
  const overlaps = others.some(
    (o) => compareDates(candidate.start, o.end) <= 0 && compareDates(o.start, candidate.end) <= 0,
  );
  if (overlaps) errors.push("overlapsExisting");
  const newer = others.filter((o) => compareDates(o.start, candidate.start) > 0).length;
  if (newer >= MAX_PERIODS) errors.push("outsideRetention");
  return result(errors);
}

/**
 * Checks a day note (spec 17): not empty, at most 1,000 characters, and not dated before the
 * oldest kept period once 25 periods are stored.
 */
export function validateNote(
  note: { date: CalendarDate; text: string },
  periods: readonly { start: CalendarDate }[],
): ValidationResult {
  const errors: ValidationError[] = [];
  if (note.text.trim().length === 0) errors.push("noteEmpty");
  if (note.text.length > NOTE_MAX_LENGTH) errors.push("noteTooLong");
  if (isExpired(note.date, periods)) errors.push("outsideRetention");
  return result(errors);
}
