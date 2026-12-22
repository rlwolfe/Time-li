import type { AppData, Settings } from "../engine/types.ts";

export const CURRENT_SCHEMA_VERSION = 1;

export function defaultSettings(): Settings {
  return {
    language: "en",
    themeMode: "system", // follow the device by default (spec 4)
    showHebrewDates: false, // Gregorian is the default in every language (spec 3)
    predictionsShown: 1,
    mikvahMode: false,
    tradition: null,
  };
}

export function emptyAppData(): AppData {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    settings: defaultSettings(),
    periods: [],
    notes: [],
    bleeding: [],
  };
}
