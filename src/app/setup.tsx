import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import type { Tradition } from "../engine/types.ts";
import { appStore, useAppStore } from "../state/appStore.ts";
import { useAppColors } from "../ui/theme.ts";

export default function SetupScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useAppColors();
  const status = useAppStore((state) => state.status);
  const lastError = useAppStore((state) => state.lastError);
  const pendingSaveStatus = useAppStore((state) => state.pendingSaveStatus);
  const [mikvahMode, setMikvahMode] = useState(false);
  const [tradition, setTradition] = useState<Tradition>("ashkenazi");
  const [customMinimumDays, setCustomMinimumDays] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (status === "ready") router.replace("./calendar");
    else if (
      status !== "setupRequired" &&
      status !== "saving" &&
      !(status === "error" && pendingSaveStatus === "ready")
    ) {
      router.replace("/");
    }
  }, [pendingSaveStatus, router, status]);

  const submit = async () => {
    setSubmitting(true);
    await appStore
      .getState()
      .completeSetup(
        mikvahMode,
        mikvahMode ? tradition : "ashkenazi",
        customMinimumDays,
      );
    setSubmitting(false);
  };

  const retrySave = async () => {
    setSubmitting(true);
    await appStore.getState().retrySave();
    setSubmitting(false);
  };

  const isSaving = status === "saving" || submitting;
  const setupLocked = status !== "setupRequired";

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.appName, { color: colors.text }]}>{t("app.name")}</Text>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>{t("setup.title")}</Text>
          <Text style={[styles.body, { color: colors.mutedText }]}>{t("setup.intro")}</Text>

          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t("setup.mikvaQuestion")}
          </Text>
          <View style={styles.choices}>
            <Choice
              label={t("setup.mikvaOff")}
              selected={!mikvahMode}
              onPress={() => setMikvahMode(false)}
              disabled={setupLocked}
            />
            <Choice
              label={t("setup.mikvaOn")}
              selected={mikvahMode}
              onPress={() => setMikvahMode(true)}
              disabled={setupLocked}
            />
          </View>

          {mikvahMode && (
            <View style={styles.traditionSection}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {t("setup.traditionQuestion")}
              </Text>
              <Choice
                label={t("setup.ashkenazi")}
                selected={tradition === "ashkenazi"}
                onPress={() => setTradition("ashkenazi")}
                disabled={setupLocked}
              />
              <Choice
                label={t("setup.sephardi")}
                selected={tradition === "sephardi"}
                onPress={() => setTradition("sephardi")}
                disabled={setupLocked}
              />
              <Choice
                label={t("setup.custom")}
                selected={tradition === "custom"}
                onPress={() => setTradition("custom")}
                disabled={setupLocked}
              />

              {tradition === "custom" && (
                <View style={styles.customPicker}>
                  <Text style={[styles.body, { color: colors.text }]}>
                    {t("setup.minimumDays")}
                  </Text>
                  <View style={styles.stepper}>
                    <StepButton
                      label={t("setup.decreaseDays")}
                      symbol="−"
                      disabled={setupLocked || customMinimumDays === 1}
                      onPress={() =>
                        setCustomMinimumDays((days) => Math.max(1, days - 1))
                      }
                    />
                    <Text
                      accessibilityLiveRegion="polite"
                      style={[styles.dayCount, { color: colors.text }]}
                    >
                      {customMinimumDays}
                    </Text>
                    <StepButton
                      label={t("setup.increaseDays")}
                      symbol="+"
                      disabled={setupLocked || customMinimumDays === 7}
                      onPress={() =>
                        setCustomMinimumDays((days) => Math.min(7, days + 1))
                      }
                    />
                  </View>
                </View>
              )}
              <Text style={[styles.note, { color: colors.mutedText }]}>
                {t("setup.traditionNote")}
              </Text>
            </View>
          )}

          {status === "error" && pendingSaveStatus === "ready" && (
            <View style={styles.errorArea}>
              <Text style={[styles.errorText, { color: colors.danger }]}>
                {t("setup.saveError")}
              </Text>
              <Text style={[styles.body, { color: colors.mutedText }]}>
                {t("startup.error.body", { message: lastError ?? "" })}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => void retrySave()}
                style={[styles.primaryButton, { backgroundColor: colors.accent }]}
              >
                <Text style={styles.primaryButtonText}>{t("setup.retry")}</Text>
              </Pressable>
            </View>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: isSaving || setupLocked }}
            disabled={isSaving || setupLocked}
            onPress={() => void submit()}
            style={[
              styles.primaryButton,
              { backgroundColor: colors.accent },
              isSaving && styles.disabled,
            ]}
          >
            {isSaving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryButtonText}>{t("setup.continue")}</Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Choice({
  label,
  selected,
  onPress,
  disabled = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  const colors = useAppColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.choice,
        { borderColor: selected ? colors.accent : colors.border },
        selected && { backgroundColor: colors.surface },
        disabled && styles.disabled,
      ]}
    >
      <View
        style={[
          styles.radio,
          { borderColor: selected ? colors.accent : colors.mutedText },
        ]}
      >
        {selected && <View style={[styles.radioSelected, { backgroundColor: colors.accent }]} />}
      </View>
      <Text style={[styles.choiceText, { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

function StepButton({
  label,
  symbol,
  disabled,
  onPress,
}: {
  label: string;
  symbol: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const colors = useAppColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.stepButton,
        { borderColor: colors.border, backgroundColor: colors.card },
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.stepSymbol, { color: colors.text }]}>{symbol}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: {
    alignItems: "center",
    flexGrow: 1,
    gap: 18,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  appName: { fontSize: 24, fontWeight: "500", marginVertical: 8 },
  card: {
    alignSelf: "stretch",
    borderRadius: 18,
    borderWidth: 1,
    gap: 16,
    padding: 20,
  },
  title: { fontSize: 22, fontWeight: "600", textAlign: "start" },
  body: { fontSize: 16, lineHeight: 23, textAlign: "start" },
  sectionTitle: { fontSize: 17, fontWeight: "600", textAlign: "start" },
  choices: { flexDirection: "row", gap: 12 },
  traditionSection: { gap: 12 },
  choice: {
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  choiceText: { flex: 1, fontSize: 16, textAlign: "start" },
  radio: {
    alignItems: "center",
    borderRadius: 10,
    borderWidth: 2,
    height: 20,
    justifyContent: "center",
    width: 20,
  },
  radioSelected: { borderRadius: 5, height: 10, width: 10 },
  note: { fontSize: 14, lineHeight: 21, textAlign: "start" },
  customPicker: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  stepper: { alignItems: "center", flexDirection: "row", gap: 16 },
  stepButton: {
    alignItems: "center",
    borderRadius: 10,
    borderWidth: 1,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  stepSymbol: { fontSize: 22, lineHeight: 25 },
  dayCount: { fontSize: 20, fontWeight: "600", minWidth: 18, textAlign: "center" },
  errorArea: { alignSelf: "stretch", gap: 8 },
  errorText: { fontSize: 15, fontWeight: "600", textAlign: "start" },
  primaryButton: {
    alignItems: "center",
    alignSelf: "stretch",
    borderRadius: 12,
    justifyContent: "center",
    minHeight: 50,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  primaryButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  disabled: { opacity: 0.5 },
});
