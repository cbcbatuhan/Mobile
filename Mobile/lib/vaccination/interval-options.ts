import type { OptionItem } from "@/components/ui/OptionPicker";

const PRESET_MONTHS: { months: number; label: string }[] = [
  { months: 0, label: "Tek seferlik (yenileme yok)" },
  { months: 1, label: "1 ay" },
  { months: 2, label: "2 ay" },
  { months: 3, label: "3 ay" },
  { months: 6, label: "6 ay" },
  { months: 9, label: "9 ay" },
  { months: 12, label: "12 ay (yıllık)" },
  { months: 18, label: "18 ay" },
  { months: 24, label: "24 ay (2 yıl)" },
  { months: 36, label: "36 ay (3 yıl)" },
];

export function formatIntervalMonthsLabel(months: number): string {
  const preset = PRESET_MONTHS.find((p) => p.months === months);
  if (preset) return preset.label;
  return `${months} ay`;
}

/** Mevcut değer listede yoksa (eski kayıt) seçeneklere eklenir. */
export function buildVaccinationIntervalOptions(currentMonths: number | null): OptionItem[] {
  const m = currentMonths ?? 12;
  const items: OptionItem[] = PRESET_MONTHS.map((p) => ({
    value: String(p.months),
    label: p.label,
  }));
  if (!PRESET_MONTHS.some((p) => p.months === m)) {
    items.unshift({ value: String(m), label: `${m} ay (kayıtlı)` });
  }
  return items;
}

export function parseIntervalMonthsValue(value: string): number {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? Math.min(36, Math.max(0, n)) : 12;
}
