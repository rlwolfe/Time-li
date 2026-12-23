import {
  addDays,
  calendarDate,
  dayOfWeek,
  daysInMonth,
  toParts,
  type CalendarDate,
} from "../engine/calendarDate.ts";

export interface CalendarCell {
  date: CalendarDate;
  inMonth: boolean;
}

/** Builds complete Sunday-first weeks for the month containing `monthDate`. */
export function buildCalendarGrid(monthDate: CalendarDate): CalendarCell[] {
  const { year, month } = toParts(monthDate);
  const first = calendarDate(year, month, 1);
  const leadingDays = dayOfWeek(first);
  const visibleDays = leadingDays + daysInMonth(year, month);
  const cellCount = Math.ceil(visibleDays / 7) * 7;
  const gridStart = addDays(first, -leadingDays);

  return Array.from({ length: cellCount }, (_, index) => {
    const date = addDays(gridStart, index);
    return {
      date,
      inMonth: date.slice(0, 7) === first.slice(0, 7),
    };
  });
}
