import { useEffect } from "react";
import {
  Alert,
  ActivityIndicator,
  I18nManager,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import type { LanguagePreference } from "../engine/types.ts";
import type { VesetSelection } from "../engine/veset.ts";
import { FEEDBACK_EMAIL } from "../config.ts";
import { getSystemLanguage } from "../i18n/index.ts";
import { isRtl } from "../i18n/direction.ts";
import { resolveLanguagePreference } from "../i18n/locale.ts";
import { appStore, useAppStore } from "../state/appStore.ts";
import { MikvaSettingsControls } from "../ui/components/MikvaSettingsControls.tsx";
import { useAppColors } from "../ui/theme.ts";

const languageOptions: ReadonlyArray<{
  value: LanguagePreference;
  label: string;
}> = [
  { value: "system", label: "settings.languageOptions.system" },
  { value: "en", label: "settings.languageOptions.en" },
  { value: "fr", label: "settings.languageOptions.fr" },
  { value: "ru", label: "settings.languageOptions.ru" },
  { value: "he", label: "settings.languageOptions.he" },
];

const vesetOptions: ReadonlyArray<{
  value: VesetSelection;
  label: string;
}> = [
  { value: "trackAll", label: "settings.vesetOptions.trackAll" },
  { value: "beinonit", label: "settings.vesetOptions.beinonit" },
  { value: "chodesh", label: "settings.vesetOptions.chodesh" },
  { value: "haflaga", label: "settings.vesetOptions.haflaga" },
];

export default function PreferencesScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const colors = useAppColors();
  const status = useAppStore((state) => state.status);
  const data = useAppStore((state) => state.data);
  const lastError = useAppStore((state) => state.lastError);
  const deleteAllError = useAppStore((state) => state.deleteAllError);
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

  const updateLanguage = async (preference: LanguagePreference) => {
    if (preference === data.settings.language) return;
    const nextLanguage = resolveLanguagePreference(preference, getSystemLanguage());
    const directionChanged = (i18n.dir() === "rtl") !== isRtl(nextLanguage);
    const result = await appStore.getState().updateLanguagePreference(preference);
    if (!result.ok) return;

    I18nManager.allowRTL(true);
    I18nManager.forceRTL(isRtl(nextLanguage));
    await i18n.changeLanguage(nextLanguage);
    if (directionChanged) {
      Alert.alert(
        i18n.t("settings.languageRestartTitle"),
        i18n.t("settings.languageRestartBody"),
      );
    }
  };

  const deleteAllData = async () => {
    await appStore.getState().deleteAllData();
  };

  const confirmPermanentDeletion = () => {
    Alert.alert(
      t("settings.deleteAllSecondTitle"),
      t("settings.deleteAllSecondBody"),
      [
        { text: t("actions.cancel"), style: "cancel" },
        {
          text: t("settings.deleteAllConfirm"),
          style: "destructive",
          onPress: () => void deleteAllData(),
        },
      ],
      { cancelable: true },
    );
  };

  const confirmDeleteAll = () => {
    Alert.alert(
      t("settings.deleteAllFirstTitle"),
      t("settings.deleteAllFirstBody"),
      [
        { text: t("actions.cancel"), style: "cancel" },
        {
          text: t("settings.deleteAllContinue"),
          onPress: confirmPermanentDeletion,
        },
      ],
      { cancelable: true },
    );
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

        {data.settings.mikvahMode && (
          <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.accent }]}>
              {t("settings.vesetSelection")}
            </Text>
            <View style={styles.languageChoices}>
              {vesetOptions.map((option) => (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{
                    selected: data.settings.vesetSelection === option.value,
                    disabled,
                  }}
                  disabled={disabled}
                  onPress={() => void appStore.getState().updateVesetSelection(option.value)}
                  style={[
                    styles.languageChoice,
                    {
                      borderColor:
                        data.settings.vesetSelection === option.value
                          ? colors.accent
                          : colors.border,
                    },
                    data.settings.vesetSelection === option.value && {
                      backgroundColor: colors.surface,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.radio,
                      {
                        borderColor:
                          data.settings.vesetSelection === option.value
                            ? colors.accent
                            : colors.mutedText,
                      },
                    ]}
                  >
                    {data.settings.vesetSelection === option.value && (
                      <View style={[styles.radioSelected, { backgroundColor: colors.accent }]} />
                    )}
                  </View>
                  <Text style={[styles.languageLabel, { color: colors.text }]}>
                    {t(option.label)}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={[styles.body, styles.vesetHelper, { color: colors.mutedText }]}>
              {t("settings.vesetHelper")}
            </Text>
          </View>
        )}

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.accent }]}>
            {t("settings.language")}
          </Text>
          <View style={styles.languageChoices}>
            {languageOptions.map((option) => (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{
                  selected: data.settings.language === option.value,
                  disabled,
                }}
                disabled={disabled}
                onPress={() => void updateLanguage(option.value)}
                style={[
                  styles.languageChoice,
                  { borderColor: data.settings.language === option.value ? colors.accent : colors.border },
                  data.settings.language === option.value && { backgroundColor: colors.surface },
                ]}
              >
                <View
                  style={[
                    styles.radio,
                    { borderColor: data.settings.language === option.value ? colors.accent : colors.mutedText },
                  ]}
                >
                  {data.settings.language === option.value && (
                    <View style={[styles.radioSelected, { backgroundColor: colors.accent }]} />
                  )}
                </View>
                <Text style={[styles.languageLabel, { color: colors.text }]}>
                  {t(option.label)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.accent }]}>
            {t("settings.aboutPrivacy")}
          </Text>
          <Text style={[styles.body, { color: colors.text }]}>
            {t("settings.privacyLocal")}
          </Text>
          <Text style={[styles.body, { color: colors.text }]}>
            {t("settings.privacyNetwork")}
          </Text>
          <View style={styles.feedbackContact}>
            <Text style={[styles.contactLabel, { color: colors.mutedText }]}>
              {t("settings.feedbackContact")}
            </Text>
            <Text selectable style={[styles.body, { color: colors.text }]}>
              {FEEDBACK_EMAIL}
            </Text>
          </View>
        </View>

        {status === "error" &&
          pendingSaveStatus === "ready" &&
          deleteAllError === null && (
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

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.danger }]}>
          <Text style={[styles.sectionTitle, { color: colors.danger }]}>
            {t("settings.deleteAllSection")}
          </Text>
          {deleteAllError !== null ? (
            <View style={styles.deleteError}>
              <Text style={[styles.body, { color: colors.danger }]}>
                {t("settings.deleteAllFailure")}
              </Text>
              <Text style={[styles.body, { color: colors.mutedText }]}>
                {t("startup.error.body", { message: lastError ?? deleteAllError })}
              </Text>
              <Pressable
                accessibilityRole="button"
                disabled={status === "saving"}
                onPress={() => void deleteAllData()}
                style={[styles.retryButton, { backgroundColor: colors.danger }]}
              >
                <Text style={styles.retryText}>{t("settings.deleteAllRetry")}</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled }}
              disabled={disabled}
              onPress={confirmDeleteAll}
              style={[
                styles.retryButton,
                { backgroundColor: colors.danger },
                disabled && styles.disabled,
              ]}
            >
              <Text style={styles.retryText}>{t("settings.deleteAllButton")}</Text>
            </Pressable>
          )}
        </View>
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
  sectionTitle: { fontSize: 14, fontWeight: "600", textAlign: "start" },
  feedbackContact: { gap: 4, marginTop: 4 },
  contactLabel: { fontSize: 14, textAlign: "start" },
  deleteError: { gap: 10 },
  languageChoices: { gap: 8, marginTop: 10 },
  languageChoice: {
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  radio: {
    alignItems: "center",
    borderRadius: 10,
    borderWidth: 2,
    height: 20,
    justifyContent: "center",
    width: 20,
  },
  radioSelected: { borderRadius: 5, height: 10, width: 10 },
  languageLabel: { flex: 1, fontSize: 16, textAlign: "start" },
  body: { fontSize: 15, lineHeight: 22, textAlign: "start" },
  vesetHelper: { marginTop: 10 },
  errorCard: { borderRadius: 16, borderWidth: 1, gap: 10, padding: 14 },
  errorTitle: { fontSize: 16, fontWeight: "600", textAlign: "start" },
  retryButton: { alignItems: "center", borderRadius: 10, justifyContent: "center", minHeight: 44 },
  retryText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  disabled: { opacity: 0.55 },
});
