import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useAppColors } from "../theme.ts";

interface Props {
  onDiscard: () => Promise<void>;
}

export function NewerDataScreen({ onDiscard }: Props) {
  const { t } = useTranslation();
  const colors = useAppColors();
  const [discarding, setDiscarding] = useState(false);

  const confirmDiscard = () => {
    Alert.alert(
      t("startup.newer.discardTitle"),
      t("startup.newer.discardConfirm"),
      [
        { text: t("actions.cancel"), style: "cancel" },
        {
          text: t("startup.newer.discard"),
          style: "destructive",
          onPress: () => {
            setDiscarding(true);
            void onDiscard().finally(() => setDiscarding(false));
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.title, { color: colors.text }]}>{t("startup.newer.title")}</Text>
      <Text style={[styles.body, { color: colors.mutedText }]}>{t("startup.newer.body")}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: discarding }}
        disabled={discarding}
        onPress={confirmDiscard}
        style={[
          styles.button,
          { backgroundColor: colors.danger },
          discarding && styles.disabled,
        ]}
      >
        <Text style={styles.buttonText}>
          {discarding ? t("startup.newer.discarding") : t("startup.newer.discard")}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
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
  disabled: { opacity: 0.6 },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
});
