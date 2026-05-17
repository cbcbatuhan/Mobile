import { computeVaccinationApplicationEventStatus } from "@/lib/vaccination-status";
import { todayIsoLocal } from "@/lib/vaccination-dates";
import type { CalendarDayMarker } from "@/components/vaccination/VaccinationCalendar";
import type { VaccinationCard } from "@/types/vaccination";

export function buildCalendarMarkers(cards: VaccinationCard[]): Record<string, CalendarDayMarker[]> {
  const today = todayIsoLocal();
  const map: Record<string, CalendarDayMarker[]> = {};

  function push(iso: string, marker: CalendarDayMarker) {
    if (!map[iso]) map[iso] = [];
    map[iso].push(marker);
  }

  for (const c of cards) {
    push(c.applicationDate, {
      kind: "application",
      status: computeVaccinationApplicationEventStatus(c, today),
    });
  }
  return map;
}
