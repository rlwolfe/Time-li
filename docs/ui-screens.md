# Screens and layout (Time-li)

**Reference screenshots from an earlier version of the app:** five images in `docs/reference/`. Where this document and a screenshot disagree, the screenshot wins. Items not visible in the screenshots are marked [ASSUMED].

The screen reached from the top-right menu is called **Preferences**. Where the spec says "Settings", it means this screen. Phone, portrait; every screen works left-to-right and fully right-to-left (Hebrew). English labels spell it "Mikva"; the header reads "Time-li".

## Visual language

- **Pink = period, blue = Mikva, purple = ovulation, soft grey = clean days.**
- **Filled circle = recorded (actual). Outlined circle = predicted.** Predicted and confirmed day markers are circles on first render and stay circles. [AGREED, 2026-12-25]
- The **selected day** has a rounded black square outline. It is the default date when the Add Period dialog opens.
- With "Enable Hebrew Dates" on, each day shows its Hebrew date below the Gregorian number and the month header shows the Hebrew month or months. Card dates remain localized Gregorian day and month only, with no year. With it off (screenshot 5) only Gregorian dates are shown. **There is no fully Hebrew calendar view.**
- [ASSUMED] Dark mode uses the same hues adjusted for contrast. Filled versus outlined, not color alone, carries the meaning.

## Main screen (screenshots 1, 2 and 5)

**Header:** a sunset icon on the left (opens the sunset flow, which asks which location to use), the title "Time-li" in the middle, and a menu icon on the right that opens Preferences.

**Cards (display only, no tap action):**
1. **Next Period** (pink): predicted start date, with the predicted length below it. It says “Today” when the predicted start is today and “past the scheduled date” when it is in the past. With no periods it says “Add a period to see predictions”. When Track all has not established a Veset, the header is **Next Onah** and it shows the earliest candidate whose displayed onah day is today or later; a same-day tie favors the Day onah. If all candidates have passed, it shows the latest candidate with “past the scheduled date”. A selected or established Veset uses the **Next Period** header. During an ongoing pregnancy it becomes **Last period** and keeps the latest period start from before pregnancy began (or the latest period start if there is none before it). It is hidden while predictions are paused awaiting a new period. Dates on all cards in this row show day and month only, localized with the Gregorian calendar. The date text is 24sp (up from 20sp), stays on one line, and shrinks to fit when needed in every locale. [AGREED, 2026-12-25]
   When Haflaga needs an assumed interval because no usable interval exists, the default is 28 days. [AGREED, 2026-12-25]
2. **Predicted Mikva** (one blue card, Mikva mode only; header stays “Predicted Mikva”) [AGREED, 2026-12-23]:
   - Before clean days begin, show the predicted Mikva date large with nothing beneath it.
   - During clean days, keep the predicted Mikva date large and show a smaller grey localized “Clean day N of 7” line beneath it.
   - On the confirmed Mikva day, show “Tonight” large and “7 of 7” smaller and grey.
   - Keep the card blue in every state; it never switches to white and its header does not change. Period dates and Hefsek restarts drive these values.
   - Preserve unconfirmed “Tonight” without a count when its predicted Mikva date is today, and preserve the current calculated-date display on the day after Mikva.
The Next Period/Last period/Next Onah card sits beside Predicted Mikva in one row. With Mikva mode off, the pink card uses the full row. The half-width cards use compact date-only formatting, reduced internal padding and shrink-to-fit text so translated titles/dates stay within their card. [AGREED, 2026-12-25]

[ASSUMED] The period card uses a light rose fill and period-colored outline, with a darker rose fill in dark mode.

3. **Fertile Window**, **below the card row**, only when ovulation tracking is on: the ovulation day in large type and the window range smaller below it.

There is **no "today's status" card.**

**Calendar:** previous and next month arrows, the month name (with the Hebrew months below it when Hebrew dates are on), and a calendar icon showing today's date number. Tapping it scrolls to the current month and selects today without opening the Hefsek prompt, day dialog or another action. Tapping today's day cell itself keeps its existing behavior. Sunday is the first column. [AGREED, 2026-12-25]
- Period days: filled pink when recorded, outlined pink when predicted (a predicted period shows its whole predicted length, including past dates). A recorded or assumed period mark takes priority over a predicted mark.
- Clean days: **soft grey filled circles**. They are never predicted: they appear at once, on their expected days, when she marks the period as ended, and count as recorded with nothing to confirm. Hefsek changes recalculate clean days from the one saved Hefsek.
- Mikva date: filled blue when recorded, outlined blue when predicted.
- Ovulation: purple, outlined when predicted. The fertile window is a soft purple band. [ASSUMED]
- The selected day: rounded black square.
- **Selecting a day marked as a period opens the Edit Period dialog** (start and end dates and, for each day, flow, spotting/bleeding and notes). The end date is optional: its row says “Not set” until tapped. Entering an end date confirms the period, even when the end is in the future; leaving it blank keeps the remaining assumed period days predicted/outlined and shows no clean days. The form derives `endConfirmed` from whether an end date is entered. Edit Period offers **Clear end date**, which makes the period unconfirmed again and removes any `hefsekRestart` on that period. [AGREED, 2026-12-23]
- Whenever a period is saved with a changed start, end, confirmation state or night-start setting, the engine recomputes its original Hefsek and removes a restart that is no longer after it. [AGREED, 2026-12-27]
- Entering an end date assumes Hefsek and shows the seven clean days on their expected dates, including future days, as soft grey filled circles; the seventh is the Mikva day. There is no separate Hefsek button. [AGREED, 2026-12-23]
- **Tapping a day that is not a period** opens a small dialog: Add Period, Add Note, Log Spotting/Bleeding. For an eligible non-period date in Mikva mode, the existing Hefsek tap flow offers exactly **"Mark as Hefsek"** and **"Mark as first clean day"**. The second choice sets Hefsek to the day before the tapped date, so the clean days run from the tapped date through six days later; that last date is the Mikva day. The original Hefsek is the later of the period end and the minimum day. Neither choice can set Hefsek before that original date or after today, and the first-clean-day choice cannot use a future date. A correction remains available after the current Mikva day has passed. [AGREED, 2026-12-27]

- For a period that is not the most recent, the tapped day cannot be after that period's current Mikva day. For the most recent period the limit is the later of its Mikva day and today; because the Hefsek and the first clean day cannot be in the future, that is in practice today. [AGREED, 2026-12-27]

**Buttons below the calendar (dynamic, depend on what is enabled):**

| Button | Shown when | What it does |
|---|---|---|
| **Add Period** | always | Opens the add-period dialog with the selected day preselected as the start date. |
| **Ovulation** | ovulation tracking is on | Opens the ovulation dialog to edit the ovulation day or the fertile window. |
| **Pill Stopped** / **Patch Removed** / **Ring Removed** (by method; the screenshots call it "Change Period") | birth-control calculations are on | Records the actual stop or removal date, bringing the current predicted period forward or delaying it. |
| **Skip Period** (the screenshots call it "Edit Period") | birth-control calculations are on | Marks the predicted period as skipped. Faded when not applicable to the selected day. |

**Period History list** (when "Show List View on Main Screen" is on): the last **three** periods, each with its start date and length in days, a red dot, and a pencil icon to edit. The full history (the last 50 periods) and the statistics are on their own screen. [AGREED, 2026-12-25]

## Preferences screen (screenshots 3 and 4)

**A sub-option appears only when its main toggle is on.** Names are taken from the screenshots.

**Standing rule [AGREED, 2026-12-23]:** First-run setup and Preferences use the same shared Mikva toggle and Tradition controls, so their appearance and behavior cannot drift. The Tradition row appears immediately below the toggle only when Mikva mode is on.

**Preferences implementation status [AGREED, 2026-12-24]:** Preferences is opened from the calendar header. Steps 1–4 implement the screen shell, shared Mikva controls, saved language selection (System default, English, Français, Русский, עברית), About/privacy, and Delete all data. Language applies before startup navigation; a Hebrew/non-Hebrew direction change prompts for a normal app restart. Hebrew uses logical start/end layout and mirrored directional controls. Language is selected from a dropdown.

**General**
- Pregnancy Mode (toggle; pauses predictions and all reminders, spec 18)
- Enable Hebrew Dates (toggle; no sub-option)
- Show Multiple Future Periods (toggle): off shows one prediction, on shows six. Mikva on with Track all and no established Veset locks the count at one; the saved toggle choice is retained and applies again when a type is in force. [AGREED, 2026-12-28]
- Enable Ovulation Tracking (toggle)
- Show List View on Main Screen (toggle)
- Reminders (opens the reminders screen: global toggle with the permission note, per-type toggles and times, clean-day times and the daylight-saving choice)
- Track Flow (toggle). When on, three sub-toggles appear: **General** (the 1 to 5 flow scale), **Pads** and **Tampons** (daily counts).

**Enable Mikva Use**
- Enable Mikva Use (toggle). When on, these appear:
  - **Tradition** dropdown (shown only when Mikva mode is on): Ashkenazi (5 days), Sephardi (4 days), or Custom (1 to 7 days). Custom's whole-number picker starts at 1 [AGREED]. Its control label is “Minimum period days”; changing the choice changes the assumed period length (spec 9.2, 10.1). Chosen in first-run setup.
  - The choice sets the minimum length of period and the assumed period length; it does not change Veset calculations. [AGREED, 2026-12-25]
  - **Enable Day/Night Selection** (toggle): when off, the "began at night" option is hidden.
  - **Veset selection dropdown**: Track all Vesetot, Beinonit, Chodesh or Haflaga. The current choice is selected. Choosing a type saves it as a manual selection; choosing Track all evaluates available history and keeps Track all if no type is established. A helper explains that Track all determines the type as periods are added, while a chosen type stays until changed.
- When Mikva mode is off, all of this and every Mikva notification is hidden.
- [AGREED, 2026-12-24] Turning Mikva mode off hides the Mikva card and all clean-day/Mikva marks while preserving period marks and period entry. Toggling Mikva or changing Tradition never evaluates Veset or changes `vesetSelection` or stored period records. The effective assumed end and outlined display days can change for the latest unconfirmed period only; older unconfirmed periods keep their stored end. Display consumers use one shared derived-period helper.

**Birth Control**
- Type (none, pill, patch, ring, IUD, implant, injection).
- Calculate Period Based on Birth Control (toggle; pill, patch and ring only). When on, **Days After Birth Control Stop** appears (default **2**, editable).

**About and privacy [AGREED, 2026-12-24]**
- State that the app has no account, backend or analytics, that calculations run on the device, and that the current version makes no network requests.
- Show the feedback contact from `src/config.ts` as selectable text, including its current placeholder. Do not add an external link or describe unimplemented network behavior.

**Delete all data [AGREED, 2026-12-24]**
- The first confirmation is cancelable and changes nothing. A second confirmation precedes deleting both storage keys.
- Name all periods, notes and settings on this device, and state that deletion cannot be undone.
- On success, return to first-run setup and use System default language. On failure, retain in-memory data, show an error, and offer retry.

## Other screens (not in the screenshots)

| Screen | Contents |
|---|---|
| **Add period** | Start date, optional end date (“Not set” until tapped), and “began at night” (Mikva mode and Day/Night Selection on). Every date field uses the shared day/month-name/year wheel, which opens directly below the tapped field: between the two rows for start date, or below the end row for end date. The year range is five years back through one year ahead. Cancel discards changes; Done applies the selection to the form, and saving the form commits it. An unset end-date wheel starts on the assumed end date. [AGREED, 2026-12-25] |
| **Ovulation dialog** | Edit the predicted ovulation day (which changes the offset for future cycles) and the fertile window (default 5 days before and 2 after). |
| **Day without a period** | A small dialog with Add Period, Add Note and Log Spotting/Bleeding. |
| **Veset** (Mikva mode) | Selected in Preferences: Track all Vesetot, Beinonit, Chodesh or Haflaga (no "none"); under Track all with nothing established, available candidate dates are marked on the calendar. |
| **Birth control details** | Pack type, scheduled dates for IUD, implant and injection, reminder settings. |
| **Health reminders** | Breast self-exam and Pap smear: enable, last completed date, record completion (under Reminders). |
| **History and statistics** | The last 50 periods; statistics as a list of start date, period length (days) and cycle length (days), with averages, shortest and longest, regularity, and ovulation statistics when ovulation tracking is on. No chart. [AGREED, 2026-12-25] |
| **Location** | Saved location, search by city or zip code, current location; always asks first. |
| **First-run setup, then tutorial** | See `onboarding.md`. Mikva setup uses the same shared toggle and Tradition controls as Preferences; Tradition appears only when Mikva is on. [AGREED, 2026-12-23] |

## Markers not in the screenshots (proposed, same style)

| Marker | Meaning |
|---|---|
| Small dot | Day with a note |
| Droplet | Logged bleeding that is not a period |
| Veset mark | An outlined half circle in predicted-period pink, without fill. Day onah uses the **top half** of the cell; night onah uses the **bottom half**. A day-onah marker replaces the predicted period's first-day full outline; later predicted days keep their full outlines. A night-onah marker is on the day before the predicted start, which keeps its full outline. Under Track all, derive every available candidate from current history on each render, even if past; candidates on the same displayed day with the same onah appear once. Markers hide under entered period, clean-day and recorded Mikva marks, but remain visible with a predicted Mikva outline. No markers while Mikva is off, predictions are paused, or no periods exist. [ASSUMED] Use the full day-circle diameter for the half circle; over a predicted Mikva circle, the pink arc covers the matching arc of the blue ring while the remaining blue outline stays visible. |
| Veset marker date | Use the engine's shared onah-to-calendar-day function: the normalized date for a day onah and the preceding calendar day for a night onah. Reminder dates and scheduled-date text use this same function. |
| Pregnancy banner | Pregnancy mode is on |
