import { useEffect, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { formatDateTr } from "@/lib/format-tr";
import { parseIsoDate, toIsoDateInLocal } from "@/lib/vaccination/dates";
import { brand, radius, spacing } from "@/constants/theme";

export type IsoDateFieldProps = {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  error?: string;
  placeholder?: string;
  /** yyyy-MM-dd — seçilebilir en erken gün */
  minimumDateIso?: string;
  /** yyyy-MM-dd — seçilebilir en geç gün */
  maximumDateIso?: string;
};

function clampPickerDate(d: Date, min?: string, max?: string): Date {
  let t = d.getTime();
  if (min) t = Math.max(t, parseIsoDate(min).getTime());
  if (max) t = Math.min(t, parseIsoDate(max).getTime());
  return new Date(t);
}

export function IsoDateField({
  label,
  value,
  onChange,
  error,
  placeholder = "Tarih seçin",
  minimumDateIso,
  maximumDateIso,
}: IsoDateFieldProps) {
  const [showNative, setShowNative] = useState(false);
  const initialPickerDate = () =>
    clampPickerDate(
      value ? parseIsoDate(value) : maximumDateIso ? parseIsoDate(maximumDateIso) : new Date(),
      minimumDateIso,
      maximumDateIso,
    );
  const [pickerDate, setPickerDate] = useState(initialPickerDate);

  useEffect(() => {
    if (!showNative) {
      const fallback = maximumDateIso ? parseIsoDate(maximumDateIso) : new Date();
      setPickerDate(
        clampPickerDate(value ? parseIsoDate(value) : fallback, minimumDateIso, maximumDateIso),
      );
    }
  }, [showNative, value, minimumDateIso, maximumDateIso]);

  function onPickerChange(event: DateTimePickerEvent, selected?: Date) {
    if (Platform.OS === "android") {
      setShowNative(false);
      if (event.type === "dismissed") return;
      if (selected) {
        onChange(toIsoDateInLocal(clampPickerDate(selected, minimumDateIso, maximumDateIso)));
      }
      return;
    }
    if (selected) setPickerDate(clampPickerDate(selected, minimumDateIso, maximumDateIso));
  }

  function confirmIos() {
    onChange(toIsoDateInLocal(clampPickerDate(pickerDate, minimumDateIso, maximumDateIso)));
    setShowNative(false);
  }

  const minDate = minimumDateIso ? parseIsoDate(minimumDateIso) : undefined;
  const maxDate = maximumDateIso ? parseIsoDate(maximumDateIso) : undefined;

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>

      <Pressable
        style={[styles.field, error ? styles.fieldError : null]}
        onPress={() => setShowNative(true)}
        accessibilityRole="button"
      >
        <Text style={value ? styles.value : styles.placeholder}>
          {value ? formatDateTr(value) : placeholder}
        </Text>
      </Pressable>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {Platform.OS === "ios" ? (
        <Modal
          visible={showNative}
          transparent
          animationType="slide"
          onRequestClose={() => setShowNative(false)}
        >
          <Pressable style={styles.backdrop} onPress={() => setShowNative(false)} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>{label}</Text>
            <DateTimePicker
              value={pickerDate}
              mode="date"
              display="spinner"
              minimumDate={minDate}
              maximumDate={maxDate}
              onChange={onPickerChange}
              style={styles.iosPicker}
            />
            <View style={styles.sheetActions}>
              <Pressable style={styles.sheetBtn} onPress={() => setShowNative(false)}>
                <Text style={styles.sheetBtnMuted}>Vazgeç</Text>
              </Pressable>
              <Pressable style={styles.sheetBtn} onPress={confirmIos}>
                <Text style={styles.sheetBtnPrimary}>Tamam</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      ) : null}

      {Platform.OS === "android" && showNative ? (
        <DateTimePicker
          value={pickerDate}
          mode="date"
          display="default"
          minimumDate={minDate}
          maximumDate={maxDate}
          onChange={onPickerChange}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.md },
  label: { fontSize: 14, fontWeight: "600", color: brand.textMuted, marginBottom: 6 },
  field: {
    backgroundColor: brand.surface,
    borderWidth: 1,
    borderColor: brand.border,
    borderRadius: radius.md,
    padding: 12,
    minHeight: 48,
    justifyContent: "center",
  },
  fieldError: { borderColor: brand.danger },
  value: { fontSize: 16, color: brand.text },
  placeholder: { fontSize: 16, color: brand.textLight },
  error: { marginTop: 4, fontSize: 12, color: brand.danger },
  backdrop: { flex: 1, backgroundColor: "rgba(15,23,42,0.45)" },
  sheet: {
    backgroundColor: brand.cream,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: brand.text,
    textAlign: "center",
    marginBottom: spacing.sm,
  },
  iosPicker: { alignSelf: "center" },
  sheetActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.lg,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: brand.border,
  },
  sheetBtn: { paddingVertical: 10, paddingHorizontal: 8 },
  sheetBtnMuted: { fontSize: 16, fontWeight: "600", color: brand.textMuted },
  sheetBtnPrimary: { fontSize: 16, fontWeight: "700", color: brand.primary },
});
