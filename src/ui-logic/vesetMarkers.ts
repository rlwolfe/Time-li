import { compareDates, type CalendarDate } from "../engine/calendarDate.ts";
import { createHebrewCalendar } from "../engine/hebrewCalendar.ts";
import type { AppData } from "../engine/types.ts";
import {
  evaluateAppVeset,
  vesetMarkerDate,
  type Onah,
  type VesetCandidate,
} from "../engine/veset.ts";
import type { NextPeriodCardState } from "./nextPeriodCard.ts";

export interface VesetCalendarMarker {
  date: CalendarDate;
  onah: Onah;
}

export function uniqueVesetMarkers(
  markers: readonly VesetCalendarMarker[],
): VesetCalendarMarker[] {
  const unique = new Map<string, VesetCalendarMarker>();
  for (const marker of markers) {
    unique.set(`${marker.date}:${marker.onah}`, marker);
  }
  return [...unique.values()];
}

export function markersFromCandidates(
  candidates: readonly Pick<VesetCandidate, "date" | "onah">[],
): VesetCalendarMarker[] {
  return uniqueVesetMarkers(
    candidates.map((candidate) => ({
      date: vesetMarkerDate(candidate),
      onah: candidate.onah,
    })),
  );
}

export function shouldShowVesetMarker(dayMarks: {
  period: { state: "recorded" | "assumed" } | null;
  cleanDayNumber: number | null;
  mikva: { state: "predicted" | "recorded" } | null;
}): boolean {
  return (
    dayMarks.period === null &&
    dayMarks.cleanDayNumber === null &&
    dayMarks.mikva?.state !== "recorded"
  );
}

export function shouldDrawPredictedPeriodCircle(
  predictedPeriod: boolean,
  vesetOnah: Onah | null,
): boolean {
  return predictedPeriod && vesetOnah !== "day";
}

export function getVesetMarkers(
  data: AppData,
  nextPeriod: NextPeriodCardState | null,
): VesetCalendarMarker[] {
  if (!data.settings.mikvahMode || data.periods.length === 0) return [];

  const decision = evaluateAppVeset(data, createHebrewCalendar());
  if (decision === null) return [];

  if (decision.kind === "undetermined") {
    return nextPeriod?.kind === "nextVeset"
      ? markersFromCandidates(decision.candidates)
      : [];
  }

  if (nextPeriod?.kind !== "predicted") return [];
  const latestPeriod = data.periods
    .slice()
    .sort((left, right) => compareDates(right.start, left.start))[0];
  if (latestPeriod === undefined) return [];
  const onah: Onah = latestPeriod.startedAtNight ? "night" : "day";

  return markersFromCandidates([
    { date: nextPeriod.start, onah },
  ]);
}
