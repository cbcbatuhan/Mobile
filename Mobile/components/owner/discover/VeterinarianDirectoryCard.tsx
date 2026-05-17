import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Card } from "@/components/ui/Card";
import { brand, radius, spacing } from "@/constants/theme";
import type { Veterinarian } from "@/types/owner-panel";

type Props = {
  vet: Veterinarian;
  onPress: () => void;
};

function clinicInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]?.toUpperCase() ?? ""}${parts[1]![0]?.toUpperCase() ?? ""}`;
  }
  return name.charAt(0).toUpperCase() || "?";
}

function formatRating(v: Veterinarian): string {
  const avg = v.ratingAvg ?? 0;
  const count = v.reviewCount ?? 0;
  if (count === 0) return "Henüz değerlendirme yok";
  return `${avg.toFixed(1)} · ${count} yorum`;
}

export function VeterinarianDirectoryCard({ vet, onPress }: Props) {
  const location = [vet.district, vet.city].filter(Boolean).join(", ") || "Konum belirtilmemiş";
  const services = (vet.serviceLabels ?? []).slice(0, 3);

  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <Card style={styles.card}>
        <View style={styles.accent} />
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
            {vet.specialty ? (
              <Text style={styles.meta} numberOfLines={1}>
                {vet.specialty}
              </Text>
            ) : null}
            <View style={styles.locationRow}>
              <FontAwesome name="map-marker" size={12} color={brand.primary} />
              <Text style={styles.location} numberOfLines={1}>
                {location}
              </Text>
            </View>
            <Text style={styles.rating}>{formatRating(vet)}</Text>
            {vet.summary ? (
              <Text style={styles.summary} numberOfLines={2}>
                {vet.summary}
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
            {vet.hasEmergency ? (
              <View style={styles.emergency}>
                <Text style={styles.emergencyText}>Acil hizmet</Text>
              </View>
            ) : null}
          </View>
        </View>
        <Text style={styles.hint}>Detay için dokunun</Text>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { padding: 0, overflow: "hidden" },
  accent: {
    height: 3,
    backgroundColor: brand.primary,
  },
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
  meta: { marginTop: 2, fontSize: 13, color: brand.textMuted },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  location: { flex: 1, fontSize: 13, color: brand.textMuted },
  rating: { marginTop: 4, fontSize: 12, fontWeight: "600", color: brand.warning },
  summary: { marginTop: 6, fontSize: 13, lineHeight: 18, color: brand.textMuted },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  chip: {
    maxWidth: "100%",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: brand.muted,
  },
  chipText: { fontSize: 11, fontWeight: "600", color: brand.primary },
  emergency: {
    alignSelf: "flex-start",
    marginTop: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: "rgba(225, 29, 72, 0.1)",
  },
  emergencyText: { fontSize: 11, fontWeight: "700", color: brand.danger },
  hint: {
    fontSize: 12,
    fontWeight: "600",
    color: brand.primary,
    textAlign: "center",
    paddingBottom: spacing.sm,
  },
});
