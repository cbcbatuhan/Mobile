import type { VaccinationCard } from "@/types/vaccination";

export type PetGender = "female" | "male" | "unknown";

export type OwnerProfile = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  city: string;
  district: string;
  about: string;
  avatarUrl: string | null;
  /** Sistem atamalı (ör. AB- + 8 büyük harf/rakam); değiştirilemez. */
  animaBuddyId: string;
};

export type Pet = {
  id: string;
  name: string;
  species: string;
  breed: string;
  /** Hayvan fotoğrafı (çoğunlukla blob: önizleme URL’si; üretimde CDN yolu) */
  photoUrl: string | null;
  ageYears: number;
  birthDate: string;
  weightKg: number;
  gender: PetGender;
  healthNotes: string;
  /** Geçmiş önemli hastalıklar / operasyonlar */
  pastIllnesses: string;
  /** Takip edilen güncel hastalıklar veya tanılar */
  currentIllnesses: string;
  allergies: string;
  medications: string;
  /** Bağlı veterinerin sahiple paylaştığı işlem özeti */
  vetProceduresShared: string;
  /** Bağlı veterinerin sahiple paylaştığı tedavi / öneri özeti */
  vetTreatmentShared: string;
  /** Bağlı veteriner tarafından işaretlenen kritik takip (pets.is_critical). */
  isCritical: boolean;
  /** Aşı kartları — takvim ve özet bu kayıtlardan türetilir. */
  vaccinationCards: VaccinationCard[];
  /** Bu hayvana ait aşı hatırlatmaları (mock bildirim) için ana anahtar. */
  vaccinationRemindersEnabled: boolean;
  /** Özet kartlar / dashboard için türetilmiş alan (store tarafından güncellenir). */
  nextVaccineDate: string | null;
  nextVaccineLabel: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PetDraft = Omit<Pet, "id" | "createdAt" | "updatedAt">;

export type VetVisitSummaryItem = {
  id: string;
  petName: string;
  clinicName: string;
  date: string;
};

export type Caregiver = {
  id: string;
  name: string;
  /** Profil görseli (Supabase storage veya URL). */
  avatarUrl: string | null;
  rating: number;
  reviewCount: number;
  city: string;
  district: string;
  availability: "musait" | "sinirli" | "musait_degil";
  /** Kısa tanıtım / bioShort özeti */
  headline: string;
  /** Uzun açıklama (liste için kısaltılabilir) */
  bio: string;
  experienceYears: number;
  /** Hizmet bölgeleri metni */
  serviceAreas: string;
  /** Açık hizmet türü etiketleri */
  serviceLabels: string[];
  /** Açık hizmetlerden örnek ücret özeti */
  priceFromLabel: string;
  /** Müsaitlik açıklaması (premium_sections) */
  availabilityNote: string;
  /** Hizmet kartları için ham JSON (istemci ayrıştırır) */
  premiumSections: Record<string, unknown>;
};

export type Veterinarian = {
  id: string;
  /** Görünen hekim adı (çoğunlukla klinik profilindeki ad–soyad birleşimi). */
  name: string;
  clinicName: string;
  specialty: string;
  city: string;
  district: string;
  /** Kart üzerinde gösterilecek kısa tanıtım */
  summary?: string;
  /** Onaylı klinik profilinden; bağlantı / rehber RPC’leri doldurur. */
  clinicPhone?: string;
  clinicEmail?: string;
  /** Klinik profil JSON (ayrı gösterim için). */
  doctorFirstName?: string;
  doctorLastName?: string;
  /** Klinik adresi (klinik profili). */
  clinicAddress?: string;
  /** Klinik logosu veya klinik görseli URL (boşsa yer tutucu). */
  clinicLogoUrl?: string | null;
  /** Klinik profilindeki deneyim (yıl metni). */
  experienceYears?: string;
  /** Yayınlanmış değerlendirmelerin ortalaması (0–5). */
  ratingAvg?: number;
  reviewCount?: number;
  /** `formatVetPanelWorkingHours` ile üretilmiş özet metin. */
  workingHoursLabel?: string;
  /** İşaretli hizmet türlerinin Türkçe etiketleri. */
  serviceLabels?: string[];
  /** Klinik profilinde acil hizmet seçili mi. */
  hasEmergency?: boolean;
  /** Son gelen yayınlanmış yorumlar (en fazla 3; `_vet_directory_row.recentReviews`). */
  recentReviews?: VeterinarianReviewSnippet[];
};

export type VeterinarianReviewSnippet = {
  author: string;
  text: string;
  /** ISO benzeri metin (RPC `submitted_at::text`). */
  date: string;
  stars: number;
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

/** `notifications` tablosundan — özet / bildirim kartı. */
export type OwnerSystemNotification = {
  id: string;
  kind: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

export type NotificationPrefs = {
  /** Randevu, mesaj, aşı vb. e-posta bildirimleri */
  email: boolean;
  /** Uygulama içi bildirimler */
  inApp: boolean;
  /** E-posta ile ipuçları ve duyurular (isteğe bağlı) */
  marketing: boolean;
};

export type PrivacyPrefs = {
  profileVisibleToPros: boolean;
  showPhoneToFavorites: boolean;
};

export type SecurityPrefs = {
  twoFactorEnabled: boolean;
};
