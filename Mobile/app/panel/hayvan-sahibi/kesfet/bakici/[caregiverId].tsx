import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { CaregiverDetailView } from "@/components/owner/discover/CaregiverDetailView";
import { useOwnerDiscoverContext } from "@/components/owner/discover/OwnerDiscoverContext";
import { getEffectivePlanType } from "@/lib/plan-gating";
import { brand, spacing } from "@/constants/theme";
import { useSessionStore } from "@/stores/useSessionStore";

export default function CaregiverDetailScreen() {
  const { caregiverId } = useLocalSearchParams<{ caregiverId: string }>();
  const id = typeof caregiverId === "string" ? caregiverId : "";
  const {
    getCaregiver,
    loading,
    refresh,
    favoriteCgIds,
    favoriteCgPending,
    actionBusy,
    toggleFavoriteCaregiver,
  } = useOwnerDiscoverContext();
  const planType = useSessionStore((s) => s.planType);
  const isPremium = getEffectivePlanType({ planType }) === "premium";
  const caregiver = getCaregiver(id);

  useFocusEffect(
    useCallback(() => {
      if (!isPremium) {
        router.replace("/panel/hayvan-sahibi/kesfet");
        return;
      }
      void refresh();
    }, [isPremium, refresh]),
  );

  function openMessages() {
    router.push({
      pathname: "/panel/hayvan-sahibi/mesajlar",
      params: { startCaregiver: id },
    });
  }

  if (!isPremium) return null;

  if (loading && !caregiver) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={brand.primary} />
      </View>
    );
  }

  if (!caregiver) {
    return (
      <View style={styles.center}>
        <Text style={styles.err}>Bakıcı bulunamadı.</Text>
      </View>
    );
  }

  return (
    <CaregiverDetailView
      caregiver={caregiver}
      favorited={favoriteCgIds.includes(caregiver.id)}
      favoriteBusy={Boolean(favoriteCgPending[caregiver.id])}
      actionBusy={Boolean(actionBusy)}
      onToggleFavorite={() => void toggleFavoriteCaregiver(caregiver.id)}
      onMessage={openMessages}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: brand.cream },
  err: { fontSize: 15, color: brand.textMuted, padding: spacing.lg, textAlign: "center" },
});
