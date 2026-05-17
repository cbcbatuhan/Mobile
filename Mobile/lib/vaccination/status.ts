import { daysFromToIso, todayIsoLocal } from "@/lib/vaccination/dates";
import type { VaccinationCard, VaccinationRecordKind, VaccinationStatus } from "@/types/vaccination";

export const VACCINATION_APPROACHING_WITHIN_DAYS = 21;

export function getVaccinationRecordKind(c: Pick<VaccinationCard, "recordKind">): VaccinationRecordKind {
  return c.recordKind ?? "completed";
}

export function vaccinationApplicationNeedsUserCompletion(
  card: Pick<VaccinationCard, "applicationDate" | "applicationCompletedByUser">,
  todayIso: string = todayIsoLocal(),
): boolean {
  return Boolean(
    card.applicationDate &&
      card.applicationDate <= todayIso &&
      card.applicationCompletedByUser !== true &&
      card.applicationCompletedByUser !== false,
  );
}

export function vaccinationNextDueNeedsUserCompletion(
  card: Pick<VaccinationCard, "nextDueDate" | "nextDueCompletedByUser">,
  todayIso: string = todayIsoLocal(),
): boolean {
  return Boolean(
    card.nextDueDate &&
      card.nextDueDate <= todayIso &&
      card.nextDueCompletedByUser !== true &&
      card.nextDueCompletedByUser !== false,
  );
}

export function computeVaccinationApplicationEventStatus(
  card: Pick<VaccinationCard, "applicationDate" | "applicationCompletedByUser">,
  todayIso: string = todayIsoLocal(),
): VaccinationStatus {
  if (!card.applicationDate) return "yaklasiyor";
  if (card.applicationDate > todayIso) return "yaklasiyor";
  if (vaccinationApplicationNeedsUserCompletion(card, todayIso)) return "onay_bekleniyor";
  if (card.applicationCompletedByUser === false) return "gecikti";
  if (card.applicationCompletedByUser === true) return "yapildi";
  return "onay_bekleniyor";
}

export function computeVaccinationRecordStatus(
  card: VaccinationCard,
  todayIso: string = todayIsoLocal(),
): VaccinationStatus {
  if (getVaccinationRecordKind(card) === "scheduled") {
    if (!card.applicationDate) return "yaklasiyor";
    if (card.applicationDate > todayIso) return "yaklasiyor";
    if (vaccinationApplicationNeedsUserCompletion(card, todayIso)) return "onay_bekleniyor";
    if (card.applicationCompletedByUser === false) return "gecikti";
    if (card.applicationCompletedByUser === true) return "yapildi";
    return "onay_bekleniyor";
  }

  if (!card.applicationDate) return "yaklasiyor";
  if (card.applicationDate > todayIso) return "yaklasiyor";
  if (vaccinationApplicationNeedsUserCompletion(card, todayIso)) return "onay_bekleniyor";
  if (card.applicationCompletedByUser === false) return "gecikti";
  if (card.applicationCompletedByUser === true) return "yapildi";
  return "onay_bekleniyor";
}

export type VaccinationCardPersistContext = {
  todayIso: string;
  savedAtIso: string;
  previous: VaccinationCard | null;
};

export function finalizeVaccinationCardForPersist(
  card: VaccinationCard,
  ctx: VaccinationCardPersistContext,
): VaccinationCard {
  const { todayIso, savedAtIso, previous } = ctx;
  let out: VaccinationCard = { ...card };

  if (!out.applicationDate || out.applicationDate > todayIso) {
    out = { ...out, applicationCompletedByUser: null, applicationCompletedAt: null };
  } else if (out.applicationCompletedByUser === true) {
    const stillApp = Boolean(previous?.id === card.id && previous.applicationCompletedByUser === true);
    out = {
      ...out,
      applicationCompletedByUser: true,
      applicationCompletedAt:
        stillApp && previous?.applicationCompletedAt ? previous.applicationCompletedAt : savedAtIso,
    };
  } else {
    out = {
      ...out,
      applicationCompletedByUser:
        out.applicationCompletedByUser === false ? false : out.applicationCompletedByUser,
      applicationCompletedAt: null,
    };
  }

  return {
    ...out,
    nextDueDate: null,
    nextDueCompletedByUser: null,
    nextDueCompletedAt: null,
  };
}

export const VACCINATION_STATUS_LABEL: Record<VaccinationStatus, string> = {
  yapildi: "Yapıldı",
  yaklasiyor: "Yaklaşıyor",
  gecikti: "Gecikti",
  onay_bekleniyor: "Onay bekleniyor",
  bugun: "Bugün",
};
