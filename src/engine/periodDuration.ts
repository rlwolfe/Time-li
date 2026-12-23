import { addDays, compareDates, daysBetween, type CalendarDate } from "./calendarDate.ts";
import {
  assumedEnd,
  minimumDaysForSetting,
  type MinimumDaysSetting,
} from "./mikvah.ts";
import type { AppData, PeriodRecord } from "./types.ts";
import { MAX_PERIOD_DAYS } from "./validation.ts";

const DEFAULT_PERIOD_LENGTH = 5;
const PERIODS_FOR_AVERAGE = 3;

type DurationRecord = Pick<PeriodRecord, "start" | "end" | "endConfirmed">;

/** Counts both endpoints and enforces the period duration limit from spec 9.4. */
export function periodLengthDays(start: CalendarDate, end: CalendarDate): number {
  const length = daysBetween(start, end) + 1;
  if (!Number.isInteger(length) || length < 1 || length > MAX_PERIOD_DAYS) {
    throw new RangeError("A confirmed period length must be from 1 to 14 days.");
  }
  return length;
}

/**
 * Assumed duration without Mikva mode (spec 9.2). Uses up to the three most recent confirmed
 * durations and rounds exact halves down.
 */
export function assumedPeriodLength(periods: readonly DurationRecord[]): number {
  const confirmed = periods
    .filter((period) => period.endConfirmed)
    .slice()
    .sort((a, b) => compareDates(b.start, a.start))
    .slice(0, PERIODS_FOR_AVERAGE);

  if (confirmed.length === 0) return DEFAULT_PERIOD_LENGTH;

  const total = confirmed.reduce(
    (sum, period) => sum + periodLengthDays(period.start, period.end),
    0,
  );
  const count = confirmed.length;
  return Math.floor((2 * total + count - 1) / (2 * count));
}

export function minimumDaysForSettings(settings: AppData["settings"]): number {
  const setting: MinimumDaysSetting =
    settings.tradition === "custom"
      ? {
          tradition: "custom",
          minimumDays: settings.customMinimumDays,
        }
      : { tradition: settings.tradition };
  return minimumDaysForSetting(setting);
}

/** Assumed end date for a new period, using only the settings relevant to its duration. */
export function assumedPeriodEnd(
  data: Pick<AppData, "periods" | "settings">,
  start: CalendarDate,
  startedAtNight: boolean,
): CalendarDate {
  if (!data.settings.mikvahMode) {
    return addDays(start, assumedPeriodLength(data.periods) - 1);
  }
  return assumedEnd(start, startedAtNight, minimumDaysForSettings(data.settings));
}
