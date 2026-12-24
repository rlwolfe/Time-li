import { compareDates } from "../engine/calendarDate.ts";
import { assumedPeriodEnd } from "../engine/periodDuration.ts";
import type { AppData, PeriodRecord } from "../engine/types.ts";

/** Returns the display copy; only the latest unconfirmed period follows current settings. */
export function periodForDisplay(
  data: Pick<AppData, "periods" | "settings">,
  period: PeriodRecord,
): PeriodRecord {
  if (period.endConfirmed) return period;

  const latest = data.periods.reduce<PeriodRecord | null>(
    (current, candidate) =>
      current === null || compareDates(candidate.start, current.start) > 0
        ? candidate
        : current,
    null,
  );
  if (latest?.id !== period.id) return period;

  const end = assumedPeriodEnd(data, period.start, period.startedAtNight);
  return end === period.end ? period : { ...period, end };
}
