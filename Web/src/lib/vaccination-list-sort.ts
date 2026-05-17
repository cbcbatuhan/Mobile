import type { VaccinationCard } from "@/types/vaccination";

/**
 * Bugünden itibaren yakın tarihli (gelecek + bugün) kayıtlar önce, geçmiş uygulamalar sonra.
 * Gelecekte: uygulama tarihi artan (en yakın üstte); geçmişte: en yeni geçmiş üste.
 */
export function compareVaccinationCardsByUpcoming(a: VaccinationCard, b: VaccinationCard, todayIso: string): number {
  const af = a.applicationDate >= todayIso;
  const bf = b.applicationDate >= todayIso;
  if (af !== bf) return af ? -1 : 1;
  if (af) {
    const cmp = a.applicationDate.localeCompare(b.applicationDate);
    return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
  }
  const cmp = b.applicationDate.localeCompare(a.applicationDate);
  return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
}

export function sortVaccinationCardsForDisplay(cards: VaccinationCard[], todayIso: string): VaccinationCard[] {
  return [...cards].sort((a, b) => compareVaccinationCardsByUpcoming(a, b, todayIso));
}
