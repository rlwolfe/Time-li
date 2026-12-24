// Data shapes for tracking records and settings. Only items agreed in the spec are here;
// more records (Hefsek, clean days, Mikvah, birth control, ...) are added feature by feature.

import type { CalendarDate } from "./calendarDate.ts";
import type { MinimumDaysSetting } from "./mikvah.ts";
import type { Pregnancy } from "./veset.ts";
import type { VesetSelection } from "./veset.ts";

export const SUPPORTED_LANGUAGES = ["en", "fr", "ru", "he"] as const;
export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number];
export type LanguagePreference = LanguageCode | "system";

/** One day of flow data (spec 16). Each value is optional because tracking is optional. */
export interface DayFlow {
  date: CalendarDate;
  scale?: number; // 1 to 5
  pads?: number; // 0 to 99
  tampons?: number; // 0 to 99
}

/** A period record (spec 9). */
export interface PeriodRecord {
  id: string;
  start: CalendarDate;
  end: CalendarDate;
  /** false while `end` is only the assumed end date (spec 9.2). Averages use confirmed ends only. */
  endConfirmed: boolean;
  /** Only meaningful in Mikvah mode (spec 9.1). */
  startedAtNight: boolean;
  /** Explicitly include the long cycle before this period (spec 11.5). */
  includeGapBefore?: boolean;
  /** IANA timezone in which the period was entered. Metadata only, never used in calculations. */
  timezoneId: string;
  flow: DayFlow[];
  /**
   * Hefsek day chosen by restarting the clean days (spec 10.2). Absent when never restarted.
   * Each restart replaces the previous one. Ignored when it is not after the Hefsek date the
   * period's own dates give, for example after the period is edited.
   */
  hefsekRestart?: CalendarDate;
}

/** One plain-text note per calendar day, at most 1,000 characters (spec 17). */
export interface DayNote {
  date: CalendarDate;
  text: string;
}

/**
 * Bleeding or spotting logged as a plain-text note (spec 15). It changes no calculation.
 * It counts as a period only if the user marks it as one, which creates a PeriodRecord.
 */
export interface BleedingEntry {
  id: string;
  date: CalendarDate;
  text: string;
}

export type ThemeMode = "system" | "light" | "dark";
export type Tradition = MinimumDaysSetting["tradition"];

/** Settings are not tracking records and are never purged (spec 6). */
interface SettingsFields {
  language: LanguagePreference;
  themeMode: ThemeMode;
  /** Show the Hebrew date under each Gregorian date. There is no fully Hebrew view (spec 3). */
  showHebrewDates: boolean;
  predictionsShown: 1 | 6;
  mikvahMode: boolean;
  vesetSelection: VesetSelection;
}

type TraditionFields =
  | { tradition: Exclude<Tradition, "custom">; customMinimumDays?: never }
  | { tradition: "custom"; customMinimumDays: number };

export type Settings = SettingsFields & TraditionFields;

export interface TrackingRecords {
  periods: PeriodRecord[];
  notes: DayNote[];
  bleeding: BleedingEntry[];
  pregnancies: Pregnancy[];
}

export interface AppData extends TrackingRecords {
  schemaVersion: number;
  settings: Settings;
}

export const NOTE_MAX_LENGTH = 1000;
