import { compareDates, type CalendarDate } from "../engine/calendarDate.ts";
import { createHebrewCalendar } from "../engine/hebrewCalendar.ts";
import { predictCycles } from "../engine/predictions.ts";
import type { AppData } from "../engine/types.ts";
import {
  evaluateAppVeset,
  vesetMarkerDate,
  type Onah,
  type VesetCandidate,
} from "../engine/veset.ts";

export type NextPeriodCardState =
  | {
      kind: "predicted";
      start: CalendarDate;
      lengthDays: number;
      dateStatus: "today" | "future" | "past";
      intervalBasis?: "average" | "default28" | "latest";
      fallbackFrom?: "haflaga";
      onah?: Onah;
    }
  | { kind: "none" }
  | { kind: "lastPeriod"; start: CalendarDate }
  | { kind: "nextVeset"; date: CalendarDate; onah: Onah; dateStatus: "today" | "future" | "past" };

export function nextPeriodCardTitleKey(
  state: NextPeriodCardState,
): "title" | "lastPeriod" | "nextOnah" {
  if (state.kind === "lastPeriod") return "lastPeriod";
  if (state.kind === "nextVeset") return "nextOnah";
  return "title";
}

function dateStatus(date: CalendarDate, today: CalendarDate): "today" | "future" | "past" {
  const comparison = compareDates(date, today);
  return comparison === 0 ? "today" : comparison > 0 ? "future" : "past";
}

function latestPeriodStart(data: AppData): CalendarDate | undefined {
  const starts = data.periods
    .map((period) => period.start)
    .sort(compareDates);
  return starts[starts.length - 1];
}

function lastPregnancyPeriod(data: AppData): CalendarDate | undefined {
  const pregnancy = data.pregnancies.find((entry) => entry.end === null);
  if (pregnancy === undefined) return latestPeriodStart(data);

  const beforePregnancy = data.periods
    .filter((period) => compareDates(period.start, pregnancy.start) < 0)
    .map((period) => period.start)
    .sort(compareDates);
  const before = beforePregnancy[beforePregnancy.length - 1];
  return before ?? latestPeriodStart(data);
}

type NextVesetCardValue = Omit<
  Extract<NextPeriodCardState, { kind: "nextVeset" }>,
  "kind"
>;

function compareOnah(left: Onah, right: Onah): number {
  if (left === right) return 0;
  return left === "day" ? -1 : 1;
}

export function selectNextVesetCandidate(
  candidates: readonly VesetCandidate[],
  today: CalendarDate,
): NextVesetCardValue | null {
  const displayedCandidates = candidates.map((candidate) => ({
    date: vesetMarkerDate(candidate),
    onah: candidate.onah,
  }));
  if (displayedCandidates.length === 0) return null;

  const upcoming = displayedCandidates
    .filter((candidate) => compareDates(candidate.date, today) >= 0)
    .sort(
      (left, right) =>
        compareDates(left.date, right.date) ||
        compareOnah(left.onah, right.onah),
    );
  const selected =
    upcoming[0] ??
    displayedCandidates.sort((left, right) =>
      compareDates(right.date, left.date),
    )[0];
  if (selected === undefined) return null;
  return {
    ...selected,
    dateStatus: dateStatus(selected.date, today),
  };
}

function latestPeriodOnah(data: AppData): Onah | undefined {
  const latest = data.periods.slice()
    .sort((left, right) => compareDates(right.start, left.start))[0];
  if (latest === undefined) return undefined;
  return latest.startedAtNight ? "night" : "day";
}

export function getNextPeriodCardState(
  data: AppData,
  today: CalendarDate,
): NextPeriodCardState | null {
  try {
    const vesetDecision = data.settings.mikvahMode
      ? evaluateAppVeset(data, createHebrewCalendar()) ?? undefined
      : undefined;
    const result = predictCycles({
      periods: data.periods,
      pregnancies: data.pregnancies,
      settings: data.settings,
      count: 1,
      ...(vesetDecision === undefined ? {} : { vesetDecision }),
    });

    if (result.kind === "none") return { kind: "none" };
    if (result.kind === "paused") {
      if (result.reason === "awaitingNewPeriod") return null;
      const start = lastPregnancyPeriod(data);
      return start === undefined ? null : { kind: "lastPeriod", start };
    }
    if (result.kind === "undetermined") {
      const selected = selectNextVesetCandidate(result.candidates, today);
      return selected === null
        ? null
        : {
            kind: "nextVeset",
            ...selected,
          };
    }

    const onah = data.settings.mikvahMode ? latestPeriodOnah(data) : undefined;
    const cycle = result.cycles[0];
    return cycle === undefined
      ? null
      : {
          kind: "predicted",
          start: cycle.start,
          lengthDays: cycle.lengthDays,
          dateStatus: dateStatus(cycle.start, today),
          ...(cycle.intervalBasis === undefined
            ? {}
            : { intervalBasis: cycle.intervalBasis }),
          ...(cycle.fallbackFrom === undefined
            ? {}
            : { fallbackFrom: cycle.fallbackFrom }),
          ...(onah === undefined ? {} : { onah }),
        };
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}
