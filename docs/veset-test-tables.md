# Veset Hebrew-calendar test tables

Generated with `@hebcal/core` 6.17.2 through `src/engine/hebrewCalendar.ts`.
The generated dates and expected-next-date values are **provisional until the
owner reviews this table**. Tests that use these rows carry the same review
notice. These tables are not independent halachic rulings.

## Calendar data

### Hebrew year 5780: starts on 1 Tishrei

| Gregorian start | Hebrew start | Expected next date (Gregorian; Hebrew) |
|---|---|---|
| 2019-09-30 | 1 Tishrei 5780 | 2019-10-30; 1 Cheshvan 5780 |
| 2019-10-30 | 1 Cheshvan 5780 | 2019-11-29; 1 Kislev 5780 |
| 2019-11-29 | 1 Kislev 5780 | 2019-12-29; 1 Tevet 5780 |
| 2019-12-29 | 1 Tevet 5780 | 2020-01-27; 1 Sh'vat 5780 |

### Hebrew year 5780: starts on 1 Elul before Tishrei

| Gregorian start | Hebrew start | Expected next date (Gregorian; Hebrew) |
|---|---|---|
| 2019-09-01 | 1 Elul 5779 | 2019-09-30; 1 Tishrei 5780 |
| 2019-09-30 | 1 Tishrei 5780 | 2019-10-30; 1 Cheshvan 5780 |
| 2019-10-30 | 1 Cheshvan 5780 | 2019-11-29; 1 Kislev 5780 |
| 2019-11-29 | 1 Kislev 5780 | 2019-12-29; 1 Tevet 5780 |
| 2019-12-29 | 1 Tevet 5780 | 2020-01-27; 1 Sh'vat 5780 |

Cheshvan and Kislev both have 30 days in Hebrew year 5780.

### Hebrew year 5780: starts on day 30 (fallback as needed)

| Gregorian start | Hebrew start | Expected next date (Gregorian; Hebrew) |
|---|---|---|
| 2019-10-29 | 30 Tishrei 5780 | 2019-11-28; 30 Cheshvan 5780 |
| 2019-11-28 | 30 Cheshvan 5780 | 2019-12-28; 30 Kislev 5780 |
| 2019-12-28 | 30 Kislev 5780 | 2020-01-26; 29 Tevet 5780 |
| 2020-01-26 | 29 Tevet 5780 | 2020-02-24; 29 Sh'vat 5780 |

## Leap year 5784: Adar sequence

| Gregorian start | Hebrew start | Expected next date (Gregorian; Hebrew) |
|---|---|---|
| 2024-02-09 | 30 Sh'vat 5784 | 2024-03-10; 30 Adar I 5784 |
| 2024-03-10 | 30 Adar I 5784 | 2024-04-08; 29 Adar II 5784 |
| 2024-04-08 | 29 Adar II 5784 | 2024-05-07; 29 Nisan 5784 |

## Elul to Tishrei

| Gregorian start | Hebrew start | Expected next date (Gregorian; Hebrew) |
|---|---|---|
| 2024-10-02 | 29 Elul 5784 | 2024-10-31; 29 Tishrei 5785 |

## Gregorian month/year boundaries and leap day

| Gregorian start | Hebrew start | Expected next date (Gregorian; Hebrew) |
|---|---|---|
| 2024-02-29 | 20 Adar I 5784 | 2024-03-30; 20 Adar II 5784 |
| 2024-12-31 | 30 Kislev 5785 | 2025-01-29; 29 Tevet 5785 |
| 2025-01-31 | 2 Sh'vat 5785 | 2025-03-02; 2 Adar 5785 |

## Evaluation scenarios

Intervals are numbered newest first: I1 is the latest complete start-to-start
interval, I2 is the interval immediately before it, and so on. Windows begin
with I1-I3 and extend only as specified in 11.2. Support is evaluated separately
for each type; overlap is checked among supported types.

### After recording period 4 (Tevet): Tishrei-first history

Intervals newest first: I1 = 30 days (Kislev to Tevet), I2 = 30 days
(Cheshvan to Kislev), I3 = 30 days (Tishrei to Cheshvan).

Window tried: I1-I3. Support: Beinonit yes; Chodesh yes; Haflaga no. Overlap:
yes, Beinonit and Chodesh predict the same dates.

Decision: Track all remains undetermined. Reason: `overlap`
(`intervalsExamined = 3`).

### After recording period 5 (Shevat): Tishrei-first history

Intervals newest first: I1 = 29 days (Tevet to Shevat), I2 = 30 days (Kislev
to Tevet), I3 = 30 days (Cheshvan to Kislev), I4 = 30 days (Tishrei to
Cheshvan).

Window tried: I1-I3. Support: Beinonit no; Chodesh yes; Haflaga no. Overlap:
no, because only Chodesh is supported.

Decision: Chodesh established (`intervalsExamined = 3`); no undetermined reason.

### After recording period 1: Elul-first history

Intervals newest first: none. Windows tried: none (0 intervals).

Support: Beinonit, Chodesh and Haflaga are not evaluated with fewer than three
intervals. Overlap: not evaluated.

Decision: Track all remains undetermined. Reason: `notEnoughIntervals`
(`intervalsExamined = 0`).

### After recording period 2: Elul-first history

Intervals newest first: I1 = 29 days (Elul to Tishrei). Windows tried: none
(1 interval).

Support: Beinonit, Chodesh and Haflaga are not evaluated with fewer than three
intervals. Overlap: not evaluated.

Decision: Track all remains undetermined. Reason: `notEnoughIntervals`
(`intervalsExamined = 1`).

### After recording period 3: Elul-first history

Intervals newest first: I1 = 30 days (Tishrei to Cheshvan), I2 = 29 days
(Elul to Tishrei). Windows tried: none (2 intervals).

Support: Beinonit, Chodesh and Haflaga are not evaluated with fewer than three
intervals. Overlap: not evaluated.

Decision: Track all remains undetermined. Reason: `notEnoughIntervals`
(`intervalsExamined = 2`).

### After recording period 4 (Kislev): Elul-first history

Intervals newest first: I1 = 30 days (Cheshvan to Kislev), I2 = 30 days
(Tishrei to Cheshvan), I3 = 29 days (Elul to Tishrei).

Window tried: I1-I3. Support: Beinonit no; Chodesh yes; Haflaga no. Overlap:
no, because only Chodesh is supported.

Decision: Chodesh established (`intervalsExamined = 3`); no undetermined reason.

### After recording period 5 (Tevet): fresh Track all evaluation

This is a fresh Track all evaluation over all five periods, not continuation of
the Chodesh selection established at period 4. Under 11.1, that selection stays
fixed unless Track all is explicitly selected again.

Intervals newest first: I1 = 30 days (Kislev to Tevet), I2 = 30 days (Cheshvan
to Kislev), I3 = 30 days (Tishrei to Cheshvan), I4 = 29 days (Elul to Tishrei).

Window I1-I3: Beinonit yes; Chodesh yes; Haflaga no. Overlap: yes, Beinonit and
Chodesh predict the same dates. This window is undetermined with reason
`overlap` (`intervalsExamined = 3`), so evaluation extends.

Window I1-I4: Beinonit no; Chodesh yes; Haflaga no. Overlap: no, because only
Chodesh is supported.

Decision: Chodesh established (`intervalsExamined = 4`); no undetermined reason.

### After recording period 6: older irregular intervals, newest three agree

Oldest-first interval lengths are 28, 35, 28, 28, 28 days. Intervals newest
first: I1 = 28, I2 = 28, I3 = 28, I4 = 35, I5 = 28 days.

Window tried: I1-I3. Support: Beinonit no; Chodesh no; Haflaga yes. Overlap:
no, because only Haflaga is supported.

Decision: Haflaga established (`intervalsExamined = 3`); no undetermined reason.

### After recording period 5: newest interval breaks three older matches

Oldest-first interval lengths are 28, 28, 28, 35 days. Intervals newest first:
I1 = 35, I2 = 28, I3 = 28, I4 = 28 days.

Window tried: I1-I3. Support: Beinonit no; Chodesh no; Haflaga no. Overlap: no;
there are no supported types. No larger window is tried because there are no
remaining supported types or overlapping predictions to resolve.

Decision: Track all remains undetermined. Reason: `noneSupported`
(`intervalsExamined = 3`).
