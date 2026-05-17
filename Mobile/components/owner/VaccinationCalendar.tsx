import FontAwesome from "@expo/vector-icons/FontAwesome";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { CalendarDayMarker } from "@/lib/vaccination/calendar-utils";
import { parseIsoDate, toIsoDateInLocal } from "@/lib/vaccination/dates";
import type { VaccinationStatus } from "@/types/vaccination";
import { brand, radius, spacing } from "@/constants/theme";

const WEEKDAYS = ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"] as const;

const DOT_COLORS: Record<VaccinationStatus, string> = {
  yapildi: brand.success,
  yaklasiyor: brand.warning,
  gecikti: brand.danger,
  onay_bekleniyor: brand.textLight,
  bugun: "#0EA5E9",
};

type Props = {
  anchorMonth: Date;
  onAnchorMonthChange: (next: Date) => void;
  markersByDate: Record<string, CalendarDayMarker[]>;
  selectedDate: string | null;
  onSelectDate: (iso: string | null) => void;
};

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function daysInMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

function mondayBasedWeekdayIndex(d: Date) {
  const js = d.getDay();
  return js === 0 ? 6 : js - 1;
}

export function VaccinationCalendar({
  anchorMonth,
  onAnchorMonthChange,
  markersByDate,
  selectedDate,
  onSelectDate,
}: Props) {
  const todayIso = toIsoDateInLocal(new Date());

  const { title, cells } = useMemo(() => {
    const first = startOfMonth(anchorMonth);
    const lead = mondayBasedWeekdayIndex(first);
    const dim = daysInMonth(anchorMonth);
    const totalCells = Math.ceil((lead + dim) / 7) * 7;
    const list: { iso: string | null; inMonth: boolean }[] = [];
    for (let i = 0; i < totalCells; i += 1) {
      const dayNum = i - lead + 1;
      if (dayNum < 1 || dayNum > dim) {
        list.push({ iso: null, inMonth: false });
      } else {
        const cell = new Date(anchorMonth.getFullYear(), anchorMonth.getMonth(), dayNum);
        list.push({ iso: toIsoDateInLocal(cell), inMonth: true });
      }
    }
    const titleFmt = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric" }).format(
      anchorMonth,
    );
    return { title: titleFmt, cells: list };
  }, [anchorMonth]);

  function prevMonth() {
    const d = startOfMonth(anchorMonth);
    d.setMonth(d.getMonth() - 1);
    onAnchorMonthChange(d);
  }

  function nextMonth() {
    const d = startOfMonth(anchorMonth);
    d.setMonth(d.getMonth() + 1);
    onAnchorMonthChange(d);
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Pressable onPress={prevMonth} style={styles.navBtn} accessibilityLabel="Önceki ay">
          <FontAwesome name="chevron-left" size={16} color={brand.text} />
        </Pressable>
        <Text style={styles.monthTitle}>{title}</Text>
        <Pressable onPress={nextMonth} style={styles.navBtn} accessibilityLabel="Sonraki ay">
          <FontAwesome name="chevron-right" size={16} color={brand.text} />
        </Pressable>
      </View>

      <View style={styles.weekRow}>
        {WEEKDAYS.map((d) => (
          <Text key={d} style={styles.weekday}>
            {d}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((cell, idx) => {
          if (!cell.iso) {
            return <View key={`e-${idx}`} style={styles.cellEmpty} />;
          }
          const marks = markersByDate[cell.iso] ?? [];
          const isSelected = selectedDate === cell.iso;
          const isToday = cell.iso === todayIso;
          const dayNum = parseIsoDate(cell.iso).getDate();
          return (
            <Pressable
              key={cell.iso}
              style={[
                styles.cell,
                !cell.inMonth && styles.cellOutMonth,
                isSelected && styles.cellSelected,
                isToday && !isSelected && styles.cellToday,
              ]}
              onPress={() => onSelectDate(isSelected ? null : cell.iso)}
            >
              <Text
                style={[
                  styles.cellDay,
                  isSelected && styles.cellDaySelected,
                  !cell.inMonth && styles.cellDayMuted,
                ]}
              >
                {dayNum}
              </Text>
              <View style={styles.dots}>
                {marks.slice(0, 3).map((m, i) => (
                  <View
                    key={i}
                    style={[styles.dot, { backgroundColor: DOT_COLORS[m.status] }]}
                  />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.legend}>
        <LegendDot color={DOT_COLORS.yapildi} label="Yapıldı" />
        <LegendDot color={DOT_COLORS.bugun} label="Bugün" />
        <LegendDot color={DOT_COLORS.yaklasiyor} label="Yaklaşan" />
        <LegendDot color={DOT_COLORS.gecikti} label="Geciken" />
      </View>
    </View>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: brand.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: brand.borderPrimary,
    padding: spacing.md,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: brand.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: brand.cream,
  },
  monthTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: brand.text,
    textTransform: "capitalize",
  },
  weekRow: {
    flexDirection: "row",
    marginBottom: 4,
  },
  weekday: {
    flex: 1,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "700",
    color: brand.textMuted,
    textTransform: "uppercase",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  cell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    paddingVertical: 2,
  },
  cellEmpty: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
  },
  cellOutMonth: { opacity: 0.35 },
  cellSelected: {
    backgroundColor: brand.primary,
  },
  cellToday: {
    borderWidth: 2,
    borderColor: brand.warning,
  },
  cellDay: {
    fontSize: 14,
    fontWeight: "600",
    color: brand.text,
  },
  cellDaySelected: { color: "#fff" },
  cellDayMuted: { color: brand.textLight },
  dots: {
    flexDirection: "row",
    gap: 2,
    marginTop: 2,
    minHeight: 6,
    alignItems: "center",
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: brand.border,
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 11, color: brand.textMuted },
});
