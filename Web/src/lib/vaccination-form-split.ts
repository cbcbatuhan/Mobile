import { suggestIntervalMonths, suggestNextDueDate } from "@/lib/vaccination-intervals";
import { finalizeVaccinationCardForPersist, getVaccinationRecordKind } from "@/lib/vaccination-status";
import type { VaccinationCard, VaccinationPanelRole } from "@/types/vaccination";

export function newVaccinationCardId(): string {
  return `vc-${Math.random().toString(36).slice(2, 11)}`;
}

export function newVaccinationSeriesId(seed: string) {
  return `vser-${seed}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Aralık (ay) ve aşı türüne göre son kaydın tarihinden bir sonraki planlı `scheduled` dozunu ekler.
 * Kullanıcı “yapılmadı” dediyse veya elle aralık kapattıysa ekleme yapılmaz.
 */
function appendAutoScheduledFollowUps(
  primaryCards: VaccinationCard[],
  draft: VaccinationCard,
  series: string,
  panelRole: VaccinationPanelRole,
  todayIso: string,
  savedAtIso: string,
): VaccinationCard[] {
  if (draft.nextDueManual) return primaryCards;
  const vt = draft.vaccineType?.trim() ?? "";
  const months = draft.intervalMonths ?? suggestIntervalMonths(vt);
  if (months <= 0) return primaryCards;

  const out = [...primaryCards];
  const last = out[out.length - 1];
  if (!last?.applicationDate) return out;

  if (getVaccinationRecordKind(last) === "completed" && last.applicationCompletedByUser === false) {
    return out;
  }

  const nextIso = suggestNextDueDate(last.applicationDate, vt, draft.intervalMonths ?? null);
  if (!nextIso) return out;
  if (out.some((c) => c.seriesId === series && c.applicationDate === nextIso)) {
    return out;
  }

  const nextCard: VaccinationCard = {
    ...draft,
    id: newVaccinationCardId(),
    recordKind: "scheduled",
    seriesId: series,
    applicationDate: nextIso,
    applicationCompletedByUser: null,
    applicationCompletedAt: null,
    nextDueDate: null,
    nextDueCompletedByUser: null,
    nextDueCompletedAt: null,
    nextDueManual: false,
    doseInfo: "",
    healthObservations: "",
    reactionsAndWarnings: draft.reactionsAndWarnings,
    createdAt: savedAtIso,
    updatedAt: savedAtIso,
    lastUpdatedByRole: panelRole,
  };

  out.push(
    finalizeVaccinationCardForPersist(nextCard, {
      todayIso,
      savedAtIso,
      previous: null,
    }),
  );
  return out;
}

/**
 * Form taslağından bir veya iki kayıt üretir: tamamlanmış uygulama ile planı ayırır.
 * İleri tarihli yalnız plan → tek `scheduled` kayıt.
 */
export function buildVaccinationCardsOnSave(
  draft: VaccinationCard,
  opts: {
    mode: "add" | "edit";
    todayIso: string;
    savedAtIso: string;
    initial: VaccinationCard | null;
    panelRole: VaccinationPanelRole;
  },
): VaccinationCard[] {
  const { todayIso, savedAtIso, initial, mode, panelRole } = opts;
  const idBase = mode === "add" ? newVaccinationCardId() : draft.id;
  const series = draft.seriesId ?? newVaccinationSeriesId(idBase);

  const appFuture = Boolean(draft.applicationDate && draft.applicationDate > todayIso);
  if (appFuture) {
    const one: VaccinationCard = {
      ...draft,
      id: idBase,
      recordKind: "scheduled",
      seriesId: series,
      nextDueDate: null,
      nextDueCompletedByUser: null,
      nextDueCompletedAt: null,
      nextDueManual: false,
      applicationCompletedByUser: null,
      applicationCompletedAt: null,
      updatedAt: savedAtIso,
    };
    const fin = finalizeVaccinationCardForPersist(one, {
      todayIso,
      savedAtIso,
      previous: initial?.recordKind === "scheduled" && initial.id === one.id ? initial : null,
    });
    return appendAutoScheduledFollowUps([fin], draft, series, panelRole, todayIso, savedAtIso);
  }

  // Geçmiş/bugün uygulama + kullanıcının girdiği sonraki plan tarihi → tamamlanmış + ayrı planlı kayıt.
  // "Yapıldı mı?" yanıtı zorunlu olsa da burada true şartı aranmaz; aksi halde elle girilen plan yok sayılırdı.
  const willSplit =
    getVaccinationRecordKind(draft) !== "scheduled" &&
    Boolean(draft.applicationDate) &&
    draft.applicationDate <= todayIso &&
    Boolean(draft.nextDueDate) &&
    draft.nextDueDate !== draft.applicationDate;

  if (!willSplit) {
    const kind = draft.recordKind === "scheduled" ? "scheduled" : "completed";
    const one: VaccinationCard = {
      ...draft,
      id: idBase,
      recordKind: kind,
      seriesId: series,
      nextDueDate: null,
      nextDueCompletedByUser: null,
      nextDueCompletedAt: null,
      nextDueManual: false,
      updatedAt: savedAtIso,
    };
    const fin = finalizeVaccinationCardForPersist(one, {
      todayIso,
      savedAtIso,
      previous: initial && initial.id === one.id ? initial : null,
    });
    return appendAutoScheduledFollowUps([fin], draft, series, panelRole, todayIso, savedAtIso);
  }

  const completed: VaccinationCard = {
    ...draft,
    id: idBase,
    recordKind: "completed",
    seriesId: series,
    nextDueDate: null,
    nextDueCompletedByUser: null,
    nextDueCompletedAt: null,
    nextDueManual: false,
    updatedAt: savedAtIso,
  };

  const nextIso = draft.nextDueDate as string;
  const scheduled: VaccinationCard = {
    ...draft,
    id: newVaccinationCardId(),
    recordKind: "scheduled",
    seriesId: series,
    applicationDate: nextIso,
    applicationCompletedByUser: nextIso > todayIso ? null : draft.nextDueCompletedByUser,
    applicationCompletedAt: null,
    nextDueDate: null,
    nextDueCompletedByUser: null,
    nextDueCompletedAt: null,
    nextDueManual: false,
    healthObservations: "",
    reactionsAndWarnings: draft.reactionsAndWarnings,
    createdAt: savedAtIso,
    updatedAt: savedAtIso,
    lastUpdatedByRole: panelRole,
  };

  const cFin = finalizeVaccinationCardForPersist(completed, {
    todayIso,
    savedAtIso,
    previous: initial && initial.id === completed.id ? initial : null,
  });
  const sFin = finalizeVaccinationCardForPersist(scheduled, {
    todayIso,
    savedAtIso,
    previous: null,
  });
  return appendAutoScheduledFollowUps([cFin, sFin], draft, series, panelRole, todayIso, savedAtIso);
}
