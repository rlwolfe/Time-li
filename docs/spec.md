# Time-li: Requirements specification
Revision 4, 2026-12-22

**App name:** Time-li (header, feedback subject and strings). English labels spell it "Mikva" (per the screenshots); this document writes "Mikvah".

**Status tags**
- **[AGREED]** requirement or accepted decision.
- **[ASSUMED]** my reading of your answer or a working default; confirm or correct it (listed in `open-questions.md`).

**Terminology:** "scheduled date", never "due date" or "overdue" (use "past the scheduled date").
**Change control:** calculation rules change only with approval, and tests change with them.

---

## 1. Product purpose [AGREED]

A personal period and Mikvah tracking application for Android and iOS: period and cycle tracking, Veset calculations and predictions, Mikvah tracking and reminders, ovulation and fertile-window predictions, birth-control calculations and reminders, pregnancy mode, health reminders, and calendar-based history, notes and statistics.

All calculations and personal tracking data are handled locally on the device. No account or registration.

## 2. Platforms and development [AGREED]

- Android and iOS from one codebase (React Native with Expo, TypeScript). Windows development, Android first; a Mac and iPhone are available occasionally.
- Minimize platform-specific native code; platform differences in notifications are acceptable where necessary.
- Prioritize maintainability. Version 1 is phone only, portrait only, single user. Tablet, landscape and accessibility later.

## 3. Languages and calendar [AGREED]

English, French, Russian, Hebrew. Gregorian is the default in every language; users can turn on "Enable Hebrew Dates" to show the Hebrew date under each Gregorian date. **There is no fully Hebrew calendar view** in the first release (too complex for the initial stages). Week starts on Sunday. Hebrew is fully right-to-left, including navigation, calendars, dialogs and relevant icons.

- [AGREED, 2026-12-24] Language preference is stored in the existing `Settings.language` field as `system`, `en`, `fr`, `ru`, or `he`. `system` follows the device locale, with unsupported locales falling back to English. Invalid stored values resolve to `system` without a repair notice. Hebrew uses `I18nManager`; a direction change prompts the user to close and reopen the app. Existing stored `en` values remain explicit and display English once saved preferences are applied, even when the device uses another language.

## 4. Appearance [AGREED]

Follows the device light/dark setting; the user can choose light or dark. The calendar is the primary screen.

## 5. Privacy and data storage

- [AGREED] Tracking data is stored locally. No account, login or server-side storage. No analytics or crash reporting that collects personal information. No app-level encryption; OS backups are acceptable if the user enabled them. No app lock in version 1.
- [AGREED] No database or extra storage complexity without a clear reason and approval. [ASSUMED] One versioned JSON document, no database.
- [AGREED] **The app never uses any information from the user without asking and telling her each time** (location in particular, see 20.2). The current app makes no network requests; network behavior described elsewhere is not part of the current implementation.
- [AGREED, 2026-12-24] About and privacy states that there is no account, backend, or analytics, that calculations run on the device, and that the current version makes no network requests. It displays the `FEEDBACK_EMAIL` value from `src/config.ts`; this is read from `EXPO_PUBLIC_FEEDBACK_EMAIL` and falls back to `REPLACE_WITH_FEEDBACK_EMAIL@example.com` when the environment variable is unset or empty. The address is optional and must be configured locally for release.
- Keep this wording synchronized with network behavior; see the corresponding [architecture follow-up](./architecture.md#follow-ups).
- [AGREED, 2026-12-24] Delete all data uses two confirmations and names all periods, notes, settings, this device, and that deletion cannot be undone. Remove the backup key before the main key. Retain the in-memory data and offer retry on partial failure; reset the store, return to first-run setup, and restore System default language only after both removals succeed. Block storage writes until setup completes.
- [AGREED] Settings has a short, simple explanation of all data used or collected, and a disclaimer section (see 27).

## 6. Data retention [AGREED, 2026-12-25]

- **The app keeps the 50 most recent periods and their connected data.** There is no time limit, so a pregnancy or other long gap does not shorten the history. Older periods and their connected data are deleted. [AGREED, 2026-12-25]
- Connected data: the daily flow stored in each period; notes and bleeding entries dated on or after the oldest kept period's start; and pregnancies that are ongoing or end on or after that start. An ended pregnancy is purged only when its end is before the cutoff; an ongoing pregnancy is never purged. The purge runs **only when a new entry is added**. Nothing is deleted while fewer than 50 periods exist. [AGREED, 2026-12-25]
- Settings and reminder anchors are not tracking records and are never purged (last completed dates, scheduled dates for IUD/implant/injection, saved location, selected Veset).
- A period is judged by its start date, notes and bleeding entries by their own date. A new period older than the 50 most recent, or a note or bleeding entry dated before the oldest kept period once 50 are stored, is rejected because it would be deleted immediately. [AGREED, 2026-12-25]
- Backup and import (later release) apply the same 50-period rule. [AGREED, 2026-12-25]

## 7. First-release scope [AGREED]

Everything agreed is in the first public release. Deferred and not allowed to delay it: backup and restore; phone-to-phone transfer.

## 8. Documentation and code quality [AGREED]

Concise, accurate documentation of important logic. Calculation rules live in centralized, testable logic. Rule changes need approval and matching test updates. Never claim tests passed unless they were run and passed.

---

## 9. Period tracking

### 9.1 Adding a period [AGREED]
- Adding a period requires only a start date; the app assumes an end date. The end date is optional: while it is blank, the assumed remaining period days stay predicted/outlined. Entering an end date confirms the period, including when that end date is in the future; days through the confirmed end are filled. The form derives `endConfirmed` from whether an end date is entered. No stored data shape or migration changes are needed. [AGREED, 2026-12-23]
- In Edit Period, **Clear end date** returns the period to its assumed end and makes it unconfirmed again. Clearing also removes any `hefsekRestart` on that period. [AGREED, 2026-12-23]
- "Period began at night" is visible only when Mikvah mode is on **and the Preferences toggle "Enable Day/Night Selection" is on**. The user selects the civil date the night began. **A night start counts as starting the following day**: the minimum days are counted from that next day and the Hebrew date is the next day's. Example (Ashkenazi): a period that starts the night of 7 November counts from 8 November, so its assumed end is 12 November and it is recorded as a 6-day period.
- [AGREED, 2026-12-25] The shared date wheel opens directly below the date field that was tapped. The start-date wheel appears between the start and end rows; the end-date wheel appears below the end row. Cancel, Done and draft behavior are unchanged.

### 9.2 Assumed duration [AGREED]
- Mikvah mode off: assume 5 days when there are no confirmed periods. Otherwise use the average duration of the last up to three confirmed periods, counting both the start and end day; ignore unconfirmed periods. With one confirmed period, use its duration; with two, use their average. Round to the nearest whole day, with an exact `.5` rounded down. Examples: durations 5 and 6 give 5; 4, 4 and 5 give 4; 4, 5 and 5 give 5. [AGREED, 2026-12-23]
- Mikvah mode on: the assumed (and predicted) period length is the selected minimum period days: **Ashkenazi 5, Sephardi 4, or Custom 1 to 7**. The choice is set in first-run setup and follows the selected setting if changed later. For Custom, the whole-number picker starts at 1 [AGREED]. The average is not used. Assumed and confirmed ends are distinguishable. Period duration and the minimum length of period are separate concepts. The period's last day for calculation is the confirmed end if present, otherwise the assumed one. [AGREED, 2026-12-25]
- [AGREED, 2026-12-24] Changing Mikvah mode or tradition in Preferences updates the effective assumed end and outlined days for the most recent unconfirmed period only. Older unconfirmed periods retain their stored end. This display derivation does not rewrite period records or change `vesetSelection`.

### 9.3 Editing and deleting [AGREED]
Editing a historical period recalculates dependent predictions; manual overrides are kept where possible. Deleting needs confirmation and recalculates. Periods never entered are never created automatically as missed.

### 9.4 Validation [AGREED]
No start after today, no overlapping periods, maximum 14 days (start and end day both count).

---

## 10. Mikvah mode

Optional. When it is off, everything Mikvah-related is hidden and disabled: Mikvah screen and card, night-start option, Veset, and all Mikvah notifications.

### 10.1 Minimum period days [AGREED, 2026-12-25]
- The tradition choice is **Ashkenazi (5 days), Sephardi (4 days), or Custom (a whole number from 1 to 7)**. The Custom picker starts at 1 [AGREED]. This is the minimum length of period, counted from the period start, before Hefsek can be performed. It is not an assertion that bleeding continued that long. The choice affects only this minimum, including the assumed period length in 9.2; it does not change any other calculation or rule. Veset calculations are unaffected (11). The app does not assume or calculate other halachic rulings. [AGREED, 2026-12-25]
- Stored `Settings.tradition` is always Ashkenazi, Sephardi, or Custom; new data defaults to Ashkenazi. `customMinimumDays` is stored only for Custom and must be a whole number from 1 to 7.
- If the period is shorter, Hefsek can be done on the minimum day. If the period is longer, Hefsek is done on the last day of the period.
- Earliest Hefsek date = the later of (period's last day) and (start date + minimum days − 1), counting the start day as day 1. Example: Ashkenazi, start 1 June, 3-day period: earliest Hefsek 5 June. For a night start the counting begins the following day (9.1): a start on the night of 7 November, Ashkenazi, gives an earliest Hefsek on 12 November, and the assumed end of an unconfirmed period is that same day.
- [AGREED] This formula and the night-start rule were confirmed on 2026-12-22.

### 10.2 Hefsek and clean days
- [AGREED, 2026-12-23] **There is no separate Hefsek entry.** Hefsek is assumed when the user enters an end date: the assumed Hefsek date is the later of the entered end date and the minimum day (start + minimum days − 1). She can change it by editing the period's end date or by using the existing calendar day-tap choices below. After Hefsek the app calculates seven clean days.
- [AGREED] Clean days are the 7 days after the Hefsek date; the 7th clean day is the Mikvah day (the Mikvah is that evening). Your screenshot fits this: Ashkenazi, period 7 to 11 November, Hefsek on 11 November, grey clean days 12 to 17 November, and the 7th day, 18 November, is the Mikva day (blue).
- [AGREED, 2026-12-23] **There are no predicted clean days.** When she enters an end date, the 7 clean days appear at once on their expected days, including future days, as **soft grey filled circles**. They count as recorded and need no confirmation. If the end date is blank, clean days are not shown.
- [AGREED, 2026-12-27] **Restarting:** reuse the existing day-tap flow. For an eligible non-period day, offer exactly **"Mark as Hefsek"** and **"Mark as first clean day"**. If the tapped date is Hefsek, it becomes H. If it is the first clean day F, Hefsek is F − 1 and the seven clean days are F through F + 6, making the Mikva day F + 6. H cannot be earlier than the period's original Hefsek (the later of its end date and the minimum day), or later than today; F cannot be later than today. A correction is allowed after the current Mikva day if it is not after today. Each choice replaces the previous restart. If H equals the original Hefsek, remove `hefsekRestart`; calculation continues to ignore a restart that is not after the original Hefsek. Derived clean days and predicted Mikva use this one Hefsek value.
- [AGREED, 2026-12-27] Whenever a period is saved after changes to its start, end, `endConfirmed`, or `startedAtNight`, recompute its original Hefsek in the engine and remove `hefsekRestart` if it is no longer after that Hefsek. Deleting a period deletes its restart. Changing Hefsek recalculates predicted dates but never changes a recorded Mikva visit.
- [AGREED] Logging a bleeding and marking it as a period also interrupts the clean days (see 15).
For a period that is not the most recent, the tapped day cannot be after that period's current Mikva day. For the most recent period the limit is the later of its Mikva day and today; because the Hefsek and the first clean day cannot be in the future, that is in practice today. [AGREED, 2026-12-27]

### 10.3 Mikvah date [AGREED]
Calculated from the seven clean days; the user can override it and record the actual Mikvah date. If an underlying date changes so the calculated date differs from the override, show a dialog and never change the override silently. A period that ends early still starts the calculation from the minimum-waiting rule.

### 10.4 Checklist [AGREED]
Standard starting checklist (localized); the user can add, edit and remove items.

### 10.5 Derived states [AGREED]
Started, ended (Hefsek assumed), counting clean days, Mikvah done are derived from recorded dates, never stored as a status.

---

## 11. Veset

The Preferences selector appears only in Mikvah mode and offers exactly **Track all Vesetot, Beinonit, Chodesh and Haflaga**. There is no "none" option. Display priority: Beinonit, Chodesh, Haflaga. Each count uses the period's normalized start: a period that began at night uses the following calendar day as its start (spec 9.1). Each predicted Veset also carries the onah of the latest period's start (`day` or `night`). Veset calculations are unaffected by the Ashkenazi, Sephardi or Custom minimum-days choice.

- [ASSUMED] Default when Mikvah mode is turned on: Track all Vesetot.
- [AGREED] Once selected or established, a Veset type remains selected when history changes; evaluation never changes it silently.
- [OPEN] The trigger and wording for any notice after editing or purging history are not yet decided; they will be decided when this screen is built.

### 11.1 Track all Vesetot [AGREED]
- Evaluation does not run when Mikvah mode is off or while the birth-control Haflaga lock is on. Automatic evaluation runs only while the current selection is Track all. A manually selected type bypasses evaluation until the user explicitly selects Track all again. The only other automatic reset to Track all is leaving pregnancy mode (spec 18).
- Once a type is established, later periods update its predictions but do not change the selection. Choosing Track all again restarts evaluation using the available history.
- [AGREED, 2026-12-24] Choosing a type in Preferences saves it as a manual selection immediately and does not change any period. Evaluation never overrides a manual selection. Choosing Track all in Preferences restarts evaluation over available history and saves an established type; if no type is established, Track all remains selected. This is the only evaluation trigger besides adding a new period.
- [AGREED, 2026-12-24] The selector helper says that Track all determines the type automatically as periods are added, while a manually chosen type remains selected until changed.
- While no type is established there is **no assumption**: return up to three labelled candidates (Beinonit, Chodesh, Haflaga), each with its normalized Gregorian scheduled date and the onah of the latest period's start. Candidates have no predicted length and are not merged when dates coincide.
- [ASSUMED] Omit any candidate whose calculation lacks required data: Beinonit and Chodesh require a latest period; Haflaga requires a latest eligible or manually included non-30-day interval. Do not invent a date when data is missing.
- The engine returns a pure `VesetDecision` (`established` or `undetermined`) with the current/new selection, the reason when undetermined (`notEnoughIntervals`, `noneSupported`, `severalSupported`, or `overlap`), the number of intervals examined, and its candidates. Persistence is outside this calculation step.

### 11.2 Automatic switching algorithm [AGREED]
The evaluation window starts with the latest three complete start-to-start intervals. If several types remain or their predictions overlap, examine a fourth, fifth, then sixth interval. A type is established only when exactly one type is supported and it does not overlap another supported type. If fewer than three consecutive eligible intervals are available, no type is established. After six eligible intervals with several types still remaining, keep Track all; evaluation runs again on the next recorded period using the latest window, starting at three intervals and growing up to six.

- "Support" is determined only from intervals. Beinonit is supported when every interval in the window is 30 days. Haflaga is supported when every interval has the same length and that length is not 30 days. Chodesh is supported when each start matches the next Hebrew month's date under 11.3.
- Overlap occurs when two supported types predict the same date on any interval in the window (each type's prediction is calculated from that interval's preceding start). The Hebrew-start-date coincidence condition from 11.4 is part of this overlap check, not an additional support condition.
- The window is the most recent N consecutive eligible or user-included intervals, with no excluded interval among them. An excluded gap breaks the window.
- [AGREED] A history beginning with 1 Tishrei in a year where both Cheshvan and Kislev have 30 days is a worst-case example: Beinonit and Chodesh may remain overlapping through the fourth period and resolve in favor of Chodesh after the fifth. Other starting months may establish a type earlier.
- Test dates are generated with `@hebcal/core` and are listed in `docs/veset-test-tables.md`; the expected values were reviewed on 2026-12-23.

### 11.3 Chodesh [AGREED]
The scheduled date is the same Hebrew day in the following Hebrew month. The following month is the next month in the calendar sequence for that Hebrew year: in a leap year Shevat → Adar I → Adar II → Nisan; in a non-leap year Shevat → Adar → Nisan. This mapping is the same for Ashkenazi and Sephardi. If the source date is the 30th and the following month has only 29 days, use the 29th. Do not subtract an extra day when the target date exists. This rule applies in the forward direction from the source month to its next month. Hebrew conversion and next-month mapping use the engine's `@hebcal/core` adapter.

### 11.4 Haflaga and Beinonit [AGREED]
Beinonit is supported when every interval in the evaluated window is exactly 30 days. Haflaga is supported when every interval in the window has the same length and that length is not 30 days. The Hebrew-start-date coincidence condition is handled as overlap under 11.2, not as a support condition.

### 11.5 Gaps [AGREED]
An interval longer than 60 days and any interval that crosses a pregnancy are excluded from averages, Haflaga and Veset evaluation. An interval of exactly 60 days is not a long gap. Pregnancy overlap is inclusive at both pregnancy boundaries; pregnancy exclusion cannot be overridden.

- The engine receives pregnancies as `{ start: CalendarDate; end: CalendarDate | null }[]`; `null` means ongoing. They are used only to classify intervals.
- Each stored pregnancy has valid CalendarDate values and `start <= end`. Pregnancies do not overlap; at most one is ongoing. On load, entries with invalid dates or `start > end` are dropped, overlapping pregnancies keep the earlier-starting one, and when several are ongoing only the latest-starting one is kept. The load result lists repaired settings and lists for the UI to report.
- Each consecutive period pair is classified from normalized starts as `eligible`, `tooLong`, `includedByUser`, or `crossesPregnancy`. A pregnancy-crossing interval takes precedence over any long-gap inclusion flag. Excluded intervals break the evaluation window.
- A long gap may be included manually only when it does not cross a pregnancy; an included interval can then contribute to averages, Haflaga, and Veset evaluation.
- [ASSUMED] The inclusion flag is `includeGapBefore?: boolean` on the later `PeriodRecord`, absent meaning false. It has an effect only when the interval is over 60 days and does not cross a pregnancy.
- Pregnancy recording and persistence use `AppData.pregnancies`; `Settings.vesetSelection` defaults to Track all. The v1-to-v2 migration adds both fields and changes a stored null tradition to Ashkenazi while preserving all other values.

---

## 12. Cycle predictions

### 12.1 Period predictions
- [AGREED] Counting is from the start day. A predicted period shows its start and predicted length, except the Track-all case in 11.1. The same applies when Mikvah mode is off.
- [AGREED] Predictions are based on the selected Veset (Mikvah mode) or the cycle calculation (Mikvah off). When a predicted period is entered as an actual one, later predictions use the actual data.
- [AGREED, 2026-12-24] Mikvah off: calculate the next start from the latest period's normalized start by averaging the newest up to three usable start-to-start intervals (eligible or user-included), skipping excluded intervals; round to the nearest whole day with exact .5 rounded down. Use 28 days only when there are no usable intervals. Predicted length follows 9.2.
- [AGREED, 2026-12-25] Mikvah on: the next start is the selected Veset's normalized date. For Haflaga, a latest usable 30-day interval falls back to Beinonit. With no usable latest interval, use the average of up to three earlier usable intervals, or 28 days if none; an assumed interval of exactly 30 also falls back to Beinonit. Never change the stored selection. Later predictions chain from the previous predicted start using the same interval or rule. Predictions already in the past are not rolled forward.

### 12.2 Number displayed [AGREED]
- [AGREED, 2026-12-24] One or six future predictions; no other number. Other counts are rejected. Preferences: the toggle "Show Multiple Future Periods" off shows one, on shows six.
- [AGREED, 2026-12-24] When Mikvah mode is on and the Veset selection is Track all, the number of future predictions is locked at one and 'Show Multiple Future Periods' is disabled with a short note.
- [AGREED, 2026-12-28] `Settings.showMultipleFuturePeriods` is a boolean defaulting to false. The pure engine function `effectiveFuturePeriodCount(settings, vesetDecision?)` returns 1 or 6. With Mikvah on, Track all locks the count at 1 only while no Veset type is established; an established evaluated decision or a stored selected type unlocks the user's saved choice. Locking never changes the stored setting, so that choice applies again when unlocked. A missing value in schema v2 loads as false; a value that is not a boolean is repaired to false and reported.

### 12.3 Skipped periods [AGREED]
Available only when birth-control calculations are on (the **Skip Period** button on the main screen). The skipped period's expected date becomes the start of the next 28-day prediction. A period that was not marked skipped and is entered later is added to history and used. No invented skipped records.

---

## 13. Ovulation and fertile window

- [AGREED] Ovulation tracking can be enabled or disabled. When enabled, ovulation statistics are tracked even if the user never edits a date.
- [AGREED] Ovulation is predicted 14 days before the next predicted period, calculated backwards from it.
- [AGREED] **The ovulation date and the offset are linked.** Editing the date changes the offset used for future cycles; editing the offset moves the date. There is no set range; only technical validity applies (a whole number of days of at least 1, with the date after the last period's start). [ASSUMED] Editing the date of an already-past cycle changes only that record (and statistics).
- [AGREED] Fertile window: default 5 days before ovulation through 2 days after. Editable: 1 to 10 days before, 0 to 5 days after.
- [AGREED, 2026-12-24] Ovulation is the predicted start minus the offset. Return no ovulation date when it is not after the previous cycle's start. The offset is a whole number of at least 1; the fertile window runs from ovulation minus `fertileDaysBefore` through ovulation plus `fertileDaysAfter`, with 1–10 days before and 0–5 days after.
- [ASSUMED, open] Default for the ovulation toggle.

---

## 14. Birth control

### 14.1 Methods [AGREED]
One active method: pills (combined, progestin-only), patch, vaginal ring, IUD and implant, injection. A "None" option turns birth-control calculations off.

### 14.2 Calculation capabilities [AGREED]
Pills, patch and ring support cycle calculations; IUD, implant and injection are reminder-only. Pill packs: 21/7, 24/4, 28-day combined, progestin-only, continuous. Patch: 3 weeks on, 1 off.

### 14.3 Reminders
- [AGREED] Pills: daily. Patch: weekly. IUD/implant: advance warning (default one month before, calendar picker) and scheduled-date reminders. Injection: on the date the user selects. After the scheduled date passes: send once, then prompt for the next date. Times are user-selectable per type, default 09:00 (weekday too for the patch).
- [AGREED] **Ring: the insertion date is the baseline. Removal is assumed 21 days after insertion, and reinsertion one more week after removal (28 days after insertion).** All three are editable.

### 14.4 Stop or placebo date and the 28-day cycle [AGREED, details ASSUMED]
- The user can record the date she stops the pills, begins the placebo period, or removes the patch or ring. An optional reminder (can be disabled) asks her to record it, fired on the last day of the active pills or the removal day.
- **The birth-control cycle is 28 days in total.** The stop/placebo/removal date usually falls around day 22 (after the 21 active days), and the expected period comes a configurable number of days after it (default 2, editable in Preferences), so those days are **part of the last week inside the same 28-day cycle, not added on top of it.**
- The user records the actual stop/removal date, which may be before or after the suggested one. [ASSUMED] The recorded date then sets the cycle: the period is expected recorded date + 2 (the configured number), and the next cycle's stop/removal date is recorded date + 28 (so expected periods stay 28 days apart). With no recorded date, assume a 28-day cycle from the previous one.
- Worked example [ASSUMED, to confirm]: stop recorded 22 January, so the period is expected 24 January and the next stop is expected 19 February with the next period on 21 February.
- **Main-screen buttons, only when birth-control calculations are on:** one records the actual stop/removal date (this brings the current prediction forward or delays it), the other is **Skip Period**. Labels: **Pill Stopped**, **Patch Removed** or **Ring Removed** (by method) and **Skip Period**.
- An early or delayed date affects only the current prediction; later ones follow the 28-day cycle.
- **The last-day notification must say clearly that today is the last day** (for pills: still take today's pill; for ring and patch: remove it today). Wording stays discreet and is defined in the strings file.
- **When birth-control calculations and Mikvah mode are both on:** the Veset is set automatically to Haflaga with an assumed 28-day cycle. The Veset selector is locked with a note that the Veset type cannot be changed while birth control is on, and a link to the feedback dialog in case the user thinks this is wrong. [ASSUMED] When birth-control calculations are turned off, the selector unlocks and resets to Track all.

### 14.5 Current method [AGREED]
Only the active method is stored. Switching or removing it disables the method going forward only: nothing previously calculated or scheduled is deleted, and future reminders and calculations stop.

---

## 15. Irregular bleeding and spotting [AGREED]

- Logging is a separate **"Log Spotting/Bleeding"** action, available with Mikvah mode on or off.
- The app finds the **nearest predicted period start, whether before or after the bleeding date**. If the bleeding is within one day of it, the app asks whether to record it as a period.
- Bleeding counts as a period **only if the user chooses to mark it as one**; otherwise it is a plain-text note and changes nothing. The choice can be changed later. There is no separate "include in calculations" setting.
- A bleeding marked as a period is a normal period record. With Mikvah mode on it **interrupts the clean days; when she marks that period as ended, a new Hefsek is assumed** (see 10.2). With Mikvah mode off there are no clean days or Mikvah calculations to affect.

## 16. Flow tracking [AGREED]

Optional. A "Track Flow" toggle in Preferences reveals three sub-toggles: "General" (the 1 to 5 flow scale), "Pads" and "Tampons" (separate daily counts, max 99). One value per day, edited with the period. No reminders. Data is kept (hidden) if the option is turned off. Display and statistics only.

## 17. Notes [AGREED]

One plain-text note per day, at most 1,000 characters, purged under retention, shown as a calendar marker. No mood or symptom tracking.

---

## 18. Pregnancy mode [AGREED]

- When on: **predicted periods, ovulation and fertile-window predictions are cleared for future months, and ALL reminders are paused**: expected period, ovulation, Veset, clean-day, Mikvah, health (breast exam and Pap smear) and every birth-control reminder. In-progress clean-day marks and the Mikvah prediction are **not** cleared; they stay visible, but their reminders are paused too. Existing history is unchanged.
- **The predicted-period card is replaced by a "last period" card** showing the start date of the last period (the date the pregnancy is assumed to be counted from). **The card keeps this pre-pregnancy date even after a period is logged during the pregnancy.**
- Periods and bleeding can still be tracked. With Mikvah mode on, minimum period days, clean days and Mikvah predictions are calculated as if the period were not during a pregnancy. The "mark as period" choice (15) stays available. [AGREED, 2026-12-25]
- [AGREED, 2026-12-24] On leaving pregnancy mode, predictions remain paused only if the latest recorded period began more than 60 days before the pregnancy's end date; a period logged during pregnancy counts as the latest period. No special marking of the pregnancy's end is required. Otherwise predictions resume. The previous cycle length and ovulation offset are the starting basis. The Veset resets to Track all (it can then be selected manually). Reminders resume when pregnancy mode is turned off; a reminder whose scheduled date passed during pregnancy is not sent retroactively [ASSUMED].
- [AGREED, 2026-12-24] No pregnancy start date is required for resuming predictions; use the recorded pregnancy end date and latest period.

## 19. Health reminders [AGREED]

- Breast self-exam monthly; Pap smear every three years, with an advance warning one month before and a scheduled-date reminder. None on by default. **Both are paused during pregnancy mode** (see 18).
- Enabling asks for the last completed date, with an "unknown" option (scheduled from the enable date). The next scheduled date is the last completed date plus the interval. Only the latest completion is stored.
- **Missing days:** if the target day does not exist (a completion on 31 January makes the next one 28 February in a non-leap year), the last day of that month is used, and that day (the 28th) is used for future months unless the user changes it in settings.

## 20. Sunset and location

### 20.1 Sunset [AGREED]
- Sunset only, no other Zmanim. **Informational only**: described in the app as information, not a ruling for halachic decisions.
- **Calculation: the sun's center 0.833° below the horizon, matching the Shkiah time published by Chabad.org.** [ASSUMED] Tests compare against reference times from Chabad.org for several cities, within one minute.
- **A simple sunset icon on the calendar screen** opens the sunset time for the selected day (today by default). Sunset also appears on period entry and day detail. The user still chooses day or night manually.

### 20.2 Location selection [AGREED]
- **Every time sunset is requested, a dialog tells the user which location will be used and asks first**: saved location preselected (one tap to confirm), or search, or use the current location. The app never uses location silently.
- Search by **city or zip code** (online). Only the typed text is sent; the provider also sees the device's IP address, and the dialog says so. Current location uses foreground permission, is shown as "Current location", and is not sent anywhere. [ASSUMED] Open-Meteo geocoding; verify it handles postal codes in the target countries.
- Coordinates and the location's timezone are stored locally. Without a connection and without a saved location, the sunset time is unavailable and the dialog says why.

### 20.3 Timezone [AGREED]
The phone's current timezone is used when traveling; a stored period stays fixed to the timezone in which it was entered. [ASSUMED] Dates are stored as plain calendar dates with the entry timezone ID as metadata only; the phone's timezone affects only "today" and when reminders fire.

---

## 21. Notifications

Discreet wording, not customizable; tapping opens the app on the relevant day, no action buttons. One global toggle plus a toggle per type. Android delivery may be a few minutes late. **All reminders are paused while pregnancy mode is on** (see 18).

### 21.1 Clean-day reminders [AGREED]
Morning and evening during the seven clean days at user-selected times, fixed clock times (not sunset). The user chooses to keep the clock times all year, or adjust them at daylight saving changes so the absolute time stays fixed.

### 21.2 Birth-control reminders: as in 14.3 and 14.4.
### 21.3 Health reminders: as in 19.

### 21.4 Permissions [AGREED]
If denied, notifications are disabled with a note under the toggle. If granted later, only future reminders are scheduled; missed ones are never sent late.

### 21.5 Rescheduling [AGREED]
Changes to periods, Hefsek, Mikvah dates, birth-control dates and other relevant records reschedule affected notifications. Reminders keep the same local clock time across timezones and survive reboots where the OS supports it.

### 21.6 Defaults [AGREED]
**On by default:** expected period, Veset days (day before and day of), earliest Hefsek date, Mikvah date, with configurable advance warning. **Off by default:** fertile window. **When Mikvah mode is off, all Mikvah-related notifications are disabled and hidden.** **Night onah:** reminders are unchanged (the day before and the day of). Veset marker dates, reminder dates, and scheduled-date text use the engine's shared onah-to-calendar-day function: the normalized date for a day onah and the preceding calendar day for a night onah.

---

## 22. Calendar and main interface [AGREED]

The layout follows the reference screenshots from an earlier version of the app (`docs/reference/`, described in `ui-screens.md`), which are the source of truth for the interface:
- Pink marks periods, blue Mikvah, purple ovulation. Filled circles are recorded, outlined circles are predicted. Predicted and confirmed day markers are circles on first render and remain circles. The selected day has a rounded black square outline. [AGREED, 2026-12-25]
- Display-only cards on top: **Next Period** beside **Predicted Mikva** when Mikvah mode is on; without Mikvah mode, Next Period fills the row. When ovulation tracking is on, a **Fertile Window** card appears below the row (the ovulation day in large type, the window range smaller below it). There is **no "today's status" card**. A sunset icon is on the left of the header and a menu to Preferences on the right.
- [AGREED, 2026-12-25] Next Period uses one engine prediction and shows its start date and length; today is labeled “Today” and a past date says “past the scheduled date”. With no recorded periods it shows “Add a period to see predictions”. When Track all is undetermined, the pink card header is **Next Onah**; map each candidate to its shared onah-to-calendar day and show the earliest candidate on or after today, labeling its onah Eve or Day; if candidates share that day, prefer the Day onah. If all candidates have passed, show the latest candidate and the past-scheduled-date wording. A selected or established Veset type uses the **Next Period** header. When predictions pause for an ongoing pregnancy, the card is replaced by **Last period**, using the latest period start before pregnancy began, or the latest period start if none began before it. It is not shown when paused awaiting a new period.
- [AGREED, 2026-12-25] Card dates (Next Period, Last period, Next Onah and Predicted Mikva) use localized Gregorian day and month only, without a year. Date text uses 24sp (up from 20sp) with shrink-to-fit on one line in the half-width cards. Onah and past-date labels are localized.
- [AGREED, 2026-12-25] Predicted-period marks are outlined pink from the predicted start for its predicted length, including past dates. A recorded or assumed period mark takes priority. Do not draw predicted-period marks for no-period, Last period, Next Onah, or paused states.
- [ASSUMED] The period card uses a light rose fill with a period-colored outline, adjusted to a darker rose fill in dark mode.
- [AGREED, 2026-12-23] The Mikva display is one blue card with an unchanged “Predicted Mikva” header. Before clean days begin, it shows the predicted Mikva date large, with nothing beneath it. During clean days it keeps the predicted Mikva date large and adds a smaller grey localized “Clean day N of 7” line. On the confirmed Mikva day it shows “Tonight” large and “7 of 7” smaller and grey. The card does not change to a white background or change its header. A Hefsek restart updates the displayed dates/count from the period dates.
- When the Mikva date is today for an unconfirmed period, preserve the current “Tonight” display without a count. After the Mikva day, preserve the current calculated-date display. These states remain as specified.
- Clean days are soft grey filled circles and are never predicted; the fertile window is a soft purple band. Period and Mikva markers are filled when recorded and outlined when predicted.
- Every Veset prediction is a half-circle marker: day onah uses the top half of its cell; night onah uses the bottom half. The marker appears on the calendar day returned by the shared onah-to-calendar-day function (spec 21.6).
- [AGREED, 2026-12-24] Veset markers are outlined with the predicted-period color and no fill. For an established or manually selected type, mark its next predicted date from the same Veset decision used for the Next Period card, including a Haflaga fallback to Beinonit; show it on the first day of the predicted period even when that date has passed. Under undetermined Track all, derive and draw every available candidate (up to three) from current history on each render, including past dates; candidates sharing a displayed day and onah are drawn once. A day-onah marker coincides with the predicted period's first day and replaces that day's full predicted outline with only the top-half outline; later predicted days keep full outlines. A night-onah marker appears on the day before the predicted start, and the predicted start retains its full outline. Keep the half-circle visible with a predicted Mikva mark, whose outline is blue. Hide the half-circle when that day has an entered period (recorded or assumed), clean-day or recorded Mikva mark. Draw no Veset markers when Mikvah mode is off, predictions are paused, or there are no periods.
- Buttons below the calendar are dynamic: Add Period (always; the dialog defaults to the selected day), Ovulation (edit the day or window; ovulation tracking on), and, only when birth-control calculations are on, the stop/removal-date button (Pill Stopped, Patch Removed or Ring Removed, by method) and Skip Period.
- [AGREED, 2026-12-25] The calendar's Today button scrolls to the current month and selects today without opening a period editor, Hefsek prompt, day dialog, or other action. Tapping the day cell itself retains its existing behavior.
- Selecting a day marked as a period opens the **Edit Period dialog**: start and end dates and, for each day, the flow, spotting/bleeding and notes. Marking the period as ended there is what assumes the Hefsek.
- Tapping a day that is not a period opens a small dialog with **Add Period**, **Add Note** and **Log Spotting/Bleeding**. In Mikva mode, tapping an eligible non-period date uses the existing Hefsek flow and offers **"Mark as Hefsek"** and **"Mark as first clean day"**. Ineligible dates keep their current behavior. [AGREED, 2026-12-27]
- A Period History list on the main screen (toggle "Show List View on Main Screen") shows the last three period start dates and their lengths in days.
- Preferences is dynamic: a sub-option appears only when its main toggle is on.
- [AGREED, 2026-12-24] Preferences is reachable from the calendar header and shares the first-run `MikvaSettingsControls`. The Mikva toggle and Tradition changes save immediately and never call Veset evaluation or change stored periods or `vesetSelection`. When Mikvah mode is off, the card and Mikvah/clean-day marks are hidden while period marks and period entry remain available.

## 23. Onboarding and tutorial [AGREED]

**First-run setup comes first, then the tutorial**, so the tutorial can appear in the user's language and reflect whether Mikvah mode is on. The tutorial is skippable and can be reopened from Settings. Setup covers language, Mikvah mode and tradition, birth control, location (optional) and previous periods (optional).

First-run Mikva controls use the same shared toggle and Tradition controls as Preferences: the Tradition row appears immediately below the toggle only when Mikva mode is on. [AGREED, 2026-12-23]
[AGREED, 2026-12-24] Preferences contains Mikva controls, language, Veset, About and privacy, and Delete all data.

## 24. Date and keyboard behavior [AGREED, 2026-12-23]

All date fields use one shared wheel picker with a day, localized month-name, and year wheel. The year range is the current calendar year minus five through the current calendar year plus one, inclusive; pass the current date into the picker. Changing month or year clamps the selected day to the last day of the target month. Cancel discards the wheel draft. Done applies it to the form, and nothing is committed to stored data until the form is saved. An unset period end remains “Not set” until the picker is Done; opening it starts on that period's assumed end date. No keyboard date entry is used.

## 25. Feedback [AGREED]

Opens the device email app with a prefilled message. **Recipient: a placeholder constant until the real address is set. Subject defaults to "feedback for Time-li".** The message includes app version, phone model and OS version; no tracking data. If no mail app exists, show the address to copy. The feedback dialog is also linked from the Veset note in 14.4.

## 26. History and statistics

### 26.1 History [AGREED]
Period and cycle history for the last 50 periods. [AGREED, 2026-12-25]

### 26.2 Statistics [AGREED]
- Based on the last six relevant confirmed periods (five cycles); pregnancy gaps, skipped periods and gaps over 60 days are excluded. A bleeding counts only if the user marked it as a period.
- Average cycle length, average period duration, shortest and longest cycle, shortest and longest period, period regularity ("regular" when the spread between shortest and longest cycle is 7 days or less; shown with at least three cycles). No yearly period count.
- **No bar chart.** Cycle history is a list showing each period's **start date, period length (days) and cycle length (days)**.
- When ovulation tracking is on: average ovulation day and average time between ovulation and the next period, even if no dates were edited.

---

## 27. Settings: disclaimers, data explanation, feedback [AGREED]

At the bottom of Settings, grouped around Feedback:
- **Disclaimer** (privacy and general): predictions are a tool, not medical or halachic advice.
- **Halachic disclaimer, shown when Mikvah mode is on:** the app does not make halachic decisions; when a question arises, ask a yoetzet halacha (or a rabbi), with a link to yoatzot.org.
- **"Your data" section:** a simple, concise explanation of every item used or collected: tracking records and settings (stored on the phone only), saved location (city and coordinates, on the phone), location search text (sent to the search provider, which also sees the IP address), current location (used only when chosen, never sent), notifications (scheduled on the phone), and the feedback email (app version, phone model, OS version, only when she sends it).
- **Support link:** "Buy the Developer a Coffee" in Preferences > About opens buymeacoffee.com/rabr in the browser. The app sends nothing to it, and the "Your data" text says so.
