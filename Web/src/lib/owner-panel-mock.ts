import { MOCK_OWNER_ANIMABUDDY_ID } from "@/lib/animabuddy-id";
import type {
  Caregiver,
  CareRequest,
  MessageThread,
  OwnerProfile,
  Pet,
  Veterinarian,
  VetVisitSummaryItem,
  NotificationPrefs,
  PrivacyPrefs,
  SecurityPrefs,
} from "@/types/owner-panel";
import type { VaccinationCard } from "@/types/vaccination";

export const MOCK_PROFILE: OwnerProfile = {
  firstName: "Ayşe",
  lastName: "Yılmaz",
  email: "ayse.yilmaz@ornek.com",
  phone: "+90 532 000 00 00",
  city: "İstanbul",
  district: "Kadıköy",
  about: "İki kedim var; düzenli kontroller ve güvenilir bakıcılar benim için önemli.",
  avatarUrl: null,
  animaBuddyId: MOCK_OWNER_ANIMABUDDY_ID,
};

const MOCK_VET_BLOCK_LUNA: VaccinationCard["veterinarian"] = {
  name: "Dr. Can Yurt",
  clinicName: "Neşeli Patiler Veteriner Kliniği",
  clinicPhone: "+90 216 000 11 22",
  clinicEmail: "merhaba@neselipatiler.ornek",
  vetNote: "Son kontrolde genel durumu çok iyi; bir sonraki karma aşıda FeLV durumunu tekrar değerlendirelim.",
};

const LUNA_VACCINATION_CARDS: VaccinationCard[] = [
  {
    id: "vc-luna-1",
    vaccineName: "Karma aşı (FVRCP) yenileme",
    vaccineType: "Karma (FVRCP — kedi)",
    applicationDate: "2024-03-15",
    nextDueDate: "2026-05-10",
    nextDueCompletedByUser: null,
    nextDueCompletedAt: null,
    nextDueManual: true,
    intervalMonths: 12,
    doseInfo: "Yetişkin — tam doz, sağ omuz altı",
    veterinarian: { ...MOCK_VET_BLOCK_LUNA },
    healthObservations: "Uygulama sonrası ilk 24 saat içinde hafif uyukluluk gözlemlendi; ertesi gün normale döndü.",
    reactionsAndWarnings: "Ateş veya iştahsızlık olursa kliniği arayın.",
    reminder: { enabled: true, value: 10, unit: "days" },
    applicationCompletedByUser: true,
    applicationCompletedAt: "2024-03-15T09:00:00.000Z",
    createdAt: "2024-03-15T09:00:00.000Z",
    updatedAt: "2026-01-02T10:00:00.000Z",
    lastUpdatedByRole: "owner",
    createdByRole: "owner",
  },
];

const MILO_VACCINATION_CARDS: VaccinationCard[] = [
  {
    id: "vc-milo-1",
    vaccineName: "Kuduz aşısı",
    vaccineType: "Kuduz",
    applicationDate: "2025-11-02",
    nextDueDate: "2026-11-02",
    nextDueCompletedByUser: null,
    nextDueCompletedAt: null,
    nextDueManual: false,
    intervalMonths: 12,
    doseInfo: "1. yıl — standart doz",
    veterinarian: {
      name: "Dr. Can Yurt",
      clinicName: "Neşeli Patiler Veteriner Kliniği",
      clinicPhone: "+90 216 000 11 22",
      clinicEmail: "merhaba@neselipatiler.ornek",
      vetNote: "",
    },
    healthObservations: "",
    reactionsAndWarnings: "",
    reminder: { enabled: true, value: 14, unit: "days" },
    applicationCompletedByUser: true,
    applicationCompletedAt: "2025-11-02T11:00:00.000Z",
    createdAt: "2025-11-02T11:00:00.000Z",
    updatedAt: "2026-02-10T12:00:00.000Z",
    lastUpdatedByRole: "owner",
    createdByRole: "owner",
  },
  {
    id: "vc-milo-2",
    vaccineName: "DHPPi karma aşı",
    vaccineType: "Karma (DHPPi — köpek)",
    applicationDate: "2025-09-18",
    nextDueDate: "2026-06-01",
    nextDueCompletedByUser: null,
    nextDueCompletedAt: null,
    nextDueManual: true,
    intervalMonths: 12,
    doseInfo: "Yavru serisi tamamlandı; sonraki yenileme planlandı.",
    veterinarian: {
      name: "Dr. Can Yurt",
      clinicName: "Neşeli Patiler Veteriner Kliniği",
      clinicPhone: "+90 216 000 11 22",
      clinicEmail: "merhaba@neselipatiler.ornek",
      vetNote: "Kilo artışıyla uyumlu doz; bir sonraki randevuda birlikte bakarız.",
    },
    healthObservations: "Enjeksiyon bölgesinde hafif kızarıklık 6 saat içinde geçti.",
    reactionsAndWarnings: "Yoğun egzersiz öncesi 24 saat dinlendirme önerildi.",
    reminder: { enabled: true, value: 5, unit: "days" },
    applicationCompletedByUser: true,
    applicationCompletedAt: "2025-09-18T14:30:00.000Z",
    createdAt: "2025-09-18T14:30:00.000Z",
    updatedAt: "2026-02-10T12:00:00.000Z",
    lastUpdatedByRole: "owner",
    createdByRole: "owner",
  },
];

export const MOCK_PETS: Pet[] = [
  {
    id: "pet-1",
    name: "Luna",
    species: "Kedi",
    breed: "British Shorthair",
    photoUrl: null,
    ageYears: 3,
    birthDate: "2022-04-12",
    weightKg: 4.2,
    gender: "female",
    healthNotes: "Genel sağlık iyi; yılda bir diş kontrolü önerildi.",
    pastIllnesses: "2019 üst solunum enfeksiyonu (iyileşti).",
    currentIllnesses: "—",
    allergies: "Tavuk proteinine hafif hassasiyet (gözlemlendi).",
    medications: "Ara sıra omega takviyesi.",
    vetProceduresShared: "Son kontrol: genel muayene, diş kontrolü önerisi.",
    vetTreatmentShared: "Takip: yılda bir diş temizliği planı.",
    isCritical: false,
    vaccinationCards: LUNA_VACCINATION_CARDS.map((c) => ({ ...c })),
    vaccinationRemindersEnabled: true,
    nextVaccineDate: "2026-05-10",
    nextVaccineLabel: "Karma aşı (FVRCP) yenileme",
    createdAt: "2025-01-10T10:00:00.000Z",
    updatedAt: "2026-01-02T10:00:00.000Z",
  },
  {
    id: "pet-2",
    name: "Milo",
    species: "Köpek",
    breed: "Golden Retriever",
    photoUrl: null,
    ageYears: 1,
    birthDate: "2024-08-01",
    weightKg: 22,
    gender: "male",
    healthNotes: "Enerji yüksek; eklem gelişimi için kilo takibi önerildi.",
    pastIllnesses: "—",
    currentIllnesses: "—",
    allergies: "Bilinmiyor",
    medications: "Düzenli iç parazit profilaksisi.",
    vetProceduresShared: "Yavru aşı serisi tamamlandı.",
    vetTreatmentShared: "Kilo takibi ve eklem gözlemine devam.",
    isCritical: false,
    vaccinationCards: MILO_VACCINATION_CARDS.map((c) => ({ ...c })),
    vaccinationRemindersEnabled: true,
    nextVaccineDate: "2026-06-01",
    nextVaccineLabel: "DHPPi karma aşı",
    createdAt: "2025-09-01T12:00:00.000Z",
    updatedAt: "2026-02-10T12:00:00.000Z",
  },
];

export const MOCK_LAST_VISITS: VetVisitSummaryItem[] = [
  {
    id: "visit-1",
    petName: "Luna",
    clinicName: "Neşeli Patiler Veteriner Kliniği",
    date: "2026-03-02",
  },
  {
    id: "visit-2",
    petName: "Milo",
    clinicName: "Neşeli Patiler Veteriner Kliniği",
    date: "2026-01-18",
  },
];

export const MOCK_CAREGIVERS: Caregiver[] = [
  {
    id: "cg-1",
    name: "Zeynep Kaya",
    rating: 4.9,
    city: "İstanbul",
    district: "Ataşehir",
    availability: "musait",
    headline: "Kedi ve küçük ırk köpek deneyimi",
  },
  {
    id: "cg-2",
    name: "Deniz Arslan",
    rating: 4.7,
    city: "İstanbul",
    district: "Üsküdar",
    availability: "sinirli",
    headline: "Gece bakımı ve ilaç takibi",
  },
  {
    id: "cg-3",
    name: "Melis Aydın",
    rating: 4.8,
    city: "İstanbul",
    district: "Kadıköy",
    availability: "musait",
    headline: "Evcil dostlarla güvenli yürüyüş",
  },
  {
    id: "cg-4",
    name: "Burak Yıldız",
    rating: 4.6,
    city: "İstanbul",
    district: "Kadıköy",
    availability: "musait",
    headline: "Hafta içi öğle yürüyüşleri ve beslenme takibi",
  },
  {
    id: "cg-5",
    name: "Elif Korkmaz",
    rating: 4.85,
    city: "Ankara",
    district: "Çankaya",
    availability: "sinirli",
    headline: "Yaşlı köpek ve kedi bakımında deneyim",
  },
];

export const MOCK_VETERINARIANS: Veterinarian[] = [
  {
    id: "vet-1",
    name: "Dr. Can Yurt",
    clinicName: "Neşeli Patiler Veteriner Kliniği",
    specialty: "İç hastalıklar",
    city: "İstanbul",
    district: "Kadıköy",
    summary: "Kedi ve köpek iç hastalıkları; kronik takip ve laboratuvar yorumlama.",
  },
  {
    id: "vet-2",
    name: "Dr. Selin Aksoy",
    clinicName: "DostPatiler Poliklinik",
    specialty: "Cerrahi",
    city: "İstanbul",
    district: "Üsküdar",
    summary: "Ortopedi ve yumuşak doku cerrahisi; ameliyat öncesi/sonrası danışmanlık.",
  },
  {
    id: "vet-3",
    name: "Dr. Emre Polat",
    clinicName: "Patisever Aile Veterineri",
    specialty: "Dermatoloji",
    city: "İstanbul",
    district: "Ataşehir",
    summary: "Deri, kulak ve alerji odaklı muayene; beslenme önerileri.",
  },
  {
    id: "vet-4",
    name: "Dr. Ayşe Demir",
    clinicName: "Çankaya Pati Merkezi",
    specialty: "Genel cerrahi",
    city: "Ankara",
    district: "Çankaya",
    summary: "Küçük hayvan genel muayene ve rutin cerrahi işlemler.",
  },
];

export const MOCK_MESSAGES: MessageThread[] = [
  {
    id: "m1",
    participantName: "Zeynep Kaya",
    participantRole: "bakici",
    lastMessagePreview: "Yarın sabah 09:00 uygun musunuz?",
    lastMessageAt: "2026-04-17T14:20:00.000Z",
    unreadCount: 2,
  },
  {
    id: "m2",
    participantName: "Dr. Can Yurt",
    participantRole: "veteriner",
    lastMessagePreview: "Luna’nın tahlil sonuçları hazır.",
    lastMessageAt: "2026-04-16T09:05:00.000Z",
    unreadCount: 0,
  },
];

export const MOCK_CARE_REQUESTS: CareRequest[] = [
  {
    id: "cr-1",
    title: "Hafta sonu ev bakımı",
    petName: "Luna",
    status: "beklemede",
    createdAt: "2026-04-15T11:00:00.000Z",
    detail: "Cumartesi–Pazar gündüz kontrollü ziyaret.",
  },
  {
    id: "cr-2",
    title: "Öğle yürüyüşü",
    petName: "Milo",
    status: "devam",
    createdAt: "2026-04-10T08:30:00.000Z",
    detail: "Hafta içi 30 dk yürüyüş.",
  },
];

export const MOCK_NOTIFICATION_PREFS: NotificationPrefs = {
  email: true,
  inApp: true,
  marketing: false,
};

export const MOCK_PRIVACY_PREFS: PrivacyPrefs = {
  profileVisibleToPros: true,
  showPhoneToFavorites: false,
};

export const MOCK_SECURITY_PREFS: SecurityPrefs = {
  twoFactorEnabled: false,
};
