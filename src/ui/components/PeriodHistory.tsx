import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { periodLengthDays } from "../../engine/periodDuration.ts";
import type { AppData, PeriodRecord } from "../../engine/types.ts";
import i18n from "../../i18n/index.ts";
import { periodForDisplay } from "../../ui-logic/periodDisplay.ts";
import { useAppColors } from "../theme.ts";

function formatDate(date: PeriodRecord["start"]): string {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  return new Intl.DateTimeFormat(i18n.language, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function PeriodHistory({
  data,
  periods,
  onEdit,
}: {
  data: Pick<AppData, "periods" | "settings">;
  periods: readonly PeriodRecord[];
  onEdit: (id: string) => void;
}) {
  const { t } = useTranslation();
  const colors = useAppColors();

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.title, { color: colors.text }]}>{t("calendar.periodHistory")}</Text>
      {periods.length === 0 ? (
        <Text style={[styles.empty, { color: colors.mutedText }]}>{t("calendar.noPeriods")}</Text>
      ) : (
        periods.map((period) => {
          const displayPeriod = periodForDisplay(data, period);
          return (
            <Pressable
              key={period.id}
              accessibilityRole="button"
              accessibilityLabel={t("calendar.editPeriodAccessibility", {
                date: formatDate(period.start),
              })}
              onPress={() => onEdit(period.id)}
              style={styles.row}
            >
              <View style={[styles.dot, { backgroundColor: colors.period }]} />
              <View style={styles.rowContent}>
                <Text style={[styles.date, { color: colors.text }]}>
                  {formatDate(period.start)}
                </Text>
                <Text style={[styles.length, { color: colors.mutedText }]}>
                  {t("calendar.periodLength", {
                    count: periodLengthDays(displayPeriod.start, displayPeriod.end),
                  })}
                </Text>
              </View>
              <Text style={[styles.edit, { color: colors.accent }]}>✎</Text>
            </Pressable>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, gap: 12, padding: 16 },
  title: { fontSize: 18, fontWeight: "600", textAlign: "start" },
  empty: { fontSize: 15, textAlign: "start" },
  row: { alignItems: "center", flexDirection: "row", gap: 12, minHeight: 42 },
  dot: { borderRadius: 5, height: 10, width: 10 },
  rowContent: { flex: 1, gap: 3 },
  date: { fontSize: 15, fontWeight: "500", textAlign: "start" },
  length: { fontSize: 13, textAlign: "start" },
  edit: { fontSize: 23, paddingHorizontal: 8 },
});
