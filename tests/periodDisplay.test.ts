import { test } from "node:test";
import assert from "node:assert/strict";

import { parseCalendarDate as d } from "../src/engine/calendarDate.ts";
import type { PeriodRecord } from "../src/engine/types.ts";
import { emptyAppData } from "../src/storage/defaults.ts";
import { periodForDisplay } from "../src/ui-logic/periodDisplay.ts";

function period(
  id: string,
  start: string,
  end: string,
  endConfirmed: boolean,
): PeriodRecord {
  return {
    id,
    start: d(start),
    end: d(end),
    endConfirmed,
    startedAtNight: false,
    timezoneId: "UTC",
    flow: [],
  };
}

test("only the latest unconfirmed period derives its displayed end from settings", () => {
  const data = emptyAppData();
  const older = period("older", "2026-10-01", "2026-10-08", false);
  const latest = period("latest", "2026-11-07", "2026-11-11", false);
  data.settings.mikvahMode = true;
  data.settings.tradition = "sephardi";
  data.periods.push(older, latest);

  assert.equal(periodForDisplay(data, older).end, d("2026-10-08"));
  assert.equal(periodForDisplay(data, latest).end, d("2026-11-10"));
  assert.equal(older.end, d("2026-10-08"));
  assert.equal(latest.end, d("2026-11-11"));
});

test("confirmed periods retain their recorded end for display", () => {
  const data = emptyAppData();
  const confirmed = period("confirmed", "2026-11-07", "2026-11-13", true);
  data.settings.mikvahMode = true;
  data.settings.tradition = "sephardi";
  data.periods.push(confirmed);

  assert.equal(periodForDisplay(data, confirmed), confirmed);
});

test("Mikva mode changes the latest unconfirmed display end without changing storage", () => {
  const data = emptyAppData();
  const latest = period("latest", "2026-11-07", "2026-11-11", false);
  data.periods.push(latest);

  const mikvaOffEnd = periodForDisplay(data, latest).end;
  data.settings.mikvahMode = true;
  data.settings.tradition = "sephardi";
  const mikvaOnEnd = periodForDisplay(data, latest).end;

  assert.equal(mikvaOffEnd, d("2026-11-11"));
  assert.equal(mikvaOnEnd, d("2026-11-10"));
  assert.equal(latest.end, d("2026-11-11"));
});
