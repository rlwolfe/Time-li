import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import type { CalendarDate } from "../../engine/calendarDate.ts";
import type { MikvaDayMark, PeriodDayMark } from "../../ui-logic/dayMarks.ts";
import { useAppColors } from "../theme.ts";

export function CalendarDay({
  date,
  inMonth,
  selected,
  periodMark,
  predictedPeriod,
  cleanDayNumber,
  mikvaMark,
  onPress,
}: {
  date: CalendarDate;
  inMonth: boolean;
  selected: boolean;
  periodMark: PeriodDayMark | null;
  predictedPeriod: boolean;
  cleanDayNumber: number | null;
  mikvaMark: MikvaDayMark | null;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const colors = useAppColors();
  const day = Number(date.slice(8, 10));
  const markLabel =
    periodMark !== null
      ? t(
          periodMark.state === "recorded"
            ? "calendar.periodDay"
            : "calendar.assumedPeriodDay",
        )
      : predictedPeriod
        ? t("calendar.predictedPeriodDay")
        : mikvaMark !== null
          ? t(
              mikvaMark.state === "recorded"
                ? "calendar.mikvaDay"
                : "calendar.predictedMikvaDay",
            )
          : cleanDayNumber !== null
            ? t("calendar.cleanDayAccessibility", { count: cleanDayNumber })
            : "";
  const hasFilledMark =
    periodMark?.state === "recorded" || mikvaMark?.state === "recorded";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("calendar.dayAccessibility", { day, mark: markLabel })}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.cell,
        selected && { borderColor: colors.selectedOutline },
        selected && styles.selected,
      ]}
    >
      <View
        style={[
          styles.day,
          periodMark?.state === "recorded" && { backgroundColor: colors.period },
          periodMark?.state === "assumed" && {
            borderColor: colors.period,
            borderWidth: 2,
          },
          cleanDayNumber !== null &&
            periodMark === null &&
            mikvaMark === null && { backgroundColor: colors.cleanDay },
          mikvaMark?.state === "recorded" && { backgroundColor: colors.mikvah },
          mikvaMark?.state === "predicted" && {
            borderColor: colors.mikvah,
            borderWidth: 2,
          },
          predictedPeriod && {
            borderColor: colors.period,
            borderWidth: 2,
          },
        ]}
      >
        <Text
          style={[
            styles.dayText,
            { color: hasFilledMark ? "#FFFFFF" : colors.text },
            !inMonth && !hasFilledMark && { color: colors.mutedText, opacity: 0.55 },
          ]}
        >
          {day}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: {
    alignItems: "center",
    borderColor: "transparent",
    borderRadius: 9,
    borderWidth: 2,
    flex: 1,
    height: 45,
    justifyContent: "center",
    minWidth: 0,
  },
  selected: { borderWidth: 2 },
  day: {
    alignItems: "center",
    borderRadius: 20,
    height: 35,
    justifyContent: "center",
    width: 35,
  },
  dayText: { fontSize: 15, fontWeight: "500", textAlign: "center" },
});
