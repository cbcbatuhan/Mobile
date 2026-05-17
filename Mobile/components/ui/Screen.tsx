import { ActivityIndicator, StyleSheet, View, type ViewProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { brand } from "@/constants/theme";

type ScreenProps = ViewProps & {
  loading?: boolean;
  edges?: ("top" | "bottom" | "left" | "right")[];
};

export function Screen({ children, loading, style, edges = ["top", "bottom"], ...rest }: ScreenProps) {
  return (
    <SafeAreaView style={[styles.safe, style]} edges={edges} {...rest}>
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={brand.primary} />
        </View>
      ) : (
        children
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: brand.cream,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
