import type { VaccinationStatus } from "@/types/vaccination";

export type VaccinationViewFilter = "tumu" | "bugun" | "yaklasiyor" | "yapildi" | "gecikti";

export const VACCINATION_FILTER_LABELS: Record<VaccinationViewFilter, string> = {
  tumu: "Tümü",
  bugun: "Bugün",
  yaklasiyor: "Yaklaşıyor / planlı",
  yapildi: "Yapıldı",
  gecikti: "Gecikti",
};

export type VaccinationViewFilterContext = {
  /** Plan / uygulama günü yyyy-MM-dd (yerel). */
  dueDateIso: string;
  todayIso: string;
};

/**
 * `computeVaccinationRecordStatus` ile tutarlı; hub’da `onay_bekleniyor` satırları
 * takvim gününe göre gecikmiş / bugün / yaklaşan filtresine de düşer (ctx verildiğinde).
 */
export function matchesVaccinationViewFilter(
  st: VaccinationStatus,
  filter: VaccinationViewFilter,
  ctx?: VaccinationViewFilterContext,
): boolean {
  if (filter === "tumu") return true;

  const due = ctx?.dueDateIso?.trim().slice(0, 10) ?? "";
  const today = ctx?.todayIso?.trim().slice(0, 10) ?? "";
  const hasCal = Boolean(due && today && /^\d{4}-\d{2}-\d{2}$/.test(due) && /^\d{4}-\d{2}-\d{2}$/.test(today));

  if (filter === "bugun") {
    if (st === "bugun") return true;
    if (st === "onay_bekleniyor" && hasCal && due === today) return true;
    return false;
  }
  if (filter === "gecikti") {
    if (st === "gecikti") return true;
    if (st === "onay_bekleniyor" && hasCal && due < today) return true;
    return false;
  }
  if (filter === "yaklasiyor") {
    if (st === "yaklasiyor") return true;
    if (st === "onay_bekleniyor" && hasCal && due > today) return true;
    return false;
  }
  if (filter === "yapildi") return st === "yapildi";
  return false;
}
