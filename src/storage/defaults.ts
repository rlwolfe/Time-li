import type { AppData, Settings } from "../engine/types.ts";

export const CURRENT_SCHEMA_VERSION = 2;

export function defaultSettings(): Settings {
  return {
    language: "system",
    themeMode: "system", // follow the device by default (spec 4)
    showHebrewDates: false, // Gregorian is the default in every language (spec 3)
    showMultipleFuturePeriods: false,
    mikvahMode: false,
    tradition: "ashkenazi",
    vesetSelection: "trackAll",
  };
}

export function emptyAppData(): AppData {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    settings: defaultSettings(),
    periods: [],
    notes: [],
    bleeding: [],
    pregnancies: [],
  };
}
