import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import {
  PremiumDiscoverUpsellModal,
  type DiscoverUpsellFeature,
} from "@/components/owner/discover/PremiumDiscoverUpsellModal";
import { Screen } from "@/components/ui/Screen";
import { brand, radius, spacing } from "@/constants/theme";
import { getEffectivePlanType } from "@/lib/plan-gating";
import { ensureCaregiverOwnerLinkFromOwnerRpc } from "@/lib/supabase/caregiver-owner-messaging";
import { fetchDirectoryCaregivers } from "@/lib/supabase/caregiver-directory";
import { getSupabase } from "@/lib/supabase/client";
import { ensureMessageThread } from "@/lib/supabase/messaging";
import { useSessionStore } from "@/stores/useSessionStore";

export default function OwnerMessagesScreen() {
  const { startCaregiver } = useLocalSearchParams<{ startCaregiver?: string }>();
  const caregiverId = typeof startCaregiver === "string" ? startCaregiver : "";
  const planType = useSessionStore((s) => s.planType);
  const isPremium = getEffectivePlanType({ planType }) === "premium";

  const [upsell, setUpsell] = useState<DiscoverUpsellFeature | null>(null);
  const [prepBusy, setPrepBusy] = useState(false);
  const [prepErr, setPrepErr] = useState<string | null>(null);
  const [prepOk, setPrepOk] = useState<string | null>(null);
  const handledRef = useRef<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!caregiverId) {
        handledRef.current = null;
        setPrepOk(null);
        setPrepErr(null);
        return;
      }
      if (!isPremium) {
        setUpsell("messages");
        return;
      }
      if (handledRef.current === caregiverId) return;

      let cancelled = false;
      (async () => {
        setPrepBusy(true);
        setPrepErr(null);
        setPrepOk(null);
        try {
          const supabase = getSupabase();
          await ensureCaregiverOwnerLinkFromOwnerRpc(supabase, caregiverId);
          await ensureMessageThread(supabase, "caregiver_owner", caregiverId, null);
          const list = await fetchDirectoryCaregivers(supabase);
          const name = list.find((c) => c.id === caregiverId)?.name ?? "Bakıcı";
          if (cancelled) return;
          handledRef.current = caregiverId;
          setPrepOk(`${name} ile sohbet hazırlandı. Tam mesajlaşma arayüzü yakında eklenecek.`);
          router.setParams({ startCaregiver: undefined });
        } catch (e) {
          if (!cancelled) {
            setPrepErr(e instanceof Error ? e.message : "Sohbet açılamadı.");
            handledRef.current = null;
          }
        } finally {
          if (!cancelled) setPrepBusy(false);
        }
      })();

      return () => {
        cancelled = true;
      };
    }, [caregiverId, isPremium]),
  );

  return (
    <Screen style={styles.screen} edges={["top", "bottom"]}>
      <Text style={styles.title}>Mesajlar</Text>
      <Text style={styles.body}>Veteriner ve bakıcı ile sohbetleriniz burada görünecek.</Text>

      {!isPremium ? (
        <View style={styles.lockBanner}>
          <Text style={styles.lockText}>
            Mesajlaşma Premium üyelik ile açılır. Keşfet üzerinden bakıcı seçerek deneyebilirsiniz.
          </Text>
        </View>
      ) : null}

      {prepBusy ? (
        <View style={styles.statusRow}>
          <ActivityIndicator color={brand.primary} />
          <Text style={styles.statusText}>Sohbet hazırlanıyor…</Text>
        </View>
      ) : null}

      {prepErr ? (
        <View style={styles.errBanner}>
          <Text style={styles.errText}>{prepErr}</Text>
        </View>
      ) : null}

      {prepOk ? (
        <View style={styles.okBanner}>
          <Text style={styles.okText}>{prepOk}</Text>
        </View>
      ) : null}

      <PremiumDiscoverUpsellModal visible={upsell !== null} feature={upsell} onClose={() => setUpsell(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { padding: spacing.lg, backgroundColor: brand.cream, gap: spacing.md },
  title: { fontSize: 22, fontWeight: "700", color: brand.text },
  body: { fontSize: 15, lineHeight: 22, color: brand.textMuted },
  lockBanner: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: brand.muted,
    borderWidth: 1,
    borderColor: brand.borderPrimary,
  },
  lockText: { fontSize: 14, lineHeight: 20, color: brand.textMuted },
  statusRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  statusText: { fontSize: 14, color: brand.textMuted },
  errBanner: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: "rgba(239, 68, 68, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.35)",
  },
  errText: { fontSize: 14, color: brand.danger },
  okBanner: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: "rgba(34, 197, 94, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(34, 197, 94, 0.35)",
  },
  okText: { fontSize: 14, lineHeight: 20, color: "#166534" },
});
