import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { localDateFrom, type CalendarDate } from "../../engine/calendarDate.ts";
import { clearPeriodEnd } from "../../engine/entries.ts";
import { assumedPeriodEnd } from "../../engine/periodDuration.ts";
import type { PeriodRecord } from "../../engine/types.ts";
import type { ValidationError } from "../../engine/validation.ts";
import { appStore, useAppStore } from "../../state/appStore.ts";
import type { DayMarks } from "../../ui-logic/dayMarks.ts";
import { MonthCalendar } from "./MonthCalendar.tsx";
import { useAppColors } from "../theme.ts";

const EMPTY_MARKS: ReadonlyMap<CalendarDate, DayMarks> = new Map();

function createPeriodId(): string {
  return `period-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function formatDate(date: CalendarDate, locale: string): string {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function PeriodForm({
  periodId,
  initialStartDate,
  onDone,
}: {
  periodId?: string;
  initialStartDate?: CalendarDate;
  onDone: () => void;
}) {
  const { t, i18n } = useTranslation();
  const colors = useAppColors();
  const data = useAppStore((state) => state.data);
  const status = useAppStore((state) => state.status);
  const lastError = useAppStore((state) => state.lastError);
  const pendingSaveStatus = useAppStore((state) => state.pendingSaveStatus);
  const existing = data?.periods.find((period) => period.id === periodId);
  const defaultStart =
    initialStartDate ?? existing?.start ?? localDateFrom(new Date());
  const [startDate, setStartDate] = useState<CalendarDate>(defaultStart);
  const [endDate, setEndDate] = useState<CalendarDate | null>(() =>
    existing?.endConfirmed ? existing.end : null,
  );
  const [clearEndRequested, setClearEndRequested] = useState(false);
  const [startedAtNight, setStartedAtNight] = useState(existing?.startedAtNight ?? false);
  const [datePicker, setDatePicker] = useState<"start" | "end" | null>(null);
  const [pickerMonth, setPickerMonth] = useState(defaultStart);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const mikvahMode = data?.settings.mikvahMode ?? false;
  const busy = status === "saving" || submitting;
  const durationData =
    data !== null && periodId !== undefined
      ? { ...data, periods: data.periods.filter((period) => period.id !== periodId) }
      : data;
  const assumedEndDate =
    durationData === null
      ? defaultStart
      : assumedPeriodEnd(durationData, startDate, startedAtNight);

  const chooseDate = (date: CalendarDate) => {
    if (datePicker === "start") {
      setStartDate(date);
    } else if (datePicker === "end") {
      setEndDate(date);
      setClearEndRequested(false);
    }
    setDatePicker(null);
    setValidationErrors([]);
  };

  const submit = async () => {
    if (data === null || status !== "ready") return;
    setSubmitting(true);
    setValidationErrors([]);
    setOperationError(null);
    const candidate: PeriodRecord = {
      ...(existing ?? {
        id: createPeriodId(),
        start: startDate,
        end: assumedEndDate,
        endConfirmed: false,
        startedAtNight,
        timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        flow: [],
      }),
      start: startDate,
      end: endDate ?? assumedEndDate,
      endConfirmed: endDate !== null,
      startedAtNight: mikvahMode ? startedAtNight : existing?.startedAtNight ?? false,
    };
    const period = clearEndRequested ? clearPeriodEnd(data, candidate) : candidate;
    const result = await appStore.getState().savePeriod(period, localDateFrom(new Date()));
    setSubmitting(false);
    if (result.ok) {
      onDone();
    } else if (result.reason === "validation") {
      setValidationErrors(result.errors ?? []);
    } else if (result.reason === "saveFailed") {
      setOperationError("saveFailed");
    } else if (result.reason === "periodNotFound") {
      setOperationError("notFound");
    } else {
      setOperationError("notReady");
    }
  };

  const retrySave = async () => {
    setSubmitting(true);
    const result = await appStore.getState().retrySave();
    setSubmitting(false);
    if (result.ok) onDone();
    else setOperationError("saveFailed");
  };

  const remove = async () => {
    if (existing === undefined || status !== "ready") return;
    setSubmitting(true);
    setOperationError(null);
    const result = await appStore.getState().deletePeriod(existing.id);
    setSubmitting(false);
    if (result.ok) onDone();
    else setOperationError(result.reason === "saveFailed" ? "saveFailed" : "notFound");
  };

  const confirmDelete = () => {
    Alert.alert(t("period.confirmDeleteTitle"), t("period.confirmDeleteBody"), [
      { text: t("actions.cancel"), style: "cancel" },
      { text: t("actions.delete"), style: "destructive", onPress: () => void remove() },
    ]);
  };

  const toggleNightStart = (value: boolean) => {
    setStartedAtNight(value);
  };

  if (periodId !== undefined && existing === undefined) {
    if (status === "saving" && pendingSaveStatus === "ready") {
      return (
        <SafeAreaView style={[styles.safeArea, styles.missingError, { backgroundColor: colors.background }]}>
          <ActivityIndicator color={colors.accent} />
          <Text style={[styles.body, { color: colors.mutedText }]}>{t("period.saving")}</Text>
        </SafeAreaView>
      );
    }
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        {status === "error" && pendingSaveStatus === "ready" ? (
          <View style={styles.missingError}>
            <Text style={[styles.title, { color: colors.text }]}>{t("period.saveFailed")}</Text>
            {lastError !== null && (
              <Text style={[styles.body, { color: colors.mutedText }]}>
                {t("startup.error.body", { message: lastError })}
              </Text>
            )}
            <ActionButton label={t("period.retry")} onPress={() => void retrySave()} />
          </View>
        ) : (
          <Text style={[styles.title, { color: colors.text }]}>{t("period.notFound")}</Text>
        )}
        <ActionButton label={t("actions.cancel")} onPress={onDone} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>
            {periodId === undefined ? t("period.addTitle") : t("period.editTitle")}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("actions.cancel")}
            onPress={onDone}
            style={styles.closeButton}
          >
            <Text style={[styles.closeText, { color: colors.text }]}>×</Text>
          </Pressable>
        </View>

        <DateField
          label={t("period.startDate")}
          date={startDate}
          locale={i18n.language}
          onPress={() => {
            setPickerMonth(startDate);
            setDatePicker("start");
          }}
        />
        <DateField
          label={t("period.endDate")}
          date={endDate}
          notSetLabel={t("period.notSet")}
          locale={i18n.language}
          onPress={() => {
            setPickerMonth(endDate ?? assumedEndDate);
            setDatePicker("end");
          }}
        />

        {existing !== undefined && endDate !== null && (
          <ActionButton
            label={t("period.clearEndDate")}
            onPress={() => {
              setEndDate(null);
              setClearEndRequested(true);
              setValidationErrors([]);
              setOperationError(null);
            }}
            disabled={busy || status !== "ready"}
          />
        )}

        {mikvahMode && (
          <View style={[styles.switchRow, { borderColor: colors.border }]}>
            <Text style={[styles.body, { color: colors.text }]}>{t("period.beganAtNight")}</Text>
            <Switch
              accessibilityLabel={t("period.beganAtNight")}
              value={startedAtNight}
              onValueChange={toggleNightStart}
              trackColor={{ true: colors.accent }}
              disabled={busy || status !== "ready"}
            />
          </View>
        )}

        {datePicker !== null && (
          <View style={[styles.picker, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.pickerTitle, { color: colors.text }]}>
              {t("period.datePickerTitle")}
            </Text>
            <MonthCalendar
              month={pickerMonth}
              selectedDate={
                datePicker === "start" ? startDate : endDate ?? assumedEndDate
              }
              today={localDateFrom(new Date())}
              marks={EMPTY_MARKS}
              onMonthChange={setPickerMonth}
              onSelectDate={chooseDate}
              showToday={false}
            />
          </View>
        )}

        {validationErrors.length > 0 && (
          <View style={styles.errorArea}>
            {validationErrors.map((error) => (
              <Text key={error} style={[styles.errorText, { color: colors.danger }]}>
                {t(`validation.${error}`)}
              </Text>
            ))}
          </View>
        )}
        {operationError !== null && (
          <View style={styles.errorArea}>
            <Text style={[styles.errorText, { color: colors.danger }]}>
              {t(`period.${operationError}`)}
            </Text>
            {lastError !== null && (
              <Text style={[styles.body, { color: colors.mutedText }]}>
                {t("startup.error.body", { message: lastError })}
              </Text>
            )}
            {status === "error" && pendingSaveStatus === "ready" && (
              <ActionButton label={t("period.retry")} onPress={() => void retrySave()} />
            )}
          </View>
        )}

        <ActionButton
          label={busy ? t("period.saving") : t("actions.save")}
          onPress={() => void submit()}
          disabled={busy || status !== "ready"}
          primary
        />
        {periodId !== undefined && (
          <ActionButton
            label={t("actions.delete")}
            onPress={confirmDelete}
            disabled={busy || status !== "ready"}
            destructive
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function DateField({
  label,
  date,
  notSetLabel,
  locale,
  onPress,
}: {
  label: string;
  date: CalendarDate | null;
  notSetLabel?: string;
  locale: string;
  onPress: () => void;
}) {
  const colors = useAppColors();
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: colors.mutedText }]}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={date === null ? notSetLabel : undefined}
        onPress={onPress}
        style={[styles.dateButton, { backgroundColor: colors.card, borderColor: colors.border }]}
      >
        <Text style={[styles.dateText, { color: colors.text }]}>
          {date === null ? notSetLabel : formatDate(date, locale)}
        </Text>
      </Pressable>
    </View>
  );
}

function ActionButton({
  label,
  onPress,
  disabled = false,
  primary = false,
  destructive = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
  destructive?: boolean;
}) {
  const colors = useAppColors();
  const backgroundColor = primary ? colors.accent : colors.card;
  const color = primary ? "#FFFFFF" : destructive ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.actionButton,
        {
          backgroundColor,
          borderColor: destructive ? colors.danger : colors.border,
        },
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.actionText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: { gap: 16, padding: 20, paddingBottom: 30 },
  header: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  title: { flex: 1, fontSize: 22, fontWeight: "600", textAlign: "start" },
  closeButton: { alignItems: "center", height: 42, justifyContent: "center", width: 42 },
  closeText: { fontSize: 30, lineHeight: 34 },
  field: { gap: 6 },
  fieldLabel: { fontSize: 14, fontWeight: "500", textAlign: "start" },
  dateButton: { borderRadius: 12, borderWidth: 1, justifyContent: "center", minHeight: 50, paddingHorizontal: 14 },
  dateText: { fontSize: 16, textAlign: "start" },
  switchRow: { alignItems: "center", borderBottomWidth: 1, flexDirection: "row", justifyContent: "space-between", minHeight: 54 },
  body: { flex: 1, fontSize: 15, textAlign: "start" },
  picker: { borderRadius: 14, borderWidth: 1, gap: 10, padding: 10 },
  pickerTitle: { fontSize: 16, fontWeight: "600", textAlign: "start" },
  errorArea: { gap: 8 },
  missingError: { flex: 1, gap: 12, justifyContent: "center", padding: 20 },
  errorText: { fontSize: 14, textAlign: "start" },
  actionButton: { alignItems: "center", borderRadius: 12, borderWidth: 1, justifyContent: "center", minHeight: 48, paddingHorizontal: 16, paddingVertical: 10 },
  actionText: { fontSize: 16, fontWeight: "600", textAlign: "center" },
  disabled: { opacity: 0.55 },
});
