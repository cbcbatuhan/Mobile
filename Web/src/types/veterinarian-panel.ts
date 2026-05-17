/**
 * Veteriner paneli domain tipleri — AnimaBuddy çekirdek akışları ve ileride Supabase şemasına
 * eşleşebilecek şekilde ID referanslı, düz DTO’lar.
 */

import type { Pet, PetGender } from "@/types/owner-panel";
import type { VeterinarianWorkingHours } from "@/types/onboarding";
import type { VaccinationCard, VaccinationRecordKind } from "@/types/vaccination";

export type VeterinarianAccessState = "pending" | "approved" | "rejected";

export type VetServiceType = "vaccination" | "surgery" | "general" | "emergency" | "homeVisit";

export const VET_SERVICE_LABELS: Record<VetServiceType, string> = {
  vaccination: "Aşı / koruyucu hekimlik",
  surgery: "Cerrahi",
  general: "Genel kontrol",
  emergency: "Acil müdahale",
  homeVisit: "Ev hizmeti",
};

export type VeterinarianServiceOffer = {
  [K in VetServiceType]: boolean;
};

export type AdminDocumentPipelineStatus = "not_submitted" | "pending_review" | "approved" | "rejected";

export type VeterinarianAdminDocumentStatus = {
  diploma: AdminDocumentPipelineStatus;
  clinicLicense: AdminDocumentPipelineStatus;
  identityVerification: AdminDocumentPipelineStatus;
};

/** Ortak hesap / `profiles` — hayvan sahibi ile çakışmayı önlemek için veteriner panelinde kişisel sekme. */
export type VeterinarianPersonalProfile = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  city: string;
  district: string;
  profilePhotoUrl: string | null;
  /** Sistem atamalı; değiştirilemez. */
  animaBuddyId: string;
};

/** `role_profiles_veterinarian` + doğrulama durumları — klinikte gösterilecek alanlar. */
export type VeterinarianClinicBrandingProfile = {
  doctorFirstName: string;
  doctorLastName: string;
  universityName: string;
  universityDepartment: string;
  graduationYear: string;
  licenseNumber: string;
  experienceYears: string;
  workplaceName: string;
  specialty: string;
  clinicAddress: string;
  clinicPhone: string;
  clinicEmail: string;
  clinicLogoUrl: string | null;
  hasEmergencyService: boolean;
  aboutMe: string;
  workingHours: VeterinarianWorkingHours;
  workingHoursSummary: string;
  adminDocumentStatus: VeterinarianAdminDocumentStatus;
  serviceOffer: VeterinarianServiceOffer;
};

/**
 * Veteriner arayüzünde tek DTO: klinik profil öncelikli, eksik alanlarda kişisel hesaba düşer.
 * (Randevu / aşı / bağlantı kartları bu tipi kullanır.)
 */
export type VeterinarianClinicProfile = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  profilePhotoUrl: string | null;
  universityName: string;
  universityDepartment: string;
  graduationYear: string;
  licenseNumber: string;
  workplaceName: string;
  specialty: string;
  experienceYears: string;
  city: string;
  district: string;
  clinicAddress: string;
  hasEmergencyService: boolean;
  /** Sistem atamalı; değiştirilemez. */
  animaBuddyId: string;
  /** Kısa tanıtım; hassas belge yok. */
  aboutMe: string;
  /** Seçilebilir hafta içi / hafta sonu; özet aşağıdaki `workingHoursSummary` ile hizalanır. */
  workingHours: VeterinarianWorkingHours;
  /** Aynı verinin panelde kısa metin özeti; dosya/önizleme yok. */
  workingHoursSummary: string;
  /**
   * Yalnızca yönetici onay hattı; belge adı/URL/önizleme panelde tutulmaz.
   * Onboarding yüklenen belgeler bu statülere eşlenir.
   */
  adminDocumentStatus: VeterinarianAdminDocumentStatus;
  serviceOffer: VeterinarianServiceOffer;
};

/**
 * Hasta: owner-panel `Pet` ile aynı sağlık + aşı alanları, üstüne klinik kayıt.
 * (Supabase: pets tablosu + join owner_users / clinic_patients)
 */
export type VeterinarianPatient = Pet & {
  /** `vet_manual_patients.id` — silme ve klinik satırı; platform pet varsa `id` genelde `pets.id` ile farklıdır. */
  vetClinicRecordId?: string;
  ownerName: string;
  ownerPhone: string;
  ownerEmail: string;
  /** Platform kullanıcı ID — null ise “AnimaBuddy dışı / manuel” */
  animaBuddyOwnerUserId: string | null;
  /** `vet_manual_patients.vet_private_notes` — sahip tarafında gösterilmez. */
  vetPrivateNotes: string;
};

/** Veteriner hasta kaydı güncelleme (Supabase `persistVetPatient`). */
export type VetPatientPersistInput = {
  name?: string;
  species?: string;
  breed?: string;
  birthDate?: string;
  weightKg?: number;
  gender?: PetGender;
  healthNotes?: string;
  allergies?: string;
  medications?: string;
  pastIllnesses?: string;
  currentIllnesses?: string;
  vetProceduresShared?: string;
  vetTreatmentShared?: string;
  vetPrivateNotes?: string;
  isCritical?: boolean;
};

export type VetPatientDraft = {
  name: string;
  species: string;
  breed: string;
  ageYears: string;
  birthDate: string;
  weightKg: string;
  gender: PetGender;
  ownerName: string;
  ownerPhone: string;
  ownerEmail: string;
  /** Klinik manuel kayıtta kullanılmaz; platform sahip eşlemesi ayrı akıştır. */
  animaBuddyOwnerUserId?: string;
  healthNotes: string;
  pastIllnesses: string;
  currentIllnesses: string;
  allergies: string;
  medications: string;
  vetProceduresShared: string;
  vetTreatmentShared: string;
};

export type VetAppointmentRequestStatus = "pending" | "confirmed" | "rejected" | "cancelled";

export type VetAppointment = {
  id: string;
  date: string; // YYYY-MM-DD
  timeLabel: string;
  endTimeLabel: string;
  /** Doluluk simülasyonu: 0–1 */
  slotLoad: number;
  petName: string;
  ownerName: string;
  ownerPhone: string;
  reason: string;
  isEmergency: boolean;
  requestStatus: VetAppointmentRequestStatus;
  notes: string;
};

export type VetAvailabilityBlock = {
  id: string;
  weekday: "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
  start: string; // "09:00"
  end: string; // "17:00"
  /** Manuel: bu gün/şablon aralığı müsait değil (dolu veya kapalı) */
  isUnavailable?: boolean;
};

export type VetMessageThread = {
  id: string;
  ownerName: string;
  petName: string;
  lastPreview: string;
  lastAt: string;
  unread: number;
  /** reçete / belge hattı mock */
  hasAttachmentHint: boolean;
  tags: ("direct" | "post_visit" | "document")[];
};

export type VetMessage = {
  id: string;
  threadId: string;
  from: "veterinarian" | "owner";
  body: string;
  sentAt: string;
  attachmentLabel: string | null;
};

export type VetReport = {
  id: string;
  petName: string;
  /** Liste/filtre anahtarı: platform `pets.id` veya manuel `vet_manual_patients.id`. */
  petId: string;
  visitDate: string;
  diagnosis: string;
  procedures: string;
  treatmentPlan: string;
  prescription: string;
  vetNote: string;
  createdAt: string;
  printReady: boolean;
  ownerDisplayName?: string;
  ownerUserId?: string | null;
  platformPetId?: string | null;
  vetManualPatientId?: string | null;
  appointmentId?: string | null;
};

/** Rapor ekranı — aşı satırları (pet_vaccination_records). */
export type VetReportVaccinationRow = {
  id: string;
  patientLabel: string;
  ownerLabel: string;
  vaccineName: string;
  vaccineType: string;
  recordKind: VaccinationRecordKind;
  applicationDate: string;
  nextDueDate: string | null;
  healthObservations: string;
  reactionsAndWarnings: string;
  platformPetId: string | null;
  vetManualPatientId: string | null;
};

export type VetReview = {
  id: string;
  ownerName: string;
  petName: string;
  rating: number;
  comment: string;
  date: string;
  vetReply: string | null;
};

export type VetNotification = {
  id: string;
  kind: "system" | "vaccine" | "urgent" | "owner";
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
};

export type VetStatsSummary = {
  /** Bugünkü onaylı/bekleyen randevu sayısı (İstanbul takvim günü). */
  todayPatientCount: number;
  /** Bu takvim haftasında (İstanbul, Pazartesi–Pazar) son tarihi gelen aşı kayıtları (vet hasta kümesi). */
  weekVaccinationCount: number;
  /** Hasta tür dağılımı (en sık türler). */
  topConditions: { label: string; count: number }[];
  /** Klinik hasta (vet_manual_patients) toplamı. */
  totalPatients: number;
  /** Platform hayvanı bağlı hasta sayısı. */
  linkedPatientCount: number;
  /** Kritik işaretli hasta sayısı. */
  criticalPatientCount: number;
};
