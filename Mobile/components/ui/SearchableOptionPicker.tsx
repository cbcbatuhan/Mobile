import { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { OptionItem } from "@/components/ui/OptionPicker";
import { brand, radius, spacing } from "@/constants/theme";

type Props = {
  label: string;
  value: string;
  options: OptionItem[];
  onChange: (value: string) => void;
  error?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  hint?: string;
};

function normalizeTr(s: string): string {
  return s.trim().toLocaleLowerCase("tr-TR");
}

export function SearchableOptionPicker({
  label,
  value,
  options,
  onChange,
  error,
  placeholder = "Seçin",
  searchPlaceholder = "Ara…",
  disabled,
  hint,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = options.find((o) => o.value === value);

  const filtered = useMemo(() => {
    const q = normalizeTr(query);
    if (!q) return options;
    return options.filter((o) => normalizeTr(o.label).includes(q));
  }, [options, query]);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        style={[styles.field, error ? styles.fieldError : null, disabled && styles.fieldDisabled]}
        onPress={() => {
          if (disabled) return;
          setQuery("");
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityState={{ disabled: Boolean(disabled) }}
      >
        <Text style={selected ? styles.value : styles.placeholder}>
          {selected?.label ?? placeholder}
        </Text>
      </Pressable>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>{label}</Text>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={searchPlaceholder}
            placeholderTextColor={brand.textLight}
            style={styles.search}
            autoCorrect={false}
          />
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.value || "__empty__"}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text style={styles.empty}>Sonuç bulunamadı.</Text>
            }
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
  wrap: { marginBottom: spacing.md },
  label: { fontSize: 14, fontWeight: "600", color: brand.textMuted, marginBottom: 6 },
  field: {
    backgroundColor: brand.surface,
    borderWidth: 1,
    borderColor: brand.border,
    borderRadius: radius.md,
    padding: 12,
  },
  fieldError: { borderColor: brand.danger },
  fieldDisabled: { opacity: 0.55, backgroundColor: brand.muted },
  value: { fontSize: 16, color: brand.text },
  placeholder: { fontSize: 16, color: brand.textLight },
  hint: { marginTop: 4, fontSize: 12, color: brand.textMuted },
  error: { marginTop: 4, fontSize: 12, color: brand.danger },
  backdrop: { flex: 1, backgroundColor: "rgba(15,23,42,0.45)" },
  sheet: {
    maxHeight: "75%",
    backgroundColor: brand.cream,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  sheetTitle: { fontSize: 18, fontWeight: "700", color: brand.text, marginBottom: spacing.sm },
  search: {
    marginBottom: spacing.sm,
    height: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: brand.border,
    backgroundColor: brand.surface,
    fontSize: 15,
    color: brand.text,
  },
  empty: { textAlign: "center", paddingVertical: spacing.lg, color: brand.textMuted },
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
