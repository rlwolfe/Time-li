import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  I18nManager,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { appStore, useAppStore } from "../state/appStore.ts";
import { useAppColors } from "../ui/theme.ts";
import { NewerDataScreen } from "../ui/components/NewerDataScreen.tsx";
import { StartupNotice } from "../ui/components/StartupNotice.tsx";
import i18n, { getSystemLanguage } from "../i18n/index.ts";
import { isRtl } from "../i18n/direction.ts";
import { resolveLanguagePreference } from "../i18n/locale.ts";

export default function StartupScreen() {
  const [languageApplied, setLanguageApplied] = useState(false);
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useAppColors();
  const status = useAppStore((state) => state.status);
  const data = useAppStore((state) => state.data);
  const notice = useAppStore((state) => state.notices[0] ?? null);
  const lastError = useAppStore((state) => state.lastError);

  useEffect(() => {
    if (data === null) return;
    const language = resolveLanguagePreference(
      data.settings.language,
      getSystemLanguage(),
    );
    I18nManager.allowRTL(true);
    I18nManager.forceRTL(isRtl(language));
    void i18n.changeLanguage(language).then(() => setLanguageApplied(true));
  }, [data]);

  useEffect(() => {
    if (status === "idle") void appStore.getState().load();
    else if (languageApplied && status === "setupRequired") router.replace("./setup");
    else if (languageApplied && status === "ready") router.replace("./calendar");
  }, [languageApplied, router, status]);

  let content;
  if (status === "idle" || status === "loading" || status === "saving") {
    content = (
      <View style={styles.statusContent}>
        <ActivityIndicator color={colors.accent} />
        <Text style={[styles.body, { color: colors.mutedText }]}>{t("startup.loading")}</Text>
      </View>
    );
  } else if (status === "newerDataBlocked") {
    content = <NewerDataScreen onDiscard={() => appStore.getState().discardNewerData()} />;
  } else if (status === "notice" && notice !== null) {
    content = (
      <StartupNotice
        notice={notice}
        onAcknowledge={() => void appStore.getState().acknowledgeNotice()}
      />
    );
  } else if (status === "error") {
    content = (
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>{t("startup.error.title")}</Text>
        <Text style={[styles.body, { color: colors.mutedText }]}>
          {t("startup.error.body", { message: lastError ?? "" })}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => void appStore.getState().retry()}
          style={[styles.button, { backgroundColor: colors.accent }]}
        >
          <Text style={styles.buttonText}>{t("startup.error.retry")}</Text>
        </Pressable>
      </View>
    );
  } else if (status === "setupRequired") {
    content = (
      <StatusCard
        title={t("startup.setupPendingTitle")}
        body={t("startup.setupPendingBody")}
      />
    );
  } else {
    content = <StatusCard title={t("startup.readyTitle")} body={t("startup.readyBody")} />;
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.appName, { color: colors.text }]}>{t("app.name")}</Text>
      </View>
      {content}
    </SafeAreaView>
  );
}

function StatusCard({ title, body }: { title: string; body: string }) {
  const colors = useAppColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.body, { color: colors.mutedText }]}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    gap: 20,
    paddingHorizontal: 20,
  },
  header: {
    alignItems: "center",
    paddingVertical: 18,
  },
  appName: { fontSize: 24, fontWeight: "500" },
  statusContent: {
    alignItems: "center",
    gap: 12,
    justifyContent: "center",
    padding: 20,
  },
  card: {
    alignSelf: "stretch",
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
    padding: 20,
  },
  title: { fontSize: 20, fontWeight: "600", textAlign: "start" },
  body: { fontSize: 16, lineHeight: 23, textAlign: "start" },
  button: {
    alignItems: "center",
    borderRadius: 12,
    marginTop: 8,
    paddingHorizontal: 18,
    paddingVertical: 13,
  },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
});
