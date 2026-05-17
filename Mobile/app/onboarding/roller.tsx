import { router } from "expo-router";
import { useEffect } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { RoleSelectionForm } from "@/components/onboarding/RoleSelectionForm";
import { Screen } from "@/components/ui/Screen";
import { hrefAfterRoleEnrollment } from "@/lib/onboarding-navigation";
import { getSupabase } from "@/lib/supabase/client";
import { enrollOnboardingRoles } from "@/lib/supabase/enroll-roles";
import { fetchSessionSnapshot } from "@/lib/supabase/session-hydrate";
import { useOnboardingFlowStore } from "@/stores/useOnboardingFlowStore";
import { useSessionStore } from "@/stores/useSessionStore";
import type { UserRole } from "@/types/onboarding";

export default function OnboardingRollerScreen() {
  const isLoggedIn = useSessionStore((s) => s.isLoggedIn);
  const enrolledRoles = useSessionStore((s) => s.enrolledRoles);
  const applySnapshot = useSessionStore((s) => s.applySnapshot);
  const selectedRoles = useOnboardingFlowStore((s) => s.selectedRoles);
  const toggleRole = useOnboardingFlowStore((s) => s.toggleRole);
  const setSelectedRoles = useOnboardingFlowStore((s) => s.setSelectedRoles);
  const beginOnboardingQueue = useOnboardingFlowStore((s) => s.beginOnboardingQueue);
  const resetFlow = useOnboardingFlowStore((s) => s.resetFlow);

  useEffect(() => {
    if (!isLoggedIn) {
      router.replace("/(auth)/giris");
    }
  }, [isLoggedIn]);

  useEffect(() => {
    const available = (["veteriner", "bakici", "hayvan_sahibi"] as UserRole[]).filter(
      (r) => !enrolledRoles.includes(r)
    );
    if (available.length === 0 && enrolledRoles.length > 0) {
      router.replace("/roller");
      return;
    }
    if (selectedRoles.length === 0 && available.length > 0) {
      setSelectedRoles([available[0]]);
    }
  }, [enrolledRoles, selectedRoles.length, setSelectedRoles]);

  async function handleSubmit() {
    const supabase = getSupabase();
    const toEnroll = selectedRoles.filter((r) => !enrolledRoles.includes(r));
    if (toEnroll.length === 0) {
      throw new Error("Kaydedilecek yeni rol seçilmedi.");
    }

    await enrollOnboardingRoles(supabase, toEnroll);
    const snapshot = await fetchSessionSnapshot(supabase);
    if (!snapshot) throw new Error("Oturum yenilenemedi.");

    applySnapshot(snapshot);
    const allRoles = snapshot.enrolledRoles;
    beginOnboardingQueue(allRoles);

    const queue = useOnboardingFlowStore.getState().onboardingQueue;
    const { roleSetupComplete, activeRole } = useSessionStore.getState();
    const href = hrefAfterRoleEnrollment(allRoles, roleSetupComplete, activeRole, queue);
    router.replace(href);
  }

  return (
    <Screen style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <RoleSelectionForm
          selected={selectedRoles}
          onToggle={toggleRole}
          onSubmit={handleSubmit}
          alreadyEnrolled={enrolledRoles}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 32 },
});
