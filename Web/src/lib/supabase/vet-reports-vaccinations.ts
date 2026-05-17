import type { SupabaseClient } from "@supabase/supabase-js";
import type { VeterinarianPatient, VetReportVaccinationRow } from "@/types/veterinarian-panel";
import type { VaccinationRecordKind } from "@/types/vaccination";

type Pvr = {
  id: string;
  pet_id: string | null;
  vet_manual_patient_id: string | null;
  record_kind: string;
  vaccine_name: string;
  vaccine_type: string;
  application_date: string;
  next_due_date: string | null;
  health_observations: string;
  reactions_and_warnings: string;
};

function kindOf(s: string): VaccinationRecordKind {
  return s === "scheduled" ? "scheduled" : "completed";
}

function labelsForPvr(row: Pvr, patients: VeterinarianPatient[]): { patientLabel: string; ownerLabel: string } {
  if (row.pet_id) {
    const p = patients.find((x) => x.id === row.pet_id);
    return { patientLabel: p?.name ?? "—", ownerLabel: p?.ownerName ?? "—" };
  }
  if (row.vet_manual_patient_id) {
    const p =
      patients.find((x) => x.vetClinicRecordId === row.vet_manual_patient_id) ??
      patients.find((x) => x.id === row.vet_manual_patient_id);
    return { patientLabel: p?.name ?? "—", ownerLabel: p?.ownerName ?? "—" };
  }
  return { patientLabel: "—", ownerLabel: "—" };
}

export async function fetchVaccinationRowsForVetPatients(
  supabase: SupabaseClient,
  patients: VeterinarianPatient[],
): Promise<VetReportVaccinationRow[]> {
  const linkedPetIds = patients.filter((p) => p.vetClinicRecordId && p.id !== p.vetClinicRecordId).map((p) => p.id);
  const manualPatientIds = patients.filter((p) => p.id === p.vetClinicRecordId).map((p) => p.id);

  const uniqPets = [...new Set(linkedPetIds)];
  const uniqManual = [...new Set(manualPatientIds)];

  const orParts: string[] = [];
  if (uniqPets.length) orParts.push(`pet_id.in.(${uniqPets.join(",")})`);
  if (uniqManual.length) orParts.push(`vet_manual_patient_id.in.(${uniqManual.join(",")})`);
  if (!orParts.length) return [];

  const { data, error } = await supabase
    .from("pet_vaccination_records")
    .select(
      "id, pet_id, vet_manual_patient_id, record_kind, vaccine_name, vaccine_type, application_date, next_due_date, health_observations, reactions_and_warnings",
    )
    .or(orParts.join(","))
    .order("application_date", { ascending: false });
  if (error) throw error;
  const rows = (data ?? []) as Pvr[];
  return rows.map((row) => {
    const { patientLabel, ownerLabel } = labelsForPvr(row, patients);
    return {
      id: row.id,
      patientLabel,
      ownerLabel,
      vaccineName: row.vaccine_name ?? "",
      vaccineType: row.vaccine_type ?? "",
      recordKind: kindOf(row.record_kind),
      applicationDate: row.application_date,
      nextDueDate: row.next_due_date,
      healthObservations: row.health_observations ?? "",
      reactionsAndWarnings: row.reactions_and_warnings ?? "",
      platformPetId: row.pet_id,
      vetManualPatientId: row.vet_manual_patient_id,
    };
  });
}
