import { StyleSheet, Text, View } from "react-native";
import { Screen } from "@/components/ui/Screen";
import { brand, spacing } from "@/constants/theme";

export default function OwnerSearchScreen() {
  return (
    <Screen style={styles.screen}>
      <Text style={styles.title}>Arama</Text>
      <Text style={styles.body}>
        Veteriner ve bakıcı dizini burada olacak. Referans tasarımdaki “Bakıcı Ara” bu ekrana yönlendirir.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { padding: spacing.lg, backgroundColor: brand.cream },
  title: { fontSize: 22, fontWeight: "700", color: brand.text },
  body: { marginTop: 8, fontSize: 15, lineHeight: 22, color: brand.textMuted },
});
