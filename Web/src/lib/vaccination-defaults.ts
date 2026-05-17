import type { Veterinarian } from "@/types/owner-panel";
import type { VaccinationCard } from "@/types/vaccination";

export function emptyVeterinarianBlock(): VaccinationCard["veterinarian"] {
  return {
    name: "",
    clinicName: "",
    clinicPhone: "",
    clinicEmail: "",
    vetNote: "",
  };
}

export function veterinarianToVaccinationBlock(v: Veterinarian): VaccinationCard["veterinarian"] {
  return {
    name: (v.name ?? "").trim(),
    clinicName: (v.clinicName ?? "").trim(),
    clinicPhone: (v.clinicPhone ?? "").trim(),
    clinicEmail: (v.clinicEmail ?? "").trim(),
    vetNote: "",
  };
}
