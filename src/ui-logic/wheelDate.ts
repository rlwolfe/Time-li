import {
  calendarDate,
  daysInMonth,
  toParts,
  type CalendarDate,
} from "../engine/calendarDate.ts";

export type WheelDatePart = "day" | "month" | "year";

export function wheelYears(today: CalendarDate): number[] {
  const { year } = toParts(today);
  return Array.from({ length: 7 }, (_, index) => year - 5 + index);
}

export function clampWheelDateToRange(
  date: CalendarDate,
  today: CalendarDate,
): CalendarDate {
  const { year, month, day } = toParts(date);
  const { year: currentYear } = toParts(today);
  const boundedYear = Math.max(currentYear - 5, Math.min(currentYear + 1, year));
  return calendarDate(
    boundedYear,
    month,
    Math.min(day, daysInMonth(boundedYear, month)),
  );
}

export function updateWheelDate(
  date: CalendarDate,
  part: WheelDatePart,
  value: number,
): CalendarDate {
  const current = toParts(date);
  const year = part === "year" ? value : current.year;
  const month = part === "month" ? value : current.month;
  const day = part === "day" ? value : current.day;
  return calendarDate(year, month, Math.min(day, daysInMonth(year, month)));
}
