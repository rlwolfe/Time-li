import { test } from "node:test";
import assert from "node:assert/strict";

import { parseCalendarDate as d } from "../src/engine/calendarDate.ts";
import type { PeriodRecord } from "../src/engine/types.ts";
import { createAppStore } from "../src/state/createAppStore.ts";
import { emptyAppData } from "../src/storage/defaults.ts";
import {
  BACKUP_KEY,
  DATA_KEY,
  JsonRepository,
  MemoryKeyValueStore,
} from "../src/storage/repository.ts";

test("a pristine install reaches setup without a failed-read notice", async () => {
  const store = createAppStore(new JsonRepository(new MemoryKeyValueStore()));

  await store.getState().load();

  assert.equal(store.getState().status, "setupRequired");
  assert.equal(store.getState().hadStoredData, false);
  assert.deepEqual(store.getState().notices, []);
});

test("repairs are acknowledged before the repaired document is saved", async () => {
  const keyValueStore = new MemoryKeyValueStore();
  const stored = JSON.parse(JSON.stringify(emptyAppData())) as {
    settings: Record<string, unknown>;
  };
  stored.settings.tradition = "invalid";
  const raw = JSON.stringify(stored);
  keyValueStore.items.set(DATA_KEY, raw);
  const store = createAppStore(new JsonRepository(keyValueStore));

  await store.getState().load();

  assert.equal(store.getState().status, "notice");
  assert.deepEqual(store.getState().repairs, ["tradition"]);
  assert.equal(keyValueStore.items.get(DATA_KEY), raw);
  assert.equal(keyValueStore.items.has(BACKUP_KEY), false);

  await store.getState().acknowledgeNotice();

  assert.equal(store.getState().status, "ready");
  assert.equal(JSON.parse(keyValueStore.items.get(DATA_KEY) ?? "null").settings.tradition, "ashkenazi");
});

test("failed reads are noticed before first-run setup is entered", async () => {
  const keyValueStore = new MemoryKeyValueStore();
  keyValueStore.items.set(DATA_KEY, "{bad json");
  const store = createAppStore(new JsonRepository(keyValueStore));

  await store.getState().load();

  assert.equal(store.getState().status, "notice");
  assert.deepEqual(store.getState().notices, [{ type: "source", source: "empty" }]);
  await store.getState().acknowledgeNotice();
  assert.equal(store.getState().status, "setupRequired");
});

test("newer data blocks writes until explicit discard and reload", async () => {
  const keyValueStore = new MemoryKeyValueStore();
  keyValueStore.items.set(DATA_KEY, JSON.stringify({ ...emptyAppData(), schemaVersion: 3 }));
  const store = createAppStore(new JsonRepository(keyValueStore));

  await store.getState().load();

  assert.equal(store.getState().status, "newerDataBlocked");
  assert.equal(store.getState().data?.schemaVersion, emptyAppData().schemaVersion);
  assert.equal(keyValueStore.items.get(DATA_KEY), JSON.stringify({ ...emptyAppData(), schemaVersion: 3 }));

  await store.getState().discardNewerData();

  assert.equal(store.getState().status, "setupRequired");
  assert.equal(keyValueStore.items.has(DATA_KEY), false);
});

test("setup saves settings and period actions use the engine validator", async () => {
  const keyValueStore = new MemoryKeyValueStore();
  const store = createAppStore(new JsonRepository(keyValueStore));
  await store.getState().load();

  const invalidSetup = await store.getState().completeSetup(true, "custom", 8);
  assert.deepEqual(invalidSetup, { ok: false, reason: "invalidSetup" });
  assert.equal(keyValueStore.items.size, 0);

  const setup = await store.getState().completeSetup(true, "custom", 1);
  assert.deepEqual(setup, { ok: true });
  assert.equal(store.getState().data?.settings.mikvahMode, true);
  assert.equal(store.getState().data?.settings.tradition, "custom");
  assert.equal(store.getState().data?.settings.language, "system");
  assert.equal(
    JSON.parse(keyValueStore.items.get(DATA_KEY) ?? "null").settings.language,
    "system",
  );

  const period: PeriodRecord = {
    id: "p1",
    start: d("2026-12-01"),
    end: d("2026-12-05"),
    endConfirmed: false,
    startedAtNight: false,
    timezoneId: "UTC",
    flow: [],
  };
  const saved = await store.getState().savePeriod(period, d("2026-12-20"));
  assert.deepEqual(saved, { ok: true });

  const invalid = await store.getState().savePeriod(
    { ...period, id: "p2", start: d("2026-12-02"), end: d("2026-12-06") },
    d("2026-12-20"),
  );
  assert.deepEqual(invalid, { ok: false, reason: "validation", errors: ["overlapsExisting"] });

  const deleted = await store.getState().deletePeriod("p1");
  assert.deepEqual(deleted, { ok: true });
  assert.deepEqual(store.getState().data?.periods, []);
  assert.deepEqual(JSON.parse(keyValueStore.items.get(DATA_KEY) ?? "null").periods, []);
  assert.deepEqual(await store.getState().deletePeriod("p1"), {
    ok: false,
    reason: "periodNotFound",
  });
});

test("Mikva preference changes persist without changing periods or Veset selection", async () => {
  const keyValueStore = new MemoryKeyValueStore();
  const data = emptyAppData();
  data.settings.vesetSelection = "haflaga";
  data.periods.push({
    id: "p1",
    start: d("2026-11-07"),
    end: d("2026-11-11"),
    endConfirmed: false,
    startedAtNight: false,
    timezoneId: "UTC",
    flow: [],
  });
  keyValueStore.items.set(DATA_KEY, JSON.stringify(data));
  const store = createAppStore(new JsonRepository(keyValueStore));
  await store.getState().load();
  const originalPeriods = store.getState().data?.periods;

  const enabled = await store.getState().updateMikvaSettings(true, "sephardi", 1);

  assert.deepEqual(enabled, { ok: true });
  assert.equal(store.getState().data?.settings.mikvahMode, true);
  assert.equal(store.getState().data?.settings.tradition, "sephardi");
  assert.equal(store.getState().data?.settings.vesetSelection, "haflaga");
  assert.deepEqual(store.getState().data?.periods, originalPeriods);
  const saved = JSON.parse(keyValueStore.items.get(DATA_KEY) ?? "null");
  assert.equal(saved.settings.mikvahMode, true);
  assert.equal(saved.settings.tradition, "sephardi");
  assert.equal(saved.settings.vesetSelection, "haflaga");
  assert.deepEqual(saved.periods, originalPeriods);

  const traditionChanged = await store.getState().updateMikvaSettings(true, "custom", 3);
  assert.deepEqual(traditionChanged, { ok: true });
  assert.equal(store.getState().data?.settings.tradition, "custom");
  assert.equal(store.getState().data?.settings.customMinimumDays, 3);
  assert.equal(store.getState().data?.settings.vesetSelection, "haflaga");
  assert.deepEqual(store.getState().data?.periods, originalPeriods);

  const disabled = await store.getState().updateMikvaSettings(false, "sephardi", 1);
  assert.deepEqual(disabled, { ok: true });
  assert.equal(store.getState().data?.settings.mikvahMode, false);
  assert.equal(store.getState().data?.settings.vesetSelection, "haflaga");
  assert.deepEqual(store.getState().data?.periods, originalPeriods);
});

test("language preference changes persist immediately and preserve other data", async () => {
  const keyValueStore = new MemoryKeyValueStore();
  const data = emptyAppData();
  data.settings.language = "en";
  data.settings.themeMode = "dark";
  data.settings.vesetSelection = "haflaga";
  data.periods.push({
    id: "p1",
    start: d("2026-11-07"),
    end: d("2026-11-11"),
    endConfirmed: true,
    startedAtNight: false,
    timezoneId: "UTC",
    flow: [],
  });
  keyValueStore.items.set(DATA_KEY, JSON.stringify(data));
  const store = createAppStore(new JsonRepository(keyValueStore));
  await store.getState().load();

  const result = await store.getState().updateLanguagePreference("fr");

  assert.deepEqual(result, { ok: true });
  assert.equal(store.getState().data?.settings.language, "fr");
  assert.equal(store.getState().data?.settings.themeMode, "dark");
  assert.equal(store.getState().data?.settings.vesetSelection, "haflaga");
  assert.deepEqual(store.getState().data?.periods, data.periods);
  const saved = JSON.parse(keyValueStore.items.get(DATA_KEY) ?? "null");
  assert.equal(saved.settings.language, "fr");
  assert.deepEqual(saved.periods, data.periods);
});

test("restarting clean days validates through the engine and persists the new Hefsek", async () => {
  const keyValueStore = new MemoryKeyValueStore();
  const data = emptyAppData();
  data.settings.mikvahMode = true;
  data.periods.push({
    id: "p1",
    start: d("2026-11-07"),
    end: d("2026-11-11"),
    endConfirmed: true,
    startedAtNight: false,
    timezoneId: "UTC",
    flow: [],
  });
  keyValueStore.items.set(DATA_KEY, JSON.stringify(data));
  const store = createAppStore(new JsonRepository(keyValueStore));
  await store.getState().load();

  const futureRestart = await store
    .getState()
    .restartCleanDays("p1", d("2026-11-16"), 5, d("2026-11-15"));
  assert.deepEqual(futureRestart, {
    ok: false,
    reason: "restart",
    restartError: "inFuture",
  });

  const restarted = await store
    .getState()
    .restartCleanDays("p1", d("2026-11-14"), 5, d("2026-11-15"));
  assert.deepEqual(restarted, { ok: true });
  assert.equal(store.getState().data?.periods[0]?.hefsekRestart, d("2026-11-14"));
  assert.equal(
    JSON.parse(keyValueStore.items.get(DATA_KEY) ?? "null").periods[0].hefsekRestart,
    "2026-11-14",
  );
});
