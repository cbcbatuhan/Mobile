import { useFocusEffect } from "expo-router";
import { Stack } from "expo-router";
import { useCallback } from "react";
import { refreshSessionSnapshot } from "@/lib/supabase/refresh-session";
import { useSessionStore } from "@/stores/useSessionStore";

export default function PanelLayout() {
  const isLoggedIn = useSessionStore((s) => s.isLoggedIn);

  useFocusEffect(
    useCallback(() => {
      if (!isLoggedIn) return;
      void refreshSessionSnapshot();
    }, [isLoggedIn]),
  );

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="hayvan-sahibi" />
      <Stack.Screen name="veteriner" />
      <Stack.Screen name="bakici" />
    </Stack>
  );
}
