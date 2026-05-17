import FontAwesome from "@expo/vector-icons/FontAwesome";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Card } from "@/components/ui/Card";
import type { UpcomingItem } from "@/lib/owner-upcoming";
import { brand, radius, spacing } from "@/constants/theme";

const CARD_WIDTH = 268;

const KIND_ICON: Record<
  UpcomingItem["kind"],
  React.ComponentProps<typeof FontAwesome>["name"]
> = {
  vaccination: "medkit",
  appointment: "calendar",
  care: "home",
};

const KIND_LABEL: Record<UpcomingItem["kind"], string> = {
  vaccination: "Aşı",
  appointment: "Veteriner randevusu",
  care: "Bakım talebi",
};

type Props = {
  items: UpcomingItem[];
  loading?: boolean;
  isPremium: boolean;
};

function UpcomingChip({ item }: { item: UpcomingItem }) {
  return (
    <Pressable onPress={() => router.push(item.href)} style={styles.chipPress}>
      <Card style={styles.chip}>
        <View
          style={[
            styles.iconWrap,
            item.accent === "danger" && styles.iconDanger,
            item.accent === "warning" && styles.iconWarning,
          ]}
        >
          <FontAwesome name={KIND_ICON[item.kind]} size={15} color={brand.primary} />
        </View>
        <Text style={styles.kind}>{KIND_LABEL[item.kind]}</Text>
        <Text style={styles.itemTitle} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={styles.meta} numberOfLines={2}>
          {item.subtitle}
        </Text>
      </Card>
    </Pressable>
  );
}

export function UpcomingItemsSection({ items, loading, isPremium }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={styles.title}>Yaklaşan işlemler</Text>
        <Pressable onPress={() => router.push("/panel/hayvan-sahibi/hayvanlar")} hitSlop={8}>
          <Text style={styles.action}>Hayvanlarım</Text>
        </Pressable>
      </View>

      {!isPremium ? (
        <Text style={styles.premiumHint}>
          Veteriner randevu özeti Premium ile listelenir; aşı ve bakım talepleri her planda görünür.
        </Text>
      ) : null}

      {loading ? (
        <Card style={styles.emptyCard}>
          <Text style={styles.empty}>Yükleniyor…</Text>
        </Card>
      ) : items.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Text style={styles.empty}>
            Yakın tarihte planlı aşı, randevu veya açık bakım talebi yok.
          </Text>
        </Card>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={CARD_WIDTH + spacing.sm}
          contentContainerStyle={styles.hScrollContent}
          style={styles.hScroll}
        >
          {items.map((item) => (
            <UpcomingChip key={item.id} item={item} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.lg },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  title: { fontSize: 16, fontWeight: "700", color: brand.text },
  action: { fontSize: 13, fontWeight: "600", color: brand.primary },
  premiumHint: {
    fontSize: 12,
    lineHeight: 17,
    color: brand.textMuted,
    marginBottom: spacing.sm,
  },
  hScroll: { marginHorizontal: -spacing.lg },
  hScrollContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    paddingBottom: 2,
  },
  chipPress: { width: CARD_WIDTH },
  chip: {
    width: CARD_WIDTH,
    minHeight: 132,
    padding: spacing.md,
    gap: 4,
  },
  emptyCard: { marginTop: 0 },
  empty: { fontSize: 14, color: brand.textMuted, lineHeight: 20 },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: brand.muted,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  iconWarning: { backgroundColor: "rgba(217, 119, 6, 0.12)" },
  iconDanger: { backgroundColor: "rgba(225, 29, 72, 0.1)" },
  kind: { fontSize: 10, fontWeight: "700", color: brand.primary, textTransform: "uppercase" },
  itemTitle: { fontSize: 14, fontWeight: "700", color: brand.text, lineHeight: 19 },
  meta: { fontSize: 12, color: brand.textMuted, lineHeight: 17, marginTop: 2 },
});
