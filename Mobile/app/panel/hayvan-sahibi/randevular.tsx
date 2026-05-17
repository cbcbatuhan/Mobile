import { StyleSheet, Text, View } from "react-native";
import { Screen } from "@/components/ui/Screen";
import { brand, spacing } from "@/constants/theme";

export default function OwnerAppointmentsScreen() {
  return (
    <Screen style={styles.screen} edges={["top", "bottom"]}>
      <Text style={styles.title}>Randevularım</Text>
      <Text style={styles.body}>Yaklaşan randevular ve bakım rezervasyonları burada listelenecek.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { padding: spacing.lg, backgroundColor: brand.cream },
  title: { fontSize: 22, fontWeight: "700", color: brand.text },
  body: { marginTop: 8, fontSize: 15, lineHeight: 22, color: brand.textMuted },
});
