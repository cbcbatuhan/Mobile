import { StyleSheet, Text, View } from "react-native";
import { Screen } from "@/components/ui/Screen";
import { brand, spacing } from "@/constants/theme";

export default function OwnerCareRequestsScreen() {
  return (
    <Screen style={styles.screen} edges={["top", "bottom"]}>
      <Text style={styles.title}>Bakım talepleri</Text>
      <Text style={styles.body}>
        Bakıcılarla evde bakım, gezinti vb. taleplerinizi oluşturup takip edeceğiniz ekran. Web panelindeki
        bakım talepleri modülü buraya taşınacak.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { padding: spacing.lg, backgroundColor: brand.cream },
  title: { fontSize: 22, fontWeight: "700", color: brand.text },
  body: { marginTop: 8, fontSize: 15, lineHeight: 22, color: brand.textMuted },
});
