// JSON persistence (architecture "Storage"). The whole document is loaded at startup and saved in
// one write. The previous good copy is kept as a backup and used if the main copy is unreadable.

import { tryParseCalendarDate } from "../engine/calendarDate.ts";
import { isValidMinimumDays } from "../engine/mikvah.ts";
import {
  SUPPORTED_LANGUAGES,
  type AppData,
  type LanguageCode,
  type LanguagePreference,
  type Settings,
  type Tradition,
} from "../engine/types.ts";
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
export type LoadRepair =
  | "tradition"
  | "vesetSelection"
  | "showMultipleFuturePeriods"
  | "pregnancies";

export interface LoadResult {
  data: AppData;
  /** "backup" or "empty" after a failed read lets the UI tell the user something went wrong. */
  source: LoadSource;
  /** Distinguishes a first install from a failed read of existing stored values. */
  hadStoredData: boolean;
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

function hasValidTrackingRecords(doc: Record<string, unknown>): boolean {
  const validDate = (value: unknown): boolean => tryParseCalendarDate(value) !== null;
  const validFlow = (value: unknown): boolean =>
    Array.isArray(value) &&
    value.every(
      (entry: unknown) =>
        isRecord(entry) &&
        validDate(entry.date) &&
        ["scale", "pads", "tampons"].every(
          (field) => !(field in entry) || typeof entry[field] === "number",
        ),
    );
  const validOptionalPeriodFields = (period: Record<string, unknown>): boolean =>
    (!("flow" in period) || validFlow(period.flow)) &&
    (!("timezoneId" in period) || typeof period.timezoneId === "string") &&
    (!("hefsekRestart" in period) || validDate(period.hefsekRestart)) &&
    (!("includeGapBefore" in period) || typeof period.includeGapBefore === "boolean");

  return (
    Array.isArray(doc.periods) &&
    doc.periods.every(
      (period: unknown) =>
        isRecord(period) &&
        typeof period.id === "string" &&
        validDate(period.start) &&
        validDate(period.end) &&
        typeof period.endConfirmed === "boolean" &&
        typeof period.startedAtNight === "boolean" &&
        validOptionalPeriodFields(period),
    ) &&
    Array.isArray(doc.notes) &&
    doc.notes.every(
      (note: unknown) =>
        isRecord(note) && validDate(note.date) && typeof note.text === "string",
    ) &&
    Array.isArray(doc.bleeding) &&
    doc.bleeding.every(
      (entry: unknown) =>
        isRecord(entry) &&
        typeof entry.id === "string" &&
        validDate(entry.date) &&
        typeof entry.text === "string",
    )
  );
}

function isReadableDocument(raw: string | null): boolean {
  if (raw === null) return false;
  try {
    const doc = migrate(JSON.parse(raw));
    return hasValidTrackingRecords(doc);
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

function isLanguageCode(value: unknown): value is LanguageCode {
  return SUPPORTED_LANGUAGES.some((language) => language === value);
}

function isLanguagePreference(value: unknown): value is LanguagePreference {
  return value === "system" || isLanguageCode(value);
}

function normalizeSettings(value: unknown): { settings: Settings; repairs: LoadRepair[] } {
  const stored = isRecord(value) ? value : {};
  const repairs = new Set<LoadRepair>();
  const language = isLanguagePreference(stored.language) ? stored.language : "system";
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

  const showMultipleFuturePeriods =
    typeof stored.showMultipleFuturePeriods === "boolean"
      ? stored.showMultipleFuturePeriods
      : false;
  if (
    stored.showMultipleFuturePeriods !== undefined &&
    typeof stored.showMultipleFuturePeriods !== "boolean"
  ) {
    repairs.add("showMultipleFuturePeriods");
  }

  const normalized: Record<string, unknown> = {
    ...defaultSettings(),
    ...stored,
    language,
    tradition,
    vesetSelection,
    showMultipleFuturePeriods,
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
    raw: string | null,
  ): Promise<{ data: AppData; repairs: LoadRepair[] } | null> {
    if (raw === null) return null;
    if (hasNewerSchema(raw)) this.newerDataFound = true;
    try {
      const doc = migrate(JSON.parse(raw));
      if (!hasValidTrackingRecords(doc)) return null;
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
    const [mainRaw, backupRaw] = await Promise.all([
      this.store.getItem(DATA_KEY),
      this.store.getItem(BACKUP_KEY),
    ]);
    const hadStoredData = mainRaw !== null || backupRaw !== null;
    const [main, backup] = await Promise.all([
      this.tryRead(mainRaw),
      this.tryRead(backupRaw),
    ]);
    if (main) {
      return {
        data: main.data,
        source: "main",
        hadStoredData,
        repairs: main.repairs,
        newerDataFound: this.newerDataFound,
      };
    }
    if (backup) {
      return {
        data: backup.data,
        source: "backup",
        hadStoredData,
        repairs: backup.repairs,
        newerDataFound: this.newerDataFound,
      };
    }
    return {
      data: emptyAppData(),
      source: "empty",
      hadStoredData,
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
    if (previous !== null && isReadableDocument(previous)) {
      await this.store.setItem(BACKUP_KEY, previous);
    }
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

  async deleteAllData(): Promise<void> {
    await this.store.removeItem(BACKUP_KEY);
    await this.store.removeItem(DATA_KEY);
    this.newerDataFound = false;
  }
}
