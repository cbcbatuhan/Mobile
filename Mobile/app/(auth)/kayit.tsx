import { Link, router } from "expo-router";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { AuthForm } from "@/components/auth/AuthForm";
import { Screen } from "@/components/ui/Screen";
import { getSupabase } from "@/lib/supabase/client";
import { fetchSessionSnapshot } from "@/lib/supabase/session-hydrate";
import { useOnboardingFlowStore } from "@/stores/useOnboardingFlowStore";
import { useSessionStore } from "@/stores/useSessionStore";
import { brand } from "@/constants/theme";

export default function KayitScreen() {
  const applySnapshot = useSessionStore((s) => s.applySnapshot);
  const resetFlow = useOnboardingFlowStore((s) => s.resetFlow);

  async function handleRegister(email: string, password: string) {
    const supabase = getSupabase();
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw new Error(error.message);

    if (data.session) {
      resetFlow();
      const snapshot = await fetchSessionSnapshot(supabase);
      if (snapshot) applySnapshot(snapshot);
      router.replace("/onboarding/roller");
      return;
    }

    Alert.alert(
      "Kayıt tamamlandı",
      "E-posta doğrulaması gerekiyorsa gelen kutunuzu kontrol edin, ardından giriş yapın.",
      [{ text: "Tamam", onPress: () => router.replace("/(auth)/giris") }]
    );
  }

  return (
    <Screen style={styles.screen}>
      <Text style={styles.logo}>AnimaBuddy</Text>
      <AuthForm
        mode="register"
        onSubmit={handleRegister}
        footer={
          <View style={styles.footer}>
            <Text style={styles.footerText}>Zaten hesabınız var mı?</Text>
            <Link href="/(auth)/giris" asChild>
              <Pressable>
                <Text style={styles.link}>Giriş yapın</Text>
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
