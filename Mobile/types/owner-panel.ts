import type { VaccinationCard } from "@/types/vaccination";

export type PetGender = "female" | "male" | "unknown";

export type Caregiver = {
  id: string;
  name: string;
  avatarUrl: string | null;
  rating: number;
  reviewCount: number;
  city: string;
  district: string;
  availability: "musait" | "sinirli" | "musait_degil";
  headline: string;
  bio: string;
  experienceYears: number;
  serviceAreas: string;
  serviceLabels: string[];
  priceFromLabel: string;
  availabilityNote: string;
  premiumSections: Record<string, unknown>;
};

export type VeterinarianReviewSnippet = {
  author: string;
  text: string;
  date: string;
  stars: number;
};

/** Bağlı veteriner veya rehber kartı. */
export type Veterinarian = {
  id: string;
  /** Sistem atamalı klinik kimliği (ör. AB-XXXXXXXX). */
  animaBuddyId?: string;
  name: string;
  clinicName: string;
  specialty?: string;
  city?: string;
  district?: string;
  summary?: string;
  clinicPhone?: string;
  clinicEmail?: string;
  doctorFirstName?: string;
  doctorLastName?: string;
  clinicAddress?: string;
  clinicLogoUrl?: string | null;
  experienceYears?: string;
  ratingAvg?: number;
  reviewCount?: number;
  workingHoursLabel?: string;
  serviceLabels?: string[];
  hasEmergency?: boolean;
  recentReviews?: VeterinarianReviewSnippet[];
};

export type Pet = {
  id: string;
  name: string;
  species: string;
  breed: string;
  photoUrl: string | null;
  ageYears: number;
  birthDate: string;
  weightKg: number;
  gender: PetGender;
  healthNotes: string;
  pastIllnesses: string;
  currentIllnesses: string;
  allergies: string;
  medications: string;
  vetProceduresShared: string;
  vetTreatmentShared: string;
  isCritical: boolean;
  vaccinationCards: VaccinationCard[];
  vaccinationRemindersEnabled: boolean;
  nextVaccineDate: string | null;
  nextVaccineLabel: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PetDraft = Omit<Pet, "id" | "createdAt" | "updatedAt">;

export type OwnerProfile = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  city: string;
  district: string;
  about: string;
  avatarUrl: string | null;
  animaBuddyId: string;
};

export type OwnerPetBrief = {
  id: string;
  name: string;
  species: string;
  breed: string;
  photoUrl: string | null;
};

export type VetVisitSummaryItem = {
  id: string;
  petName: string;
  clinicName: string;
  date: string;
};

export type MessageThread = {
  id: string;
  participantName: string;
  participantRole: "bakici" | "veteriner";
  lastMessagePreview: string;
  lastMessageAt: string;
  unreadCount: number;
};

export type CareRequest = {
  id: string;
  title: string;
  petName: string;
  status: "beklemede" | "devam" | "tamamlandi" | "iptal" | "tamamlanmadi";
  createdAt: string;
  detail: string;
};

export type OwnerSystemNotification = {
  id: string;
  kind: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

export type OwnerDashboardBundle = {
  unreadMessageCount: number;
  messageThreads: MessageThread[];
  lastVetVisits: VetVisitSummaryItem[];
  careRequests: CareRequest[];
  notifications: OwnerSystemNotification[];
  isPremium: boolean;
};
