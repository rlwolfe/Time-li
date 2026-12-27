import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import {
  addMonthsClamped,
  calendarDate,
  toParts,
  type CalendarDate,
} from "../../engine/calendarDate.ts";
import { buildCalendarGrid } from "../../ui-logic/calendarGrid.ts";
import type { DayMarks } from "../../ui-logic/dayMarks.ts";
import { formatCalendarMonth } from "../../ui-logic/dateFormatting.ts";
import { CalendarDay } from "./CalendarDay.tsx";
import { useAppColors } from "../theme.ts";

function changeMonth(month: CalendarDate, offset: number): CalendarDate {
  const { year, month: monthNumber } = toParts(month);
  return addMonthsClamped(calendarDate(year, monthNumber, 1), offset);
}

export function MonthCalendar({
  month,
  selectedDate,
  today,
  marks,
  onMonthChange,
  onSelectDate,
  onSelectToday,
  showToday = true,
}: {
  month: CalendarDate;
  selectedDate: CalendarDate;
  today: CalendarDate;
  marks: ReadonlyMap<CalendarDate, DayMarks>;
  onMonthChange: (month: CalendarDate) => void;
  onSelectDate: (date: CalendarDate) => void;
  onSelectToday: (date: CalendarDate) => void;
  showToday?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const colors = useAppColors();
  const grid = buildCalendarGrid(month);
  const weeks = Array.from({ length: grid.length / 7 }, (_, index) =>
    grid.slice(index * 7, (index + 1) * 7),
  );
  const weekDays = Array.from({ length: 7 }, (_, index) =>
    t(`calendar.weekday.${["sun", "mon", "tue", "wed", "thu", "fri", "sat"][index]}`),
  );

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.monthHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("calendar.previousMonth")}
          onPress={() => onMonthChange(changeMonth(month, -1))}
          style={styles.navButton}
        >
          <Text style={[styles.navSymbol, { color: colors.text }]}>‹</Text>
        </Pressable>
        <Text style={[styles.monthTitle, { color: colors.text }]}>
          {formatCalendarMonth(month, i18n.language)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("calendar.nextMonth")}
          onPress={() => onMonthChange(changeMonth(month, 1))}
          style={styles.navButton}
        >
          <Text style={[styles.navSymbol, { color: colors.text }]}>›</Text>
        </Pressable>
        {showToday && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("calendar.returnToToday")}
            onPress={() => {
              const { year, month: monthNumber } = toParts(today);
              onMonthChange(calendarDate(year, monthNumber, 1));
              onSelectToday(today);
            }}
            style={[styles.todayButton, { borderColor: colors.border }]}
          >
            <Text style={[styles.todayText, { color: colors.text }]}>
              {Number(today.slice(8, 10))}
            </Text>
          </Pressable>
        )}
      </View>

      <View style={styles.weekRow}>
        {weekDays.map((weekday, index) => (
          <Text
            key={index}
            style={[styles.weekday, { color: colors.mutedText }]}
          >
            {weekday}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {weeks.map((week) => (
          <View key={week[0]!.date} style={styles.weekRow}>
            {week.map((cell) => (
              <CalendarDay
                key={cell.date}
                date={cell.date}
                inMonth={cell.inMonth}
                selected={selectedDate === cell.date}
                periodMark={marks.get(cell.date)?.period ?? null}
                predictedPeriod={marks.get(cell.date)?.predictedPeriod ?? false}
                cleanDayNumber={marks.get(cell.date)?.cleanDayNumber ?? null}
                mikvaMark={marks.get(cell.date)?.mikva ?? null}
                vesetOnah={marks.get(cell.date)?.vesetOnah ?? null}
                onPress={() => onSelectDate(cell.date)}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, gap: 12, padding: 14 },
  monthHeader: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  navButton: { alignItems: "center", height: 38, justifyContent: "center", width: 38 },
  navSymbol: { fontSize: 28, lineHeight: 32 },
  monthTitle: { flex: 1, fontSize: 18, fontWeight: "600", textAlign: "center" },
  todayButton: { alignItems: "center", borderRadius: 9, borderWidth: 1, height: 34, justifyContent: "center", width: 34 },
  todayText: { fontSize: 14, fontWeight: "600" },
  weekRow: { flexDirection: "row" },
  weekday: { flex: 1, fontSize: 12, fontWeight: "600", textAlign: "center" },
  grid: { gap: 2 },
});
