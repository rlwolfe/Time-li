// The only @hebcal/core adapter used by the pure engine (spec 11.3).

import { HDate, months } from "@hebcal/core";
import { dayNumber, fromDayNumber, type CalendarDate } from "./calendarDate.ts";

const RATA_DIE_AT_UNIX_EPOCH = 719_163;

const hebrewMonths = {
  Nisan: months.NISAN,
  Iyar: months.IYYAR,
  Sivan: months.SIVAN,
  Tamuz: months.TAMUZ,
  Av: months.AV,
  Elul: months.ELUL,
  Tishrei: months.TISHREI,
  Cheshvan: months.CHESHVAN,
  Kislev: months.KISLEV,
  Tevet: months.TEVET,
  "Sh'vat": months.SHVAT,
  Adar: months.ADAR_I,
  "Adar I": months.ADAR_I,
  "Adar II": months.ADAR_II,
} as const;

export type HebrewMonthName = keyof typeof hebrewMonths;

export interface HebrewCalendarDate {
  year: number;
  month: number;
  monthName: string;
  day: number;
}

/** Calendar operations needed by Veset calculations; callers may supply a test calendar. */
export interface HebrewCalendar {
  dateFromGregorian(date: CalendarDate): HebrewCalendarDate;
  nextMonthDate(date: CalendarDate): CalendarDate;
}

function toHDate(date: CalendarDate): HDate {
  return new HDate(dayNumber(date) + RATA_DIE_AT_UNIX_EPOCH);
}

function fromHDate(date: HDate): CalendarDate {
  return fromDayNumber(date.abs() - RATA_DIE_AT_UNIX_EPOCH);
}

/** Converts Hebrew date fields to a Gregorian CalendarDate without local Date conversions. */
export function calendarDateFromHebrew(
  year: number,
  monthName: HebrewMonthName,
  day: number,
): CalendarDate {
  const month = hebrewMonths[monthName];
  if (
    !Number.isInteger(year) ||
    year < 1 ||
    !Number.isInteger(day) ||
    day < 1
  ) {
    throw new RangeError(`Invalid Hebrew date: ${year} ${monthName} ${day}`);
  }
  const leapYear = HDate.isLeapYear(year);
  if (
    (monthName === "Adar" && leapYear) ||
    ((monthName === "Adar I" || monthName === "Adar II") && !leapYear) ||
    day > HDate.daysInMonth(month, year)
  ) {
    throw new RangeError(`Invalid Hebrew date: ${year} ${monthName} ${day}`);
  }
  return fromHDate(new HDate(day, month, year));
}

function nextMonth(year: number, month: number): { year: number; month: number } {
  if (month === months.ELUL) return { year: year + 1, month: months.TISHREI };
  if (month === months.SHVAT) return { year, month: months.ADAR_I };
  if (month === months.ADAR_I) {
    return HDate.isLeapYear(year)
      ? { year, month: months.ADAR_II }
      : { year, month: months.NISAN };
  }
  if (month === months.ADAR_II) return { year, month: months.NISAN };
  return { year, month: month + 1 };
}

/** Creates the real Hebrew-calendar adapter without using local Date or timezone conversions. */
export function createHebrewCalendar(): HebrewCalendar {
  return {
    dateFromGregorian(date) {
      const hebrewDate = toHDate(date);
      return {
        year: hebrewDate.getFullYear(),
        month: hebrewDate.getMonth(),
        monthName: hebrewDate.getMonthName(),
        day: hebrewDate.getDate(),
      };
    },
    nextMonthDate(date) {
      const hebrewDate = toHDate(date);
      const target = nextMonth(hebrewDate.getFullYear(), hebrewDate.getMonth());
      const targetDay = Math.min(
        hebrewDate.getDate(),
        HDate.daysInMonth(target.month, target.year),
      );
      return fromHDate(new HDate(targetDay, target.month, target.year));
    },
  };
}
