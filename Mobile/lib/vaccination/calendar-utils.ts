import { computeVaccinationApplicationEventStatus } from "@/lib/vaccination/status";
import { todayIsoLocal } from "@/lib/vaccination/dates";
import type { VaccinationStatus } from "@/types/vaccination";
import type { VaccinationCard } from "@/types/vaccination";

export type CalendarDayMarker = {
  status: VaccinationStatus;
  kind: "application";
};

export function buildCalendarMarkers(cards: VaccinationCard[]): Record<string, CalendarDayMarker[]> {
  const today = todayIsoLocal();
  const map: Record<string, CalendarDayMarker[]> = {};

  for (const c of cards) {
    if (!c.applicationDate) continue;
    const iso = c.applicationDate.slice(0, 10);
    if (!map[iso]) map[iso] = [];
    map[iso].push({
      kind: "application",
      status: computeVaccinationApplicationEventStatus(c, today),
    });
  }
  return map;
}
