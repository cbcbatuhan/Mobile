/**
 * Rehber detay tipleri (bakıcı / veteriner kartları).
 */

export type CaregiverCertificate = {
  title: string;
  description?: string;
  /** Yüklenmiş belge (ör. PDF) dosya adı; yoksa yalnızca metin bilgisi */
  documentFileName?: string;
};

export type CaregiverDirectoryDetail = {
  id: string;
  name: string;
  city: string;
  district: string;
  availabilityLabel: string;
  rating: number;
  reviewCount: number;
  headline: string;
  bio: string;
  serviceAreas: string[];
  badges: { id: string; label: string; description: string }[];
  /** Boş dizi: sertifika yok; alan yok: mock’ta sertifika bölümü yine gösterilir, “bilgi yok” metni */
  certificates?: CaregiverCertificate[];
  reviews: { author: string; text: string; date: string; stars: number }[];
  workSchedule: string;
};

export type VeterinarianDirectoryDetail = {
  id: string;
  name: string;
  clinicName: string;
  specialty: string;
  city: string;
  district: string;
  summary: string;
  rating: number;
  reviewCount: number;
  services: string[];
  reviews: { author: string; text: string; date: string; stars: number }[];
  workingHours: string;
  hasEmergency: boolean;
  /** Hayvan sahibi listesinde sade; burada açıkça gösterim */
  trustNote: string;
  clinicAddress?: string;
  experienceYears?: string;
  clinicLogoUrl?: string | null;
};
