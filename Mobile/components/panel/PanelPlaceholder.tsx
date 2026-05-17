import { StyleSheet, Text, View } from "react-native";
import { brand } from "@/constants/theme";

type PanelPlaceholderProps = {
  title: string;
  subtitle?: string;
};

export function PanelPlaceholder({ title, subtitle }: PanelPlaceholderProps) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      <Text style={styles.hint}>Bu ekran iskelet aşamasında. Web panelindeki özellikler buraya taşınacak.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    padding: 20,
    gap: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: brand.text,
  },
  subtitle: {
    fontSize: 15,
    color: brand.textMuted,
  },
  hint: {
    marginTop: 12,
    fontSize: 14,
    lineHeight: 20,
    color: brand.textMuted,
  },
});
