import { test } from "node:test";
import assert from "node:assert/strict";

import { parseCalendarDate as d } from "../src/engine/calendarDate.ts";
import type { PeriodRecord } from "../src/engine/types.ts";
import { emptyAppData } from "../src/storage/defaults.ts";
import { getMikvaCardState } from "../src/ui-logic/mikvaCard.ts";

function period(endConfirmed: boolean): PeriodRecord {
  return {
    id: "p1",
    start: d("2026-11-07"),
    end: d("2026-11-11"),
    endConfirmed,
    startedAtNight: false,
    timezoneId: "UTC",
    flow: [],
  };
}

test("card is hidden when Mikva mode is off or no period is recorded", () => {
  const data = emptyAppData();
  assert.equal(getMikvaCardState(data, d("2026-11-14")), null);
  data.settings.mikvahMode = true;
  assert.equal(getMikvaCardState(data, d("2026-11-14")), null);
});

test("confirmed clean days show their count, and the seventh day reads tonight", () => {
  const data = emptyAppData();
  data.settings.mikvahMode = true;
  data.periods.push(period(true));

  assert.deepEqual(getMikvaCardState(data, d("2026-11-14")), {
    kind: "cleanDay",
    date: d("2026-11-18"),
    day: 3,
  });
  assert.deepEqual(getMikvaCardState(data, d("2026-11-18")), {
    kind: "tonight",
    onCleanDay: true,
  });
});

test("the day after Mikva keeps showing the calculated date", () => {
  const data = emptyAppData();
  data.settings.mikvahMode = true;
  data.periods.push(period(true));

  assert.deepEqual(getMikvaCardState(data, d("2026-11-19")), {
    kind: "date",
    date: d("2026-11-18"),
  });
});

test("a Hefsek restart updates the date and progress derived for the card", () => {
  const data = emptyAppData();
  data.settings.mikvahMode = true;
  data.periods.push({
    ...period(true),
    hefsekRestart: d("2026-11-14"),
  });

  assert.deepEqual(getMikvaCardState(data, d("2026-11-15")), {
    kind: "cleanDay",
    date: d("2026-11-21"),
    day: 1,
  });
});

test("unconfirmed periods still show a predicted Mikva date and Tonight without clean-day states", () => {
  const data = emptyAppData();
  data.settings.mikvahMode = true;
  data.periods.push(period(false));

  assert.deepEqual(getMikvaCardState(data, d("2026-11-17")), {
    kind: "date",
    date: d("2026-11-18"),
  });

  test("the Mikva card follows the derived end for the latest unconfirmed period only", () => {
    const data = emptyAppData();
    data.settings.mikvahMode = true;
    data.settings.tradition = "sephardi";
    const latest = period(false);
    data.periods.push(latest);

    assert.deepEqual(getMikvaCardState(data, d("2026-11-17")), {
      kind: "tonight",
      onCleanDay: false,
    });
    assert.equal(latest.end, d("2026-11-11"));
  });
  assert.deepEqual(getMikvaCardState(data, d("2026-11-18")), {
    kind: "tonight",
    onCleanDay: false,
  });
});
