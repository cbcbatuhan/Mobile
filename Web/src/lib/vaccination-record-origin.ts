import type { VaccinationCard, VaccinationPanelRole } from "@/types/vaccination";

export function vaccinationRecordCreatedByRole(card: VaccinationCard): VaccinationPanelRole {
  return card.createdByRole ?? card.lastUpdatedByRole ?? "owner";
}

export function vaccinationRecordOriginBadge(role: VaccinationPanelRole): {
  text: string;
  className: string;
} {
  if (role === "veterinarian") {
    return {
      text: "Veteriner tarafından oluşturuldu",
      className:
        "border border-emerald-200/90 bg-emerald-50 text-emerald-950 shadow-sm shadow-emerald-900/5",
    };
  }
  return {
    text: "Hayvan sahibi tarafından eklendi",
    className: "border border-amber-200/80 bg-amber-50/90 text-amber-950 shadow-sm shadow-amber-900/5",
  };
}

export function vaccinationRecordVetBlockTitle(role: VaccinationPanelRole): string {
  return role === "veterinarian" ? "Klinik / veteriner bilgisi" : "Bildirilen veteriner bilgisi";
}

export function vaccinationRecordVetBlockHint(role: VaccinationPanelRole): string | null {
  if (role === "veterinarian") return null;
  return "Bu bilgiler hayvan sahibi tarafından girilmiştir; resmi klinik kaydı yerine geçmez.";
}

/** Özet liste gibi dar alanlar için kısa etiket. */
export function vaccinationRecordOriginShortBadge(role: VaccinationPanelRole): {
  text: string;
  className: string;
} {
  if (role === "veterinarian") {
    return {
      text: "Vet kaydı",
      className: "border border-emerald-200/80 bg-emerald-50 text-emerald-900",
    };
  }
  return {
    text: "Sahip eklendi",
    className: "border border-amber-200/70 bg-amber-50/90 text-amber-900",
  };
}
