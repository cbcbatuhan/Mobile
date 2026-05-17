import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Platform, Pressable, StyleSheet } from "react-native";
import { brand, radius, spacing } from "@/constants/theme";

export const TAB_BAR_FAB_OFFSET = Platform.OS === "ios" ? 88 : 64;

type PanelFabProps = {
  icon: React.ComponentProps<typeof FontAwesome>["name"];
  onPress: () => void;
  accessibilityLabel: string;
  disabled?: boolean;
};

export function PanelFab({ icon, onPress, accessibilityLabel, disabled }: PanelFabProps) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.fab,
        disabled && styles.fabDisabled,
        pressed && !disabled && styles.fabPressed,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <FontAwesome name={icon} size={24} color="#fff" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: "absolute",
    right: spacing.lg,
    bottom: TAB_BAR_FAB_OFFSET + spacing.md,
    width: 58,
    height: 58,
    borderRadius: radius.pill,
    backgroundColor: brand.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: brand.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  fabDisabled: { opacity: 0.55 },
  fabPressed: { transform: [{ scale: 0.96 }], opacity: 0.92 },
});
