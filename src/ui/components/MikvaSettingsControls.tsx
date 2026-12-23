import { useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import type { Tradition } from "../../engine/types.ts";
import { useAppColors } from "../theme.ts";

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
  const [traditionOptionsVisible, setTraditionOptionsVisible] = useState(false);
  const traditionLabel = t(
    tradition === "ashkenazi"
      ? "settings.tradition.ashkenazi"
      : tradition === "sephardi"
        ? "settings.tradition.sephardi"
        : "settings.tradition.custom",
  );

  const chooseTradition = (value: Tradition) => {
    onTraditionChange(value);
    setTraditionOptionsVisible(false);
  };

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
          onValueChange={(value) => {
            onEnabledChange(value);
            if (!value) setTraditionOptionsVisible(false);
          }}
          trackColor={{ true: colors.accent }}
          disabled={disabled}
        />
      </View>

      {enabled && (
        <View style={styles.traditionSection}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled, expanded: traditionOptionsVisible }}
            disabled={disabled}
            onPress={() => setTraditionOptionsVisible((visible) => !visible)}
            style={[styles.settingRow, { borderColor: colors.border }]}
          >
            <View style={styles.settingText}>
              <Text style={[styles.label, { color: colors.text }]}>
                {t("settings.tradition.label")}
              </Text>
              <Text style={[styles.value, { color: colors.mutedText }]}>
                {traditionLabel}
              </Text>
            </View>
          </Pressable>

          {traditionOptionsVisible && (
            <View style={styles.choices}>
              <Choice
                label={t("settings.tradition.ashkenazi")}
                selected={tradition === "ashkenazi"}
                onPress={() => chooseTradition("ashkenazi")}
                disabled={disabled}
              />
              <Choice
                label={t("settings.tradition.sephardi")}
                selected={tradition === "sephardi"}
                onPress={() => chooseTradition("sephardi")}
                disabled={disabled}
              />
              <Choice
                label={t("settings.tradition.custom")}
                selected={tradition === "custom"}
                onPress={() => chooseTradition("custom")}
                disabled={disabled}
              />
            </View>
          )}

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

function Choice({
  label,
  selected,
  onPress,
  disabled,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled: boolean;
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
        {selected && (
          <View style={[styles.radioSelected, { backgroundColor: colors.accent }]} />
        )}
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
    minHeight: 54,
    justifyContent: "center",
    paddingVertical: 6,
  },
  settingText: { gap: 3 },
  value: { fontSize: 14, textAlign: "start" },
  choices: { gap: 8 },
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
