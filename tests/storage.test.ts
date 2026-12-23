import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCalendarDate as d } from "../src/engine/calendarDate.ts";
import { minimumDaysForSetting } from "../src/engine/mikvah.ts";
import { CURRENT_SCHEMA_VERSION, emptyAppData } from "../src/storage/defaults.ts";
import { migrate, UnsupportedSchemaError } from "../src/storage/migrations.ts";
import {
  BACKUP_KEY,
  DATA_KEY,
  JsonRepository,
  MemoryKeyValueStore,
  NewerSchemaDataError,
} from "../src/storage/repository.ts";

test("first launch loads empty default data", async () => {
  const repo = new JsonRepository(new MemoryKeyValueStore());
  const loaded = await repo.load();
  const { data, source } = loaded;
  assert.equal(source, "empty");
  assert.equal(data.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(data.settings.themeMode, "system");
  assert.equal(data.settings.showHebrewDates, false);
  assert.equal(data.settings.mikvahMode, false);
  assert.equal(data.settings.tradition, "ashkenazi");
  assert.equal(data.settings.vesetSelection, "trackAll");
  assert.deepEqual(data.pregnancies, []);
  assert.deepEqual(loaded.repairs, []);
  assert.equal(loaded.newerDataFound, false);
});

test("save then load round-trips the document", async () => {
  const repo = new JsonRepository(new MemoryKeyValueStore());
  const data = emptyAppData();
  data.notes.push({ date: d("2026-12-10"), text: "hello" });
  data.settings.language = "he";
  await repo.save(data);
  const loaded = await repo.load();
  assert.equal(loaded.source, "main");
  assert.deepEqual(loaded.data, data);
  assert.deepEqual(loaded.repairs, []);
});

test("second save keeps the previous copy as a backup", async () => {
  const store = new MemoryKeyValueStore();
  const repo = new JsonRepository(store);
  const first = emptyAppData();
  await repo.save(first);
  const second = { ...first, notes: [{ date: d("2026-12-10"), text: "later" }] };
  await repo.save(second);
  assert.deepEqual(JSON.parse(store.items.get(BACKUP_KEY) ?? "null"), first);
  assert.deepEqual(JSON.parse(store.items.get(DATA_KEY) ?? "null"), second);
});

test("corrupt main copy falls back to the backup", async () => {
  const store = new MemoryKeyValueStore();
  const repo = new JsonRepository(store);
  const good = emptyAppData();
  good.settings.language = "fr";
  await repo.save(good);
  await repo.save(good); // now the backup also holds a good copy
  store.items.set(DATA_KEY, "{ this is not json");
  const loaded = await repo.load();
  assert.equal(loaded.source, "backup");
  assert.equal(loaded.data.settings.language, "fr");
});

test("corrupt main and backup fall back to empty data instead of crashing", async () => {
  const store = new MemoryKeyValueStore();
  store.items.set(DATA_KEY, "garbage");
  store.items.set(BACKUP_KEY, "[]");
  const loaded = await new JsonRepository(store).load();
  assert.equal(loaded.source, "empty");
});

test("migrate accepts the current version unchanged", () => {
  const doc = emptyAppData();
  assert.deepEqual(migrate(doc), doc);
  assert.equal(migrate(doc), doc);
});

test("v1 migration preserves old fields, applies v2 defaults, and runs once", () => {
  const period = {
    id: "p1",
    start: d("2026-01-01"),
    end: d("2026-01-05"),
    endConfirmed: true,
    startedAtNight: false,
    timezoneId: "Asia/Jerusalem",
    flow: [],
  };
  const old = {
    schemaVersion: 1,
    settings: {
      language: "he",
      themeMode: "dark",
      showHebrewDates: true,
      predictionsShown: 6,
      mikvahMode: true,
      tradition: null,
    },
    periods: [period],
    notes: [{ date: d("2026-01-06"), text: "kept" }],
    bleeding: [{ id: "b1", date: d("2026-01-07"), text: "kept" }],
  };
  const migrated = migrate(old);
  assert.deepEqual(migrated, {
    schemaVersion: 2,
    settings: {
      ...old.settings,
      tradition: "ashkenazi",
      vesetSelection: "trackAll",
    },
    periods: old.periods,
    notes: old.notes,
    bleeding: old.bleeding,
    pregnancies: [],
  });
  assert.deepEqual(migrate(migrated), migrated);

  const sephardi = migrate({
    ...old,
    settings: { ...old.settings, tradition: "sephardi" },
  });
  assert.equal((sephardi.settings as Record<string, unknown>).tradition, "sephardi");
});

test("migrate rejects missing, invalid and newer versions", () => {
  assert.throws(() => migrate(null), UnsupportedSchemaError);
  assert.throws(() => migrate({}), UnsupportedSchemaError);
  assert.throws(() => migrate({ schemaVersion: "1" }), UnsupportedSchemaError);
  assert.throws(() => migrate({ schemaVersion: 0 }), UnsupportedSchemaError);
  assert.throws(() => migrate({ schemaVersion: CURRENT_SCHEMA_VERSION + 1 }), UnsupportedSchemaError);
});

test("v1 backup migrates when the main document is corrupt", async () => {
  const store = new MemoryKeyValueStore();
  store.items.set(DATA_KEY, "garbage");
  store.items.set(
    BACKUP_KEY,
    JSON.stringify({
      schemaVersion: 1,
      settings: {
        language: "en",
        themeMode: "system",
        showHebrewDates: false,
        predictionsShown: 1,
        mikvahMode: false,
        tradition: null,
      },
      periods: [],
      notes: [],
      bleeding: [],
    }),
  );
  const loaded = await new JsonRepository(store).load();
  assert.equal(loaded.source, "backup");
  assert.equal(loaded.data.schemaVersion, 2);
  assert.equal(loaded.data.settings.tradition, "ashkenazi");
  assert.deepEqual(loaded.data.pregnancies, []);
});

test("invalid settings fall back and report which settings were repaired", async () => {
  const data = emptyAppData();
  const stored = JSON.parse(JSON.stringify(data)) as {
    settings: Record<string, unknown>;
  };
  stored.settings.tradition = "unknown";
  stored.settings.customMinimumDays = 4;
  stored.settings.vesetSelection = "unknown";
  const store = new MemoryKeyValueStore();
  store.items.set(DATA_KEY, JSON.stringify(stored));

  const loaded = await new JsonRepository(store).load();
  assert.equal(loaded.data.settings.tradition, "ashkenazi");
  assert.equal(loaded.data.settings.vesetSelection, "trackAll");
  assert.equal("customMinimumDays" in loaded.data.settings, false);
  assert.deepEqual(loaded.repairs, ["tradition", "vesetSelection"]);
});

test("invalid custom minimum falls back to Ashkenazi and removes the custom value", async () => {
  const data = emptyAppData();
  const stored = JSON.parse(JSON.stringify(data)) as {
    settings: Record<string, unknown>;
  };
  stored.settings.tradition = "custom";
  stored.settings.customMinimumDays = 8;
  const store = new MemoryKeyValueStore();
  store.items.set(DATA_KEY, JSON.stringify(stored));

  const loaded = await new JsonRepository(store).load();
  assert.equal(loaded.data.settings.tradition, "ashkenazi");
  assert.equal("customMinimumDays" in loaded.data.settings, false);
  assert.deepEqual(loaded.repairs, ["tradition"]);
});

test("valid custom minimum is retained only with custom tradition and feeds the mapper", async () => {
  const data = emptyAppData();
  const stored = JSON.parse(JSON.stringify(data)) as {
    settings: Record<string, unknown>;
  };
  stored.settings.tradition = "custom";
  stored.settings.customMinimumDays = 7;
  const store = new MemoryKeyValueStore();
  store.items.set(DATA_KEY, JSON.stringify(stored));

  const loaded = await new JsonRepository(store).load();
  assert.equal(loaded.data.settings.tradition, "custom");
  assert.deepEqual(loaded.repairs, []);
  if (loaded.data.settings.tradition !== "custom") {
    throw new Error("Expected custom tradition.");
  }
  assert.equal(
    minimumDaysForSetting({
      tradition: "custom",
      minimumDays: loaded.data.settings.customMinimumDays,
    }),
    7,
  );
});

test("pregnancy repairs keep valid entries and report the list repair", async () => {
  const data = emptyAppData();
  const stored = JSON.parse(JSON.stringify(data)) as Record<string, unknown>;
  stored.pregnancies = [
    { start: "2026-01-01", end: "2026-02-01" },
    { start: "2026-02-01", end: "2026-03-01" },
    { start: "2026-04-01", end: "2026-04-02" },
    { start: "2026-05-01", end: null },
    { start: "2026-06-01", end: null },
    { start: "not-a-date", end: null },
    { start: "2026-08-03", end: "2026-08-02" },
  ];
  const store = new MemoryKeyValueStore();
  store.items.set(DATA_KEY, JSON.stringify(stored));

  const loaded = await new JsonRepository(store).load();
  assert.deepEqual(loaded.data.pregnancies, [
    { start: d("2026-01-01"), end: d("2026-02-01") },
    { start: d("2026-04-01"), end: d("2026-04-02") },
    { start: d("2026-06-01"), end: null },
  ]);
  assert.deepEqual(loaded.repairs, ["pregnancies"]);
});

test("data from newer schemas falls back but cannot be overwritten before explicit discard", async () => {
  const store = new MemoryKeyValueStore();
  const newerMain = JSON.stringify({ schemaVersion: CURRENT_SCHEMA_VERSION + 1, keep: "main" });
  const newerBackup = JSON.stringify({ schemaVersion: CURRENT_SCHEMA_VERSION + 2, keep: "backup" });
  store.items.set(DATA_KEY, newerMain);
  store.items.set(BACKUP_KEY, newerBackup);
  const repo = new JsonRepository(store);

  const loaded = await repo.load();
  assert.equal(loaded.source, "empty");
  assert.equal(loaded.newerDataFound, true);
  await assert.rejects(repo.save(emptyAppData()), NewerSchemaDataError);
  assert.equal(store.items.get(DATA_KEY), newerMain);
  assert.equal(store.items.get(BACKUP_KEY), newerBackup);

  await repo.discardNewerData();
  assert.equal(store.items.has(DATA_KEY), false);
  assert.equal(store.items.has(BACKUP_KEY), false);
  await repo.save(emptyAppData());
  assert.equal(store.items.has(DATA_KEY), true);
});
