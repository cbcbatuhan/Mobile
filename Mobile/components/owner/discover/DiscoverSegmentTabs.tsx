import { Pressable, StyleSheet, Text, View } from "react-native";
import type { DiscoverSegment } from "@/hooks/useOwnerDiscover";
import { brand, radius, spacing } from "@/constants/theme";

type Props = {
  segment: DiscoverSegment;
  onChange: (s: DiscoverSegment) => void;
};

const TABS: { id: DiscoverSegment; label: string }[] = [
  { id: "veterinerler", label: "Veterinerler" },
  { id: "bakicilar", label: "Bakıcılar" },
];

export function DiscoverSegmentTabs({ segment, onChange }: Props) {
  return (
    <View style={styles.row}>
      {TABS.map((tab) => {
        const active = segment === tab.id;
        return (
          <Pressable
            key={tab.id}
            onPress={() => onChange(tab.id)}
            style={[styles.tab, active && styles.tabActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: radius.lg,
    backgroundColor: brand.surface,
    borderWidth: 1,
    borderColor: brand.border,
    alignItems: "center",
  },
  tabActive: {
    backgroundColor: brand.primary,
    borderColor: brand.primary,
  },
  tabText: { fontSize: 14, fontWeight: "600", color: brand.textMuted },
  tabTextActive: { color: "#fff" },
});
