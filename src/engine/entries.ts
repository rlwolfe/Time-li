// New entries run the retention purge; edits do not (spec 6). All functions are pure: they return
// new data, never mutate.

import { compareDates, type CalendarDate } from "./calendarDate.ts";
import { assumedPeriodEnd, minimumDaysForSettings } from "./periodDuration.ts";
import { originalHefsekDate } from "./mikvah.ts";
import { purgeExpired } from "./retention.ts";
import type { AppData, BleedingEntry, DayNote, PeriodRecord } from "./types.ts";
import { validateNote, validatePeriod, type ValidationError } from "./validation.ts";

export type AddResult =
  | { ok: true; data: AppData }
  | { ok: false; errors: ValidationError[] };

export type DeletePeriodResult =
  | { ok: true; data: AppData }
  | { ok: false; error: "notFound" };

/** Clears a period's entered end, restoring its current assumed end (spec 9.2, 9.3). */
export function clearPeriodEnd(
  data: Pick<AppData, "periods" | "settings">,
  period: PeriodRecord,
): PeriodRecord {
  const otherPeriods = data.periods.filter((entry) => entry.id !== period.id);
  const end = assumedPeriodEnd(
    { periods: otherPeriods, settings: data.settings },
    period.start,
    period.startedAtNight,
  );
  const cleared: PeriodRecord = { ...period, end, endConfirmed: false };
  delete cleared.hefsekRestart;
  return cleared;
}

function byStart(a: PeriodRecord, b: PeriodRecord): number {
  return compareDates(a.start, b.start);
}

/** Adds a period, or replaces the one with the same id when editing. */
export function savePeriod(data: AppData, period: PeriodRecord, today: CalendarDate): AddResult {
  const isEdit = data.periods.some((existing) => existing.id === period.id);
  const others = data.periods.filter((p) => p.id !== period.id);
  const originalHefsek = originalHefsekDate(
    period,
    minimumDaysForSettings(data.settings),
  );
  const normalizedPeriod = { ...period };
  if (
    normalizedPeriod.hefsekRestart !== undefined &&
    compareDates(normalizedPeriod.hefsekRestart, originalHefsek) <= 0
  ) {
    delete normalizedPeriod.hefsekRestart;
  }
  const check = validatePeriod(normalizedPeriod, others, today);
  if (!check.ok) return check;
  const next: AppData = { ...data, periods: [...others, normalizedPeriod].sort(byStart) };
  return { ok: true, data: isEdit ? next : purgeExpired(next).data };
}

/** Deletes an existing period without purging unrelated history (spec 9.3). */
export function deletePeriod(data: AppData, id: string): DeletePeriodResult {
  if (!data.periods.some((period) => period.id === id)) {
    return { ok: false, error: "notFound" };
  }
  return {
    ok: true,
    data: { ...data, periods: data.periods.filter((period) => period.id !== id) },
  };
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
