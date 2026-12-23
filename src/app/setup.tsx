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
import { MikvaSettingsControls } from "../ui/components/MikvaSettingsControls.tsx";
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

          <MikvaSettingsControls
            enabled={mikvahMode}
            onEnabledChange={setMikvahMode}
            tradition={tradition}
            onTraditionChange={setTradition}
            customMinimumDays={customMinimumDays}
            onCustomMinimumDaysChange={setCustomMinimumDays}
            disabled={setupLocked}
          />
          {mikvahMode && (
            <Text style={[styles.note, { color: colors.mutedText }]}>
              {t("setup.traditionNote")}
            </Text>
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
  note: { fontSize: 14, lineHeight: 21, textAlign: "start" },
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
