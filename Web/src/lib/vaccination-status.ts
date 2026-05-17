import type { VaccinationCard, VaccinationRecordKind, VaccinationStatus } from "@/types/vaccination";
import { daysFromToIso, todayIsoLocal } from "@/lib/vaccination-dates";

/** Kaç gün içindeki sonraki aşı “yaklaşıyor” sayılır */
export const VACCINATION_APPROACHING_WITHIN_DAYS = 21;

export function getVaccinationRecordKind(
  c: Pick<VaccinationCard, "recordKind">,
): VaccinationRecordKind {
  return c.recordKind ?? "completed";
}

/**
 * Sadece tarih çizgisine göre (kullanıcı onayı olmadan). Mümkünse kart bağlamında
 * `computeVaccinationNextDueEventStatus` kullanın.
 */
export function computeVaccinationStatus(
  nextDueDate: string | null,
  todayIso: string = todayIsoLocal(),
): VaccinationStatus {
  if (!nextDueDate) return "yapildi";
  if (nextDueDate < todayIso) return "gecikti";
  if (nextDueDate === todayIso) return "bugun";
  const until = daysFromToIso(todayIso, nextDueDate);
  if (until <= VACCINATION_APPROACHING_WITHIN_DAYS) return "yaklasiyor";
  return "yapildi";
}

/** Geçmiş/bugünkü uygulama tarihi için kullanıcıdan “yapıldı mı?” cevabı gerekir mi? */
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

/** Geçmiş/bugünkü sonraki aşı tarihi için ayrı “yapıldı mı?” cevabı gerekir mi? */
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

/**
 * Takvimde “uygulama tarihi” günü için durum: yalnızca o planlı uygulamaya ait cevap.
 * (Kart genel statüsü `computeVaccinationRecordStatus` farklı olabilir; sonraki doz ileri tarihliyse
 * ayrıca `next` işaretçisinde gösterilir.)
 * - Gelecek uygulama tarihi → yaklasiyor
 * - Geçmiş/bugün + kullanıcı onayı yok → onay_bekleniyor
 * - Geçmiş/bugün + hayır → gecikti
 * - Geçmiş/bugün + evet → yapildi
 */
export function computeVaccinationApplicationEventStatus(
  card: Pick<VaccinationCard, "applicationDate" | "applicationCompletedByUser">,
  todayIso: string = todayIsoLocal(),
): VaccinationStatus {
  if (!card.applicationDate) {
    return "yaklasiyor";
  }
  if (card.applicationDate > todayIso) {
    return "yaklasiyor";
  }
  if (vaccinationApplicationNeedsUserCompletion(card, todayIso)) {
    return "onay_bekleniyor";
  }
  if (card.applicationCompletedByUser === false) {
    return "gecikti";
  }
  if (card.applicationCompletedByUser === true) {
    return "yapildi";
  }
  return "onay_bekleniyor";
}

/** Takvimde “sonraki aşı” günü için durum (onay gerekir). */
export function computeVaccinationNextDueEventStatus(
  card: Pick<VaccinationCard, "nextDueDate" | "nextDueCompletedByUser">,
  todayIso: string = todayIsoLocal(),
): VaccinationStatus {
  if (!card.nextDueDate) return "yapildi";
  if (card.nextDueDate > todayIso) return "yaklasiyor";
  if (card.nextDueCompletedByUser === true) return "yapildi";
  if (card.nextDueDate < todayIso) {
    return "gecikti";
  }
  if (card.nextDueDate === todayIso && card.nextDueCompletedByUser === false) {
    return "gecikti";
  }
  if (card.nextDueDate === todayIso) {
    return "bugun";
  }
  return "gecikti";
}

/**
 * Aşı kaydı rozet + liste filtresi.
 * `completed`: sadece uygulama tarihi + yapıldı cevabı; sonraki plan ayrı `scheduled` kayıt.
 * `scheduled`: plan günü + (geçtiyse) o planın yapıldı mı cevabı.
 * Eski tek satır (next alanlı) veri, migrasyondan önce; migrasyon sonrası ayrı kayıt.
 */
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

/**
 * Klinik “açık işlem” sayımı: uzak gelecekteki rötuş dozları dışarıda, gerçekten takip veya eylem gerektiren
 * kayıtlar (tarihi yaklaşan/gelen/geçen, uygulama/sonraki onay bekleyen).
 */
export function vaccinationRecordNeedsClinicAttention(
  card: VaccinationCard,
  todayIso: string = todayIsoLocal(),
): boolean {
  const s = computeVaccinationRecordStatus(card, todayIso);
  if (s === "yapildi") return false;
  if (s === "yaklasiyor") {
    if (!card.applicationDate) return true;
    if (card.applicationDate > todayIso) {
      const d = daysFromToIso(todayIso, card.applicationDate);
      return d >= 0 && d <= VACCINATION_APPROACHING_WITHIN_DAYS;
    }
    return true;
  }
  return true;
}

export type VaccinationCardPersistContext = {
  todayIso: string;
  savedAtIso: string;
  /** Düzenleme modunda önceki kayıt; tamamlanma zamanını korumak için */
  previous: VaccinationCard | null;
};

/**
 * Kayıt öncesi: ileri tarihli planda onay alanlarını temizler; yapıldı seçiminde zaman damgası üretir.
 */
export function finalizeVaccinationCardForPersist(
  card: VaccinationCard,
  ctx: VaccinationCardPersistContext,
): VaccinationCard {
  const { todayIso, savedAtIso, previous } = ctx;
  let out: VaccinationCard = { ...card };

  if (!out.applicationDate || out.applicationDate > todayIso) {
    out = { ...out, applicationCompletedByUser: null, applicationCompletedAt: null };
  } else if (out.applicationCompletedByUser === true) {
    const stillApp =
      Boolean(previous?.id === card.id && previous.applicationCompletedByUser === true);
    out = {
      ...out,
      applicationCompletedByUser: true,
      applicationCompletedAt:
        stillApp && previous?.applicationCompletedAt
          ? previous.applicationCompletedAt
          : savedAtIso,
    };
  } else {
    out = {
      ...out,
      applicationCompletedByUser:
        out.applicationCompletedByUser === false ? false : out.applicationCompletedByUser,
      applicationCompletedAt: null,
    };
  }

  if (!out.nextDueDate || out.nextDueDate > todayIso) {
    out = { ...out, nextDueCompletedByUser: null, nextDueCompletedAt: null };
  } else if (out.nextDueCompletedByUser === true) {
    const stillNext =
      Boolean(previous?.id === card.id && previous.nextDueCompletedByUser === true);
    out = {
      ...out,
      nextDueCompletedByUser: true,
      nextDueCompletedAt:
        stillNext && previous?.nextDueCompletedAt ? previous.nextDueCompletedAt : savedAtIso,
    };
  } else {
    out = {
      ...out,
      nextDueCompletedByUser:
        out.nextDueCompletedByUser === false ? false : out.nextDueCompletedByUser,
      nextDueCompletedAt: null,
    };
  }

  return out;
}

export function daysUntilNextDue(nextDueDate: string | null, todayIso: string = todayIsoLocal()): number | null {
  if (!nextDueDate) return null;
  return daysFromToIso(todayIso, nextDueDate);
}

export function daysUntilApplication(applicationDate: string, todayIso: string = todayIsoLocal()): number | null {
  if (!applicationDate) return null;
  return daysFromToIso(todayIso, applicationDate);
}
