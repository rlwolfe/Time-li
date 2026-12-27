import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { formatCardDate } from "../../ui-logic/dateFormatting.ts";
import {
  nextPeriodCardTitleKey,
  type NextPeriodCardState,
} from "../../ui-logic/nextPeriodCard.ts";
import { useAppColors } from "../theme.ts";

export function NextPeriodCard({ state }: { state: NextPeriodCardState }) {
  const { t, i18n } = useTranslation();
  const colors = useAppColors();
  const title = t(`nextPeriod.${nextPeriodCardTitleKey(state)}`);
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
          {state.kind === "predicted" && state.onah !== undefined && (
            <Text style={[styles.detail, { color: colors.mutedText }]}>
              {t(state.onah === "night" ? "nextPeriod.eve" : "nextPeriod.day")}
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
    gap: 3,
    justifyContent: "flex-start",
    minWidth: 0,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  title: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16,
    textAlign: "start",
  },
  value: { fontSize: 24, fontWeight: "600", textAlign: "start" },
  detail: { fontSize: 12, lineHeight: 16, textAlign: "start" },
});
