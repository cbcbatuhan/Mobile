import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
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
  onPress: () => void;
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

export function CaregiverDirectoryCard({ caregiver, onPress }: Props) {
  const location = [caregiver.district, caregiver.city].filter(Boolean).join(", ");
  const services = caregiver.serviceLabels.slice(0, 3);

  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <Card variant="muted" style={styles.card}>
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
        {caregiver.bio ? (
          <Text style={styles.bio} numberOfLines={2}>
            {caregiver.bio}
          </Text>
        ) : null}
        {services.length > 0 ? (
          <View style={styles.chips}>
            {services.map((label) => (
              <View key={label} style={styles.chip}>
                <Text style={styles.chipText} numberOfLines={1}>
                  {label}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        <Text style={styles.hint}>Detay için dokunun</Text>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 0 },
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
  bio: { marginTop: spacing.sm, fontSize: 13, lineHeight: 18, color: brand.textMuted },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: spacing.sm },
  chip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: brand.surface,
  },
  chipText: { fontSize: 11, fontWeight: "600", color: brand.primary },
  hint: {
    marginTop: spacing.sm,
    fontSize: 12,
    fontWeight: "600",
    color: brand.primary,
    textAlign: "center",
  },
});
