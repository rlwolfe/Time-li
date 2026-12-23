import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import type { StartupNotice as StartupNoticeState } from "../../state/createAppStore.ts";
import { useAppColors } from "../theme.ts";

interface Props {
  notice: StartupNoticeState;
  onAcknowledge: () => void;
}

export function StartupNotice({ notice, onAcknowledge }: Props) {
  const { t } = useTranslation();
  const colors = useAppColors();

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {notice.type === "repair" ? (
        <>
          <Text style={[styles.title, { color: colors.text }]}>{t("startup.repair.title")}</Text>
          <Text style={[styles.body, { color: colors.mutedText }]}>{t("startup.repair.body")}</Text>
          {notice.repairs.map((repair) => (
            <Text key={repair} style={[styles.item, { color: colors.text }]}>
              {t(`startup.repair.${repair}`)}
            </Text>
          ))}
        </>
      ) : (
        <>
          <Text style={[styles.title, { color: colors.text }]}>{t("startup.source.title")}</Text>
          <Text style={[styles.body, { color: colors.mutedText }]}>
            {t(`startup.source.${notice.source}`)}
          </Text>
        </>
      )}
      <Pressable
        accessibilityRole="button"
        onPress={onAcknowledge}
        style={[styles.button, { backgroundColor: colors.accent }]}
      >
        <Text style={styles.buttonText}>{t("startup.continue")}</Text>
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
  item: { fontSize: 15, textAlign: "start" },
  button: {
    alignItems: "center",
    borderRadius: 12,
    marginTop: 8,
    paddingHorizontal: 18,
    paddingVertical: 13,
  },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
});
