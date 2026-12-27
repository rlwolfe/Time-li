import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { formatCardDate } from "../../ui-logic/dateFormatting.ts";
import type { MikvaCardState } from "../../ui-logic/mikvaCard.ts";
import { useAppColors } from "../theme.ts";

export function MikvaCard({ state }: { state: MikvaCardState }) {
  const { t, i18n } = useTranslation();
  const colors = useAppColors();
  const value =
    state.kind === "tonight"
      ? t("mikva.tonight")
      : formatCardDate(state.date, i18n.language);
  const progress =
    state.kind === "cleanDay"
      ? t("mikva.cleanDayProgress", { count: state.day })
      : state.kind === "tonight" && state.onCleanDay
        ? t("mikva.cleanDayCount", { count: 7 })
        : null;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.mikvahCard,
          borderColor: colors.mikvah,
        },
      ]}
    >
      <Text
        numberOfLines={2}
        style={[styles.title, { color: colors.mikvah }]}
      >
        {t("mikva.cardTitle")}
      </Text>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.78}
        style={[styles.value, { color: colors.text }]}
      >
        {value}
      </Text>
      {progress !== null && (
        <Text style={[styles.progress, { color: colors.mutedText }]}>
          {progress}
        </Text>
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
    paddingVertical: 12,
  },
  title: {
    fontSize: 12,
    fontWeight: "600",
    textAlign: "start",
  },
  value: { fontSize: 24, fontWeight: "600", textAlign: "start" },
  progress: { fontSize: 12, lineHeight: 16, textAlign: "start" },
});
