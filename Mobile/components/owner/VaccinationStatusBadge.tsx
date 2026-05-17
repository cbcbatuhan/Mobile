import { StyleSheet, Text, View } from "react-native";
import { brand, radius } from "@/constants/theme";
import { VACCINATION_STATUS_LABEL } from "@/lib/vaccination/status";
import type { VaccinationStatus } from "@/types/vaccination";

const COLORS: Record<VaccinationStatus, { bg: string; text: string }> = {
  yapildi: { bg: "rgba(5, 150, 105, 0.12)", text: brand.success },
  yaklasiyor: { bg: "rgba(123, 97, 255, 0.14)", text: brand.primary },
  gecikti: { bg: "rgba(225, 29, 72, 0.12)", text: brand.danger },
  onay_bekleniyor: { bg: "rgba(217, 119, 6, 0.14)", text: brand.warning },
  bugun: { bg: "rgba(217, 119, 6, 0.2)", text: brand.warning },
};

export function VaccinationStatusBadge({ status }: { status: VaccinationStatus }) {
  const c = COLORS[status];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[styles.text, { color: c.text }]}>{VACCINATION_STATUS_LABEL[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  text: { fontSize: 12, fontWeight: "700" },
});
