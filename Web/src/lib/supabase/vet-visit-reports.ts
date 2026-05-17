import type { SupabaseClient } from "@supabase/supabase-js";
import type { VeterinarianPatient, VetReport } from "@/types/veterinarian-panel";

type VisitRow = {
  id: string;
  vet_user_id: string;
  pet_id: string | null;
  vet_manual_patient_id: string | null;
  appointment_id: string | null;
  visit_date: string;
  diagnosis: string;
  procedures: string;
  treatment_plan: string;
  prescription: string;
  vet_note: string;
  print_ready: boolean;
  created_at: string;
};

function patientLabelsForVisitRow(row: VisitRow, patients: VeterinarianPatient[]): {
  petName: string;
  ownerDisplayName: string;
  ownerUserId: string | null;
  petId: string;
  platformPetId: string | null;
  vetManualPatientId: string | null;
} {
  if (row.pet_id) {
    const hit = patients.find((p) => p.id === row.pet_id);
    return {
      petName: hit?.name ?? "—",
      ownerDisplayName: hit?.ownerName ?? "—",
      ownerUserId: hit?.animaBuddyOwnerUserId ?? null,
      petId: row.pet_id,
      platformPetId: row.pet_id,
      vetManualPatientId: null,
    };
  }
  if (row.vet_manual_patient_id) {
    const hit =
      patients.find((p) => p.vetClinicRecordId === row.vet_manual_patient_id) ??
      patients.find((p) => p.id === row.vet_manual_patient_id);
    return {
      petName: hit?.name ?? "—",
      ownerDisplayName: hit?.ownerName ?? "—",
      ownerUserId: hit?.animaBuddyOwnerUserId ?? null,
      petId: row.vet_manual_patient_id,
      platformPetId: null,
      vetManualPatientId: row.vet_manual_patient_id,
    };
  }
  return {
    petName: "—",
    ownerDisplayName: "—",
    ownerUserId: null,
    petId: "",
    platformPetId: null,
    vetManualPatientId: null,
  };
}

function mapRow(row: VisitRow, patients: VeterinarianPatient[]): VetReport {
  const labels = patientLabelsForVisitRow(row, patients);
  return {
    id: row.id,
    petName: labels.petName,
    petId: labels.petId || (row.pet_id ?? row.vet_manual_patient_id ?? ""),
    visitDate: row.visit_date,
    diagnosis: row.diagnosis ?? "",
    procedures: row.procedures ?? "",
    treatmentPlan: row.treatment_plan ?? "",
    prescription: row.prescription ?? "",
    vetNote: row.vet_note ?? "",
    createdAt: row.created_at,
    printReady: Boolean(row.print_ready),
    ownerDisplayName: labels.ownerDisplayName,
    ownerUserId: labels.ownerUserId,
    platformPetId: labels.platformPetId,
    vetManualPatientId: labels.vetManualPatientId,
    appointmentId: row.appointment_id,
  };
}

export function resolveVisitReportInsertTargets(patient: VeterinarianPatient): {
  pet_id: string | null;
  vet_manual_patient_id: string | null;
} {
  const vmp = patient.vetClinicRecordId ?? null;
  if (vmp && patient.id !== vmp) {
    return { pet_id: patient.id, vet_manual_patient_id: null };
  }
  return { pet_id: null, vet_manual_patient_id: vmp ?? patient.id };
}

export async function fetchVetVisitReports(
  supabase: SupabaseClient,
  patients: VeterinarianPatient[],
): Promise<VetReport[]> {
  const { data, error } = await supabase
    .from("vet_visit_reports")
    .select(
      "id, vet_user_id, pet_id, vet_manual_patient_id, appointment_id, visit_date, diagnosis, procedures, treatment_plan, prescription, vet_note, print_ready, created_at",
    )
    .order("visit_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  const rows = (data ?? []) as VisitRow[];
  return rows.map((r) => mapRow(r, patients));
}

export type VetVisitReportDraft = {
  patient: VeterinarianPatient;
  visitDate: string;
  diagnosis: string;
  procedures: string;
  treatmentPlan: string;
  prescription: string;
  vetNote: string;
};

export type InsertVetVisitReportResult = { error: string | null; id?: string };

export async function insertVetVisitReport(
  supabase: SupabaseClient,
  draft: VetVisitReportDraft,
): Promise<InsertVetVisitReportResult> {
  const { data: auth, error: authErr } = await supabase.auth.getUser();
  if (authErr || !auth.user?.id) return { error: "Oturum bulunamadı." };
  const uid = auth.user.id;
  const { pet_id, vet_manual_patient_id } = resolveVisitReportInsertTargets(draft.patient);
  const { data, error } = await supabase
    .from("vet_visit_reports")
    .insert({
      vet_user_id: uid,
      pet_id,
      vet_manual_patient_id,
      appointment_id: null,
      visit_date: draft.visitDate,
      diagnosis: draft.diagnosis,
      procedures: draft.procedures,
      treatment_plan: draft.treatmentPlan,
      prescription: draft.prescription,
      vet_note: draft.vetNote,
      print_ready: true,
    })
    .select("id")
    .single();
  if (error) return { error: error.message || "Rapor kaydedilemedi." };
  return { error: null, id: data?.id as string | undefined };
}

export type VetVisitReportUpdateFields = {
  id: string;
  visitDate: string;
  diagnosis: string;
  procedures: string;
  treatmentPlan: string;
  prescription: string;
  vetNote: string;
};

export async function updateVetVisitReport(
  supabase: SupabaseClient,
  patch: VetVisitReportUpdateFields,
): Promise<{ error: string | null }> {
  const { data: auth, error: authErr } = await supabase.auth.getUser();
  if (authErr || !auth.user?.id) return { error: "Oturum bulunamadı." };
  const uid = auth.user.id;
  const { error } = await supabase
    .from("vet_visit_reports")
    .update({
      visit_date: patch.visitDate,
      diagnosis: patch.diagnosis,
      procedures: patch.procedures,
      treatment_plan: patch.treatmentPlan,
      prescription: patch.prescription,
      vet_note: patch.vetNote,
    })
    .eq("id", patch.id)
    .eq("vet_user_id", uid);
  if (error) return { error: error.message || "Rapor güncellenemedi." };
  return { error: null };
}
