export type UserRole = "veteriner" | "bakici" | "hayvan_sahibi";

export const ROLE_ORDER: UserRole[] = ["veteriner", "bakici", "hayvan_sahibi"];

export const ROLE_LABELS: Record<UserRole, { title: string; description: string }> = {
  veteriner: {
    title: "Veteriner",
    description: "Klinik ve mesleki bilgilerinizi paylaşarak güvenilir iletişim kurun.",
  },
  bakici: {
    title: "Bakıcı",
    description: "Bakım hizmetlerinizi düzenli ve anlaşılır şekilde sunun.",
  },
  hayvan_sahibi: {
    title: "Hayvan Sahibi",
    description: "Dostunuzun bakım yolculuğunu tek yerden takip edin.",
  },
};

export type ProfessionalVerificationStatus = "pending_admin_review";

export type VeterinarianIdentity = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  profilePhotoFile: File | null;
  profilePhotoPreviewUrl: string | null;
};

/** Hizmet bayrakları — klinik profilinde (Supabase: service_offers) */
export type OnboardingVetServiceOffer = {
  vaccination: boolean;
  surgery: boolean;
  general: boolean;
  emergency: boolean;
  homeVisit: boolean;
};

export type VeterinarianProfessional = {
  diplomaPdf: File | null;
  clinicCertificatePdf: File | null;
  identityDocumentPdf: File | null;
  /** Arayüzde gösterilmez; hassas yüklemeler için taslak durumu */
  diplomaReady: boolean;
  clinicCertificateReady: boolean;
  identityDocumentReady: boolean;
  universityName: string;
  graduationYear: string;
  licenseNumber: string;
  workplaceName: string;
  specialty: string;
  experienceYears: string;
};

/** Hafta içi / hafta sonu ayrı; hafta sonu kapalı işaretlenebilir */
export type VeterinarianWorkingHours = {
  weekday: { start: string; end: string };
  weekend: { closed: boolean; start: string; end: string };
};

export type VeterinarianLocation = {
  city: string;
  district: string;
  clinicAddress: string;
  workingHours: VeterinarianWorkingHours;
  hasEmergencyService: boolean | null;
  serviceOffer: OnboardingVetServiceOffer;
};

export type VeterinarianOnboardingPayload = {
  identity: VeterinarianIdentity;
  professionalVerification: {
    status: ProfessionalVerificationStatus;
    data: VeterinarianProfessional;
  };
  location: VeterinarianLocation;
};
