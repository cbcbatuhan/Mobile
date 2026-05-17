import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Alert, Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { brand, radius, spacing } from "@/constants/theme";
import type { Veterinarian } from "@/types/owner-panel";

type Props = {
  vet: Veterinarian;
  linked: boolean;
  pending: boolean;
  favorited: boolean;
  favoriteBusy?: boolean;
  actionBusy?: boolean;
  onToggleFavorite: () => void;
  onSendConnection: () => void;
  onCancelConnection: () => void;
  onRemoveConnection: () => void;
};

export function VeterinarianDetailView({
  vet,
  linked,
  pending,
  favorited,
  favoriteBusy,
  actionBusy,
  onToggleFavorite,
  onSendConnection,
  onCancelConnection,
  onRemoveConnection,
}: Props) {
  const location = [vet.district, vet.city].filter(Boolean).join(", ");
  const services = vet.serviceLabels ?? [];
  const reviews = vet.recentReviews ?? [];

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

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <Card>
        {vet.clinicLogoUrl ? (
          <Image source={{ uri: vet.clinicLogoUrl }} style={styles.heroLogo} />
        ) : null}
        <Text style={styles.eyebrow}>Onaylı veteriner</Text>
        <Text style={styles.title}>{vet.name}</Text>
        {vet.clinicName ? <Text style={styles.sub}>{vet.clinicName}</Text> : null}
        {vet.specialty ? <Text style={styles.meta}>{vet.specialty}</Text> : null}
        {location ? (
          <View style={styles.row}>
            <FontAwesome name="map-marker" size={14} color={brand.primary} />
            <Text style={styles.rowText}>{location}</Text>
          </View>
        ) : null}
        {vet.clinicAddress ? (
          <View style={styles.row}>
            <FontAwesome name="building" size={14} color={brand.primary} />
            <Text style={styles.rowText}>{vet.clinicAddress}</Text>
          </View>
        ) : null}
        {(vet.ratingAvg ?? 0) > 0 || (vet.reviewCount ?? 0) > 0 ? (
          <Text style={styles.rating}>
            {(vet.ratingAvg ?? 0).toFixed(1)} · {vet.reviewCount ?? 0} değerlendirme
          </Text>
        ) : null}
        {vet.summary ? <Text style={styles.body}>{vet.summary}</Text> : null}
      </Card>

      <View style={styles.actions}>
        <Button
          title={favoriteBusy ? "Kaydediliyor…" : favorited ? "★ Favoriden çıkar" : "☆ Favoriye ekle"}
          variant="outline"
          disabled={favoriteBusy || actionBusy}
          onPress={onToggleFavorite}
        />
        {linked ? (
          <Button title="Bağlantıyı kaldır" variant="danger" disabled={actionBusy} onPress={confirmRemove} />
        ) : pending ? (
          <Button title="İsteği iptal et" variant="outline" disabled={actionBusy} onPress={onCancelConnection} />
        ) : (
          <Button title="Bağlantı isteği gönder" disabled={actionBusy} onPress={onSendConnection} />
        )}
      </View>

      {(vet.clinicPhone || vet.clinicEmail) && (
        <Card style={styles.block}>
          <Text style={styles.sectionTitle}>İletişim</Text>
          {vet.clinicPhone ? (
            <View style={styles.row}>
              <FontAwesome name="phone" size={14} color={brand.primary} />
              <Text style={styles.rowText}>{vet.clinicPhone}</Text>
            </View>
          ) : null}
          {vet.clinicEmail ? (
            <View style={styles.row}>
              <FontAwesome name="envelope-o" size={14} color={brand.primary} />
              <Text style={styles.rowText}>{vet.clinicEmail}</Text>
            </View>
          ) : null}
        </Card>
      )}

      {vet.workingHoursLabel ? (
        <Card style={styles.block}>
          <Text style={styles.sectionTitle}>Çalışma saatleri</Text>
          <Text style={styles.body}>{vet.workingHoursLabel}</Text>
        </Card>
      ) : null}

      {services.length > 0 ? (
        <Card style={styles.block}>
          <Text style={styles.sectionTitle}>Hizmetler</Text>
          <View style={styles.chips}>
            {services.map((label) => (
              <View key={label} style={styles.chip}>
                <Text style={styles.chipText}>{label}</Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      {reviews.length > 0 ? (
        <Card style={styles.block}>
          <Text style={styles.sectionTitle}>Son yorumlar</Text>
          {reviews.map((r, i) => (
            <View key={`${r.date}-${i}`} style={styles.review}>
              <Text style={styles.reviewAuthor}>
                {r.author} · {"★".repeat(r.stars)}
              </Text>
              {r.text ? <Text style={styles.body}>{r.text}</Text> : null}
            </View>
          ))}
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing.lg, gap: spacing.md },
  heroLogo: {
    width: 72,
    height: 72,
    borderRadius: radius.lg,
    marginBottom: spacing.sm,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: brand.primary,
  },
  title: { marginTop: 4, fontSize: 22, fontWeight: "800", color: brand.text },
  sub: { marginTop: 4, fontSize: 16, fontWeight: "600", color: brand.text },
  meta: { marginTop: 2, fontSize: 14, color: brand.textMuted },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginTop: 8 },
  rowText: { flex: 1, fontSize: 14, lineHeight: 20, color: brand.text },
  rating: { marginTop: 8, fontSize: 14, fontWeight: "600", color: brand.warning },
  body: { marginTop: 8, fontSize: 15, lineHeight: 22, color: brand.textMuted },
  actions: { gap: spacing.sm },
  block: { marginTop: 0 },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: brand.text, marginBottom: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: brand.muted,
  },
  chipText: { fontSize: 12, fontWeight: "600", color: brand.primary },
  review: { marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: brand.border },
  reviewAuthor: { fontSize: 13, fontWeight: "600", color: brand.text },
});
