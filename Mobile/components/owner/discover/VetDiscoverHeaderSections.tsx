import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { VeterinarianDiscoverCard } from "@/components/owner/discover/VeterinarianDiscoverCard";
import { VetConnectByAnimaBuddyIdSection } from "@/components/owner/discover/VetConnectByAnimaBuddyIdSection";
import { brand, radius, spacing } from "@/constants/theme";
import type { OwnerProfile } from "@/types/owner-panel";
import type { DiscoverUpsellFeature } from "@/components/owner/discover/PremiumDiscoverUpsellModal";
import type { Veterinarian } from "@/types/owner-panel";
import type { VetToOwnerConnectionInvite } from "@/types/vet-connections";

type VetCardHandlers = {
  onOpenProfile: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onSendConnection: (id: string) => void;
  onCancelConnection: (id: string) => void;
  onRemoveConnection: (id: string) => void;
  onUpsell: (feature: DiscoverUpsellFeature) => void;
  isPremium: boolean;
  linkedIds: Set<string>;
  pendingVetIds: Set<string>;
  favoriteVetIds: string[];
  favoriteVetPending: Record<string, boolean>;
  actionBusy: string | null;
};

type Props = VetCardHandlers & {
  profile: OwnerProfile | null;
  vetInvites: VetToOwnerConnectionInvite[];
  linkedVets: Veterinarian[];
  favoriteVets: Veterinarian[];
  onAcceptInvite: (id: string) => void;
  onDeclineInvite: (id: string) => void;
  onSendByAnimaBuddyId: (rawId: string) => Promise<string | null>;
};

function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={styles.sectionHeading}>{title}</Text>
      {subtitle ? <Text style={styles.sectionSub}>{subtitle}</Text> : null}
    </View>
  );
}

function vetCardProps(handlers: VetCardHandlers, vet: Veterinarian) {
  const { id } = vet;
  return {
    vet,
    favorited: handlers.favoriteVetIds.includes(id),
    favoriteBusy: Boolean(handlers.favoriteVetPending[id]),
    linked: handlers.linkedIds.has(id),
    pending: handlers.pendingVetIds.has(id),
    actionBusy: Boolean(handlers.actionBusy),
    onOpenProfile: () => {
      if (!handlers.isPremium) {
        handlers.onUpsell("directory_detail");
        return;
      }
      handlers.onOpenProfile(id);
    },
    onToggleFavorite: () => void handlers.onToggleFavorite(id),
    onSendConnection: () => {
      if (!handlers.isPremium) {
        handlers.onUpsell("vet_connection");
        return;
      }
      void handlers.onSendConnection(id);
    },
    onCancelConnection: () => void handlers.onCancelConnection(id),
    onRemoveConnection: () => void handlers.onRemoveConnection(id),
  };
}

export function VetDiscoverHeaderSections({
  profile,
  vetInvites,
  linkedVets,
  favoriteVets,
  onAcceptInvite,
  onDeclineInvite,
  onSendByAnimaBuddyId,
  ...handlers
}: Props) {
  return (
    <View style={styles.wrap}>
      <VetConnectByAnimaBuddyIdSection
        ownerAnimaBuddyId={profile?.animaBuddyId}
        isPremium={handlers.isPremium}
        actionBusy={handlers.actionBusy === "connect-by-ab-id"}
        onUpsell={handlers.onUpsell}
        onSendToVetId={onSendByAnimaBuddyId}
      />

      {vetInvites.length > 0 ? (
        <View style={styles.inviteBlock}>
          <SectionTitle
            title="Gelen veteriner teklifleri"
            subtitle={
              handlers.isPremium
                ? "Onayladığınızda bağlı veteriner listesine eklenir."
                : "Kabul etmek için Premium gerekir."
            }
          />
          {vetInvites.map((inv) => (
            <View key={inv.id} style={styles.inviteCard}>
              <Text style={styles.inviteName}>
                {inv.vetName} — {inv.clinicName}
              </Text>
              <Text style={styles.inviteMeta}>Klinik hesabınızla eşleşmeyi teklif ediyor.</Text>
              <View style={styles.inviteActions}>
                <Button
                  title="Onayla"
                  disabled={Boolean(handlers.actionBusy)}
                  onPress={() => {
                    if (!handlers.isPremium) {
                      handlers.onUpsell("vet_connection");
                      return;
                    }
                    void onAcceptInvite(inv.id);
                  }}
                />
                <Button
                  title="Reddet"
                  variant="outline"
                  disabled={Boolean(handlers.actionBusy)}
                  onPress={() => void onDeclineInvite(inv.id)}
                />
              </View>
            </View>
          ))}
        </View>
      ) : null}

      <SectionTitle
        title="Bağlı veterinerleriniz"
        subtitle="Aşı takviminde varsayılan bilgiler için ilk bağlı veteriner kullanılır."
      />
      {linkedVets.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>Henüz bağlı veteriner yok.</Text>
          <Text style={styles.emptySub}>Premium ile bağlantı isteği gönderebilirsiniz.</Text>
        </View>
      ) : (
        linkedVets.map((vet) => (
          <VeterinarianDiscoverCard key={`linked-${vet.id}`} {...vetCardProps(handlers, vet)} />
        ))
      )}

      {favoriteVets.length > 0 ? (
        <>
          <SectionTitle title="Favori veterinerleriniz" subtitle="Sık başvurduğunuz hekimler." />
          {favoriteVets.map((vet) => (
            <VeterinarianDiscoverCard key={`fav-${vet.id}`} {...vetCardProps(handlers, vet)} />
          ))}
        </>
      ) : null}

      <SectionTitle
        title="Yakınınızdaki veterinerler"
        subtitle="Profil konumunuza göre sıralanır."
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md, marginBottom: spacing.sm },
  sectionTitle: { marginTop: spacing.sm },
  sectionHeading: { fontSize: 17, fontWeight: "700", color: brand.text },
  sectionSub: { marginTop: 4, fontSize: 13, lineHeight: 18, color: brand.textMuted },
  inviteBlock: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: "rgba(245, 158, 11, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.35)",
    gap: spacing.sm,
  },
  inviteCard: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: brand.surface,
    borderWidth: 1,
    borderColor: brand.border,
    gap: spacing.sm,
  },
  inviteName: { fontSize: 15, fontWeight: "700", color: brand.text },
  inviteMeta: { fontSize: 13, color: brand.textMuted },
  inviteActions: { flexDirection: "row", gap: spacing.sm },
  emptyBox: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: brand.borderPrimary,
    backgroundColor: brand.muted,
    alignItems: "center",
  },
  emptyText: { fontSize: 15, fontWeight: "600", color: brand.text },
  emptySub: { marginTop: 4, fontSize: 13, color: brand.textMuted, textAlign: "center" },
});
