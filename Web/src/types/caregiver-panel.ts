/** Bakıcı paneli — backend entegrasyonuna uygun tip tanımları */

export type CaregiverGender = "female" | "male" | "other" | "unspecified";

export type CaregiverNotificationPrefs = {
  email: boolean;
  inApp: boolean;
};

export type CaregiverBadgeId =
  | "safe_caregiver"
  | "professional_caregiver"
  | "fast_response"
  | "high_rating"
  | "experienced_caregiver";

export const CAREGIVER_BADGE_LABELS: Record<CaregiverBadgeId, { title: string; description: string }> = {
  safe_caregiver: {
    title: "Güvenli Bakıcı",
    description: "Kimlik, sabıka kaydı ve selfie doğrulaması admin tarafından onaylandı.",
  },
  professional_caregiver: {
    title: "Profesyonel Bakıcı",
    description: "Sertifika belgesi admin tarafından onaylandı.",
  },
  fast_response: {
    title: "Hızlı yanıt",
    description: "Mesajlara ortalama 2 saat içinde dönüş.",
  },
  high_rating: {
    title: "Yüksek puan",
    description: "4,7+ ortalama değerlendirme.",
  },
  experienced_caregiver: {
    title: "Deneyimli bakıcı",
    description: "Birden fazla sorunsuz tamamlanan bakım kaydı.",
  },
};

export type CaregiverServiceKind =
  | "home_care"
  | "home_visit"
  | "daily_care"
  | "overnight"
  | "dog_walking"
  | "medication_tracking"
  | "special_needs"
  | "multi_pet"
  | "emergency_ok";

export const CAREGIVER_SERVICE_LABELS: Record<CaregiverServiceKind, string> = {
  home_care: "Evde bakım",
  home_visit: "Ev ziyareti",
  daily_care: "Günlük bakım",
  overnight: "Gece bakımı",
  dog_walking: "Köpek gezdirme",
  medication_tracking: "İlaç takibi",
  special_needs: "Özel ilgi gerektiren hayvan bakımı",
  multi_pet: "Birden fazla hayvan bakımı",
  emergency_ok: "Acil bakıma uygunluk",
};

/** Kart sırası (sunucu JSON ile aynı). */
export const CAREGIVER_SERVICE_KINDS: readonly CaregiverServiceKind[] = [
  "home_care",
  "home_visit",
  "daily_care",
  "overnight",
  "dog_walking",
  "medication_tracking",
  "special_needs",
  "multi_pet",
  "emergency_ok",
] as const;

export type CaregiverServiceOffering = {
  kind: CaregiverServiceKind;
  enabled: boolean;
  /** Boşsa kartta `CAREGIVER_SERVICE_LABELS[kind]` gösterilir. */
  displayName: string;
  description: string;
  /** TRY — ondalık için virgül veya nokta */
  priceTry: string;
  /** Süre tam sayı saat (1–72); arayüzde yanında “/ saat” gösterilir. */
  durationHours: number | null;
  /** Kapsam ve özel şartlar */
  conditionsText: string;
};

export type DayPart = "morning" | "afternoon" | "evening";

/** Takvim satırındaki zaman dilimi anahtarı (`morning` vb.) */
export type CaregiverDayPart = DayPart;

export type DaySlotStatus = "musait" | "dolu" | "kapali";

export type CaregiverCalendarDay = {
  date: string;
  morning: DaySlotStatus;
  afternoon: DaySlotStatus;
  evening: DaySlotStatus;
};

/** Tarih anahtarı ayrı tutulduğunda sadece slot durumları */
export type CaregiverDaySlotBundle = Pick<CaregiverCalendarDay, "morning" | "afternoon" | "evening">;

export type CaregiverCareRequestItem = {
  id: string;
  ownerName: string;
  petName: string;
  district: string;
  status: "beklemede" | "aktif" | "tamamlandi" | "iptal" | "tamamlanmadi";
  scheduledLabel: string;
  summary: string;
};

export type CaregiverMessageThread = {
  id: string;
  ownerName: string;
  lastPreview: string;
  lastAt: string;
  unread: number;
};

export type CaregiverReview = {
  id: string;
  authorName: string;
  rating: number;
  date: string;
  comment: string;
  caregiverReply: string | null;
  /** `care_service_proposals.service_kind` veya boş */
  serviceKind: string;
  careRequestId: string;
  /** İsteğe bağlı kısa geri bildirim (sahip) */
  feedbackShort: string;
};

export type CaregiverVerificationAdminStatus = "none" | "pending_review" | "approved" | "rejected";

/** Bakıcı doğrulama akışı: 'safe' = kimlik + sabıka + selfie, 'professional' = sertifika. */
export type CaregiverVerificationFlow = "safe" | "professional";

/** Submission içindeki belge tipi. */
export type CaregiverVerificationDocType =
  | "identity"
  | "background_check"
  | "selfie"
  | "certificate";

export type CaregiverVerificationDocumentStatus =
  | "not_submitted"
  | "pending_review"
  | "approved"
  | "rejected";

export type CaregiverVerificationDocument = {
  id: string;
  docType: CaregiverVerificationDocType | string;
  storagePath: string;
  fileName: string;
  contentType: string;
  sizeBytes: number | null;
  createdAt: string;
};

export type CaregiverVerificationSubmission = {
  id: string;
  flow: CaregiverVerificationFlow;
  status: CaregiverVerificationDocumentStatus;
  rejectReason: string | null;
  isActive: boolean;
  submittedAt: string;
  reviewedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  documents: CaregiverVerificationDocument[];
};

export type CaregiverVerificationFlowState = {
  active: CaregiverVerificationSubmission | null;
  history: CaregiverVerificationSubmission[];
};

export type CaregiverVerificationState = {
  role: {
    safeStatus: CaregiverVerificationAdminStatus;
    safeRejectReason: string | null;
    professionalStatus: CaregiverVerificationAdminStatus;
    professionalRejectReason: string | null;
  };
  safe: CaregiverVerificationFlowState;
  professional: CaregiverVerificationFlowState;
};

export const EMPTY_CAREGIVER_VERIFICATION_STATE: CaregiverVerificationState = {
  role: {
    safeStatus: "none",
    safeRejectReason: null,
    professionalStatus: "none",
    professionalRejectReason: null,
  },
  safe: { active: null, history: [] },
  professional: { active: null, history: [] },
};

/** @deprecated Geriye dönük uyum için: yeni `CaregiverVerificationState` kullanın. */
export type CaregiverVerification = {
  adminStatus: CaregiverVerificationAdminStatus;
};

export type CaregiverPremiumSections = {
  about: string;
  experienceStory: string;
  animalTypesExpertise: string;
  extraServices: string;
  houseRules: string;
};

export type CaregiverProfile = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  /** Sistem atamalı; değiştirilemez. */
  animaBuddyId: string;
  hidePhoneOnProfile: boolean;
  bioShort: string;
  age: number;
  city: string;
  district: string;
  serviceAreas: string;
  gender: CaregiverGender;
  experienceYears: number;
  animalExperience: string;
  speciesExpertTags: string;
  /** @deprecated Sertifika artık "Güven" sekmesinde submission içinde yönetilir. */
  certificatePdfFileName: string | null;
  /** @deprecated Eski profile-tabanlı sertifika yolu; yeni akışta kullanılmaz. */
  certificateStoragePath?: string | null;
  profilePhotoPreviewUrl: string | null;
  premium: CaregiverPremiumSections;
};

export type CaregiverPlanPreferences = {
  acceptedPetSizes: string;
  careConditions: string;
  serviceRadiusKm: string;
  baseRatesNote: string;
};
