import { test } from "node:test";
import assert from "node:assert/strict";

import { addDays, parseCalendarDate as d } from "../src/engine/calendarDate.ts";
import { calendarDateFromHebrew } from "../src/engine/hebrewCalendar.ts";
import type { AppData, PeriodRecord } from "../src/engine/types.ts";
import { createAppStore } from "../src/state/createAppStore.ts";
import { emptyAppData } from "../src/storage/defaults.ts";
import {
  BACKUP_KEY,
  DATA_KEY,
  JsonRepository,
  MemoryKeyValueStore,
} from "../src/storage/repository.ts";

class FailureInjectingKeyValueStore extends MemoryKeyValueStore {
  failRemoveKey: string | null = null;
  failSetKey: string | null = null;
  readonly removeAttempts: string[] = [];
  readonly setAttempts: string[] = [];

  override async setItem(key: string, value: string): Promise<void> {
    this.setAttempts.push(key);
    if (key === this.failSetKey) throw new Error(`set failed: ${key}`);
    await super.setItem(key, value);
  }

  override async removeItem(key: string): Promise<void> {
    this.removeAttempts.push(key);
    if (key === this.failRemoveKey) throw new Error(`remove failed: ${key}`);
    await super.removeItem(key);
  }
}

class PausedWriteKeyValueStore extends MemoryKeyValueStore {
  readonly removeAttempts: string[] = [];
  private notifyWriteStarted!: () => void;
  private resumeWrites!: () => void;
  readonly writeStarted = new Promise<void>((resolve) => {
    this.notifyWriteStarted = resolve;
  });
  private readonly writesAllowed = new Promise<void>((resolve) => {
    this.resumeWrites = resolve;
  });

  override async setItem(key: string, value: string): Promise<void> {
    this.notifyWriteStarted();
    await this.writesAllowed;
    await super.setItem(key, value);
  }

  override async removeItem(key: string): Promise<void> {
    this.removeAttempts.push(key);
    await super.removeItem(key);
  }

  releaseWrites(): void {
    this.resumeWrites();
  }
}

class CountingRepository extends JsonRepository {
  saveCalls = 0;

  override async save(data: AppData): Promise<void> {
    this.saveCalls += 1;
    await super.save(data);
  }
}

function periodRecord(id: string, start: ReturnType<typeof d>): PeriodRecord {
  return {
    id,
    start,
    end: addDays(start, 4),
    endConfirmed: true,
    startedAtNight: false,
    timezoneId: "UTC",
    flow: [],
  };
}

function vesetHistory(
  count: number,
  mikvahMode = true,
  vesetSelection: AppData["settings"]["vesetSelection"] = "trackAll",
): AppData {
  const starts = [
    calendarDateFromHebrew(5779, "Elul", 1),
    calendarDateFromHebrew(5780, "Tishrei", 1),
    calendarDateFromHebrew(5780, "Cheshvan", 1),
    calendarDateFromHebrew(5780, "Kislev", 1),
    calendarDateFromHebrew(5780, "Tevet", 1),
  ];
  const data = emptyAppData();
  data.settings.mikvahMode = mikvahMode;
  data.settings.vesetSelection = vesetSelection;
  data.periods = starts
    .slice(0, count)
    .map((start, index) => periodRecord(`p${index + 1}`, start));
  return data;
}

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

test("a new Track-all period evaluates and persists the established Veset in one save", async () => {
  const keyValueStore = new MemoryKeyValueStore();
  keyValueStore.items.set(DATA_KEY, JSON.stringify(vesetHistory(3)));
  const repository = new CountingRepository(keyValueStore);
  const store = createAppStore(repository);
  await store.getState().load();

  const added = await store
    .getState()
    .savePeriod(
      periodRecord("p4", calendarDateFromHebrew(5780, "Kislev", 1)),
      d("2021-01-01"),
    );

  assert.deepEqual(added, { ok: true });
  assert.equal(repository.saveCalls, 1);
  assert.equal(store.getState().data?.settings.vesetSelection, "chodesh");
  const persisted = JSON.parse(keyValueStore.items.get(DATA_KEY) ?? "null");
  assert.equal(persisted.settings.vesetSelection, "chodesh");
  assert.ok(persisted.periods.some((savedPeriod: PeriodRecord) => savedPeriod.id === "p4"));
});

test("automatic Veset evaluation is skipped for edits, deletes, manual selection, and Mikva off", async () => {
  const today = d("2021-01-01");

  const editData = vesetHistory(4);
  const editStorage = new MemoryKeyValueStore();
  editStorage.items.set(DATA_KEY, JSON.stringify(editData));
  const loadedEditStore = createAppStore(new JsonRepository(editStorage));
  await loadedEditStore.getState().load();
  const edited = editData.periods[3]!;
  await loadedEditStore
    .getState()
    .savePeriod({ ...edited, end: addDays(edited.end, 1) }, today);
  assert.equal(loadedEditStore.getState().data?.settings.vesetSelection, "trackAll");

  const deleteStorage = new MemoryKeyValueStore();
  deleteStorage.items.set(DATA_KEY, JSON.stringify(vesetHistory(5)));
  const deleteStore = createAppStore(new JsonRepository(deleteStorage));
  await deleteStore.getState().load();
  await deleteStore.getState().deletePeriod("p5");
  assert.equal(deleteStore.getState().data?.settings.vesetSelection, "trackAll");

  for (const data of [
    vesetHistory(3, true, "beinonit"),
    vesetHistory(3, false, "trackAll"),
  ]) {
    const storage = new MemoryKeyValueStore();
    storage.items.set(DATA_KEY, JSON.stringify(data));
    const store = createAppStore(new JsonRepository(storage));
    await store.getState().load();
    const added = periodRecord("p4", calendarDateFromHebrew(5780, "Kislev", 1));
    await store.getState().savePeriod(added, today);
    assert.equal(
      store.getState().data?.settings.vesetSelection,
      data.settings.vesetSelection,
    );
  }
});

test("choosing a Veset type saves once without changing period history", async () => {
  const keyValueStore = new MemoryKeyValueStore();
  const data = vesetHistory(4, true, "trackAll");
  keyValueStore.items.set(DATA_KEY, JSON.stringify(data));
  const repository = new CountingRepository(keyValueStore);
  const store = createAppStore(repository);
  await store.getState().load();
  const periods = store.getState().data?.periods;

  const result = await store.getState().updateVesetSelection("haflaga");

  assert.deepEqual(result, { ok: true });
  assert.equal(repository.saveCalls, 1);
  assert.equal(store.getState().data?.settings.vesetSelection, "haflaga");
  assert.deepEqual(store.getState().data?.periods, periods);
  const saved = JSON.parse(keyValueStore.items.get(DATA_KEY) ?? "null");
  assert.equal(saved.settings.vesetSelection, "haflaga");
  assert.deepEqual(saved.periods, periods);
});

test("choosing Track all evaluates history and saves an established type in one save", async () => {
  const keyValueStore = new MemoryKeyValueStore();
  keyValueStore.items.set(
    DATA_KEY,
    JSON.stringify(vesetHistory(4, true, "beinonit")),
  );
  const repository = new CountingRepository(keyValueStore);
  const store = createAppStore(repository);
  await store.getState().load();

  const result = await store.getState().updateVesetSelection("trackAll");

  assert.deepEqual(result, { ok: true });
  assert.equal(repository.saveCalls, 1);
  assert.equal(store.getState().data?.settings.vesetSelection, "chodesh");
  assert.equal(
    JSON.parse(keyValueStore.items.get(DATA_KEY) ?? "null").settings.vesetSelection,
    "chodesh",
  );
});

test("choosing Track all stays selected when history establishes no type", async () => {
  const keyValueStore = new MemoryKeyValueStore();
  keyValueStore.items.set(
    DATA_KEY,
    JSON.stringify(vesetHistory(1, true, "haflaga")),
  );
  const repository = new CountingRepository(keyValueStore);
  const store = createAppStore(repository);
  await store.getState().load();

  const result = await store.getState().updateVesetSelection("trackAll");

  assert.deepEqual(result, { ok: true });
  assert.equal(repository.saveCalls, 1);
  assert.equal(store.getState().data?.settings.vesetSelection, "trackAll");
  assert.equal(
    JSON.parse(keyValueStore.items.get(DATA_KEY) ?? "null").settings.vesetSelection,
    "trackAll",
  );
});

test("Veset selection changes are blocked while saving or after delete failure", async () => {
  const pausedStorage = new PausedWriteKeyValueStore();
  pausedStorage.items.set(DATA_KEY, JSON.stringify(vesetHistory(1)));
  const pausedStore = createAppStore(new JsonRepository(pausedStorage));
  await pausedStore.getState().load();
  const pending = pausedStore.getState().updateVesetSelection("beinonit");
  await pausedStorage.writeStarted;
  assert.deepEqual(
    await pausedStore.getState().updateVesetSelection("chodesh"),
    { ok: false, reason: "notReady" },
  );
  pausedStorage.releaseWrites();
  assert.deepEqual(await pending, { ok: true });

  const failedDeleteStorage = new FailureInjectingKeyValueStore();
  failedDeleteStorage.items.set(DATA_KEY, JSON.stringify(vesetHistory(1)));
  failedDeleteStorage.failRemoveKey = BACKUP_KEY;
  const failedDeleteStore = createAppStore(
    new JsonRepository(failedDeleteStorage),
  );
  await failedDeleteStore.getState().load();
  assert.deepEqual(await failedDeleteStore.getState().deleteAllData(), {
    ok: false,
    reason: "deleteFailed",
  });
  assert.deepEqual(
    await failedDeleteStore.getState().updateVesetSelection("beinonit"),
    { ok: false, reason: "notReady" },
  );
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

test("delete all data removes backup first, retries partial failures, and gates writes until setup", async () => {
  for (const failedKey of [BACKUP_KEY, DATA_KEY]) {
    const keyValueStore = new FailureInjectingKeyValueStore();
    const data = emptyAppData();
    data.settings.language = "he";
    data.periods.push({
      id: "p1",
      start: d("2026-11-07"),
      end: d("2026-11-11"),
      endConfirmed: true,
      startedAtNight: false,
      timezoneId: "UTC",
      flow: [],
    });
    data.notes.push({ date: d("2026-11-12"), text: "private note" });
    const raw = JSON.stringify(data);
    keyValueStore.items.set(DATA_KEY, raw);
    keyValueStore.items.set(BACKUP_KEY, raw);
    const store = createAppStore(new JsonRepository(keyValueStore));
    await store.getState().load();
    const originalData = store.getState().data;
    keyValueStore.failRemoveKey = failedKey;

    const failed = await store.getState().deleteAllData();

    assert.deepEqual(failed, { ok: false, reason: "deleteFailed" });
    assert.equal(store.getState().status, "error");
    assert.equal(store.getState().deleteAllError, `remove failed: ${failedKey}`);
    assert.deepEqual(store.getState().data, originalData);
    assert.deepEqual(
      keyValueStore.removeAttempts,
      failedKey === BACKUP_KEY ? [BACKUP_KEY] : [BACKUP_KEY, DATA_KEY],
    );
    assert.equal(keyValueStore.items.has(DATA_KEY), true);
    assert.equal(keyValueStore.items.has(BACKUP_KEY), failedKey === BACKUP_KEY);
    assert.deepEqual(await store.getState().retrySave(), {
      ok: false,
      reason: "notReady",
    });
    assert.deepEqual(keyValueStore.setAttempts, []);

    keyValueStore.failRemoveKey = null;
    const retried = await store.getState().deleteAllData();

    assert.deepEqual(retried, { ok: true });
    assert.deepEqual(keyValueStore.removeAttempts.slice(-2), [BACKUP_KEY, DATA_KEY]);
    assert.equal(keyValueStore.items.has(DATA_KEY), false);
    assert.equal(keyValueStore.items.has(BACKUP_KEY), false);
    assert.equal(store.getState().status, "setupRequired");
    assert.deepEqual(store.getState().data, emptyAppData());
    assert.equal(store.getState().data?.settings.language, "system");

    const period: PeriodRecord = {
      id: "p2",
      start: d("2026-12-01"),
      end: d("2026-12-05"),
      endConfirmed: true,
      startedAtNight: false,
      timezoneId: "UTC",
      flow: [],
    };
    assert.deepEqual(await store.getState().updateLanguagePreference("he"), {
      ok: false,
      reason: "notReady",
    });
    assert.deepEqual(await store.getState().updateMikvaSettings(false, "ashkenazi", 1), {
      ok: false,
      reason: "notReady",
    });
    assert.deepEqual(await store.getState().savePeriod(period, d("2026-12-24")), {
      ok: false,
      reason: "notReady",
    });
    assert.deepEqual(keyValueStore.setAttempts, []);

    const setup = await store.getState().completeSetup(false, "ashkenazi");
    assert.deepEqual(setup, { ok: true });
    assert.equal(store.getState().status, "ready");
    assert.equal(store.getState().data?.settings.language, "system");
    assert.equal(keyValueStore.items.has(DATA_KEY), true);
  }
});

test("delete all data is blocked during a save and after an unresolved save error", async () => {
  const keyValueStore = new FailureInjectingKeyValueStore();
  const data = emptyAppData();
  const raw = JSON.stringify(data);
  keyValueStore.items.set(DATA_KEY, raw);
  keyValueStore.items.set(BACKUP_KEY, raw);
  const store = createAppStore(new JsonRepository(keyValueStore));
  await store.getState().load();

  keyValueStore.failSetKey = BACKUP_KEY;
  assert.deepEqual(await store.getState().updateLanguagePreference("fr"), {
    ok: false,
    reason: "saveFailed",
  });
  assert.equal(store.getState().status, "error");
  assert.deepEqual(await store.getState().deleteAllData(), {
    ok: false,
    reason: "notReady",
  });
  assert.deepEqual(keyValueStore.removeAttempts, []);

  const pausedStore = new PausedWriteKeyValueStore();
  pausedStore.items.set(DATA_KEY, raw);
  pausedStore.items.set(BACKUP_KEY, raw);
  const savingStore = createAppStore(new JsonRepository(pausedStore));
  await savingStore.getState().load();
  const pendingSave = savingStore.getState().updateLanguagePreference("fr");
  await pausedStore.writeStarted;
  assert.equal(savingStore.getState().status, "saving");
  assert.deepEqual(await savingStore.getState().deleteAllData(), {
    ok: false,
    reason: "notReady",
  });
  assert.deepEqual(pausedStore.removeAttempts, []);
  pausedStore.releaseWrites();
  assert.deepEqual(await pendingSave, { ok: true });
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
    .restartCleanDays("p1", d("2026-11-16"), "hefsek", 5, d("2026-11-15"));
  assert.deepEqual(futureRestart, {
    ok: false,
    reason: "restart",
    restartError: "inFuture",
  });

  const restarted = await store
    .getState()
    .restartCleanDays("p1", d("2026-11-14"), "hefsek", 5, d("2026-11-15"));
  assert.deepEqual(restarted, { ok: true });
  assert.equal(store.getState().data?.periods[0]?.hefsekRestart, d("2026-11-14"));
  assert.equal(
    JSON.parse(keyValueStore.items.get(DATA_KEY) ?? "null").periods[0].hefsekRestart,
    "2026-11-14",
  );
});
