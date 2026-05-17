import { computeVaccinationRecordStatus, getVaccinationRecordKind } from "@/lib/vaccination-status";
import type { VeterinarianPatient } from "@/types/veterinarian-panel";
import type { VaccinationCard, VaccinationStatus } from "@/types/vaccination";

/**
 * Özet / bugünkü aşı kartı: yalnızca planlı (`scheduled`) ve uygulama günü henüz
 * “yapıldı” onayı verilmemiş satırlar (dashboard ile uyumlu).
 */
export function vaccinationCardEligibleForVetHub(card: VaccinationCard): boolean {
  if (getVaccinationRecordKind(card) !== "scheduled") return false;
  const d = (card.applicationDate ?? "").trim().slice(0, 10);
  if (!d) return false;
  if (card.applicationCompletedByUser === true) return false;
  return true;
}

/** yyyy-MM-dd biçiminde geçerli uygulama / plan tarihi var mı? */
function hasValidApplicationIsoDate(card: VaccinationCard): boolean {
  const d = (card.applicationDate ?? "").trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d);
}

/**
 * Aşı yönetimi hub: tüm tarihli kartlar (tamamlanmış `completed`, yapıldı onaylı planlı,
 * açık planlı, onay bekleyen). Geçersiz tarih veya boş tarih satırları dahil edilmez.
 */
export function vaccinationCardIncludedInVetHub(card: VaccinationCard): boolean {
  return hasValidApplicationIsoDate(card);
}

/**
 * Hub blokları: önce `st` (rozet), `onay_bekleniyor` için takvim günü ile gecikmiş / bugün / yaklaşan ayrımı.
 */
export function vetHubRowCalendarBucket(
  st: VaccinationStatus,
  dueDate: string,
  todayIso: string,
): "gecikti" | "bugun" | "yaklasiyor" | "yapildi" {
  if (st === "yapildi") return "yapildi";
  if (st === "gecikti") return "gecikti";
  if (st === "bugun") return "bugun";
  if (st === "yaklasiyor") return "yaklasiyor";
  if (dueDate < todayIso) return "gecikti";
  if (dueDate === todayIso) return "bugun";
  return "yaklasiyor";
}

export type VetVaccinationHubRow = {
  petName: string;
  petId: string;
  cardId: string;
  vaccineName: string;
  /** Plan veya uygulama günü (yyyy-MM-dd). */
  dueDate: string;
  st: VaccinationStatus;
};

function sortHubRows(rows: VetVaccinationHubRow[]): VetVaccinationHubRow[] {
  return [...rows].sort((a, b) => {
    const c = a.dueDate.localeCompare(b.dueDate);
    if (c !== 0) return c;
    return a.petName.localeCompare(b.petName, "tr");
  });
}

export function buildVetVaccinationHubRows(patients: VeterinarianPatient[], todayIso: string): VetVaccinationHubRow[] {
  const rows: VetVaccinationHubRow[] = [];
  for (const p of patients) {
    for (const c of p.vaccinationCards) {
      if (!vaccinationCardIncludedInVetHub(c)) continue;
      const dueDate = c.applicationDate.trim().slice(0, 10);
      rows.push({
        petName: p.name,
        petId: p.id,
        cardId: c.id,
        vaccineName: c.vaccineName,
        dueDate,
        st: computeVaccinationRecordStatus(c, todayIso),
      });
    }
  }
  return sortHubRows(rows);
}
