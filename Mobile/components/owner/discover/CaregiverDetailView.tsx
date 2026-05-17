import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/ui/Button";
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

export function CaregiverDetailView({
  caregiver,
  favorited,
  favoriteBusy,
  actionBusy,
  onToggleFavorite,
  onMessage,
}: Props) {
  const location = [caregiver.district, caregiver.city].filter(Boolean).join(", ");

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <Card variant="muted">
        <View style={styles.header}>
          {caregiver.avatarUrl ? (
            <Image source={{ uri: caregiver.avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarText}>{initials(caregiver.name)}</Text>
            </View>
          )}
          <View style={styles.headerText}>
            <Text style={styles.title}>{caregiver.name}</Text>
            <Text style={styles.headline}>{caregiver.headline}</Text>
            <Text style={styles.avail}>{AVAIL_LABEL[caregiver.availability]}</Text>
          </View>
        </View>
        {location ? (
          <View style={styles.row}>
            <FontAwesome name="map-marker" size={14} color={brand.primary} />
            <Text style={styles.rowText}>{location}</Text>
          </View>
        ) : null}
        {caregiver.serviceAreas ? (
          <View style={styles.row}>
            <FontAwesome name="compass" size={14} color={brand.primary} />
            <Text style={styles.rowText}>{caregiver.serviceAreas}</Text>
          </View>
        ) : null}
        {caregiver.reviewCount > 0 ? (
          <Text style={styles.rating}>
            {caregiver.rating.toFixed(1)} · {caregiver.reviewCount} değerlendirme
          </Text>
        ) : null}
        {caregiver.experienceYears > 0 ? (
          <Text style={styles.meta}>{caregiver.experienceYears} yıl deneyim</Text>
        ) : null}
        {caregiver.priceFromLabel ? (
          <Text style={styles.price}>{caregiver.priceFromLabel}</Text>
        ) : null}
      </Card>

      <View style={styles.actions}>
        <Button
          title={favoriteBusy ? "Kaydediliyor…" : favorited ? "★ Favoriden çıkar" : "☆ Favoriye ekle"}
          variant="outline"
          disabled={favoriteBusy || actionBusy}
          onPress={onToggleFavorite}
        />
        <Button title="Mesaj gönder" disabled={actionBusy} onPress={onMessage} />
      </View>

      {caregiver.bio ? (
        <Card style={styles.block}>
          <Text style={styles.sectionTitle}>Hakkında</Text>
          <Text style={styles.body}>{caregiver.bio}</Text>
        </Card>
      ) : null}

      {caregiver.availabilityNote ? (
        <Card style={styles.block}>
          <Text style={styles.sectionTitle}>Müsaitlik</Text>
          <Text style={styles.body}>{caregiver.availabilityNote}</Text>
        </Card>
      ) : null}

      {caregiver.serviceLabels.length > 0 ? (
        <Card style={styles.block}>
          <Text style={styles.sectionTitle}>Hizmetler</Text>
          <View style={styles.chips}>
            {caregiver.serviceLabels.map((label) => (
              <View key={label} style={styles.chip}>
                <Text style={styles.chipText}>{label}</Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing.lg, gap: spacing.md },
  header: { flexDirection: "row", gap: spacing.md },
  avatar: { width: 72, height: 72, borderRadius: radius.lg },
  avatarPlaceholder: {
    width: 72,
    height: 72,
    borderRadius: radius.lg,
    backgroundColor: brand.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 24, fontWeight: "700", color: brand.primary },
  headerText: { flex: 1, minWidth: 0 },
  title: { fontSize: 22, fontWeight: "800", color: brand.text },
  headline: { marginTop: 4, fontSize: 14, color: brand.textMuted },
  avail: { marginTop: 6, fontSize: 13, fontWeight: "600", color: brand.primary },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginTop: 10 },
  rowText: { flex: 1, fontSize: 14, lineHeight: 20, color: brand.text },
  rating: { marginTop: 10, fontSize: 14, fontWeight: "600", color: brand.warning },
  meta: { marginTop: 4, fontSize: 14, color: brand.textMuted },
  price: { marginTop: 6, fontSize: 16, fontWeight: "700", color: brand.text },
  actions: { gap: spacing.sm },
  block: {},
  sectionTitle: { fontSize: 16, fontWeight: "700", color: brand.text },
  body: { marginTop: 6, fontSize: 15, lineHeight: 22, color: brand.textMuted },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: brand.muted,
  },
  chipText: { fontSize: 12, fontWeight: "600", color: brand.primary },
});
