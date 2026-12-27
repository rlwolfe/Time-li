import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { CalendarDate } from "../../engine/calendarDate.ts";
import type { Onah } from "../../engine/veset.ts";
import type { MikvaDayMark, PeriodDayMark } from "../../ui-logic/dayMarks.ts";
import { shouldDrawPredictedPeriodCircle } from "../../ui-logic/vesetMarkers.ts";
import { useAppColors } from "../theme.ts";

export function CalendarDay({
  date,
  inMonth,
  selected,
  periodMark,
  predictedPeriod,
  cleanDayNumber,
  mikvaMark,
  vesetOnah,
  onPress,
}: {
  date: CalendarDate;
  inMonth: boolean;
  selected: boolean;
  periodMark: PeriodDayMark | null;
  predictedPeriod: boolean;
  cleanDayNumber: number | null;
  mikvaMark: MikvaDayMark | null;
  vesetOnah: Onah | null;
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
  const accessibilityLabel = vesetOnah === null
    ? markLabel
    : `${markLabel}${markLabel.length > 0 ? ". " : ""}${t(
        vesetOnah === "day"
          ? "calendar.vesetDayOnah"
          : "calendar.vesetNightOnah",
      )}`;
  const hasFilledMark =
    periodMark?.state === "recorded" || mikvaMark?.state === "recorded";
  const showPredictedPeriodCircle = shouldDrawPredictedPeriodCircle(
    predictedPeriod,
    vesetOnah,
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("calendar.dayAccessibility", { day, mark: accessibilityLabel })}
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
          showPredictedPeriodCircle && {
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
        {vesetOnah !== null && (
          <View
            pointerEvents="none"
            style={[
              styles.vesetClip,
              vesetOnah === "day" ? styles.vesetTop : styles.vesetBottom,
            ]}
          >
            <View
              style={[
                styles.vesetOutline,
                vesetOnah === "day"
                  ? styles.vesetOutlineTop
                  : styles.vesetOutlineBottom,
                { borderColor: colors.period },
              ]}
            />
          </View>
        )}
      </View>
    </Pressable>
  );
}

  const DAY_SIZE = 35;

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
    borderRadius: DAY_SIZE / 2,
    height: DAY_SIZE,
    overflow: "hidden",
    justifyContent: "center",
    position: "relative",
    width: DAY_SIZE,
  },
  vesetClip: {
    height: 17.5,
    overflow: "hidden",
    position: "absolute",
    width: 35,
  },
  vesetTop: { left: 0, top: 0 },
  vesetBottom: { bottom: 0, left: 0 },
  vesetOutline: {
    borderRadius: DAY_SIZE / 2,
    borderWidth: 2,
    height: DAY_SIZE,
    position: "absolute",
    width: DAY_SIZE,
  },
  vesetOutlineTop: { left: 0, top: 0 },
  vesetOutlineBottom: { left: 0, top: -17.5 },
  dayText: { fontSize: 15, fontWeight: "500", textAlign: "center" },
});
