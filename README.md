# Time-li

A local-only period and Mikvah tracking app for Android and iOS, built with
React Native (Expo) and TypeScript.

<!-- Add 2-3 screenshots of the current app, e.g. docs/screenshots/calendar.png,
     and reference them here. -->

## Implementation status

**Implemented**

- Calculation engine (`src/engine`): Mikvah rules for Ashkenazi (5 days),
  Sephardi (4 days) and Custom (1 to 7 days) minimums; Veset detection and
  prediction (Beinonit, Chodesh, Haflaga) with an offline Hebrew-calendar
  adapter; period and cycle predictions; ovulation and fertile-window
  calculation; retention of the 50 most recent periods. [AGREED, 2026-12-25]
- Storage: one versioned JSON document (schema v2) with a backup copy,
  migrations and repair on load.
- App: first-run setup, calendar with recorded and predicted periods, clean
  days, Mikvah card, Next Period card, Veset selector and half-circle Veset
  markers, Add/Edit/Delete period, Preferences (Mikvah mode and tradition,
  language, Veset, privacy information, delete all data).
- English, French, Russian and Hebrew, including right-to-left layout.
- Hebrew test dates are generated with `@hebcal/core` and listed in
  [docs/veset-test-tables.md](./docs/veset-test-tables.md).

**Not implemented yet**

- Notifications and reminders.
- Ovulation and fertile-window screens, birth-control tracking (including the
  Haflaga lock), pregnancy mode, notes, flow tracking and statistics.
- Sunset times and location search.
- Backup and restore.

**Verification**

- The engine and UI-logic tests run with Node's built-in test runner.
- The implemented features were checked on Android and on an iPhone through
  Expo Go. A production native build has not been tested yet, including
  right-to-left layout in a native build.
- French, Russian and Hebrew text is drafted and awaits native review.

## Privacy by design

- No account, no backend, no analytics, no crash reporting.
- All data and all calculations stay on the device.
- The current version makes no network requests.

## Features

- Calendar with recorded and predicted periods, clean days and Mikvah dates
- Period predictions from recent cycles, with correct handling of long gaps
  and pregnancy
- Veset types (Beinonit, Chodesh, Haflaga), with automatic detection from
  period history or manual selection
- Mikvah mode with Ashkenazi, Sephardi or custom minimum period days
- English, French, Russian and Hebrew, including right-to-left layout
- Hebrew-date support through `@hebcal/core` (offline)

## Architecture

- `src/engine`: pure TypeScript calculation rules, with no React, Expo,
  storage or network imports. Dates are plain `YYYY-MM-DD` strings and
  "today" is always passed in, so every rule is deterministic and testable.
- `src/storage`: one versioned JSON document with a backup copy and pure
  step-by-step migrations. No database.
- `src/ui-logic`: pure functions that turn data into what each screen shows.
- `src/app`, `src/ui`, `src/state`: Expo Router screens, components and a
  Zustand store.
- `docs/`: the requirements specification, architecture notes, worked
  examples and the test tables that the calculation tests are based on.

## Development

Wrote the specification, decided the calculation rules, and reviewed and
tested the results on android and iOS devices. The implementation was done
with AI development assistants (Claude and GitHub Copilot), working from the
specification and the test tables in `docs/`.

## Running it

    npm install
    npx expo start --tunnel

## Configuration

The feedback address is optional. Set it locally by copying `.env.example` to
`.env.local` and replacing `you@example.com` with the desired address. When
`EXPO_PUBLIC_FEEDBACK_EMAIL` is unset or empty, the app uses
`REPLACE_WITH_FEEDBACK_EMAIL@example.com`.

## Tests

    npm run typecheck
    npm run test:engine

## Disclaimer

Time-li is a tool, not medical or halachic advice. When a halachic question
arises, ask a yoetzet halacha or a rabbi.

## License

Copyright (c) 2026 rlwolfe. All rights reserved. The source is published for
viewing only; see [LICENSE](./LICENSE). Starter-template portions are covered
by [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).