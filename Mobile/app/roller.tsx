import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Screen } from "@/components/ui/Screen";
import { dashboardHrefForRole } from "@/lib/role-routing";
import { getSupabase } from "@/lib/supabase/client";
import { useSessionStore } from "@/stores/useSessionStore";
import { ROLE_LABELS, type UserRole } from "@/types/onboarding";
import { brand } from "@/constants/theme";

export default function RollerScreen() {
  const enrolledRoles = useSessionStore((s) => s.enrolledRoles);
  const setActiveRole = useSessionStore((s) => s.setActiveRole);
  const reset = useSessionStore((s) => s.reset);

  function selectRole(role: UserRole) {
    setActiveRole(role);
    router.replace(dashboardHrefForRole(role));
  }

  async function signOut() {
    await getSupabase().auth.signOut();
    reset();
    router.replace("/(auth)/giris");
  }

  return (
    <Screen style={styles.screen}>
      <Text style={styles.title}>Hangi rol ile devam edeceksiniz?</Text>
      <Text style={styles.subtitle}>Kayıtlı rollerinizden birini seçin.</Text>
      <View style={styles.list}>
        {enrolledRoles.map((role) => {
          const meta = ROLE_LABELS[role];
          return (
            <Pressable key={role} style={styles.card} onPress={() => selectRole(role)}>
              <Text style={styles.cardTitle}>{meta.title}</Text>
              <Text style={styles.cardDesc}>{meta.description}</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable onPress={() => void signOut()}>
        <Text style={styles.signOut}>Çıkış yap</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    padding: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: brand.text,
  },
  subtitle: {
    marginTop: 6,
    color: brand.textMuted,
    marginBottom: 16,
  },
  list: {
    gap: 12,
  },
  card: {
    backgroundColor: brand.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: brand.border,
    padding: 16,
    gap: 6,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: brand.text,
  },
  cardDesc: {
    fontSize: 14,
    color: brand.textMuted,
    lineHeight: 20,
  },
  signOut: {
    marginTop: 24,
    textAlign: "center",
    color: brand.danger,
    fontWeight: "600",
  },
});
