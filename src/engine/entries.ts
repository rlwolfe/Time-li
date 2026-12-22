// Adding entries. Every successful add also runs the retention purge (spec 6: the purge happens
// only when a new entry is added). All functions are pure: they return new data, never mutate.

import { compareDates, type CalendarDate } from "./calendarDate.ts";
import { purgeExpired } from "./retention.ts";
import type { AppData, BleedingEntry, DayNote, PeriodRecord } from "./types.ts";
import { validateNote, validatePeriod, type ValidationError } from "./validation.ts";

export type AddResult =
  | { ok: true; data: AppData }
  | { ok: false; errors: ValidationError[] };

function byStart(a: PeriodRecord, b: PeriodRecord): number {
  return compareDates(a.start, b.start);
}

/** Adds a period, or replaces the one with the same id when editing. */
export function savePeriod(data: AppData, period: PeriodRecord, today: CalendarDate): AddResult {
  const others = data.periods.filter((p) => p.id !== period.id);
  const check = validatePeriod(period, others, today);
  if (!check.ok) return check;
  const next: AppData = { ...data, periods: [...others, period].sort(byStart) };
  return { ok: true, data: purgeExpired(next).data };
}

/** Sets the note for a day. There is one note per day, so an existing note is replaced. */
export function saveNote(data: AppData, note: DayNote): AddResult {
  const check = validateNote(note, data.periods);
  if (!check.ok) return check;
  const others = data.notes.filter((n) => n.date !== note.date);
  const next: AppData = {
    ...data,
    notes: [...others, note].sort((a, b) => compareDates(a.date, b.date)),
  };
  return { ok: true, data: purgeExpired(next).data };
}

/** Adds a bleeding entry that is not a period (spec 15). The text may be empty. */
export function addBleeding(data: AppData, entry: BleedingEntry): AddResult {
  const check = validateNote({ date: entry.date, text: entry.text || "-" }, data.periods);
  if (!check.ok) return check;
  const others = data.bleeding.filter((b) => b.id !== entry.id);
  const next: AppData = {
    ...data,
    bleeding: [...others, entry].sort((a, b) => compareDates(a.date, b.date)),
  };
  return { ok: true, data: purgeExpired(next).data };
}
