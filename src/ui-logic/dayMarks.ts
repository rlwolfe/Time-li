import {
  compareDates,
  daysBetween,
  type CalendarDate,
} from "../engine/calendarDate.ts";
import { planMikvahForHistory } from "../engine/mikvah.ts";
import { minimumDaysForSettings } from "../engine/periodDuration.ts";
import type { AppData, PeriodRecord } from "../engine/types.ts";
import type { NextPeriodCardState } from "./nextPeriodCard.ts";
import { periodForDisplay } from "./periodDisplay.ts";
import {
  getVesetMarkers,
  shouldShowVesetMarker,
} from "./vesetMarkers.ts";
import type { Onah } from "../engine/veset.ts";

export interface PeriodDayMark {
  state: "recorded" | "assumed";
  periodId: string;
}

export interface MikvaDayMark {
  state: "predicted" | "recorded";
  periodId: string;
}

export interface DayMarks {
  period: PeriodDayMark | null;
  predictedPeriod: boolean;
  cleanDayNumber: number | null;
  cleanDayPeriodId: string | null;
  mikva: MikvaDayMark | null;
  vesetOnah: Onah | null;
}

function emptyMarks(): DayMarks {
  return {
    period: null,
    predictedPeriod: false,
    cleanDayNumber: null,
    cleanDayPeriodId: null,
    mikva: null,
    vesetOnah: null,
  };
}

function stateForPeriodDay(period: PeriodRecord, day: CalendarDate, today: CalendarDate): PeriodDayMark {
  return {
    state: period.endConfirmed || compareDates(day, today) <= 0 ? "recorded" : "assumed",
    periodId: period.id,
  };
}

/** Maps stored periods to marks for the requested visible dates; all dates are supplied by caller. */
export function mapDayMarks(
  data: AppData,
  dates: readonly CalendarDate[],
  today: CalendarDate,
  nextPeriod: NextPeriodCardState | null = null,
): Map<CalendarDate, DayMarks> {
  const marks = new Map(dates.map((date) => [date, emptyMarks()]));
  const displayPeriods = data.periods.map((period) => periodForDisplay(data, period));
  for (const period of displayPeriods) {
    for (const date of dates) {
      if (
        compareDates(date, period.start) >= 0 &&
        compareDates(date, period.end) <= 0
      ) {
        const dayMarks = marks.get(date);
        if (dayMarks !== undefined) {
          dayMarks.period = stateForPeriodDay(period, date, today);
        }
      }
    }
  }

  if (data.settings.mikvahMode) {
    const minimumDays = minimumDaysForSettings(data.settings);
    for (const period of displayPeriods) {
      const plan = planMikvahForHistory(period, displayPeriods, minimumDays);
      plan.cleanDays.forEach((date, index) => {
        const dayMarks = marks.get(date);
        if (dayMarks === undefined || dayMarks.period !== null) return;
        dayMarks.cleanDayNumber = index + 1;
        dayMarks.cleanDayPeriodId = period.id;
      });

      if (plan.mikvahActive) {
        const mikvaMarks = marks.get(plan.mikvah);
        if (mikvaMarks !== undefined) {
          mikvaMarks.mikva = {
            state: period.endConfirmed ? "recorded" : "predicted",
            periodId: period.id,
          };
        }
      }
    }
  }

  if (nextPeriod?.kind === "predicted") {
    for (const date of dates) {
      const offset = daysBetween(nextPeriod.start, date);
      const dayMarks = marks.get(date);
      if (
        offset >= 0 &&
        offset < nextPeriod.lengthDays &&
        dayMarks !== undefined &&
        dayMarks.period === null &&
        dayMarks.cleanDayNumber === null &&
        dayMarks.mikva?.state !== "recorded"
      ) {
        dayMarks.predictedPeriod = true;
      }
    }
  }

  for (const marker of getVesetMarkers(data, nextPeriod)) {
    const dayMarks = marks.get(marker.date);
    if (dayMarks !== undefined && shouldShowVesetMarker(dayMarks)) {
      dayMarks.vesetOnah = marker.onah;
    }
  }

  return marks;
}
