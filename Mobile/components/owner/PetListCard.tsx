import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Image, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Card } from "@/components/ui/Card";
import { formatDateTr } from "@/lib/format-tr";
import { brand, radius, spacing } from "@/constants/theme";
import type { Pet } from "@/types/owner-panel";

const GENDER: Record<Pet["gender"], string> = {
  female: "Dişi",
  male: "Erkek",
  unknown: "Belirtilmedi",
};

type PetListCardProps = {
  pet: Pet;
  onPress: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

export function PetListCard({ pet, onPress, onEdit, onDelete }: PetListCardProps) {
  const initials =
    pet.name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "?";

  return (
    <Card variant="muted" style={styles.card}>
      <View style={styles.row}>
        <Pressable
          style={styles.mainPress}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${pet.name} detayları`}
        >
          <View style={styles.avatarWrap}>
            {pet.photoUrl ? (
              <Image source={{ uri: pet.photoUrl }} style={styles.avatar} />
            ) : (
              <Text style={styles.initials}>{initials}</Text>
            )}
          </View>
          <View style={styles.body}>
            <View style={styles.titleRow}>
              <Text style={styles.name}>{pet.name}</Text>
              {pet.isCritical ? (
                <View style={styles.criticalBadge}>
                  <Text style={styles.criticalText}>Kritik</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.meta}>
              {[pet.species, pet.breed].filter(Boolean).join(" · ") || "Tür belirtilmedi"}
            </Text>
            <Text style={styles.meta}>
              {GENDER[pet.gender]}
              {pet.ageYears > 0 ? ` · ${pet.ageYears} yaş` : ""}
              {pet.weightKg > 0 ? ` · ${pet.weightKg} kg` : ""}
            </Text>
            {pet.nextVaccineDate ? (
              <View style={styles.vaxRow}>
                <FontAwesome name="medkit" size={14} color={brand.primary} />
                <Text style={styles.vaxText}>
                  Sonraki aşı: {formatDateTr(pet.nextVaccineDate)}
                  {pet.nextVaccineLabel ? ` (${pet.nextVaccineLabel})` : ""}
                </Text>
              </View>
            ) : (
              <Text style={styles.vaxMuted}>Planlı aşı kaydı yok</Text>
            )}
          </View>
        </Pressable>

        <View style={styles.actions}>
          <TouchableOpacity
            onPress={onEdit}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={styles.actionBtn}
            accessibilityRole="button"
            accessibilityLabel="Düzenle"
            activeOpacity={0.6}
          >
            <FontAwesome name="pencil" size={18} color={brand.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onDelete}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={styles.actionBtn}
            accessibilityRole="button"
            accessibilityLabel="Sil"
            activeOpacity={0.6}
          >
            <FontAwesome name="trash" size={18} color={brand.danger} />
          </TouchableOpacity>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md },
  row: { flexDirection: "row", alignItems: "flex-start" },
  mainPress: {
    flex: 1,
    flexDirection: "row",
    gap: spacing.md,
    minWidth: 0,
  },
  avatarWrap: {
    width: 72,
    height: 72,
    borderRadius: radius.lg,
    backgroundColor: brand.surface,
    borderWidth: 1,
    borderColor: brand.borderPrimary,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  avatar: { width: "100%", height: "100%" },
  initials: { fontSize: 22, fontWeight: "700", color: brand.primary },
  body: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  name: { fontSize: 20, fontWeight: "700", color: brand.text },
  criticalBadge: {
    backgroundColor: "rgba(225, 29, 72, 0.12)",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  criticalText: { fontSize: 11, fontWeight: "700", color: brand.danger },
  meta: { marginTop: 4, fontSize: 14, color: brand.textMuted, lineHeight: 20 },
  vaxRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 },
  vaxText: { flex: 1, fontSize: 13, color: brand.text, lineHeight: 18 },
  vaxMuted: { marginTop: 8, fontSize: 13, color: brand.textLight },
  actions: {
    gap: 4,
    paddingLeft: spacing.sm,
    paddingTop: 4,
  },
  actionBtn: {
    padding: 8,
  },
});
