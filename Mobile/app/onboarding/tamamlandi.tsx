import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Screen } from "@/components/ui/Screen";
import { resolvePostLoginHref } from "@/lib/role-routing";
import { useSessionStore } from "@/stores/useSessionStore";
import { brand } from "@/constants/theme";

export default function OnboardingTamamlandiScreen() {
  const enrolledRoles = useSessionStore((s) => s.enrolledRoles);
  const roleSetupComplete = useSessionStore((s) => s.roleSetupComplete);
  const activeRole = useSessionStore((s) => s.activeRole);

  function goToApp() {
    router.replace(resolvePostLoginHref(enrolledRoles, roleSetupComplete, activeRole));
  }

  return (
    <Screen style={styles.screen}>
      <View style={styles.iconWrap}>
        <Text style={styles.icon}>✓</Text>
      </View>
      <Text style={styles.title}>Rol kaydınız tamamlandı</Text>
      <Text style={styles.body}>
        Seçtiğiniz rollere göre panelinize yönlendirileceksiniz. İstediğiniz zaman ayarlardan rol
        değiştirebilirsiniz.
      </Text>
      <Pressable style={styles.button} onPress={goToApp}>
        <Text style={styles.buttonText}>Uygulamaya geç</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 24, justifyContent: "center", alignItems: "center", gap: 12 },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#EDF5F0",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  icon: { fontSize: 36, color: brand.primary, fontWeight: "700" },
  title: { fontSize: 22, fontWeight: "700", color: brand.text, textAlign: "center" },
  body: { fontSize: 15, lineHeight: 22, color: brand.textMuted, textAlign: "center" },
  button: {
    marginTop: 16,
    backgroundColor: brand.primary,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 28,
  },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
});
