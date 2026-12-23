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
- **Minimum waiting days.** A pure engine mapper converts Ashkenazi (5), Sephardi (4), or a Custom whole number from 1 to 7 into the minimum-day count. Date calculations receive that count; the setting affects only minimum waiting days and assumed period length, never Veset calculations (spec 9.2, 10.1, 11). The Custom picker starts at 1 [AGREED].
- **Veset.** `src/engine/veset.ts` classifies consecutive normalized start intervals, excludes pregnancy and long gaps, evaluates Track all over 3–6 eligible intervals, and returns a pure decision plus onah-aware candidates. It does not persist the selection or pregnancy episodes. A shared marker-date helper maps night onah to the prior calendar day for calendar/reminder/text consumers.
- **Derived state.** Mikvah status is computed from recorded dates (spec 10.5). Nothing stores a status flag that can disagree with the dates.
- **Settings vs records.** Records (periods, notes, bleeding, flow) are subject to retention. Settings and reminder anchors (selected Veset, last completed dates, scheduled dates, saved location) are not.
- **Confirmed vs assumed.** Each period end carries `endConfirmed`. Averages and statistics use confirmed values only.

## Storage

The data set is small (the 25 most recent periods and their day records, well under 1 MB) and the engine works on in-memory arrays, so no database is needed (spec 5). Instead:

- `AppData` is one JSON document with a `schemaVersion`. It is loaded fully at startup into the store.
- `JsonRepository` talks to a small `KeyValueStore` port (get/set string); the AsyncStorage adapter implements it. `MemoryKeyValueStore` is used in tests.
- Saves write the whole document in one call. A backup copy of the previous document is written first and used if the main copy cannot be parsed.
- Migrations are pure functions `vN -> vN+1`, applied in order on load.
- The purge (spec 6) runs inside the "add entry" path only. It keeps the 25 most recent periods and the notes and bleeding entries dated on or after the oldest kept period's start; nothing is deleted below 25 periods.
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
- Plural rules differ (Russian has several forms); use i18next plurals.
- Gregorian calendar and a Sunday week start in every language.

## Privacy

- No analytics or crash reporting SDKs. No network calls except the Open-Meteo location search.
- Locations are stored locally; GPS results are never reverse-geocoded.
- Store listings need a privacy policy and a data-safety declaration that mention the location search.

## Testing strategy

- Engine and storage: `node --test`, one file per module in `tests/`, edge cases first. Veset calendar tables are generated using `@hebcal/core` and remain pending owner review before their expected values are final.
- UI: component tests with `jest-expo` once screens exist; manual checks on a real Android device, then iOS at milestones.
- Never report a test as passing unless it ran and passed.

## Release path

Android: development builds, then EAS Build (free tier) and a shared APK for testers, then Google Play. iOS: EAS cloud builds, TestFlight, App Store; the Mac is needed only for account setup and occasional troubleshooting.
