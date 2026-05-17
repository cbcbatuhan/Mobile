import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { CaregiverDiscoverCard } from "@/components/owner/discover/CaregiverDiscoverCard";
import type { DiscoverUpsellFeature } from "@/components/owner/discover/PremiumDiscoverUpsellModal";
import { brand, radius, spacing } from "@/constants/theme";
import type { Caregiver } from "@/types/owner-panel";

export type CaregiverAvailFilter = "" | Caregiver["availability"];

const AVAIL_CHIPS: { value: CaregiverAvailFilter; label: string }[] = [
  { value: "", label: "Tümü" },
  { value: "musait", label: "Müsait" },
  { value: "sinirli", label: "Sınırlı" },
  { value: "musait_degil", label: "Müsait değil" },
];

type CgHandlers = {
  onOpenProfile: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onMessage: (id: string) => void;
  onUpsell: (feature: DiscoverUpsellFeature) => void;
  isPremium: boolean;
  favoriteCgIds: string[];
  favoriteCgPending: Record<string, boolean>;
  actionBusy: string | null;
};

type Props = CgHandlers & {
  favoriteCaregivers: Caregiver[];
  availFilter: CaregiverAvailFilter;
  onAvailFilterChange: (v: CaregiverAvailFilter) => void;
};

function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={styles.sectionHeading}>{title}</Text>
      {subtitle ? <Text style={styles.sectionSub}>{subtitle}</Text> : null}
    </View>
  );
}

function cardProps(h: CgHandlers, c: Caregiver) {
  return {
    caregiver: c,
    favorited: h.favoriteCgIds.includes(c.id),
    favoriteBusy: Boolean(h.favoriteCgPending[c.id]),
    actionBusy: Boolean(h.actionBusy),
    onOpenProfile: () => {
      if (!h.isPremium) {
        h.onUpsell("directory_detail");
        return;
      }
      h.onOpenProfile(c.id);
    },
    onToggleFavorite: () => void h.onToggleFavorite(c.id),
    onMessage: () => {
      if (!h.isPremium) {
        h.onUpsell("messages");
        return;
      }
      h.onMessage(c.id);
    },
  };
}

export function CaregiverDiscoverHeaderSections({
  favoriteCaregivers,
  availFilter,
  onAvailFilterChange,
  ...handlers
}: Props) {
  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        {AVAIL_CHIPS.map((chip) => (
          <Pressable
            key={chip.value || "all"}
            style={[styles.chip, availFilter === chip.value && styles.chipOn]}
            onPress={() => onAvailFilterChange(chip.value)}
          >
            <Text style={[styles.chipText, availFilter === chip.value && styles.chipTextOn]}>
              {chip.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {favoriteCaregivers.length > 0 ? (
        <>
          <SectionTitle title="Favori bakıcılarınız" subtitle="Sık çalıştığınız kişiler." />
          {favoriteCaregivers.map((c) => (
            <CaregiverDiscoverCard key={`fav-cg-${c.id}`} {...cardProps(handlers, c)} />
          ))}
        </>
      ) : null}

      <SectionTitle
        title="Yakınınızdaki bakıcılar"
        subtitle="Profil konumunuza göre sıralanır."
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md, marginBottom: spacing.sm },
  chips: { gap: spacing.sm, paddingVertical: spacing.xs },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: brand.border,
    backgroundColor: brand.surface,
  },
  chipOn: { borderColor: brand.primary, backgroundColor: brand.muted },
  chipText: { fontSize: 13, fontWeight: "600", color: brand.textMuted },
  chipTextOn: { color: brand.primary },
  sectionTitle: { marginTop: spacing.xs },
  sectionHeading: { fontSize: 17, fontWeight: "700", color: brand.text },
  sectionSub: { marginTop: 4, fontSize: 13, lineHeight: 18, color: brand.textMuted },
});
