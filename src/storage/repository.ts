// JSON persistence (architecture "Storage"). The whole document is loaded at startup and saved in
// one write. The previous good copy is kept as a backup and used if the main copy is unreadable.

import type { AppData } from "../engine/types.ts";
import { emptyAppData } from "./defaults.ts";
import { migrate } from "./migrations.ts";

/** Minimal string storage. AsyncStorage implements it in the app; tests use the in-memory one. */
export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export class MemoryKeyValueStore implements KeyValueStore {
  readonly items = new Map<string, string>();
  async getItem(key: string): Promise<string | null> {
    return this.items.get(key) ?? null;
  }
  async setItem(key: string, value: string): Promise<void> {
    this.items.set(key, value);
  }
}

export const DATA_KEY = "app-data";
export const BACKUP_KEY = "app-data.backup";

export type LoadSource = "main" | "backup" | "empty";

export interface LoadResult {
  data: AppData;
  /** "backup" or "empty" after a failed read lets the UI tell the user something went wrong. */
  source: LoadSource;
}

export class JsonRepository {
  private readonly store: KeyValueStore;

  constructor(store: KeyValueStore) {
    this.store = store;
  }

  private async tryRead(key: string): Promise<AppData | null> {
    const raw = await this.store.getItem(key);
    if (raw === null) return null;
    try {
      return migrate(JSON.parse(raw)) as unknown as AppData;
    } catch {
      return null;
    }
  }

  async load(): Promise<LoadResult> {
    const main = await this.tryRead(DATA_KEY);
    if (main) return { data: main, source: "main" };
    const backup = await this.tryRead(BACKUP_KEY);
    if (backup) return { data: backup, source: "backup" };
    return { data: emptyAppData(), source: "empty" };
  }

  /** Saves the whole document in one write, after copying the previous main copy to the backup. */
  async save(data: AppData): Promise<void> {
    const previous = await this.store.getItem(DATA_KEY);
    if (previous !== null) await this.store.setItem(BACKUP_KEY, previous);
    await this.store.setItem(DATA_KEY, JSON.stringify(data));
  }
}
