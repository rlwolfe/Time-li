# Veset requirements: proposed worked examples

**Status: awaiting owner review.** These examples are proposals for resolving the
open details in spec section 11. They are not approved halachic rules and must
not be implemented until the owner approves or corrects them. The agreed rules
remain the rules in `spec.md`.

## Agreed rules, in brief

The Veset choice is Beinonit, Chodesh, Haflaga, or Track all Vesetot. Track all
examines the most recent cycle history, starting with three cycles and extending
to four, five, and six when multiple types remain or their predictions overlap.
It switches only when exactly one type is supported without overlap, and freezes
that choice until the user chooses Track all again. Gaps over 60 days and the
interval across a pregnancy are excluded from evaluation. Chodesh follows the
same Hebrew date in the following month, using the 29th if a target month's
30th does not exist. Beinonit is a 30-day interval; Haflaga is a repeating
non-30-day interval; both also require that Hebrew start dates do not coincide.
While Track all has not established a type, it shows the three possible next
start dates as suggestions, with no predicted period length.

## Proposed examples and questions

### Example 1: Counting intervals and inclusive counting

**Proposal:** Treat an interval as the Gregorian date difference between two
normalized starts, not as an inclusive count of both endpoint days. Add the
interval to the normalized start to predict the next date. For a night start,
normalize that start to the following calendar day before measuring or adding
the interval. Thus "30" means `daysBetween(start, nextStart) === 30`.

**Tradition:** Ashkenazi; same interval convention proposed for Sephardi.
**Inputs:** Day starts on 2026-01-01 and 2026-01-31; both daytime starts.
**Expected:** Date difference is 30 days. Beinonit predicts 2026-01-31 from
2026-01-01. It is not 2026-01-30 (the 30th day when counting Jan 1 inclusively).
For Haflaga, two successive eligible intervals of 30 days would not qualify,
because spec 11.4 excludes 30-day intervals from Haflaga.
**Approved by:** Pending.

**Night-start follow-up:** If the period began the night of 2026-01-01, its
normalized start is 2026-01-02. Under the proposal, a 30-day Beinonit date is
2026-02-01. Please confirm that this is the intended Gregorian scheduled date.

### Example 2: What "supports" means and how many cycles are compared

**Proposal:** Interpret three cycles as three complete start-to-start intervals,
requiring four period starts. A type is supported only when its identification
condition holds on every eligible interval in that evaluation window. For
Beinonit, every interval is 30 days. For Haflaga, every interval has the same
non-30-day length and the Hebrew starts do not coincide. For Chodesh, each
successive normalized start matches the same Hebrew day in the next Hebrew
month, subject to the approved Adar mapping in Example 6. Ignore unsupported
types, then apply overlap checking. If more than one type remains or there is
overlap, extend the window by one complete interval at a time, up to six
intervals (seven period starts).

**Tradition:** Ashkenazi; same evidence-window proposal for Sephardi.
**Inputs:** Eligible daytime period starts: 2026-01-01, 2026-01-31,
2026-03-02, 2026-04-01.
**Expected:** The three intervals are 30, 30, and 30 days. Beinonit is
supported; Haflaga is not, because 30 is excluded. Chodesh support still depends
on the Hebrew-calendar mapping and whether its date condition also holds.
**Approved by:** Pending.

**Question:** Does "three cycles" mean three intervals (four starts), as
proposed, or three period records (two intervals)? The same question applies
when advancing the window to four, five, and six cycles.

### Example 3: Prediction overlap

**Proposal:** Compare the next scheduled start date calculated for each
supported Veset type for the same forecast occurrence. There is an overlap only
when two or more types produce the identical `CalendarDate`; dates on adjacent
days do not overlap. Overlap blocks automatic establishment even if only one
type otherwise qualifies.

**Tradition:** Ashkenazi.
**Inputs:** For the same next forecast occurrence, Beinonit predicts
2026-06-10, Chodesh predicts 2026-06-10, and Haflaga predicts 2026-07-10.
**Expected:** Beinonit and Chodesh overlap on 2026-06-10, so no type is
established at this evaluation. The 2026-07-10 prediction is not part of that
overlap.
**Approved by:** Pending.

**Question:** Should overlap be checked only between types' next scheduled
dates, or across every candidate date in the comparison window (including
dates corresponding to different cycles)?

### Example 4: Establishment, freezing, and reevaluation

**Proposal:** A type is established when one and only one type is supported
after applying the approved evidence-window rule, and its next scheduled date
does not overlap another supported type's date. Record the establishment
decision and its evidence boundary. Later periods may update that type's
predictions but do not rerun automatic selection or silently change the frozen
choice. Choosing Track all again explicitly clears the prior establishment and
starts evaluation from the then-available history.

**Tradition:** Sephardi.
**Inputs:** Track all evaluates the approved minimum window and finds only
Beinonit supported, with no overlapping prediction. A later period's dates would
otherwise make Chodesh the only supported type.
**Expected:** Beinonit is established in the first evaluation and remains the
selection after the later period. If the user selects Track all again,
evaluation restarts and may establish Chodesh from the then-available history.
**Approved by:** Pending.

**Question:** Is a manually selected Beinonit/Chodesh/Haflaga treated as frozen
immediately, with no automatic evaluation, until Track all is explicitly
chosen? This appears consistent with "Evaluation runs only under Track all" but
is not stated as a complete transition rule.

### Example 5: Track all before establishment and after six cycles

**Proposal:** When no type is established, return one next scheduled date per
type as a suggestion, mark only its first day, and attach no predicted period
length. If all six evaluated cycles still leave several types or an overlap,
keep the selection at Track all and continue returning those three suggested
dates. Do not select a "best" type by tie-break.

**Tradition:** Ashkenazi.
**Inputs:** Track all is selected; there is not yet enough history to establish
a type. The next suggested dates are 2026-06-10 (Beinonit), 2026-06-12
(Chodesh), and 2026-06-15 (Haflaga).
**Expected:** Return all three dates as suggestions; mark only 2026-06-10,
2026-06-12, and 2026-06-15 respectively as first-day suggestions; return no
length for any. In a separate case with six evaluated cycles and no unique
non-overlapping result, keep Track all and continue this output.
**Approved by:** Pending.

**Question:** Does "all three possible start dates" mean exactly one upcoming
date per type, as proposed, or multiple future dates for each type?

### Example 6: Hebrew month edges, 30th fallback, and Adar

**Already specified:** If a date is the 30th and the following month has only
29 days, use the 29th. Do not subtract an extra day when the target date exists.
The test set must include Elul to Tishrei, Adar I/II in leap years, the 30th
fallback, and Cheshvan and Kislev both having 30 days.

**Proposal for the agreed 30th fallback:** A Chodesh start on a Hebrew month's
30th predicts day 29 in the following Hebrew month when that month has only
29 days; if that month's 30th exists, predict day 30.

**Tradition:** Ashkenazi.
**Inputs:** A period starts on day 30 of a Hebrew month; the following Hebrew
month has 29 days.
**Expected:** The Chodesh scheduled date is day 29 of that following Hebrew
month. If the following month has 30 days, it is day 30 instead.
**Approved by:** Pending confirmation of example and month conversion.

**Unresolved Adar question:** In a leap year the calendar has Adar I and Adar
II, but spec 11.3 does not say which is the "following month" for a Chodesh
date when the next year has a different leap status, nor which Adar is the
counterpart when moving between leap and non-leap years. Please specify the
mapping, including whether Ashkenazi and Sephardi use the same mapping. No
mapping is proposed here because choosing one would introduce an unapproved
halachic rule.

**Cheshvan/Kislev case required by the spec:** A generated table must show the
Gregorian start, Hebrew date, and expected next date for a sequence in which
both Cheshvan and Kislev have 30 days. The agreed test target is that the type
is not determinable until after the fifth period. The precise start sequence,
which competing types remain at each step, and what "after the fifth period"
means for the number of complete intervals still need confirmation against the
generated table.

### Example 7: Night starts across Veset types

**Proposal:** Apply the spec 9.1 next-day normalization to the start used by
all three Veset types: Gregorian interval measurement and date addition for
Beinonit/Haflaga, and Hebrew-date conversion and next-month lookup for Chodesh.
Keep the original civil date and night flag as the recorded period; normalization
is calculation-only.

**Tradition:** Sephardi.
**Inputs:** Civil start 2026-01-01, started at night; the next period starts
during daytime on 2026-01-31.
**Expected:** Normalized starts are 2026-01-02 and 2026-01-31, an interval of
29 days. Under the proposal this interval is not a 30-day Beinonit interval.
The Chodesh calculation likewise uses the Hebrew date for 2026-01-02. A
prediction is expressed as the Gregorian date corresponding to the normalized
calculation date.
**Approved by:** Pending.

### Example 8: Gregorian month/year ends and leap day

**Proposal:** Do Gregorian interval arithmetic on `CalendarDate` day numbers,
without month clamping; a Veset interval adds an exact number of days. Hebrew
month transitions for Chodesh are handled by the Hebrew-calendar adapter, not
Gregorian month arithmetic.

**Tradition:** Ashkenazi.
**Inputs:** Beinonit start 2024-12-31, interval 30 days; separately, start
2024-01-30, interval 30 days.
**Expected:** Scheduled dates are 2025-01-30 and 2024-02-29 respectively.
They are exact 30-day differences, not "same Gregorian day next month."
**Approved by:** Pending.

### Example 9: Insufficient history

**Proposal:** Do not evaluate a type until the configured minimum number of
eligible complete start-to-start intervals is available. While insufficient,
return Track all with the three suggested first-day dates and no lengths.

**Tradition:** Sephardi.
**Inputs:** Two recorded period starts, 2026-01-01 and 2026-01-31; one complete
interval.
**Expected:** No type is established; return the three suggested next dates
with no predicted length.
**Approved by:** Pending.

**Question:** Confirm the minimum evidence count from Example 2, and whether
history before a gap can combine with history after it.

### Example 10: Long gaps and a pregnancy interval

**Proposal:** Exclude an interval over 60 days from every Veset evaluation and
from the interval sequence used to identify a repeated pattern. Do not create a
synthetic cycle across that gap. Exclude an interval spanning any time when
pregnancy mode was active. Retain the surrounding period records, but do not use
the pregnancy-spanning interval as evidence.

**Tradition:** Ashkenazi.
**Inputs:** Period starts 2026-01-01, 2026-03-10 (68 days later), and
2026-04-07; separately, two starts straddling a pregnancy-mode period.
**Expected:** The 68-day interval and the pregnancy-spanning interval contribute
no Beinonit, Chodesh, or Haflaga evidence. The 28-day interval after the long
gap is eligible on its own, but under the proposal it cannot be paired across
the excluded interval to establish a repeating interval.
**Approved by:** Pending.

**Questions:** Spec 11.5 says the user can include a long gap manually, but no
input, persisted marker, or behavior is defined. What does "include manually"
mean? How will the pure engine be told which interval crossed pregnancy mode
(for example, explicit pregnancy intervals or per-period metadata)? The current
`PeriodRecord` has neither field.

### Example 11: Output and persistence boundary

**Proposal:** Keep calculation output as a decision object, not as hidden
mutation. A possible shape is: current selection (`trackAll` or a Veset type),
whether a type is established, the evaluation boundary/evidence used, and one
next candidate date per type with its suggested/selected status and optional
predicted length. In Track all with no establishment, all three candidates are
suggestions and have no length.

**Tradition:** Ashkenazi.
**Inputs:** Track all has insufficient evidence; candidates are 2026-06-10,
2026-06-12, and 2026-06-15.
**Expected:** A result object exposes the current Track all state and all three
candidate dates as suggestions, with no period lengths. A caller can persist
the selected/established choice separately; calculations themselves do not
write storage.
**Approved by:** Pending.

**Question:** `Settings` in `src/engine/types.ts` currently has no selected
Veset field. Persisting the choice/frozen establishment will require a new
settings field or an equivalent approved storage shape. Please approve the
field and its representation before any change to types or storage. The
decision object's exact public shape should also be approved.

### Example 12: Tradition and identical rule behavior

**Proposal:** Apply the same Beinonit, Chodesh, and Haflaga identification rules
for Ashkenazi and Sephardi unless the owner supplies a tradition-specific
Veset rule. Tradition continues to be passed with the input so approved
differences can be represented if required.

**Tradition:** Compare Ashkenazi and Sephardi.
**Inputs:** Same recorded starts, night flags, pregnancy intervals, and Hebrew
calendar dates under each tradition.
**Expected:** The same Veset candidates and selection for both traditions
unless a distinct rule is approved. Period minimum duration remains governed
separately by spec 9.2.
**Approved by:** Pending.

## Implementation boundary pending answers

The pure engine can receive periods, a Hebrew-calendar adapter, and explicit
context; however, pregnancy-crossing intervals and the selected/frozen Veset
need data inputs that are not currently present in `PeriodRecord` or `Settings`.
No types, storage, calculation code, or agreed spec rules have been changed in
this requirements phase.
