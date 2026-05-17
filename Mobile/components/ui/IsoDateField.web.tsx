import { createElement, type ChangeEvent, type CSSProperties } from "react";
import { StyleSheet, Text, View } from "react-native";
import { formatDateTr } from "@/lib/format-tr";
import { brand, radius, spacing } from "@/constants/theme";

export type IsoDateFieldProps = {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  error?: string;
  placeholder?: string;
  minimumDateIso?: string;
  maximumDateIso?: string;
};

const webInputStyle: CSSProperties = {
  width: "100%",
  height: 48,
  boxSizing: "border-box",
  padding: "0 12px",
  fontSize: 16,
  fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
  color: brand.text,
  backgroundColor: brand.surface,
  border: `1px solid ${brand.border}`,
  borderRadius: radius.md,
  cursor: "pointer",
};

export function IsoDateField({
  label,
  value,
  onChange,
  error,
  minimumDateIso,
  maximumDateIso,
}: IsoDateFieldProps) {
  const borderColor = error ? brand.danger : brand.border;

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      {createElement("input", {
        type: "date",
        value: value || "",
        min: minimumDateIso || undefined,
        max: maximumDateIso || undefined,
        onChange: (e: ChangeEvent<HTMLInputElement>) => {
          onChange(e.target.value);
        },
        style: { ...webInputStyle, border: `1px solid ${borderColor}` },
      })}
      {value ? <Text style={styles.hint}>{formatDateTr(value)}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.md },
  label: { fontSize: 14, fontWeight: "600", color: brand.textMuted, marginBottom: 6 },
  hint: { marginTop: 4, fontSize: 12, color: brand.textMuted },
  error: { marginTop: 4, fontSize: 12, color: brand.danger },
});
