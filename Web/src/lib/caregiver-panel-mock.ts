import type {
  CaregiverDaySlotBundle,
  CaregiverCareRequestItem,
  CaregiverMessageThread,
  CaregiverPlanPreferences,
  CaregiverPremiumSections,
  CaregiverProfile,
  CaregiverReview,
  CaregiverServiceOffering,
  CaregiverVerification,
} from "@/types/caregiver-panel";
import { MOCK_CAREGIVER_ANIMABUDDY_ID } from "@/lib/animabuddy-id";
import { toIsoDateLocal } from "@/lib/format-tr";
import { CAREGIVER_SERVICE_KINDS } from "@/types/caregiver-panel";

/**
 * Tarih için (hafta içi/sonu) mantıklı demo varsayılan musait/dolu/kapalı değerleri
 * (kayıt yoksa görünüm / yeni gün tıklanınca kullanılır).
 */
export function defaultSlotsForIsoDate(
  iso: string,
  indexInWeek: number,
): CaregiverDaySlotBundle {
  const d = new Date(iso + "T12:00:00");
  const weekend = d.getDay() === 0 || d.getDay() === 6;
  return {
    morning: "musait",
    afternoon: indexInWeek % 5 === 2 ? "dolu" : "musait",
    evening: weekend ? "kapali" : "musait",
  };
}

/** Bugünden başlayan ardışık 7 gün için demo müsaitlik (kayan hafta). */
export function buildInitialRollingWeekAvailability(
  from: Date = new Date(),
): Record<string, CaregiverDaySlotBundle> {
  const out: Record<string, CaregiverDaySlotBundle> = {};
  for (let i = 0; i < 7; i += 1) {
    const x = new Date(from);
    x.setDate(from.getDate() + i);
    const date = toIsoDateLocal(x);
    out[date] = defaultSlotsForIsoDate(date, i);
  }
  return out;
}

function allServices(): CaregiverServiceOffering[] {
  return CAREGIVER_SERVICE_KINDS.map((kind, idx) => ({
    kind,
    enabled: idx < 6,
    displayName: "",
    description: "",
    priceTry: idx < 6 ? (kind === "dog_walking" ? "350" : "900") : "",
    durationHours: idx < 6 ? (kind === "dog_walking" ? 1 : 2) : null,
    conditionsText: idx < 6 ? "Ön görüşme; evde başka evcil yoksa tercih edilir." : "",
  }));
}

const premium: CaregiverPremiumSections = {
  about:
    "Sakin ve sabırlı bir yaklaşımım var; özellikle çekingen kediler ve enerjik köpeklerle çalışmayı seviyorum.",
  experienceStory:
    "5 yıldır profesyonel bakıcıyım; önce gönüllü barınak desteği, sonra düzenli müşteri portföyü.",
  animalTypesExpertise: "Kedi, küçük-orta ırk köpek, yaşlı hayvan refakatı.",
  extraServices: "Fotoğraf güncellemesi, basit eğitim tekrarı, veteriner randevusuna refakat (ayrı ücret).",
  houseRules: "Sigara içilmez ortam; tasma ve ağızlık kurallarına uyulması gerekir.",
};

export const MOCK_CAREGIVER_PROFILE: CaregiverProfile = {
  firstName: "Zeynep",
  lastName: "Kaya",
  email: "zeynep.kaya@ornek.com",
  phone: "+90 532 111 22 33",
  animaBuddyId: MOCK_CAREGIVER_ANIMABUDDY_ID,
  hidePhoneOnProfile: false,
  bioShort: "Kedi ve küçük ırk köpeklerde güven odaklı bakım.",
  age: 32,
  city: "İstanbul",
  district: "Ataşehir",
  serviceAreas: "Ataşehir, Kadıköy, Üsküdar (metro hattına yakın)",
  gender: "female",
  experienceYears: 5,
  animalExperience: "İlaç uygulama, post-op kontrol, yalnızlık anksiyetesi yönetimi.",
  speciesExpertTags: "Kedi, köpek (S/M), tavşan (temel)",
  certificatePdfFileName: "pet-first-aid.pdf",
  certificateStoragePath: null,
  profilePhotoPreviewUrl: null,
  premium,
};

export const MOCK_CAREGIVER_PLAN: CaregiverPlanPreferences = {
  acceptedPetSizes: "Küçük ve orta ırk; dev ırk köpek için ön değerlendirme.",
  careConditions: "Aşı kaydı istenir; agresif vaka kabul edilmez.",
  serviceRadiusKm: "8",
  baseRatesNote: "Hafta sonu %15 ek ücret; resmi tatiller özel fiyat.",
};

export const MOCK_CAREGIVER_VERIFICATION: CaregiverVerification = {
  adminStatus: "none",
};

export const MOCK_CAREGIVER_REQUESTS: CaregiverCareRequestItem[] = [
  {
    id: "cgr-1",
    ownerName: "Ayşe Y.",
    petName: "Luna",
    district: "Kadıköy",
    status: "aktif",
    scheduledLabel: "Bu hafta içi — gündüz",
    summary: "Evde kontrol, mama ve kum bakımı.",
  },
  {
    id: "cgr-2",
    ownerName: "Mehmet T.",
    petName: "Milo",
    district: "Üsküdar",
    status: "beklemede",
    scheduledLabel: "Cumartesi sabah",
    summary: "45 dk yürüyüş + su takibi.",
  },
  {
    id: "cgr-3",
    ownerName: "Deniz A.",
    petName: "Pamuk",
    district: "Ataşehir",
    status: "tamamlandi",
    scheduledLabel: "Geçen hafta",
    summary: "Gece bakımı — sorunsuz tamamlandı.",
  },
  {
    id: "cgr-4",
    ownerName: "Can S.",
    petName: "Kaju",
    district: "Kadıköy",
    status: "tamamlandi",
    scheduledLabel: "Mart ortası",
    summary: "Günlük ziyaret serisi tamamlandı.",
  },
];

export const MOCK_CAREGIVER_MESSAGES: CaregiverMessageThread[] = [
  {
    id: "cgm-1",
    ownerName: "Ayşe Y.",
    lastPreview: "Yarın 10:00 uygun musunuz?",
    lastAt: "2026-04-18T08:00:00.000Z",
    unread: 2,
  },
  {
    id: "cgm-2",
    ownerName: "Mehmet T.",
    lastPreview: "Teşekkürler, Milo çok mutlu döndü.",
    lastAt: "2026-04-16T19:12:00.000Z",
    unread: 0,
  },
];

export const MOCK_CAREGIVER_REVIEWS: CaregiverReview[] = [
  {
    id: "rev-1",
    authorName: "Ayşe Y.",
    rating: 5,
    date: "2026-04-10",
    comment: "Zamanında geldi, Luna ile çok nazikti. Fotoğraf güncellemesi bonus oldu.",
    caregiverReply: "Teşekkür ederim, Luna ile tekrar görüşmek dileğiyle.",
    serviceKind: "dog_walking",
    careRequestId: "",
    feedbackShort: "",
  },
  {
    id: "rev-2",
    authorName: "Mehmet T.",
    rating: 4,
    date: "2026-03-28",
    comment: "Yürüyüş düzenli ve raporladı; tek eksiğim biraz daha uzun süre olabilirdi.",
    caregiverReply: null,
    serviceKind: "home_visit",
    careRequestId: "",
    feedbackShort: "Zamanlama",
  },
];

export const MOCK_CAREGIVER_SERVICES: CaregiverServiceOffering[] = allServices();

export const MOCK_CAREGIVER_NOTIFICATION_PREFS = {
  email: true,
  inApp: true,
};
