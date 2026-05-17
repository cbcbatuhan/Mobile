import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { getSupabase } from "@/lib/supabase/client";
import { useSessionStore } from "@/stores/useSessionStore";
import { brand } from "@/constants/theme";
import { PanelPlaceholder } from "./PanelPlaceholder";

type PanelSettingsProps = {
  roleLabel: string;
};

export function PanelSettings({ roleLabel }: PanelSettingsProps) {
  const email = useSessionStore((s) => s.email);
  const enrolledRoles = useSessionStore((s) => s.enrolledRoles);
  const reset = useSessionStore((s) => s.reset);

  async function signOut() {
    await getSupabase().auth.signOut();
    reset();
    router.replace("/(auth)/giris");
  }

  return (
    <View style={styles.wrap}>
      <PanelPlaceholder title="Ayarlar" subtitle={`${roleLabel} paneli`} />
      <View style={styles.meta}>
        <Text style={styles.label}>Hesap</Text>
        <Text style={styles.value}>{email}</Text>
      </View>
      {enrolledRoles.length > 1 ? (
        <Pressable style={styles.action} onPress={() => router.push("/roller")}>
          <Text style={styles.actionText}>Rol değiştir</Text>
        </Pressable>
      ) : null}
      {enrolledRoles.length < 3 ? (
        <Pressable style={styles.action} onPress={() => router.push("/onboarding/roller")}>
          <Text style={styles.actionText}>Yeni rol ekle</Text>
        </Pressable>
      ) : null}
      <Pressable style={styles.danger} onPress={() => void signOut()}>
        <Text style={styles.dangerText}>Çıkış yap</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  meta: {
    marginHorizontal: 20,
    padding: 14,
    backgroundColor: brand.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brand.border,
    gap: 4,
  },
  label: { fontSize: 12, color: brand.textMuted, textTransform: "uppercase" },
  value: { fontSize: 16, color: brand.text },
  action: {
    marginHorizontal: 20,
    marginTop: 16,
    padding: 14,
    borderRadius: 12,
    backgroundColor: brand.surface,
    borderWidth: 1,
    borderColor: brand.border,
  },
  actionText: { textAlign: "center", color: brand.primary, fontWeight: "600" },
  danger: { marginHorizontal: 20, marginTop: 12, padding: 14 },
  dangerText: { textAlign: "center", color: brand.danger, fontWeight: "600" },
});
