import { Host, Picker } from "@expo/ui";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";

import type { Tradition } from "../../engine/types.ts";
import { useAppColors } from "../theme.ts";

const traditionOptions: ReadonlyArray<{ value: Tradition; label: string }> = [
  { value: "ashkenazi", label: "settings.tradition.ashkenazi" },
  { value: "sephardi", label: "settings.tradition.sephardi" },
  { value: "custom", label: "settings.tradition.custom" },
];

export interface MikvaSettingsControlsProps {
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  tradition: Tradition;
  onTraditionChange: (tradition: Tradition) => void;
  customMinimumDays: number;
  onCustomMinimumDaysChange: (days: number) => void;
  disabled?: boolean;
}

export function MikvaSettingsControls({
  enabled,
  onEnabledChange,
  tradition,
  onTraditionChange,
  customMinimumDays,
  onCustomMinimumDaysChange,
  disabled = false,
}: MikvaSettingsControlsProps) {
  const { t } = useTranslation();
  const colors = useAppColors();

  return (
    <View style={styles.content}>
      <Text style={[styles.sectionTitle, { color: colors.accent }]}>
        {t("settings.enableMikvaUse")}
      </Text>
      <View style={styles.toggleRow}>
        <Text style={[styles.label, { color: colors.text }]}>
          {t("settings.enableMikvaUse")}
        </Text>
        <Switch
          accessibilityLabel={t("settings.enableMikvaUse")}
          value={enabled}
          onValueChange={onEnabledChange}
          trackColor={{ true: colors.accent }}
          disabled={disabled}
        />
      </View>

      {enabled && (
        <View style={styles.traditionSection}>
          <View style={[styles.settingRow, { borderColor: colors.border }]}>
            <View style={styles.settingText}>
              <Text style={[styles.label, { color: colors.text }]}>
                {t("settings.tradition.label")}
              </Text>
              <Host matchContents={{ vertical: true }} style={{ width: "100%" }} seedColor={colors.accent}>
                <Picker
                  selectedValue={tradition}
                  onValueChange={(value) => {
                    const option = traditionOptions.find((item) => item.value === value);
                    if (option) onTraditionChange(option.value);
                  }}
                  appearance="menu"
                  enabled={!disabled}
                  accessibilityLabel={t("settings.tradition.label")}
                >
                  {traditionOptions.map((option) => (
                    <Picker.Item
                      key={option.value}
                      label={t(option.label)}
                      value={option.value}
                    />
                  ))}
                </Picker>
              </Host>
            </View>
          </View>

          {tradition === "custom" && (
            <View style={styles.customPicker}>
              <Text style={[styles.label, { color: colors.text }]}>
                {t("settings.tradition.minimumDays")}
              </Text>
              <View style={styles.stepper}>
                <StepButton
                  label={t("settings.tradition.decreaseDays")}
                  symbol="−"
                  disabled={disabled || customMinimumDays === 1}
                  onPress={() =>
                    onCustomMinimumDaysChange(Math.max(1, customMinimumDays - 1))
                  }
                />
                <Text
                  accessibilityLiveRegion="polite"
                  style={[styles.dayCount, { color: colors.text }]}
                >
                  {customMinimumDays}
                </Text>
                <StepButton
                  label={t("settings.tradition.increaseDays")}
                  symbol="+"
                  disabled={disabled || customMinimumDays === 7}
                  onPress={() =>
                    onCustomMinimumDaysChange(Math.min(7, customMinimumDays + 1))
                  }
                />
              </View>
            </View>
          )}
        </View>
      )}
    </View>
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
  content: { gap: 10 },
  sectionTitle: { fontSize: 14, fontWeight: "600", textAlign: "start" },
  toggleRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 48,
  },
  label: { fontSize: 16, fontWeight: "500", textAlign: "start" },
  traditionSection: { gap: 10 },
  settingRow: {
    borderBottomWidth: 1,
    justifyContent: "center",
    paddingVertical: 6,
  },
  settingText: { gap: 3 },
  customPicker: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 48,
  },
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
  disabled: { opacity: 0.5 },
});
