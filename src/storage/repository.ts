// JSON persistence (architecture "Storage"). The whole document is loaded at startup and saved in
// one write. The previous good copy is kept as a backup and used if the main copy is unreadable.

import { isValidMinimumDays } from "../engine/mikvah.ts";
import type { AppData, Settings, Tradition } from "../engine/types.ts";
import { normalizePregnancies, type VesetSelection } from "../engine/veset.ts";
import { CURRENT_SCHEMA_VERSION, defaultSettings, emptyAppData } from "./defaults.ts";
import { migrate } from "./migrations.ts";

/** Minimal string storage. Tests use the in-memory implementation. */
export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export class MemoryKeyValueStore implements KeyValueStore {
  readonly items = new Map<string, string>();
  async getItem(key: string): Promise<string | null> {
    return this.items.get(key) ?? null;
  }
  async setItem(key: string, value: string): Promise<void> {
    this.items.set(key, value);
  }
  async removeItem(key: string): Promise<void> {
    this.items.delete(key);
  }
}

export const DATA_KEY = "app-data";
export const BACKUP_KEY = "app-data.backup";

export type LoadSource = "main" | "backup" | "empty";
export type LoadRepair = "tradition" | "vesetSelection" | "pregnancies";

export interface LoadResult {
  data: AppData;
  /** "backup" or "empty" after a failed read lets the UI tell the user something went wrong. */
  source: LoadSource;
  repairs: LoadRepair[];
  newerDataFound: boolean;
}

export class NewerSchemaDataError extends Error {
  constructor() {
    super("Stored data is from a newer app version; discard it explicitly before saving.");
    this.name = "NewerSchemaDataError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasNewerSchema(raw: string | null): boolean {
  if (raw === null) return false;
  try {
    const doc: unknown = JSON.parse(raw);
    if (!isRecord(doc)) return false;
    return (
      typeof doc.schemaVersion === "number" &&
      Number.isInteger(doc.schemaVersion) &&
      doc.schemaVersion > CURRENT_SCHEMA_VERSION
    );
  } catch {
    return false;
  }
}

function isVesetSelection(value: unknown): value is VesetSelection {
  return (
    value === "trackAll" ||
    value === "beinonit" ||
    value === "chodesh" ||
    value === "haflaga"
  );
}

function normalizeSettings(value: unknown): { settings: Settings; repairs: LoadRepair[] } {
  const stored = isRecord(value) ? value : {};
  const repairs = new Set<LoadRepair>();
  const storedTradition = stored.tradition;
  const storedCustomDays = stored.customMinimumDays;
  let tradition: Tradition;
  let customMinimumDays: number | undefined;

  if (storedTradition === "ashkenazi" || storedTradition === "sephardi") {
    tradition = storedTradition;
    if (storedCustomDays !== undefined) repairs.add("tradition");
  } else if (
    storedTradition === "custom" &&
    typeof storedCustomDays === "number" &&
    isValidMinimumDays(storedCustomDays)
  ) {
    tradition = "custom";
    customMinimumDays = storedCustomDays;
  } else {
    tradition = "ashkenazi";
    repairs.add("tradition");
  }

  const vesetSelection = isVesetSelection(stored.vesetSelection)
    ? stored.vesetSelection
    : "trackAll";
  if (vesetSelection !== stored.vesetSelection) repairs.add("vesetSelection");

  const normalized: Record<string, unknown> = {
    ...defaultSettings(),
    ...stored,
    tradition,
    vesetSelection,
  };
  if (tradition === "custom") {
    normalized.customMinimumDays = customMinimumDays;
  } else {
    delete normalized.customMinimumDays;
  }

  return { settings: normalized as unknown as Settings, repairs: [...repairs] };
}

export class JsonRepository {
  private readonly store: KeyValueStore;
  private newerDataFound = false;

  constructor(store: KeyValueStore) {
    this.store = store;
  }

  private async tryRead(
    key: string,
  ): Promise<{ data: AppData; repairs: LoadRepair[] } | null> {
    const raw = await this.store.getItem(key);
    if (raw === null) return null;
    if (hasNewerSchema(raw)) this.newerDataFound = true;
    try {
      const doc = migrate(JSON.parse(raw));
      const settings = normalizeSettings(doc.settings);
      const pregnancyData = normalizePregnancies(doc.pregnancies);
      const repairs = new Set<LoadRepair>(settings.repairs);
      if (pregnancyData.repaired) repairs.add("pregnancies");
      return {
        data: {
          ...doc,
          settings: settings.settings,
          pregnancies: pregnancyData.pregnancies,
        } as unknown as AppData,
        repairs: [...repairs],
      };
    } catch {
      return null;
    }
  }

  async load(): Promise<LoadResult> {
    const [main, backup] = await Promise.all([
      this.tryRead(DATA_KEY),
      this.tryRead(BACKUP_KEY),
    ]);
    if (main) {
      return {
        data: main.data,
        source: "main",
        repairs: main.repairs,
        newerDataFound: this.newerDataFound,
      };
    }
    if (backup) {
      return {
        data: backup.data,
        source: "backup",
        repairs: backup.repairs,
        newerDataFound: this.newerDataFound,
      };
    }
    return {
      data: emptyAppData(),
      source: "empty",
      repairs: [],
      newerDataFound: this.newerDataFound,
    };
  }

  /** Saves the whole document in one write, after copying the previous main copy to the backup. */
  async save(data: AppData): Promise<void> {
    const [main, backup] = await Promise.all([
      this.store.getItem(DATA_KEY),
      this.store.getItem(BACKUP_KEY),
    ]);
    if (hasNewerSchema(main) || hasNewerSchema(backup)) this.newerDataFound = true;
    if (this.newerDataFound) throw new NewerSchemaDataError();

    const previous = await this.store.getItem(DATA_KEY);
    if (previous !== null) await this.store.setItem(BACKUP_KEY, previous);
    await this.store.setItem(DATA_KEY, JSON.stringify(data));
  }

  /** Removes only stored documents from a newer schema after an explicit discard choice. */
  async discardNewerData(): Promise<void> {
    for (const key of [DATA_KEY, BACKUP_KEY]) {
      const raw = await this.store.getItem(key);
      if (hasNewerSchema(raw)) await this.store.removeItem(key);
    }
    this.newerDataFound = false;
  }
}
