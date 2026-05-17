import { todayIsoLocal } from "@/lib/vaccination-dates";
import type { VaccinationCard, VaccinationPanelRole, VaccinationRecordKind } from "@/types/vaccination";
import { newVaccinationSeriesId } from "@/lib/vaccination-form-split";

function withProvenance(c: VaccinationCard): VaccinationCard {
  const r = c.createdByRole ?? c.lastUpdatedByRole;
  const createdByRole: VaccinationPanelRole = r === "veterinarian" ? "veterinarian" : "owner";
  return { ...c, createdByRole };
}

/**
 * Eski (tek satır + nextDueDate) veriyi, tamamlanmış + planlı iki kayda böler; zaten
 * recordKind varsa dokunmaz.
 */
export function migrateVaccinationCardsList(cards: VaccinationCard[]): VaccinationCard[] {
  const out: VaccinationCard[] = [];
  for (const raw of cards) {
    const c = withProvenance(raw);
    if (c.recordKind === "completed" || c.recordKind === "scheduled") {
      out.push({
        ...c,
        seriesId: c.seriesId ?? null,
        nextDueDate: null,
        nextDueCompletedByUser: null,
        nextDueCompletedAt: null,
      });
      continue;
    }
    const today = todayIsoLocal();
    const hasNext = Boolean(c.nextDueDate);
    if (!hasNext) {
      out.push({
        ...c,
        recordKind: "completed" satisfies VaccinationRecordKind,
        seriesId: c.seriesId ?? newVaccinationSeriesId(c.id),
        nextDueDate: null,
        nextDueCompletedByUser: null,
        nextDueCompletedAt: null,
      });
      continue;
    }
    const n = c.nextDueDate as string;
    if (n === c.applicationDate) {
      if (c.applicationDate > today) {
        out.push(legacyToScheduled(c, n));
      } else {
        out.push({
          ...c,
          recordKind: "completed" satisfies VaccinationRecordKind,
          seriesId: c.seriesId ?? newVaccinationSeriesId(c.id),
          nextDueDate: null,
          nextDueCompletedByUser: null,
          nextDueCompletedAt: null,
        });
      }
      continue;
    }
    const series = c.seriesId ?? newVaccinationSeriesId(c.id);
    out.push(legacyToCompleted(c, series));
    out.push(legacyToScheduledFromNext(c, series, n, today));
  }
  return out;
}

function legacyToCompleted(c: VaccinationCard, seriesId: string): VaccinationCard {
  return {
    ...c,
    recordKind: "completed",
    seriesId,
    nextDueDate: null,
    nextDueCompletedByUser: null,
    nextDueCompletedAt: null,
    nextDueManual: c.nextDueManual,
  };
}

function legacyToScheduled(
  c: VaccinationCard,
  applicationDate: string,
  seriesIdOverride?: string,
  todayIso: string = todayIsoLocal(),
): VaccinationCard {
  const ser = seriesIdOverride ?? c.seriesId ?? newVaccinationSeriesId(c.id);
  return {
    ...c,
    id: `${c.id}-plan`,
    recordKind: "scheduled",
    seriesId: ser,
    applicationDate,
    applicationCompletedByUser: applicationDate > todayIso ? null : c.nextDueCompletedByUser ?? c.applicationCompletedByUser,
    applicationCompletedAt: applicationDate > todayIso ? null : c.nextDueCompletedAt ?? c.applicationCompletedAt,
    nextDueDate: null,
    nextDueCompletedByUser: null,
    nextDueCompletedAt: null,
  };
}

function legacyToScheduledFromNext(
  c: VaccinationCard,
  series: string,
  n: string,
  todayIso: string,
): VaccinationCard {
  return {
    ...c,
    id: `${c.id}-next`,
    recordKind: "scheduled",
    seriesId: series,
    applicationDate: n,
    applicationCompletedByUser: n > todayIso ? null : c.nextDueCompletedByUser,
    applicationCompletedAt: n > todayIso ? null : c.nextDueCompletedByUser === true ? c.nextDueCompletedAt : null,
    nextDueDate: null,
    nextDueCompletedByUser: null,
    nextDueCompletedAt: null,
    nextDueManual: false,
  };
}
