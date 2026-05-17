export type VaccinationPanelRole = "owner" | "veterinarian";

export type VaccinationStatus = "yapildi" | "yaklasiyor" | "gecikti" | "onay_bekleniyor" | "bugun";

export type VaccinationRecordKind = "completed" | "scheduled";

export type VaccineReminderUnit = "days" | "hours";

export type VaccinationReminderPrefs = {
  enabled: boolean;
  value: number;
  unit: VaccineReminderUnit;
};

export type VaccinationVeterinarianInfo = {
  name: string;
  clinicName: string;
  clinicPhone: string;
  clinicEmail: string;
  vetNote: string;
};

export type VaccinationCard = {
  id: string;
  recordKind?: VaccinationRecordKind;
  seriesId?: string | null;
  vaccineName: string;
  vaccineType: string;
  applicationDate: string;
  applicationCompletedByUser: boolean | null;
  applicationCompletedAt: string | null;
  nextDueDate: string | null;
  nextDueCompletedByUser: boolean | null;
  nextDueCompletedAt: string | null;
  nextDueManual: boolean;
  intervalMonths: number | null;
  doseInfo: string;
  veterinarian: VaccinationVeterinarianInfo;
  linkedVetUserId?: string | null;
  createdByRole: VaccinationPanelRole;
  healthObservations: string;
  reactionsAndWarnings: string;
  reminder: VaccinationReminderPrefs;
  createdAt: string;
  updatedAt: string;
  lastUpdatedByRole: VaccinationPanelRole;
};
