# Open questions (revision 3, 2026-12-22)

Everything answered is merged into `spec.md`. What is really still open is short. Do not implement a rule tagged [OPEN] until it is answered.

## 1. Veset items pending review or a later step

- Review `veset-test-tables.md` before its generated expected dates are treated as final.
- [ASSUMED] Candidate omission: Beinonit/Chodesh can be suggested from the latest period; Haflaga needs a latest eligible or manually included non-30-day interval.
- [ASSUMED] `includeGapBefore?: boolean` is placed on the later `PeriodRecord` and only affects non-pregnancy intervals over 60 days.
- [ASSUMED] Pregnancy-episode recording and persistence are not defined. The engine receives episodes as inputs; storage integration needs separate approval.
- [ASSUMED, pending approval at the storage step] Add `Settings.vesetSelection` and persist pregnancy episodes in one approved migration. No settings/schema change is part of the engine task.
- [OPEN] Decide the trigger and wording for a notice after a period is edited or purged in the UI step.

The Veset selection rules, counting convention, Adar sequence, onah behavior, and interval evaluation were confirmed by the owner on 2026-12-22. No unresolved halachic rule is being implemented by inference.

## 2. Defaults I am using unless you object

These were my suggested answers and you did not object. They are tagged [ASSUMED] in the spec.
- Default Veset when Mikva mode is turned on: Track all.
- Birth-control cycle: 28 days in total; a stop recorded earlier or later than day 22 shifts the cycle (stop on 22 January gives a period on 24 January, the next stop on 19 February).
- After birth control is turned off, the locked Veset (Haflaga) unlocks and resets to Track all.
- Spotting: the app finds the nearest predicted start (before or after) and asks "record as a period?" only when the bleeding is within one day of it; otherwise it is a note that can be marked as a period later.
- Editing an ovulation date on a past cycle changes only that record; on the current or next cycle it sets the offset for future cycles.
- The ovulation toggle is on by default.
- When the tradition is changed later in Preferences, the assumed period length follows it.
- Pregnancy mode: no start-date question; after pregnancy, reminders resume, and a reminder whose scheduled date passed is not sent late.
- The generated Chodesh and Cheshvan/Kislev tables use `@hebcal/core`; owner review is pending before expected values are final.

## 3. Other items

- **Feedback email:** still a placeholder in `src/config.ts`. Replace it before release.
- **Sunset reference:** send two or three Chabad.org Shkiah times (city, date, time) to use as test cases; otherwise I will check Chabad.org's published method when I build it.
- **Zip codes:** I will verify that Open-Meteo handles postal codes for your countries before building the location search.
- **Birth-control notification wording** (draft for approval): pills "Last day of this pack. Take today's pill."; ring or patch "Last day. Remove today."
- **Translations:** the French, Russian and Hebrew texts are drafts and need a native review, especially the Mikva terms.

## Template for worked examples

```
### Example <n>: <rule>
Tradition: Ashkenazi | Sephardi, Mikva mode on
Inputs: period start <date> (night: yes/no), end <date or "assumed">, restarts <dates>
Expected: earliest Hefsek <date>; first clean day <date>; Mikva date <date>
Approved by: <name>, <date>
```
