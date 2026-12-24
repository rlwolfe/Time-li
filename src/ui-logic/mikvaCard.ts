import { compareDates, type CalendarDate } from "../engine/calendarDate.ts";
import { planMikvah } from "../engine/mikvah.ts";
import { minimumDaysForSettings } from "../engine/periodDuration.ts";
import type { AppData } from "../engine/types.ts";
import { periodForDisplay } from "./periodDisplay.ts";

export type MikvaCardState =
  | { kind: "date"; date: CalendarDate }
  | { kind: "cleanDay"; date: CalendarDate; day: number }
  | { kind: "tonight"; onCleanDay: boolean };

export function getMikvaCardState(
  data: AppData,
  today: CalendarDate,
): MikvaCardState | null {
  if (!data.settings.mikvahMode || data.periods.length === 0) return null;

  const latestPeriod = data.periods.reduce((latest, period) =>
    compareDates(period.start, latest.start) > 0 ? period : latest,
  );
  const displayPeriod = periodForDisplay(data, latestPeriod);
  const plan = planMikvah(displayPeriod, minimumDaysForSettings(data.settings));
  const cleanDay = displayPeriod.endConfirmed ? plan.cleanDays.indexOf(today) : -1;

  if (cleanDay === plan.cleanDays.length - 1) {
    return { kind: "tonight", onCleanDay: true };
  }
  if (cleanDay >= 0) {
    return { kind: "cleanDay", date: plan.mikvah, day: cleanDay + 1 };
  }
  if (today === plan.mikvah) return { kind: "tonight", onCleanDay: false };
  return { kind: "date", date: plan.mikvah };
}
