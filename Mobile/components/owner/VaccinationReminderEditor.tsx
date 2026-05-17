import { StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { OptionPicker } from "@/components/ui/OptionPicker";
import { brand, radius, spacing } from "@/constants/theme";
import type { VaccinationReminderPrefs, VaccineReminderUnit } from "@/types/vaccination";

type Props = {
  value: VaccinationReminderPrefs;
  onChange: (next: VaccinationReminderPrefs) => void;
};

const UNIT_OPTIONS = [
  { value: "days" as VaccineReminderUnit, label: "gün önce" },
  { value: "hours" as VaccineReminderUnit, label: "saat önce" },
];

export function VaccinationReminderEditor({ value, onChange }: Props) {
  return (
    <View style={styles.box}>
      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={styles.title}>Hatırlatma</Text>
          <Text style={styles.hint}>
            Bildirimleri kapatabilir; tetiklenme zamanını seçebilirsiniz.
          </Text>
        </View>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Açık</Text>
          <Switch
            value={value.enabled}
            onValueChange={(enabled) => onChange({ ...value, enabled })}
            trackColor={{ true: brand.primary, false: brand.border }}
          />
        </View>
      </View>
      <View style={!value.enabled ? styles.disabled : undefined}>
        <Text style={styles.label}>Ne kadar önce?</Text>
        <TextInput
          style={styles.input}
          keyboardType="number-pad"
          value={String(value.value)}
          editable={value.enabled}
          onChangeText={(t) => {
            const n = Math.max(1, Number.parseInt(t, 10) || 1);
            const max = value.unit === "hours" ? 168 : 90;
            onChange({ ...value, value: Math.min(max, n) });
          }}
        />
        <OptionPicker
          label="Birim"
          value={value.unit}
          options={UNIT_OPTIONS}
          onChange={(unit) => onChange({ ...value, unit: unit as VaccineReminderUnit })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: brand.border,
    backgroundColor: brand.surface,
    padding: spacing.md,
  },
  head: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md },
  headText: { flex: 1 },
  title: { fontSize: 15, fontWeight: "700", color: brand.text },
  hint: { marginTop: 4, fontSize: 12, lineHeight: 18, color: brand.textMuted },
  switchRow: { alignItems: "center", gap: 4 },
  switchLabel: { fontSize: 12, fontWeight: "600", color: brand.textMuted },
  disabled: { opacity: 0.45 },
  label: { fontSize: 14, fontWeight: "600", color: brand.textMuted, marginBottom: 6, marginTop: spacing.md },
  input: {
    backgroundColor: brand.cream,
    borderWidth: 1,
    borderColor: brand.border,
    borderRadius: radius.md,
    padding: 12,
    fontSize: 16,
    color: brand.text,
  },
});
