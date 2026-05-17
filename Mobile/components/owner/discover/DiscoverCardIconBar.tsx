import FontAwesome from "@expo/vector-icons/FontAwesome";
import type { ComponentProps } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { brand, radius, spacing } from "@/constants/theme";

export type DiscoverIconAction = {
  key: string;
  icon: ComponentProps<typeof FontAwesome>["name"];
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  active?: boolean;
  tone?: "default" | "primary" | "danger" | "warning";
};

type Props = {
  actions: DiscoverIconAction[];
};

export function DiscoverCardIconBar({ actions }: Props) {
  return (
    <View style={styles.row}>
      {actions.map((a) => {
        const tone = a.tone ?? (a.active ? "warning" : "default");
        return (
          <Pressable
            key={a.key}
            accessibilityRole="button"
            accessibilityLabel={a.label}
            disabled={a.disabled || a.busy}
            onPress={a.onPress}
            style={({ pressed }) => [
              styles.btn,
              tone === "primary" && styles.btnPrimary,
              tone === "danger" && styles.btnDanger,
              tone === "warning" && styles.btnWarning,
              a.active && tone === "default" && styles.btnActive,
              (a.disabled || a.busy) && styles.btnDisabled,
              pressed && !a.disabled && !a.busy && styles.btnPressed,
            ]}
          >
            {a.busy ? (
              <ActivityIndicator size="small" color={brand.primary} />
            ) : (
              <FontAwesome
                name={a.icon}
                size={18}
                color={
                  tone === "danger"
                    ? brand.danger
                    : tone === "warning" || a.active
                      ? "#b45309"
                      : tone === "primary"
                        ? brand.primary
                        : brand.textMuted
                }
              />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: brand.border,
  },
  btn: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: brand.surface,
    borderWidth: 1,
    borderColor: brand.border,
  },
  btnPrimary: { borderColor: brand.borderPrimary, backgroundColor: brand.muted },
  btnDanger: { borderColor: "rgba(239, 68, 68, 0.35)", backgroundColor: "rgba(239, 68, 68, 0.06)" },
  btnWarning: { borderColor: "rgba(245, 158, 11, 0.45)", backgroundColor: "rgba(245, 158, 11, 0.1)" },
  btnActive: { borderColor: "rgba(245, 158, 11, 0.45)", backgroundColor: "rgba(245, 158, 11, 0.1)" },
  btnDisabled: { opacity: 0.45 },
  btnPressed: { opacity: 0.75 },
});
