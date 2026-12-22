import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCalendarDate as d } from "../src/engine/calendarDate.ts";
import { CURRENT_SCHEMA_VERSION, emptyAppData } from "../src/storage/defaults.ts";
import { migrate, UnsupportedSchemaError } from "../src/storage/migrations.ts";
import {
  BACKUP_KEY,
  DATA_KEY,
  JsonRepository,
  MemoryKeyValueStore,
} from "../src/storage/repository.ts";

test("first launch loads empty default data", async () => {
  const repo = new JsonRepository(new MemoryKeyValueStore());
  const { data, source } = await repo.load();
  assert.equal(source, "empty");
  assert.equal(data.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(data.settings.themeMode, "system");
  assert.equal(data.settings.showHebrewDates, false);
  assert.equal(data.settings.mikvahMode, false);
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
});

test("migrate rejects missing, invalid and newer versions", () => {
  assert.throws(() => migrate(null), UnsupportedSchemaError);
  assert.throws(() => migrate({}), UnsupportedSchemaError);
  assert.throws(() => migrate({ schemaVersion: "1" }), UnsupportedSchemaError);
  assert.throws(() => migrate({ schemaVersion: 0 }), UnsupportedSchemaError);
  assert.throws(() => migrate({ schemaVersion: CURRENT_SCHEMA_VERSION + 1 }), UnsupportedSchemaError);
});

// KNOWN LIMIT: the app then starts with empty data, and its first save copies the newer data into
// the backup slot once. A second save would replace that backup. The app layer should refuse to
// save (and tell the user to update the app) when load() reports a newer schema. Not built yet.
test("data from a newer app version: load falls back to empty and never throws", async () => {
  const store = new MemoryKeyValueStore();
  store.items.set(DATA_KEY, JSON.stringify({ schemaVersion: CURRENT_SCHEMA_VERSION + 1 }));
  const loaded = await new JsonRepository(store).load();
  assert.equal(loaded.source, "empty");
});
