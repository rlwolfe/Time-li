# Veset Hebrew-calendar test tables

Generated with `@hebcal/core` 6.17.2 through `src/engine/hebrewCalendar.ts`.
The generated dates and expected-next-date values are **provisional until the
owner reviews this table**. Tests that use these rows carry the same review
notice. These tables are not independent halachic rulings.

## Complete Hebrew year 5780: Cheshvan and Kislev both 30 days

### Starts on day 1

| Gregorian start | Hebrew start | Expected next date (Gregorian; Hebrew) |
|---|---|---|
| 2019-09-30 | 1 Tishrei 5780 | 2019-10-30; 1 Cheshvan 5780 |
| 2019-10-30 | 1 Cheshvan 5780 | 2019-11-29; 1 Kislev 5780 |
| 2019-11-29 | 1 Kislev 5780 | 2019-12-29; 1 Tevet 5780 |
| 2019-12-29 | 1 Tevet 5780 | 2020-01-27; 1 Sh'vat 5780 |

With four period starts through 1 Tevet, the three intervals are all 30 days:
Beinonit and Chodesh predict the same dates. The fifth start, 1 Sh'vat, creates
a 29-day fourth interval; the latest three intervals then leave Chodesh as the
unique supported type.

### Starts on day 30 (fallback as needed)

| Gregorian start | Hebrew start | Expected next date (Gregorian; Hebrew) |
|---|---|---|
| 2019-10-29 | 30 Tishrei 5780 | 2019-11-28; 30 Cheshvan 5780 |
| 2019-11-28 | 30 Cheshvan 5780 | 2019-12-28; 30 Kislev 5780 |
| 2019-12-28 | 30 Kislev 5780 | 2020-01-26; 29 Tevet 5780 |
| 2020-01-26 | 29 Tevet 5780 | 2020-02-24; 29 Sh'vat 5780 |

The third interval is 29 days, so Beinonit is ruled out after the fourth period.
Chodesh follows the 30th-to-29th fallback into Tevet.

## Leap year 5784: Adar sequence

| Gregorian start | Hebrew start | Expected next date (Gregorian; Hebrew) |
|---|---|---|
| 2024-02-09 | 30 Sh'vat 5784 | 2024-03-10; 30 Adar I 5784 |
| 2024-03-10 | 30 Adar I 5784 | 2024-04-08; 29 Adar II 5784 |
| 2024-04-08 | 29 Adar II 5784 | 2024-05-07; 29 Nisan 5784 |

Adar II has 29 days; a 30th is not a valid input date. The 30th fallback is
exercised by the Adar I to Adar II transition above.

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
