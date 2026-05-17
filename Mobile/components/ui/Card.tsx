import { StyleSheet, View, type ViewProps } from "react-native";
import { brand, radius, spacing } from "@/constants/theme";

type CardProps = ViewProps & {
  variant?: "cream" | "white" | "muted";
};

export function Card({ style, variant = "white", children, ...rest }: CardProps) {
  return (
    <View style={[styles.base, styles[variant], style]} {...rest}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    padding: spacing.md,
    shadowColor: brand.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  white: {
    backgroundColor: brand.surface,
    borderWidth: 1,
    borderColor: brand.border,
  },
  cream: {
    backgroundColor: brand.cardMuted,
    borderWidth: 1,
    borderColor: brand.border,
  },
  muted: {
    backgroundColor: brand.muted,
    borderWidth: 1,
    borderColor: brand.borderPrimary,
  },
});
