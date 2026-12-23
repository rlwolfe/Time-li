import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import type { CalendarDate } from "../../engine/calendarDate.ts";
import type { MikvaCardState } from "../../ui-logic/mikvaCard.ts";
import { useAppColors } from "../theme.ts";

function formatDate(date: CalendarDate, locale: string): string {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function MikvaCard({ state }: { state: MikvaCardState }) {
  const { t, i18n } = useTranslation();
  const colors = useAppColors();
  const value =
    state.kind === "tonight"
      ? t("mikva.tonight")
      : formatDate(state.date, i18n.language);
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
      <Text style={[styles.title, { color: colors.mikvah }]}>
        {t("mikva.cardTitle")}
      </Text>
      <Text style={[styles.value, { color: colors.text }]}>{value}</Text>
      {progress !== null && (
        <Text style={[styles.progress, { color: colors.mutedText }]}>
          {progress}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, gap: 8, padding: 16 },
  title: { fontSize: 15, fontWeight: "600", textAlign: "start" },
  value: { fontSize: 22, fontWeight: "600", textAlign: "start" },
  progress: { fontSize: 14, textAlign: "start" },
});
