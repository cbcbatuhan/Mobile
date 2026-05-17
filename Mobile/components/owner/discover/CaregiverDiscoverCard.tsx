import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { DiscoverCardIconBar } from "@/components/owner/discover/DiscoverCardIconBar";
import { Card } from "@/components/ui/Card";
import { brand, radius, spacing } from "@/constants/theme";
import type { Caregiver } from "@/types/owner-panel";

const AVAIL_LABEL: Record<Caregiver["availability"], string> = {
  musait: "Müsait",
  sinirli: "Sınırlı",
  musait_degil: "Müsait değil",
};

type Props = {
  caregiver: Caregiver;
  favorited: boolean;
  favoriteBusy?: boolean;
  actionBusy?: boolean;
  onOpenProfile: () => void;
  onToggleFavorite: () => void;
  onMessage: () => void;
};

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

export function CaregiverDiscoverCard({
  caregiver,
  favorited,
  favoriteBusy,
  actionBusy,
  onOpenProfile,
  onToggleFavorite,
  onMessage,
}: Props) {
  const location = [caregiver.district, caregiver.city].filter(Boolean).join(", ");
  const disabled = Boolean(favoriteBusy || actionBusy);

  return (
    <Card variant="muted" style={styles.card}>
      <Pressable onPress={onOpenProfile} accessibilityRole="button">
        <View style={styles.top}>
          {caregiver.avatarUrl ? (
            <Image source={{ uri: caregiver.avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarText}>{initials(caregiver.name)}</Text>
            </View>
          )}
          <View style={styles.main}>
            <Text style={styles.name} numberOfLines={1}>
              {caregiver.name}
            </Text>
            <Text style={styles.headline} numberOfLines={1}>
              {caregiver.headline}
            </Text>
            {favorited ? (
              <View style={styles.favBadge}>
                <Text style={styles.favBadgeText}>★ Favoriniz</Text>
              </View>
            ) : null}
            <View style={styles.locationRow}>
              <FontAwesome name="map-marker" size={12} color={brand.primary} />
              <Text style={styles.location} numberOfLines={1}>
                {location}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.rating}>
                {caregiver.reviewCount > 0
                  ? `${caregiver.rating.toFixed(1)} · ${caregiver.reviewCount} yorum`
                  : "Henüz değerlendirme yok"}
              </Text>
              <View style={styles.avail}>
                <Text style={styles.availText}>{AVAIL_LABEL[caregiver.availability]}</Text>
              </View>
            </View>
            {caregiver.priceFromLabel ? (
              <Text style={styles.price}>{caregiver.priceFromLabel}</Text>
            ) : null}
          </View>
        </View>
      </Pressable>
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
          {
            key: "message",
            icon: "comment",
            label: "Mesaj gönder",
            onPress: onMessage,
            disabled,
            tone: "primary",
          },
          {
            key: "profile",
            icon: "user",
            label: "Profili gör",
            onPress: onOpenProfile,
            disabled,
          },
        ]}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.md },
  top: { flexDirection: "row", gap: spacing.md },
  avatar: { width: 56, height: 56, borderRadius: radius.md },
  avatarPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    backgroundColor: brand.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: brand.borderPrimary,
  },
  avatarText: { fontSize: 18, fontWeight: "700", color: brand.primary },
  main: { flex: 1, minWidth: 0 },
  name: { fontSize: 17, fontWeight: "700", color: brand.text },
  headline: { marginTop: 2, fontSize: 13, color: brand.textMuted },
  favBadge: {
    alignSelf: "flex-start",
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: "rgba(245, 158, 11, 0.12)",
  },
  favBadgeText: { fontSize: 11, fontWeight: "700", color: "#b45309" },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  location: { flex: 1, fontSize: 13, color: brand.textMuted },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 6,
    gap: 8,
  },
  rating: { fontSize: 12, fontWeight: "600", color: brand.warning },
  avail: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: brand.surface,
  },
  availText: { fontSize: 11, fontWeight: "600", color: brand.primary },
  price: { marginTop: 4, fontSize: 14, fontWeight: "700", color: brand.text },
});
