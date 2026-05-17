import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Screen } from "@/components/ui/Screen";
import { ONBOARDING_COMPLETE_HREF } from "@/lib/onboarding-routes";
import { getSupabase } from "@/lib/supabase/client";
import { markRoleSetupComplete } from "@/lib/supabase/complete-role-setup";
import { fetchSessionSnapshot } from "@/lib/supabase/session-hydrate";
import { resolvePostLoginHref } from "@/lib/role-routing";
import { useOnboardingFlowStore } from "@/stores/useOnboardingFlowStore";
import { useSessionStore } from "@/stores/useSessionStore";
import { brand } from "@/constants/theme";

export default function VeterinerOnboardingScreen() {
  const [loading, setLoading] = useState(false);
  const applySnapshot = useSessionStore((s) => s.applySnapshot);
  const advanceQueue = useOnboardingFlowStore((s) => s.advanceQueue);
  const resetFlow = useOnboardingFlowStore((s) => s.resetFlow);

  async function completeStep() {
    setLoading(true);
    try {
      const supabase = getSupabase();
      await markRoleSetupComplete(supabase, "veteriner");
      const snapshot = await fetchSessionSnapshot(supabase);
      if (snapshot) applySnapshot(snapshot);

      const nextRole = advanceQueue();
      if (nextRole) {
        router.replace("/onboarding/veteriner");
        return;
      }

      resetFlow();
      const { enrolledRoles, roleSetupComplete, activeRole } = useSessionStore.getState();
      if (enrolledRoles.length === 0) {
        router.replace("/onboarding/roller");
        return;
      }
      if (enrolledRoles.length === 1) {
        router.replace(resolvePostLoginHref(enrolledRoles, roleSetupComplete, activeRole));
        return;
      }
      router.replace(ONBOARDING_COMPLETE_HREF);
    } catch {
      // Hata RoleSelectionForm / Alert ile gösterilir; kullanıcı tekrar deneyebilir
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen style={styles.screen}>
      <Text style={styles.title}>Veteriner profili</Text>
      <Text style={styles.body}>
        Web panelindeki tam veteriner kayıt formu (belgeler, klinik bilgileri) yakında mobilde de
        olacak. Şimdilik bu adımı tamamlayıp panele geçebilirsiniz; erişim durumu admin onayına
        bağlıdır.
      </Text>
      <View style={styles.note}>
        <Text style={styles.noteText}>
          Detaylı kayıt için şimdilik web: panel → veteriner onboarding.
        </Text>
      </View>
      <Pressable
        style={[styles.button, loading && styles.buttonDisabled]}
        onPress={() => void completeStep()}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Adımı tamamla ve devam et</Text>
        )}
      </Pressable>
      <Pressable
        style={styles.secondary}
        onPress={() => {
          resetFlow();
          const { enrolledRoles, roleSetupComplete, activeRole } = useSessionStore.getState();
          router.replace(resolvePostLoginHref(enrolledRoles, roleSetupComplete, activeRole));
        }}
        disabled={loading}
      >
        <Text style={styles.secondaryText}>Şimdilik atla</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 20, justifyContent: "center", gap: 12 },
  title: { fontSize: 24, fontWeight: "700", color: brand.text },
  body: { fontSize: 15, lineHeight: 22, color: brand.textMuted },
  note: {
    backgroundColor: "#FFF8E7",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#F0E4B8",
  },
  noteText: { fontSize: 14, color: "#6B5A2E", lineHeight: 20 },
  button: {
    marginTop: 12,
    backgroundColor: brand.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  secondary: { paddingVertical: 12, alignItems: "center" },
  secondaryText: { color: brand.textMuted, fontWeight: "600" },
});
