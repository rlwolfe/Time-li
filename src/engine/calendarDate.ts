// Calendar dates without time or timezone (spec section 3, 20.3, architecture "Dates").
// A CalendarDate is a "YYYY-MM-DD" string. Arithmetic goes through UTC day numbers, so
// daylight saving time and the phone's timezone can never shift a date.

export type CalendarDate = string & { readonly __brand: "CalendarDate" };

export interface DateParts {
  year: number;
  month: number; // 1 to 12
  day: number; // 1 to 31
}

const MS_PER_DAY = 86_400_000;
const FORMAT = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function pad(n: number, width: number): string {
  return String(n).padStart(width, "0");
}

/** Builds a date from parts. Throws RangeError if the date does not exist. Years 1000 to 9999. */
export function calendarDate(year: number, month: number, day: number): CalendarDate {
  const valid =
    Number.isInteger(year) &&
    Number.isInteger(month) &&
    Number.isInteger(day) &&
    year >= 1000 &&
    year <= 9999 &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth(year, month);
  if (!valid) throw new RangeError(`Invalid calendar date: ${year}-${month}-${day}`);
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}` as CalendarDate;
}

/** Returns the date, or null if the text is not a real "YYYY-MM-DD" date. */
export function tryParseCalendarDate(text: unknown): CalendarDate | null {
  if (typeof text !== "string") return null;
  const match = FORMAT.exec(text);
  if (!match) return null;
  try {
    return calendarDate(Number(match[1]), Number(match[2]), Number(match[3]));
  } catch {
    return null;
  }
}

/** Like tryParseCalendarDate, but throws on bad input. */
export function parseCalendarDate(text: string): CalendarDate {
  const parsed = tryParseCalendarDate(text);
  if (parsed === null) throw new RangeError(`Invalid calendar date: ${text}`);
  return parsed;
}

export function toParts(date: CalendarDate): DateParts {
  return {
    year: Number(date.slice(0, 4)),
    month: Number(date.slice(5, 7)),
    day: Number(date.slice(8, 10)),
  };
}

/** Whole days since 1970-01-01 (negative before). */
export function dayNumber(date: CalendarDate): number {
  const { year, month, day } = toParts(date);
  return Date.UTC(year, month - 1, day) / MS_PER_DAY;
}

export function fromDayNumber(n: number): CalendarDate {
  const d = new Date(n * MS_PER_DAY);
  return calendarDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
  return fromDayNumber(dayNumber(date) + days);
}

/** Number of days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: CalendarDate, to: CalendarDate): number {
  return dayNumber(to) - dayNumber(from);
}

/** Negative, zero or positive, for sorting. */
export function compareDates(a: CalendarDate, b: CalendarDate): number {
  return a < b ? -1 : a > b ? 1 : 0; // zero-padded ISO strings sort correctly
}

/**
 * Adds whole years. A 29 February that does not exist in the target year becomes 28 February.
 */
export function addYears(date: CalendarDate, years: number): CalendarDate {
  const { year, month, day } = toParts(date);
  const targetYear = year + years;
  return calendarDate(targetYear, month, Math.min(day, daysInMonth(targetYear, month)));
}

/**
 * Adds whole calendar months. When the target month is shorter, the last day of that month is
 * used (spec 19: 31 January + 1 month = 28 February in a non-leap year).
 */
export function addMonthsClamped(date: CalendarDate, months: number): CalendarDate {
  const { year, month, day } = toParts(date);
  const total = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(total / 12);
  const targetMonth = total - targetYear * 12 + 1;
  return calendarDate(targetYear, targetMonth, Math.min(day, daysInMonth(targetYear, targetMonth)));
}

/** 0 = Sunday ... 6 = Saturday. The calendar week starts on Sunday (spec section 3). */
export function dayOfWeek(date: CalendarDate): number {
  return (((dayNumber(date) + 4) % 7) + 7) % 7; // 1970-01-01 was a Thursday
}

/** Converts a moment into the local calendar date of the device. The only place a Date is read. */
export function localDateFrom(now: Date): CalendarDate {
  return calendarDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}
