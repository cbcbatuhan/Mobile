import type { VeterinarianPatient, VetReport } from "@/types/veterinarian-panel";

export function getPatientForReport(
  report: VetReport,
  patients: VeterinarianPatient[],
): VeterinarianPatient | undefined {
  if (report.platformPetId) {
    const hit = patients.find((p) => p.id === report.platformPetId);
    if (hit) return hit;
  }
  if (report.vetManualPatientId) {
    const hit =
      patients.find((p) => p.vetClinicRecordId === report.vetManualPatientId) ??
      patients.find((p) => p.id === report.vetManualPatientId);
    if (hit) return hit;
  }
  return patients.find((p) => p.id === report.petId);
}

export function singleReportSummaryLines(report: VetReport): string[] {
  return [
    `Hasta: ${report.petName}`,
    `Sahip: ${report.ownerDisplayName ?? "—"}`,
    `Muayene tarihi: ${report.visitDate?.slice(0, 10) ?? "—"}`,
  ];
}
