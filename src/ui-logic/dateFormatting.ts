import { toParts, type CalendarDate } from "../engine/calendarDate.ts";

export function formatCalendarDate(date: CalendarDate, locale: string): string {
  const { year, month, day } = toParts(date);
  return new Intl.DateTimeFormat(locale, {
    calendar: "gregory",
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function formatCardDate(date: CalendarDate, locale: string): string {
  const { year, month, day } = toParts(date);
  return new Intl.DateTimeFormat(locale, {
    calendar: "gregory",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function formatCalendarMonth(
  monthDate: CalendarDate,
  locale: string,
): string {
  const { year, month } = toParts(monthDate);
  return new Intl.DateTimeFormat(locale, {
    calendar: "gregory",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

export function formatCalendarMonthName(
  monthNumber: number,
  locale: string,
): string {
  return new Intl.DateTimeFormat(locale, {
    calendar: "gregory",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2020, monthNumber - 1, 15)));
}
