export type VetAnalyticsDiseaseRow = { label: string; count: number };

export type VetAnalyticsAppointmentStatus = {
  total: number;
  pending: number;
  confirmed: number;
  cancelled: number;
  rejected: number;
  missedStaleConfirmed: number;
};

export type VetAnalyticsBusySlot = {
  dow: number;
  hourStart: number;
  count: number;
};

export type VetAnalyticsRepeatPatient = {
  totalPets: number;
  repeatPets: number;
  ratePercent: number;
};

export type VetAnalyticsVaccinationCompletion = {
  openScheduled: number;
  completed: number;
  ratePercent: number;
};

export type VetAnalyticsCriticalPatientItem = {
  clinicRecordId: string;
  /** Klinik / platform hayvan adı. */
  petName: string;
  /** Manuel sahip adı veya bağlı platform sahibi. */
  ownerName: string;
  species: string;
  lastActionAt: string | null;
  lastActionKind: string;
};

export type VetAnalyticsCriticalPatients = {
  count: number;
  items: VetAnalyticsCriticalPatientItem[];
};

export type VetAnalyticsRatingTrendPoint = {
  periodStart: string;
  avgRating: number;
  count: number;
};

export type VetAnalyticsNewConnections = {
  thisWeek: number;
  thisMonth: number;
  weeklySeries: { weekStart: string; count: number }[];
};

export type VetAnalyticsCongestionWarning = {
  message: string;
  slotDate: string;
  hourLabel: string;
  count: number;
};

export type VetAnalyticsDataWarning = {
  kind: string;
  detail: string;
  patientLabel: string;
};

export type VeterinarianAnalyticsBundle = {
  diseases7: VetAnalyticsDiseaseRow[];
  diseases30: VetAnalyticsDiseaseRow[];
  appointmentStatus: VetAnalyticsAppointmentStatus;
  busyDayHour: VetAnalyticsBusySlot[];
  repeatPatient: VetAnalyticsRepeatPatient;
  vaccinationCompletion: VetAnalyticsVaccinationCompletion;
  criticalPatients: VetAnalyticsCriticalPatients;
  ratingTrend: VetAnalyticsRatingTrendPoint[];
  newConnections: VetAnalyticsNewConnections;
  activePatients30d: number;
  congestionWarnings: VetAnalyticsCongestionWarning[];
  dataWarnings: VetAnalyticsDataWarning[];
};
