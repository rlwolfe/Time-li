import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import type { NextPeriodCardState } from "../../ui-logic/nextPeriodCard.ts";
import { formatCardDate } from "../../ui-logic/dateFormatting.ts";
import { useAppColors } from "../theme.ts";

export function NextPeriodCard({ state }: { state: NextPeriodCardState }) {
  const { t, i18n } = useTranslation();
  const colors = useAppColors();
  const title =
    state.kind === "lastPeriod"
      ? t("nextPeriod.lastPeriod")
      : state.kind === "nextVeset"
        ? t("nextPeriod.nextPossibleVeset")
        : t("nextPeriod.title");
  const date =
    state.kind === "predicted" || state.kind === "lastPeriod"
      ? state.start
      : state.kind === "nextVeset"
        ? state.date
        : null;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.periodCard, borderColor: colors.period },
      ]}
    >
      <Text
        numberOfLines={2}
        style={[styles.title, { color: colors.text }]}
      >
        {title}
      </Text>
      {state.kind === "none" ? (
        <Text style={[styles.detail, { color: colors.mutedText }]}>
          {t("nextPeriod.addPeriodPrompt")}
        </Text>
      ) : (
        <>
          {date !== null && (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.78}
              style={[styles.value, { color: colors.text }]}
            >
              {formatCardDate(date, i18n.language)}
            </Text>
          )}
          {state.kind === "predicted" && (
            <Text style={[styles.detail, { color: colors.mutedText }]}>
              {t("calendar.periodLength", { count: state.lengthDays })}
            </Text>
          )}
          {state.kind === "nextVeset" && (
            <Text style={[styles.detail, { color: colors.mutedText }]}>
              {t(state.onah === "night" ? "nextPeriod.eve" : "nextPeriod.day")}
            </Text>
          )}
          {state.kind === "predicted" && state.dateStatus === "today" && (
            <Text style={[styles.detail, { color: colors.mutedText }]}>
              {t("calendar.today")}
            </Text>
          )}
          {(state.kind === "predicted" || state.kind === "nextVeset") &&
            state.dateStatus === "past" && (
              <Text
                numberOfLines={2}
                style={[styles.detail, { color: colors.mutedText }]}
              >
                {t("nextPeriod.pastScheduledDate")}
              </Text>
            )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    flex: 1,
    gap: 5,
    justifyContent: "center",
    minHeight: 112,
    minWidth: 0,
    paddingHorizontal: 10,
    paddingVertical: 12,
  },
  title: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16,
    minHeight: 32,
    textAlign: "start",
  },
  value: { fontSize: 20, fontWeight: "600", textAlign: "start" },
  detail: { fontSize: 12, lineHeight: 16, textAlign: "start" },
});
