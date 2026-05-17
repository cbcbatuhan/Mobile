import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { VeterinarianDetailView } from "@/components/owner/discover/VeterinarianDetailView";
import { useOwnerDiscoverContext } from "@/components/owner/discover/OwnerDiscoverContext";
import { getSupabase } from "@/lib/supabase/client";
import { fetchVeterinarianPublicProfileDetail } from "@/lib/supabase/vet-connections";
import { getEffectivePlanType } from "@/lib/plan-gating";
import { brand, spacing } from "@/constants/theme";
import { useSessionStore } from "@/stores/useSessionStore";
import type { Veterinarian } from "@/types/owner-panel";

export default function VeterinarianDetailScreen() {
  const { vetId } = useLocalSearchParams<{ vetId: string }>();
  const id = typeof vetId === "string" ? vetId : "";
  const {
    getVet,
    linkedIds,
    pendingVetIds,
    favoriteVetIds,
    favoriteVetPending,
    actionBusy,
    refresh,
    sendVetConnectionRequest,
    cancelVetConnectionRequest,
    removeLinkedVeterinarian,
    toggleFavoriteVeterinarian,
  } = useOwnerDiscoverContext();
  const planType = useSessionStore((s) => s.planType);
  const isPremium = getEffectivePlanType({ planType }) === "premium";
  const [vet, setVet] = useState<Veterinarian | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!id || !isPremium) return;
    setLoading(true);
    setErr(null);
    try {
      const fromRpc = await fetchVeterinarianPublicProfileDetail(getSupabase(), id);
      const fallback = getVet(id);
      setVet(fromRpc ?? fallback ?? null);
      if (!fromRpc && !fallback) setErr("Profil bulunamadı veya bu veteriner rehberde değil.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Profil yüklenemedi.");
      setVet(getVet(id) ?? null);
    } finally {
      setLoading(false);
    }
  }, [id, isPremium, getVet]);

  useFocusEffect(
    useCallback(() => {
      if (!isPremium) {
        router.replace("/panel/hayvan-sahibi/kesfet");
        return;
      }
      void refresh();
      void loadDetail();
    }, [isPremium, loadDetail, refresh]),
  );

  if (!isPremium) return null;

  if (loading && !vet) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={brand.primary} />
      </View>
    );
  }

  if (err && !vet) {
    return (
      <View style={styles.center}>
        <Text style={styles.err}>{err}</Text>
      </View>
    );
  }

  if (!vet) {
    return (
      <View style={styles.center}>
        <Text style={styles.err}>Veteriner bulunamadı.</Text>
      </View>
    );
  }

  return (
    <VeterinarianDetailView
      vet={vet}
      linked={linkedIds.has(vet.id)}
      pending={pendingVetIds.has(vet.id)}
      favorited={favoriteVetIds.includes(vet.id)}
      favoriteBusy={Boolean(favoriteVetPending[vet.id])}
      actionBusy={Boolean(actionBusy)}
      onToggleFavorite={() => void toggleFavoriteVeterinarian(vet.id)}
      onSendConnection={() => void sendVetConnectionRequest(vet.id)}
      onCancelConnection={() => void cancelVetConnectionRequest(vet.id)}
      onRemoveConnection={() => void removeLinkedVeterinarian(vet.id)}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: brand.cream },
  err: { fontSize: 15, color: brand.textMuted, padding: spacing.lg, textAlign: "center" },
});
