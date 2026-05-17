import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { DiscoverCardIconBar, type DiscoverIconAction } from "@/components/owner/discover/DiscoverCardIconBar";
import { Card } from "@/components/ui/Card";
import { brand, radius, spacing } from "@/constants/theme";
import type { Veterinarian } from "@/types/owner-panel";

type Props = {
  vet: Veterinarian;
  favorited: boolean;
  favoriteBusy?: boolean;
  linked: boolean;
  pending: boolean;
  actionBusy?: boolean;
  onOpenProfile: () => void;
  onToggleFavorite: () => void;
  onSendConnection: () => void;
  onCancelConnection: () => void;
  onRemoveConnection: () => void;
};

function clinicInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]?.toUpperCase() ?? ""}${parts[1]![0]?.toUpperCase() ?? ""}`;
  }
  return name.charAt(0).toUpperCase() || "?";
}

function formatRating(v: Veterinarian): string {
  const count = v.reviewCount ?? 0;
  if (count === 0) return "Henüz değerlendirme yok";
  return `${(v.ratingAvg ?? 0).toFixed(1)} · ${count} yorum`;
}

export function VeterinarianDiscoverCard({
  vet,
  favorited,
  favoriteBusy,
  linked,
  pending,
  actionBusy,
  onOpenProfile,
  onToggleFavorite,
  onSendConnection,
  onCancelConnection,
  onRemoveConnection,
}: Props) {
  const location = [vet.district, vet.city].filter(Boolean).join(", ") || "Konum belirtilmemiş";
  const disabled = Boolean(favoriteBusy || actionBusy);

  function confirmRemove() {
    Alert.alert(
      "Bağlantıyı kaldır",
      `${vet.name} ile bağlantınız sonlandırılacak. Devam edilsin mi?`,
      [
        { text: "Vazgeç", style: "cancel" },
        { text: "Kaldır", style: "destructive", onPress: () => void onRemoveConnection() },
      ],
    );
  }

  const connectionAction: DiscoverIconAction = linked
    ? {
        key: "unlink",
        icon: "times-circle",
        label: "Bağlantıyı kaldır",
        onPress: confirmRemove,
        disabled,
        tone: "danger",
      }
    : pending
      ? {
          key: "cancel",
          icon: "clock-o",
          label: "İsteği iptal et",
          onPress: onCancelConnection,
          disabled,
          tone: "warning",
        }
      : {
          key: "connect",
          icon: "link",
          label: "Bağlantı isteği gönder",
          onPress: onSendConnection,
          disabled,
          tone: "primary",
        };

  return (
    <Card style={styles.card}>
      <View style={styles.accent} />
      <Pressable onPress={onOpenProfile} accessibilityRole="button">
        <View style={styles.body}>
          <View style={styles.logoWrap}>
            {vet.clinicLogoUrl ? (
              <Image source={{ uri: vet.clinicLogoUrl }} style={styles.logo} />
            ) : (
              <View style={styles.logoPlaceholder}>
                <Text style={styles.logoText}>{clinicInitials(vet.clinicName || vet.name)}</Text>
              </View>
            )}
          </View>
          <View style={styles.main}>
            <Text style={styles.eyebrow}>Onaylı veteriner</Text>
            <Text style={styles.name} numberOfLines={2}>
              {vet.name}
            </Text>
            {vet.clinicName ? (
              <Text style={styles.clinic} numberOfLines={1}>
                {vet.clinicName}
              </Text>
            ) : null}
            <View style={styles.badges}>
              {linked ? (
                <View style={[styles.badge, styles.badgeLinked]}>
                  <Text style={styles.badgeLinkedText}>Bağlısınız</Text>
                </View>
              ) : null}
              {pending && !linked ? (
                <View style={[styles.badge, styles.badgePending]}>
                  <Text style={styles.badgePendingText}>İstek beklemede</Text>
                </View>
              ) : null}
              {favorited ? (
                <View style={[styles.badge, styles.badgeFav]}>
                  <Text style={styles.badgeFavText}>★ Favoriniz</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.locationRow}>
              <FontAwesome name="map-marker" size={12} color={brand.primary} />
              <Text style={styles.location} numberOfLines={1}>
                {location}
              </Text>
            </View>
            <Text style={styles.rating}>{formatRating(vet)}</Text>
          </View>
        </View>
      </Pressable>
      <View style={styles.iconBarWrap}>
        <DiscoverCardIconBar
          actions={[
            {
              key: "favorite",
              icon: favorited ? "star" : "star-o",
              label: favorited ? "Favoriden çıkar" : "Favoriye ekle",
              onPress: onToggleFavorite,
              disabled,
              busy: favoriteBusy,
              active: favorited,
              tone: favorited ? "warning" : "default",
            },
            connectionAction,
            {
              key: "profile",
              icon: "user",
              label: "Profili gör",
              onPress: onOpenProfile,
              disabled,
            },
          ]}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 0, overflow: "hidden" },
  accent: { height: 3, backgroundColor: brand.primary },
  body: { flexDirection: "row", gap: spacing.md, padding: spacing.md },
  logoWrap: { width: 56, height: 56 },
  logo: { width: 56, height: 56, borderRadius: radius.md },
  logoPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    backgroundColor: brand.muted,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: brand.borderPrimary,
  },
  logoText: { fontSize: 18, fontWeight: "700", color: brand.primary },
  main: { flex: 1, minWidth: 0 },
  eyebrow: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: brand.primary,
  },
  name: { marginTop: 2, fontSize: 17, fontWeight: "700", color: brand.text },
  clinic: { marginTop: 2, fontSize: 14, fontWeight: "600", color: brand.text },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  badgeLinked: { backgroundColor: "rgba(16, 185, 129, 0.12)" },
  badgeLinkedText: { fontSize: 11, fontWeight: "700", color: "#047857" },
  badgePending: { backgroundColor: "rgba(245, 158, 11, 0.15)" },
  badgePendingText: { fontSize: 11, fontWeight: "700", color: "#b45309" },
  badgeFav: { backgroundColor: "rgba(245, 158, 11, 0.12)" },
  badgeFavText: { fontSize: 11, fontWeight: "700", color: "#b45309" },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  location: { flex: 1, fontSize: 13, color: brand.textMuted },
  rating: { marginTop: 4, fontSize: 12, fontWeight: "600", color: brand.warning },
  iconBarWrap: { paddingHorizontal: spacing.md, paddingBottom: spacing.md },
});
