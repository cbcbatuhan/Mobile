import { useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { brand, radius, spacing } from "@/constants/theme";

export type OptionItem = { value: string; label: string };

type Props = {
  label: string;
  value: string;
  options: OptionItem[];
  onChange: (value: string) => void;
  error?: string;
  placeholder?: string;
};

export function OptionPicker({
  label,
  value,
  options,
  onChange,
  error,
  placeholder = "Seçin",
}: Props) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        style={[styles.field, error ? styles.fieldError : null]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
      >
        <Text style={selected ? styles.value : styles.placeholder}>
          {selected?.label ?? placeholder}
        </Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>{label}</Text>
          <FlatList
            data={options}
            keyExtractor={(item) => item.value || "__empty__"}
            renderItem={({ item }) => (
              <Pressable
                style={[styles.row, item.value === value && styles.rowOn]}
                onPress={() => {
                  onChange(item.value);
                  setOpen(false);
                }}
              >
                <Text style={[styles.rowText, item.value === value && styles.rowTextOn]}>
                  {item.label}
                </Text>
              </Pressable>
            )}
          />
          <Pressable style={styles.cancel} onPress={() => setOpen(false)}>
            <Text style={styles.cancelText}>Vazgeç</Text>
          </Pressable>
        </View>
      </Modal>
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
  },
  fieldError: { borderColor: brand.danger },
  value: { fontSize: 16, color: brand.text },
  placeholder: { fontSize: 16, color: brand.textLight },
  error: { marginTop: 4, fontSize: 12, color: brand.danger },
  backdrop: { flex: 1, backgroundColor: "rgba(15,23,42,0.45)" },
  sheet: {
    maxHeight: "70%",
    backgroundColor: brand.cream,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  sheetTitle: { fontSize: 18, fontWeight: "700", color: brand.text, marginBottom: spacing.md },
  row: {
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    marginBottom: 4,
  },
  rowOn: { backgroundColor: brand.muted },
  rowText: { fontSize: 16, color: brand.text },
  rowTextOn: { fontWeight: "700", color: brand.primary },
  cancel: { marginTop: spacing.md, alignItems: "center", paddingVertical: 12 },
  cancelText: { fontSize: 16, fontWeight: "600", color: brand.textMuted },
});
