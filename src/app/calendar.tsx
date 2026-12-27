import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  calendarDate,
  compareDates,
  localDateFrom,
  toParts,
  type CalendarDate,
} from "../engine/calendarDate.ts";
import {
  availableHefsekChanges,
  type HefsekChange,
} from "../engine/mikvah.ts";
import { minimumDaysForSettings } from "../engine/periodDuration.ts";
import { appStore, useAppStore } from "../state/appStore.ts";
import { buildCalendarGrid } from "../ui-logic/calendarGrid.ts";
import { mapDayMarks } from "../ui-logic/dayMarks.ts";
import { getMikvaCardState } from "../ui-logic/mikvaCard.ts";
import { getNextPeriodCardState } from "../ui-logic/nextPeriodCard.ts";
import { MikvaCard } from "../ui/components/MikvaCard.tsx";
import { MonthCalendar } from "../ui/components/MonthCalendar.tsx";
import { NextPeriodCard } from "../ui/components/NextPeriodCard.tsx";
import { PeriodHistory } from "../ui/components/PeriodHistory.tsx";
import { useAppColors } from "../ui/theme.ts";

function firstOfMonth(date: CalendarDate): CalendarDate {
  const { year, month } = toParts(date);
  return calendarDate(year, month, 1);
}

export default function CalendarScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useAppColors();
  const status = useAppStore((state) => state.status);
  const data = useAppStore((state) => state.data);
  const pendingSaveStatus = useAppStore((state) => state.pendingSaveStatus);
  const lastError = useAppStore((state) => state.lastError);
  const today = localDateFrom(new Date());
  const [month, setMonth] = useState(() => firstOfMonth(today));
  const [selectedDate, setSelectedDate] = useState(today);

  const canShowCalendar =
    status === "ready" ||
    status === "saving" ||
    (status === "error" && pendingSaveStatus === "ready");

  useEffect(() => {
    if (!canShowCalendar) router.replace("/");
  }, [canShowCalendar, router]);

  const visibleDates = useMemo(
    () => buildCalendarGrid(month).map((cell) => cell.date),
    [month],
  );
  const nextPeriodCardState = useMemo(
    () => (data === null ? null : getNextPeriodCardState(data, today)),
    [data, today],
  );
  const marks = useMemo(
    () =>
      data === null
        ? new Map()
        : mapDayMarks(data, visibleDates, today, nextPeriodCardState),
    [data, nextPeriodCardState, today, visibleDates],
  );
  const periods = useMemo(
    () =>
      data === null
        ? []
        : [...data.periods]
          .sort((a, b) => compareDates(b.start, a.start))
          .slice(0, 3),
    [data],
  );
  const mikvaCardState = useMemo(
    () => (data === null ? null : getMikvaCardState(data, today)),
    [data, today],
  );

  const addPeriod = () => {
    router.push({ pathname: "./period/add", params: { start: selectedDate } });
  };
  const editPeriod = (periodId: string) => {
    router.push({ pathname: "./period/[id]", params: { id: periodId } });
  };
  const restartCleanDays = async (
    periodId: string,
    day: CalendarDate,
    change: HefsekChange,
  ) => {
    if (data === null) return;
    const result = await appStore.getState().restartCleanDays(
      periodId,
      day,
      change,
      minimumDaysForSettings(data.settings),
      localDateFrom(new Date()),
    );
    if (result.ok) return;

    let message: string;
    if (result.reason === "restart" && result.restartError !== undefined) {
      message = t(`mikva.restartError.${result.restartError}`);
    } else if (result.reason === "validation" && result.errors !== undefined) {
      message = result.errors.map((error) => t(`validation.${error}`)).join("\n");
    } else if (result.reason === "saveFailed") {
      message = t("period.saveFailed");
    } else if (result.reason === "periodNotFound") {
      message = t("period.notFound");
    } else {
      message = t("period.notReady");
    }

    const buttons =
      result.reason === "saveFailed"
        ? [
          { text: t("actions.cancel"), style: "cancel" as const },
          {
            text: t("period.retry"),
            onPress: () => {
              void appStore.getState().retrySave().then((retryResult) => {
                if (!retryResult.ok) {
                  Alert.alert(t("startup.error.title"), t("period.saveFailed"));
                }
              });
            },
          },
        ]
        : [{ text: t("actions.ok"), style: "default" as const }];
    Alert.alert(t("mikva.restartErrorTitle"), message, buttons);
  };

  const confirmHefsekChange = (
    periodId: string,
    day: CalendarDate,
    choices: readonly HefsekChange[],
    withEditOption = false,
  ) => {
    Alert.alert(t("mikva.confirmRestartTitle"), t("mikva.confirmRestartBody"), [
      { text: t("actions.cancel"), style: "cancel" },
      ...(withEditOption
        ? [{ text: t("period.editTitle"), onPress: () => editPeriod(periodId) }]
        : []),
      ...(choices.includes("hefsek")
        ? [
          {
            text: t("actions.markAsHefsek"),
            onPress: () => void restartCleanDays(periodId, day, "hefsek"),
          },
        ]
        : []),
      ...(choices.includes("firstCleanDay")
        ? [
          {
            text: t("actions.markAsFirstCleanDay"),
            onPress: () =>
              void restartCleanDays(periodId, day, "firstCleanDay"),
          },
        ]
        : []),
    ]);
  };

  if (!canShowCalendar || data === null) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.loading, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.accent} />
        <Text style={[styles.body, { color: colors.mutedText }]}>{t("startup.loading")}</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.headerButton} />
          <Text style={[styles.appName, { color: colors.text }]}>{t("app.name")}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("calendar.openPreferences")}
            onPress={() => router.push("./preferences")}
            style={styles.headerButton}
          >
            <Text style={[styles.menuIcon, { color: colors.text }]}>⋯</Text>
          </Pressable>
        </View>
        {status === "error" && pendingSaveStatus === "ready" && (
          <View style={[styles.errorCard, { backgroundColor: colors.card, borderColor: colors.danger }]}>
            <Text style={[styles.errorTitle, { color: colors.danger }]}>
              {t("startup.error.title")}
            </Text>
            <Text style={[styles.body, { color: colors.mutedText }]}>
              {t("startup.error.body", { message: lastError ?? "" })}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void appStore.getState().retrySave()}
              style={[styles.retryButton, { backgroundColor: colors.accent }]}
            >
              <Text style={styles.addButtonText}>{t("startup.error.retry")}</Text>
            </Pressable>
          </View>
        )}
        {(nextPeriodCardState !== null || mikvaCardState !== null) && (
          <View style={styles.cardRow}>
            {nextPeriodCardState !== null && (
              <NextPeriodCard state={nextPeriodCardState} />
            )}
            {mikvaCardState !== null && <MikvaCard state={mikvaCardState} />}
          </View>
        )}
        <MonthCalendar
          month={month}
          selectedDate={selectedDate}
          today={today}
          marks={marks}
          onMonthChange={setMonth}
          onSelectToday={setSelectedDate}
          onSelectDate={(date) => {
            setSelectedDate(date);
            const dayMark = marks.get(date);
            const periodMark = dayMark?.period;
            if (periodMark !== undefined && periodMark !== null) {
              const tappedPeriod = data.settings.mikvahMode
                ? data.periods.find((entry) => entry.id === periodMark.periodId)
                : undefined;
              const lastDayChoices =
                tappedPeriod !== undefined &&
                  tappedPeriod.hefsekRestart !== undefined &&
                  compareDates(date, tappedPeriod.end) === 0
                  ? availableHefsekChanges(
                    tappedPeriod,
                    date,
                    minimumDaysForSettings(data.settings),
                    today,
                  )
                  : [];
              if (tappedPeriod !== undefined && lastDayChoices.length > 0) {
                confirmHefsekChange(tappedPeriod.id, date, lastDayChoices, true);
              } else {
                editPeriod(periodMark.periodId);
              }
            } else if (data.settings.mikvahMode) {
              const period =
                dayMark?.cleanDayPeriodId !== null &&
                  dayMark?.cleanDayPeriodId !== undefined
                  ? data.periods.find((entry) => entry.id === dayMark.cleanDayPeriodId)
                  : data.periods
                    .filter(
                      (entry) =>
                        compareDates(entry.start, date) < 0,
                    )
                    .sort((a, b) => compareDates(b.start, a.start))[0];
              if (period !== undefined) {
                const choices = availableHefsekChanges(
                  period,
                  date,
                  minimumDaysForSettings(data.settings),
                  today,
                  {
                    isMostRecent: !data.periods.some(
                      (entry) => compareDates(entry.start, period.start) > 0,
                    ),
                  },
                );
                if (choices.length > 0) {
                  confirmHefsekChange(period.id, date, choices);
                }
              }
            }
          }}
        />
        <Pressable
          accessibilityRole="button"
          onPress={addPeriod}
          style={[styles.addButton, { backgroundColor: colors.accent }]}
        >
          <Text style={styles.addButtonText}>{t("actions.addPeriod")}</Text>
        </Pressable>
        <PeriodHistory data={data} periods={periods} onEdit={editPeriod} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  loading: { alignItems: "center", gap: 12, justifyContent: "center" },
  content: { gap: 16, paddingHorizontal: 16, paddingBottom: 28 },
  cardRow: { alignItems: "stretch", flexDirection: "row", gap: 12 },
  appName: { alignSelf: "center", fontSize: 24, fontWeight: "500", paddingVertical: 8 },
  header: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  headerButton: { alignItems: "center", height: 44, justifyContent: "center", width: 44 },
  menuIcon: { fontSize: 28, lineHeight: 32 },
  body: { fontSize: 16, textAlign: "start" },
  addButton: { alignItems: "center", borderRadius: 12, justifyContent: "center", minHeight: 50, paddingHorizontal: 18 },
  addButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  errorCard: { borderRadius: 16, borderWidth: 1, gap: 10, padding: 14 },
  errorTitle: { fontSize: 16, fontWeight: "600", textAlign: "start" },
  retryButton: { alignItems: "center", borderRadius: 10, justifyContent: "center", minHeight: 44, paddingHorizontal: 14 },
});
