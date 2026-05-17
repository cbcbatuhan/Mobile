import type { Href } from "expo-router";
import { formatDateTr } from "@/lib/format-tr";
import { todayIsoLocal } from "@/lib/vaccination/dates";
import { computeVaccinationRecordStatus, VACCINATION_STATUS_LABEL } from "@/lib/vaccination/status";
import type { SharedOwnerAppointment } from "@/types/appointment-bridge";
import type { CareRequest, Pet } from "@/types/owner-panel";
import type { VaccinationStatus } from "@/types/vaccination";

export type UpcomingItemKind = "vaccination" | "appointment" | "care";

export type UpcomingItem = {
  id: string;
  kind: UpcomingItemKind;
  title: string;
  subtitle: string;
  dateIso: string;
  sortKey: string;
  href: Href;
  accent?: "danger" | "warning" | "primary";
};

const APPT_STATUS_LABEL: Record<SharedOwnerAppointment["status"], string> = {
  pending: "Onay bekliyor",
  confirmed: "Onaylandı",
  rejected: "Reddedildi",
  cancelled: "İptal",
};

const CARE_STATUS_LABEL: Record<CareRequest["status"], string> = {
  beklemede: "Beklemede",
  devam: "Devam ediyor",
  tamamlandi: "Tamamlandı",
  tamamlanmadi: "Tamamlanmadı",
  iptal: "İptal",
};

function vaxAccent(status: VaccinationStatus): UpcomingItem["accent"] {
  if (status === "gecikti") return "danger";
  if (status === "bugun" || status === "onay_bekleniyor") return "warning";
  return "primary";
}

function vaccinationAlerts(pets: Pet[], today: string): UpcomingItem[] {
  const items: UpcomingItem[] = [];
  for (const p of pets) {
    const candidates: { due: string; line: string; status: VaccinationStatus }[] = [];
    for (const c of p.vaccinationCards) {
      const st = computeVaccinationRecordStatus(c, today);
      if (st === "gecikti" || st === "onay_bekleniyor" || st === "bugun" || st === "yaklasiyor") {
        const due = c.applicationDate || c.nextDueDate || "";
        if (!due) continue;
        candidates.push({ due, line: c.vaccineName, status: st });
      }
    }
    if (!candidates.length) continue;
    candidates.sort((a, b) => a.due.localeCompare(b.due));
    const pick = candidates[0];
    items.push({
      id: `vax-${p.id}-${pick.due}`,
      kind: "vaccination",
      title: `${p.name}: ${pick.line}`,
      subtitle: `${formatDateTr(pick.due)} · ${VACCINATION_STATUS_LABEL[pick.status]}`,
      dateIso: pick.due,
      sortKey: pick.due,
      href: `/panel/hayvan-sahibi/hayvanlar/${p.id}` as Href,
      accent: vaxAccent(pick.status),
    });
  }
  return items;
}

function upcomingAppointments(
  items: SharedOwnerAppointment[],
  ownerAbId: string,
  today: string,
): UpcomingItem[] {
  return items
    .filter((a) => a.ownerAnimaBuddyId === ownerAbId)
    .filter((a) => a.status === "pending" || (a.status === "confirmed" && a.date >= today))
    .sort((a, b) => {
      const d = a.date.localeCompare(b.date);
      return d !== 0 ? d : a.timeLabel.localeCompare(b.timeLabel);
    })
    .map((a) => ({
      id: `appt-${a.id}`,
      kind: "appointment" as const,
      title: `${a.vetDisplayName} — ${a.petName}`,
      subtitle: `${formatDateTr(a.date)} · ${a.timeLabel} · ${APPT_STATUS_LABEL[a.status]}`,
      dateIso: a.date,
      sortKey: `${a.date}T${a.timeLabel}`,
      href: "/panel/hayvan-sahibi/randevular" as Href,
      accent: a.status === "pending" ? "warning" : "primary",
    }));
}

function upcomingCare(requests: CareRequest[]): UpcomingItem[] {
  return requests
    .filter((c) => c.status === "beklemede" || c.status === "devam")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((c) => {
      const dateIso = c.createdAt.slice(0, 10) || todayIsoLocal();
      return {
        id: `care-${c.id}`,
        kind: "care" as const,
        title: c.title,
        subtitle: `${c.petName} · ${CARE_STATUS_LABEL[c.status]}`,
        dateIso,
        sortKey: dateIso,
        href: "/panel/hayvan-sahibi/bakim-talepleri" as Href,
        accent: c.status === "beklemede" ? "warning" : "primary",
      };
    });
}

export function buildOwnerUpcomingItems(opts: {
  pets: Pet[];
  appointments: SharedOwnerAppointment[];
  careRequests: CareRequest[];
  ownerAnimaBuddyId: string;
  isPremium: boolean;
  limit?: number;
}): UpcomingItem[] {
  const today = todayIsoLocal();
  const limit = opts.limit ?? 6;
  const vax = vaccinationAlerts(opts.pets, today);
  const care = upcomingCare(opts.careRequests);
  const appt = opts.isPremium
    ? upcomingAppointments(opts.appointments, opts.ownerAnimaBuddyId, today)
    : [];

  return [...vax, ...appt, ...care]
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .slice(0, limit);
}
