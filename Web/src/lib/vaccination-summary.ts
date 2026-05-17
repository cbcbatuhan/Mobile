import { computeVaccinationRecordStatus } from "@/lib/vaccination-status";
import type { VaccinationCard } from "@/types/vaccination";
import { todayIsoLocal } from "@/lib/vaccination-dates";

export type NextVaccineSummary = {
  date: string | null;
  label: string | null;
};

/**
 * Hayvan özeti için en yakın sonraki aşıyı seçer (tarih sırası; aynı günde birden fazlaysa ilk kart adı).
 */
export function deriveNextVaccineSummary(cards: VaccinationCard[]): NextVaccineSummary {
  const today = todayIsoLocal();
  const withDue = cards
    .filter((c) => c.recordKind === "scheduled" && c.applicationDate)
    .map((c) => ({
      card: c,
      due: c.applicationDate,
      status: computeVaccinationRecordStatus(c, today),
    }))
    .sort((a, b) => a.due.localeCompare(b.due));

  if (!withDue.length) return { date: null, label: null };

  const overdue = withDue.filter(
    (x) => x.status === "gecikti" || x.status === "onay_bekleniyor" || x.status === "bugun",
  );
  const pool = overdue.length ? overdue : withDue;
  const pick = pool[0];
  return { date: pick.due, label: pick.card.vaccineName };
}
