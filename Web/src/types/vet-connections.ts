import type { PetGender } from "@/types/owner-panel";

/** Gelen bağlantı isteğinde veterinere gösterilen sahip özeti (profiles + role_profiles_owner). */
export type OwnerConnectionRequestOwnerProfile = {
  displayName: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  city: string;
  district: string;
  about: string;
  avatarUrl: string | null;
};

/** Veteriner gelen kutusu: bekleyen istek + sahip görünür profil kartı verisi. */
export type OwnerToVetConnectionRequest = {
  id: string;
  ownerUserId: string;
  ownerAnimaBuddyId: string;
  createdAt: string;
  message: string | null;
  ownerProfile: OwnerConnectionRequestOwnerProfile;
};

export type LinkedOwnerPetSnapshot = {
  id: string;
  name: string;
  species: string;
  breed: string;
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
  /** Veterinerin işaretlediği kritik takip (pets.is_critical). */
  isCritical: boolean;
  /** Aşı geçmişi: satır satır özet; dosya/önizleme yok */
  vaccinationHistoryLines: string[];
};

export type LinkedOwnerSnapshot = {
  ownerUserId: string;
  ownerName: string;
  ownerAnimaBuddyId: string;
  /** Bağlı hayvan isimleri (kart / liste özeti) */
  petNames: string[];
  email: string;
  phone: string;
  city: string;
  district: string;
  about: string;
  /** Bağlı hayvanların anlık klinik kopyaları; detay modallar için. */
  pets: LinkedOwnerPetSnapshot[];
};

/** Bağlantılar listesi (özet kart); tam profil modalda ayrı yüklenir. */
export type LinkedOwnerListCard = {
  ownerUserId: string;
  ownerAnimaBuddyId: string;
  displayLabel: string;
  petNames: string[];
};

/** Veteriner → sahip: AnimaBuddy ID üzerinden gönderilen bağlantı teklifi (sahip onayı bekler) */
export type VetToOwnerConnectionInvite = {
  id: string;
  vetUserId: string;
  clinicName: string;
  vetName: string;
  createdAt: string;
};

export type OutgoingVetProposedLink = {
  id: string;
  targetOwnerAnimaBuddyId: string;
  status: "pending" | "accepted" | "declined" | "cancelled";
  createdAt: string;
};
