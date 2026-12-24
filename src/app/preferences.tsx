import { useEffect } from "react";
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

import { appStore, useAppStore } from "../state/appStore.ts";
import { MikvaSettingsControls } from "../ui/components/MikvaSettingsControls.tsx";
import { useAppColors } from "../ui/theme.ts";

export default function PreferencesScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const colors = useAppColors();
  const status = useAppStore((state) => state.status);
  const data = useAppStore((state) => state.data);
  const lastError = useAppStore((state) => state.lastError);
  const pendingSaveStatus = useAppStore((state) => state.pendingSaveStatus);
  const canShowPreferences =
    status === "ready" ||
    status === "saving" ||
    (status === "error" && pendingSaveStatus === "ready");

  useEffect(() => {
    if (!canShowPreferences) router.replace("/");
  }, [canShowPreferences, router]);

  if (!canShowPreferences || data === null) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.loading, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.accent} />
        <Text style={[styles.body, { color: colors.mutedText }]}>{t("startup.loading")}</Text>
      </SafeAreaView>
    );
  }

  const { tradition } = data.settings;
  const customMinimumDays =
    tradition === "custom" ? data.settings.customMinimumDays : 1;
  const disabled = status !== "ready";
  const updateSettings = (
    mikvahMode: boolean,
    nextTradition = tradition,
    nextCustomMinimumDays = nextTradition === "custom" && tradition === "custom"
      ? customMinimumDays
      : 1,
  ) => {
    void appStore
      .getState()
      .updateMikvaSettings(mikvahMode, nextTradition, nextCustomMinimumDays);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("actions.back")}
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Text style={[styles.backText, { color: colors.text }]}>
              {i18n.dir() === "rtl" ? "›" : "‹"}
            </Text>
          </Pressable>
          <Text style={[styles.title, { color: colors.text }]}>{t("settings.title")}</Text>
          <View style={styles.backButton} />
        </View>

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <MikvaSettingsControls
            enabled={data.settings.mikvahMode}
            onEnabledChange={(enabled) => updateSettings(enabled)}
            tradition={tradition}
            onTraditionChange={(nextTradition) => updateSettings(
              data.settings.mikvahMode,
              nextTradition,
            )}
            customMinimumDays={customMinimumDays}
            onCustomMinimumDaysChange={(days) => updateSettings(
              data.settings.mikvahMode,
              tradition,
              days,
            )}
            disabled={disabled}
          />
        </View>

        {status === "error" && pendingSaveStatus === "ready" && (
          <View style={[styles.errorCard, { backgroundColor: colors.card, borderColor: colors.danger }]}>
            <Text style={[styles.errorTitle, { color: colors.danger }]}>
              {t("settings.saveError")}
            </Text>
            <Text style={[styles.body, { color: colors.mutedText }]}>
              {t("startup.error.body", { message: lastError ?? "" })}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void appStore.getState().retrySave()}
              style={[styles.retryButton, { backgroundColor: colors.accent }]}
            >
              <Text style={styles.retryText}>{t("startup.error.retry")}</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  loading: { alignItems: "center", gap: 12, justifyContent: "center" },
  content: { gap: 16, paddingHorizontal: 16, paddingBottom: 28 },
  header: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  backButton: { alignItems: "center", height: 44, justifyContent: "center", width: 44 },
  backText: { fontSize: 28, lineHeight: 32 },
  title: { flex: 1, fontSize: 22, fontWeight: "600", textAlign: "center" },
  section: { borderRadius: 16, borderWidth: 1, padding: 16 },
  body: { fontSize: 15, lineHeight: 22, textAlign: "start" },
  errorCard: { borderRadius: 16, borderWidth: 1, gap: 10, padding: 14 },
  errorTitle: { fontSize: 16, fontWeight: "600", textAlign: "start" },
  retryButton: { alignItems: "center", borderRadius: 10, justifyContent: "center", minHeight: 44 },
  retryText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
});
