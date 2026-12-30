# Architecture

## Stack

| Concern | Choice |
|---|---|
| App framework | React Native with Expo, TypeScript (strict) |
| Navigation | Expo Router |
| State | Zustand |
| Persistence | One versioned JSON document in AsyncStorage (see Storage) |
| Hebrew dates | `@hebcal/core` behind the `HebrewCalendar` port (offline) |
| Sunset | Computed locally from coordinates (hebcal zmanim or `suncalc`), behind a port |
| Notifications | `expo-notifications` (local only) |
| i18n | `i18next` + `expo-localization`; languages en, fr, ru, he |
| Location | `expo-location` (foreground only), Open-Meteo geocoding for search |
| Engine tests | Node's built-in test runner (`node --test`), no dependencies |
| Component tests | `jest-expo` + React Native Testing Library, later |
| CI | GitHub Actions: typecheck and engine tests on every push |

## Layers (dependencies point downward only)

```
app/        screens and routes (Expo Router)            UI only
src/ui/     components, theme, RTL helpers              UI only
src/state/  Zustand stores, selectors                   glue
src/notifications/  scheduler built on engine output    platform
src/storage/        repository + migrations             persistence
src/engine/         pure TypeScript, no UI, no I/O      all calculation rules
```

**Rule:** `src/engine` imports nothing from React, Expo or the storage layer. It takes plain data and a "today" value and returns plain data. This keeps every calculation rule testable and in one place (spec section 8).

## Engine design

- **Dates.** All dates are `CalendarDate` values (`YYYY-MM-DD`), never timestamps. Arithmetic uses UTC day numbers internally, so DST and the phone's timezone cannot shift a date. "Today" is passed in, never read inside the engine.
- **Hebrew calendar.** `src/engine/hebrewCalendar.ts` owns every `@hebcal/core` call and implements the `HebrewCalendar` port. Gregorian `CalendarDate` values convert through UTC day numbers and Rata Die, never local `Date` values, so timezone and DST cannot shift a Hebrew date. Veset logic receives the calendar port as an input.
- **Night start.** The engine normalizes a night-start period to the following calendar day for Veset interval measurement and Hebrew-date conversion (spec 9.1, 11).
- **Minimum period days.** `Settings.tradition` is Ashkenazi, Sephardi, or Custom (default Ashkenazi). A pure engine mapper converts Ashkenazi (5), Sephardi (4), or a Custom whole number from 1 to 7 into the minimum-day count. `customMinimumDays` is stored only for Custom and validated with the engine's existing validator. Date calculations receive the mapper output; the setting affects only the minimum length of period and assumed period length, never Veset calculations (spec 9.2, 10.1, 11). The Custom picker starts at 1 [AGREED]. [AGREED, 2026-12-25]
- **Veset.** `src/engine/veset.ts` classifies consecutive normalized start intervals, excludes pregnancies and long gaps, evaluates Track all over 3–6 eligible intervals, and returns a pure decision plus onah-aware candidates. It does not persist the selection or pregnancies. `evaluateAppVeset` returns `null` when Mikva mode is off; `applyEstablishedVesetDecision` accepts that `null` and changes nothing. The app layer applies evaluation after adding a new period and when the user explicitly chooses Track all in Preferences; edits, deletes and manual selections do not apply an automatic selection change. The explicit Preferences action saves the final selection in one repository save. Calendar Track-all candidates are derived from current history on each render. Evaluation must also not run while the birth-control Haflaga lock is on; that gate is handled with the birth-control feature. A shared marker-date helper maps night onah to the prior calendar day for calendar/reminder/text consumers.
- **Derived state.** Mikvah status is computed from recorded dates (spec 10.5). Nothing stores a status flag that can disagree with the dates.
- **Display-only assumed end [AGREED, 2026-12-24].** One shared `src/ui-logic` helper derives the effective end only for the latest unconfirmed period, using the existing `assumedPeriodEnd` function and current settings. Calendar marks, clean-day/Mikva display, Period History, and the Period Edit picker use that same display copy. Older unconfirmed periods and all persisted records remain unchanged; calculation/validation/storage consumers continue to use stored values.
- **Settings vs records.** Records (periods, notes, bleeding, flow) are subject to retention. Settings and reminder anchors (selected Veset, last completed dates, scheduled dates, saved location) are not.
- **Confirmed vs assumed.** Each period end carries `endConfirmed`. Averages and statistics use confirmed values only.

## Storage

The data set is small (the 50 most recent periods and their day records, well under 1 MB) and the engine works on in-memory arrays, so no database is needed (spec 5). Instead: [AGREED, 2026-12-25]

- `AppData` is one JSON document at schema version 2. It is loaded fully at startup into the store; settings include the Veset selection, custom minimum, and `showMultipleFuturePeriods` (default false). A missing field loads as false without a schema migration; a value that is not a boolean is repaired to false and reported. `pregnancies` stores `{ start: CalendarDate; end: CalendarDate | null }` records.
- `JsonRepository` talks to a small `KeyValueStore` port for get, set, and remove operations. `MemoryKeyValueStore` is used in tests; no AsyncStorage adapter is part of schema v2.
- Saves write the whole document in one call. A backup copy of the previous document is written first and used if the main copy cannot be parsed. If either stored value has a newer schema, saves are refused until `discardNewerData()` is explicitly called; refusal leaves both values unchanged.
- [AGREED, 2026-12-24] Delete all data removes the backup key before the main key. On partial failure, retain in-memory data and allow retry; reset the Zustand store only after both removals succeed. The reset returns to first-run setup with System default language, and write actions stay blocked until setup completes.
- Migrations are pure functions `vN -> vN+1`, applied in order on load. The v1-to-v2 migration adds Track all and an empty pregnancies list, and changes only a stored null tradition to Ashkenazi.
- Load repairs invalid tradition and selection settings and invalid pregnancy entries, reports repaired fields/lists in `LoadResult.repairs`, and preserves every other tracking record.
- The purge (spec 6) runs inside the "add entry" path only. It keeps the 50 most recent periods, notes and bleeding entries dated on or after the oldest kept period's start, and pregnancies unless an ended pregnancy is before that cutoff; ongoing pregnancies are retained. Nothing is deleted below 50 periods. [AGREED, 2026-12-25]
- Why not SQLite: no queries beyond in-memory filtering are needed, and one JSON blob makes the deferred backup/restore trivial. The repository interface lets SQLite replace it later without touching the engine.

## Notifications

- A scheduler turns engine output (reminder specs: type, local date, local clock time) into OS notifications, and cancels and re-creates affected ones whenever the related records change (spec 21.5).
- Reminders are scheduled for a **local clock time**, so they keep the same wall-clock time when the phone's timezone changes. The scheduler re-runs on app start and on timezone change.
- iOS keeps at most 64 pending local notifications, so repeating reminders use repeating triggers, and one-off reminders are scheduled as a rolling window of the nearest ones, refilled on app start.
- Android: notification permission is requested at runtime (Android 13+). Exact alarms are not requested; reminders may arrive a few minutes late (spec 21).
- Text is discreet and not customizable. A notification only opens the app on the relevant day.
- Denied permission disables the toggle with an explanatory note; granting later schedules future reminders only.
- Reboot persistence and timezone behavior need testing on real devices; they cannot be unit tested.

## Internationalization and RTL

- All user-facing text goes through `i18next` keys; no literal strings in components.
- Hebrew forces right-to-left layout through `I18nManager`, which needs an app reload after a language switch. Use logical style props (`start`/`end`, `marginStart`) everywhere, and mirror directional icons.
- [AGREED, 2026-12-24] `Settings.language` stores `LanguagePreference` (`system` or one of the four `LanguageCode` values); invalid stored values resolve to `system` without a repair notice. Apply the saved choice before startup navigation, and prompt for a normal app restart when the selected language changes layout direction. `expo-localization` explicitly enables `supportsRTL`.
- Plural rules differ (Russian has several forms); use i18next plurals.
- Gregorian calendar and a Sunday week start in every language.

## Privacy

- No analytics or crash reporting SDKs. No network calls except the Open-Meteo location search.
- Locations are stored locally; GPS results are never reverse-geocoded.
- Store listings need a privacy policy and a data-safety declaration that mention the location search.

## Testing strategy

- Engine and storage: `node --test`, one file per module in `tests/`, edge cases first. Veset calendar tables are generated using `@hebcal/core` and were reviewed on 2026-12-23.
- UI: component tests with `jest-expo` once screens exist; manual checks on a real Android device, then iOS at milestones.
- Never report a test as passing unless it ran and passed.

## Release path

Android: development builds, then EAS Build (free tier) and a shared APK for testers, then Google Play. iOS: EAS cloud builds, TestFlight, App Store; the Mac is needed only for account setup and occasional troubleshooting.

## Follow-ups

- The UI must show the repair notice before the first save after a load that reported repairs.
- The pregnancy feature must keep the pregnancy rules (no overlaps, at most one ongoing), because the engine throws on invalid pregnancies.
- Veset evaluation must not run while the birth-control Haflaga lock is on.
- Notifications must use the same period-end helper as the calendar and Mikva card (`src/ui-logic/periodDisplay.ts`) so reminders cannot fire on a different date from the one displayed.
- The About and privacy copy in Preferences (and the privacy wording in `docs/spec.md`) currently says this version makes no network requests. When the optional location search is built, update that copy in the same change. The copy must state that only the typed search text is sent, that the search provider also sees the device's IP address, and that nothing is sent without telling her each time. Update all four locale files and re-check the wording.
- The notice after editing or purging history is still [OPEN] (spec 11).
