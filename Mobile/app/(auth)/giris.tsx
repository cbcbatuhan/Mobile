import { Link, router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AuthForm } from "@/components/auth/AuthForm";
import { Screen } from "@/components/ui/Screen";
import { getSupabase } from "@/lib/supabase/client";
import { resolvePostLoginHref } from "@/lib/role-routing";
import { fetchSessionSnapshot } from "@/lib/supabase/session-hydrate";
import { useSessionStore } from "@/stores/useSessionStore";
import { brand } from "@/constants/theme";

export default function GirisScreen() {
  const applySnapshot = useSessionStore((s) => s.applySnapshot);

  async function handleLogin(email: string, password: string) {
    const supabase = getSupabase();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);

    const snapshot = await fetchSessionSnapshot(supabase);
    if (!snapshot) throw new Error("Oturum yüklenemedi.");
    applySnapshot(snapshot);

    const { enrolledRoles, roleSetupComplete, activeRole } = useSessionStore.getState();
    router.replace(resolvePostLoginHref(enrolledRoles, roleSetupComplete, activeRole));
  }

  return (
    <Screen style={styles.screen}>
      <Text style={styles.logo}>AnimaBuddy</Text>
      <AuthForm
        mode="login"
        onSubmit={handleLogin}
        footer={
          <View style={styles.footer}>
            <Text style={styles.footerText}>Hesabınız yok mu?</Text>
            <Link href="/(auth)/kayit" asChild>
              <Pressable>
                <Text style={styles.link}>Kayıt olun</Text>
              </Pressable>
            </Link>
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    padding: 24,
    justifyContent: "center",
    backgroundColor: brand.cream,
  },
  logo: {
    fontSize: 32,
    fontWeight: "800",
    color: brand.primary,
    marginBottom: 24,
  },
  footer: {
    flexDirection: "row",
    gap: 6,
    marginTop: 8,
    alignItems: "center",
  },
  footerText: {
    color: brand.textMuted,
  },
  link: {
    color: brand.primary,
    fontWeight: "600",
  },
});
