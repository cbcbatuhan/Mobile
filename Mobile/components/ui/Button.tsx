import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
} from "react-native";
import { brand, radius, spacing } from "@/constants/theme";

type ButtonProps = PressableProps & {
  title: string;
  variant?: "primary" | "outline" | "danger";
  loading?: boolean;
};

export function Button({
  title,
  variant = "primary",
  loading,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style as object,
      ]}
      disabled={isDisabled}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={variant === "outline" ? brand.primary : "#fff"} />
      ) : (
        <Text style={[styles.label, variant === "outline" && styles.labelOutline]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  primary: {
    backgroundColor: brand.primary,
  },
  outline: {
    backgroundColor: brand.surface,
    borderWidth: 1,
    borderColor: brand.borderPrimary,
  },
  danger: {
    backgroundColor: brand.danger,
  },
  pressed: { opacity: 0.88 },
  disabled: { opacity: 0.55 },
  label: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  labelOutline: {
    color: brand.primary,
  },
});
