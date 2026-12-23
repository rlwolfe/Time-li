import { useEffect, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { ScrollViewInstance } from "react-native";
import { useTranslation } from "react-i18next";

import {
  daysInMonth,
  toParts,
  type CalendarDate,
} from "../../engine/calendarDate.ts";
import {
  clampWheelDateToRange,
  updateWheelDate,
  wheelYears,
} from "../../ui-logic/wheelDate.ts";
import { useAppColors } from "../theme.ts";

const ROW_HEIGHT = 44;
const VISIBLE_ROWS = 5;

export function WheelDatePicker({
  value,
  today,
  locale,
  title,
  cancelLabel,
  doneLabel,
  dayLabel,
  monthLabel,
  yearLabel,
  onCancel,
  onDone,
}: {
  value: CalendarDate;
  today: CalendarDate;
  locale: string;
  title: string;
  cancelLabel: string;
  doneLabel: string;
  dayLabel: string;
  monthLabel: string;
  yearLabel: string;
  onCancel: () => void;
  onDone: (date: CalendarDate) => void;
}) {
  const colors = useAppColors();
  const [draft, setDraft] = useState(() => clampWheelDateToRange(value, today));
  const { year, month, day } = toParts(draft);
  const years = wheelYears(today);
  const months = Array.from({ length: 12 }, (_, index) => index + 1);
  const days = Array.from(
    { length: daysInMonth(year, month) },
    (_, index) => index + 1,
  );
  const formatMonth = (monthNumber: number) =>
    new Intl.DateTimeFormat(locale, {
      month: "long",
      calendar: "gregory",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(2020, monthNumber - 1, 15)));

  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <View style={styles.wheels}>
        <WheelColumn
          label={dayLabel}
          values={days}
          value={day}
          onChange={(nextDay) =>
            setDraft((current) => updateWheelDate(current, "day", nextDay))
          }
          formatValue={String}
        />
        <WheelColumn
          label={monthLabel}
          values={months}
          value={month}
          onChange={(nextMonth) =>
            setDraft((current) => updateWheelDate(current, "month", nextMonth))
          }
          formatValue={formatMonth}
        />
        <WheelColumn
          label={yearLabel}
          values={years}
          value={year}
          onChange={(nextYear) =>
            setDraft((current) => updateWheelDate(current, "year", nextYear))
          }
          formatValue={String}
        />
      </View>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={onCancel}
          style={[styles.actionButton, { borderColor: colors.border }]}
        >
          <Text style={[styles.actionText, { color: colors.text }]}>
            {cancelLabel}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => onDone(draft)}
          style={[styles.actionButton, styles.doneButton, { backgroundColor: colors.accent }]}
        >
          <Text style={[styles.actionText, styles.doneText]}>{doneLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function WheelColumn<T extends number>({
  label,
  values,
  value,
  onChange,
  formatValue,
}: {
  label: string;
  values: readonly T[];
  value: T;
  onChange: (value: T) => void;
  formatValue: (value: T) => string;
}) {
  const colors = useAppColors();
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const foundIndex = values.indexOf(value);
  const selectedIndex = foundIndex < 0 ? 0 : foundIndex;
  const [centerIndex, setCenterIndex] = useState(selectedIndex);

  useEffect(() => {
    setCenterIndex(selectedIndex);
    scrollRef.current?.scrollTo({
      y: selectedIndex * ROW_HEIGHT,
      animated: false,
    });
  }, [selectedIndex, values.length]);

  const indexAtOffset = (offset: number) =>
    Math.min(
      values.length - 1,
      Math.max(0, Math.round(offset / ROW_HEIGHT)),
    );
  const updateCenter = (offset: number) => {
    const index = indexAtOffset(offset);
    setCenterIndex(index);
    const nextValue = values[index];
    if (nextValue !== undefined) onChange(nextValue);
  };

  return (
    <View style={styles.column}>
      <Text style={[styles.columnLabel, { color: colors.mutedText }]}>{label}</Text>
      <View style={styles.wheel}>
        <ScrollView
          ref={scrollRef}
          nestedScrollEnabled
          snapToInterval={ROW_HEIGHT}
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.wheelContent}
          onScroll={(event) => {
            const index = indexAtOffset(event.nativeEvent.contentOffset.y);
            setCenterIndex(index);
          }}
          scrollEventThrottle={16}
          onScrollEndDrag={(event) =>
            updateCenter(event.nativeEvent.contentOffset.y)
          }
          onMomentumScrollEnd={(event) =>
            updateCenter(event.nativeEvent.contentOffset.y)
          }
        >
          {values.map((entry, index) => (
            <View key={entry} style={styles.wheelItem}>
              <Text
                numberOfLines={1}
                style={[
                  styles.wheelText,
                  {
                    color: index === centerIndex ? colors.text : colors.mutedText,
                  },
                  index === centerIndex && styles.selectedWheelText,
                ]}
              >
                {formatValue(entry)}
              </Text>
            </View>
          ))}
        </ScrollView>
        <View
          pointerEvents="none"
          style={[
            styles.selection,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              top: ROW_HEIGHT * Math.floor(VISIBLE_ROWS / 2),
              height: ROW_HEIGHT,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: 14, borderWidth: 1, gap: 12, padding: 12 },
  title: { fontSize: 16, fontWeight: "600", textAlign: "start" },
  wheels: { flexDirection: "row", gap: 8 },
  column: { flex: 1, gap: 4 },
  columnLabel: { fontSize: 12, textAlign: "center" },
  wheel: { height: ROW_HEIGHT * VISIBLE_ROWS, overflow: "hidden", position: "relative" },
  wheelContent: { paddingVertical: ROW_HEIGHT * Math.floor(VISIBLE_ROWS / 2) },
  wheelItem: {
    alignItems: "center",
    height: ROW_HEIGHT,
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  wheelText: { fontSize: 16, textAlign: "center" },
  selectedWheelText: { fontWeight: "600" },
  selection: {
    borderBottomWidth: 1,
    borderTopWidth: 1,
    left: 0,
    opacity: 0.45,
    position: "absolute",
    right: 0,
  },
  actions: { flexDirection: "row", gap: 10, justifyContent: "flex-end" },
  actionButton: {
    alignItems: "center",
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 44,
    minWidth: 92,
    paddingHorizontal: 14,
  },
  doneButton: { borderWidth: 0 },
  actionText: { fontSize: 15, fontWeight: "600" },
  doneText: { color: "#FFFFFF" },
});
