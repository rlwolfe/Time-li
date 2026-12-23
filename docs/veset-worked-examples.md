# Veset worked examples

The owner approved these calculation conventions on 2026-12-22. The generated
Gregorian/Hebrew dates and expected-next-date values in
[`veset-test-tables.md`](./veset-test-tables.md) remain provisional until the
owner reviews that table.

### Example 1: Counting a 30-day interval

Tradition: Ashkenazi; same Veset rules for Sephardi
Inputs: daytime period starts 2026-01-01 and 2026-01-31
Expected: The start-to-start date difference is 30. Beinonit predicts
2026-01-31 from 2026-01-01; it is not an inclusive day-30 count of 2026-01-30.
Haflaga does not use a 30-day interval.

### Example 2: Night-start normalization and onah

Tradition: Sephardi
Inputs: period starts the night of 2026-01-01; Beinonit interval 30 days
Expected: Normalize the calculation start to 2026-01-02; the scheduled
Gregorian date is 2026-02-01 with `night` onah. The calendar marker date is
2026-01-31, the day before the normalized date.

All three Veset types use normalized starts. Chodesh converts that normalized
date to its Hebrew date. Each candidate inherits the latest period's onah.
The same marker-date function supplies the marker, reminder, and
scheduled-date-text calendar day.

### Example 3: Evidence windows and the complete 5780 year

Tradition: Ashkenazi
Inputs: period starts on 1 Tishrei, 1 Cheshvan, 1 Kislev, 1 Tevet, and 1 Shevat
in Hebrew year 5780
Expected: Through the fourth period, the three intervals are 30 days; Beinonit
and Chodesh are supported and their predictions overlap, so Track all remains.
On the fifth period, the latest three intervals leave Chodesh as the only
supported type, which is established. The window is counted in complete
start-to-start intervals: initially three intervals, then up to six. An
excluded interval breaks the consecutive evidence window.

### Example 4: Day 30 and fallback

Tradition: Ashkenazi
Inputs: starts on 30 Tishrei, 30 Cheshvan, 30 Kislev, and 29 Tevet of Hebrew
year 5780
Expected: Chodesh predicts 29 Tevet from 30 Kislev because Tevet has 29 days.
The third interval is 29 days, so Beinonit is ruled out after the fourth
period; Chodesh is established. No extra day is subtracted when the next
month's 30th exists.

### Example 5: Leap-year Adar and month sequence

Tradition: Ashkenazi and Sephardi use the same Chodesh sequence
Inputs: starts on 30 Shevat, 30 Adar I, 29 Adar II, and 29 Nisan in Hebrew year
5784
Expected: The next-month sequence is Shevat → Adar I → Adar II → Nisan.
Chodesh predicts 30 Adar I, then falls back to 29 Adar II, then predicts 29
Nisan. Adar II has 29 days, so a start on its 30th is not a valid date.
Elul advances to Tishrei of the following Hebrew year.

### Example 6: Beinonit and Haflaga support

Tradition: Ashkenazi; same support rules for Sephardi
Inputs: For the current evaluation window, compare (a) intervals 30, 30, 30
and (b) intervals 28, 28, 28
Expected: In (a), Beinonit is supported and Haflaga is not. In (b), Haflaga
is supported and Beinonit is not. Support is evaluated from intervals only;
Hebrew-start-date coincidence is handled by the overlap check, not by support.

### Example 7: Long gaps and pregnancy

Tradition: Ashkenazi
Inputs: normalized starts 2026-01-01 and 2026-03-03 (61 days apart); compare
with a pregnancy episode `{ start: 2026-02-01, end: 2026-02-28 }`
Expected: Without pregnancy, the interval is `tooLong`, unless the later
period has `includeGapBefore: true`, in which case it is `includedByUser`.
With the pregnancy episode, it is `crossesPregnancy` even when the flag is true.
Episode overlap includes both endpoints. Excluded intervals break the evidence
window. A gap of exactly 60 days is eligible.

### Example 8: Track all candidates and manual selections

Tradition: Ashkenazi
Inputs: one daytime period start 2026-01-01 and current selection Track all
Expected: Return available Beinonit and Chodesh suggestions, with no length;
omit Haflaga because it has no eligible interval. With a manually selected
Haflaga and no eligible non-30 interval, keep the selection and return no
Haflaga candidate. A manually selected type is never changed by evaluation;
selecting Track all explicitly restarts automatic evaluation.

### Example 9: Six unresolved intervals and reevaluation

Tradition: Ashkenazi
Inputs: six consecutive eligible 30-day intervals, followed by a 29-day
interval
Expected: With six 30-day intervals, Beinonit and Chodesh remain overlapping,
so Track all remains selected. On the next period, evaluate again starting at
the latest three intervals; the 30, 30, 29 window supports Chodesh alone.
Automatic evaluation never writes storage; the caller decides whether to
persist the returned selection.

## Engine output and data boundary

`VesetDecision` is a pure result with `kind`, selection, `intervalsExamined`,
and, when undetermined, one reason: `notEnoughIntervals`, `noneSupported`,
`severalSupported`, or `overlap`. Candidates carry the type, normalized
Gregorian scheduled date, onah, marker date, and suggested status; they never
carry a period length. The engine receives pregnancy episodes as input and
does not write records or settings. `Settings.vesetSelection` and pregnancy
episode storage require a separate approved storage migration.
