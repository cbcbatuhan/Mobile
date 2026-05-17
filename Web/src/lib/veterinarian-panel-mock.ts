import { MOCK_VET_ANIMABUDDY_ID } from "@/lib/animabuddy-id";
import { toIsoDateLocal } from "@/lib/format-tr";
import { buildLinkedOwnerSnapshotFromOwnerData } from "@/lib/linked-owner-snapshot";
import { mergeVeterinarianProfilesForDisplay } from "@/lib/supabase/veterinarian-profile";
import { formatVetPanelWorkingHours } from "@/lib/working-hours";
import { deriveNextVaccineSummary } from "@/lib/vaccination-summary";
import { MOCK_PETS, MOCK_PROFILE } from "@/lib/owner-panel-mock";
import { ownerPanelMockPetToVetPatient, petToVetPatient } from "@/lib/veterinarian-patient-seed";
import type { Pet } from "@/types/owner-panel";
import type {
  VeterinarianClinicBrandingProfile,
  VeterinarianClinicProfile,
  VeterinarianPersonalProfile,
  VeterinarianPatient,
  VetAppointment,
  VetAvailabilityBlock,
  VetMessage,
  VetMessageThread,
  VetNotification,
  VetReview,
  VetStatsSummary,
} from "@/types/veterinarian-panel";
import type { LinkedOwnerSnapshot } from "@/types/vet-connections";
import type { VaccinationCard } from "@/types/vaccination";

const DEMO_VET_WORKING_HOURS: VeterinarianClinicBrandingProfile["workingHours"] = {
  weekday: { start: "09:00", end: "19:00" },
  weekend: { closed: false, start: "10:00", end: "16:00" },
};

export const MOCK_VETERINARIAN_PERSONAL_PROFILE: VeterinarianPersonalProfile = {
  firstName: "Can",
  lastName: "Yurt",
  email: "dr.can@neselipatiler.ornek",
  phone: "+90 216 000 99 99",
  city: "İstanbul",
  district: "Kadıköy",
  profilePhotoUrl: null,
  animaBuddyId: MOCK_VET_ANIMABUDDY_ID,
};

export const MOCK_VETERINARIAN_CLINIC_BRANDING_PROFILE: VeterinarianClinicBrandingProfile = {
  doctorFirstName: "Can",
  doctorLastName: "Yurt",
  universityName: "İstanbul Üniversitesi-Cerrahpaşa Veteriner Fakültesi",
  universityDepartment: "Veteriner Fakültesi",
  graduationYear: "2012",
  licenseNumber: "TR-IST-45***",
  workplaceName: "Neşeli Patiler Veteriner Kliniği",
  specialty: "Küçük hayvan iç hastalıkları & aşı kliniği",
  experienceYears: "12",
  clinicAddress: "Moda Caddesi No: 12, Kadıköy / İstanbul",
  clinicPhone: "+90 216 000 11 22",
  clinicEmail: "klinik@neselipatiler.ornek",
  clinicLogoUrl: null,
  hasEmergencyService: true,
  aboutMe:
    "Küçük hayvan iç hastalıkları ve koruyucu aşı hizmetlerine odaklanıyorum; " +
    "sahiplerle açık iletişim ve planlı takip benim için öncelik.",
  workingHours: DEMO_VET_WORKING_HOURS,
  workingHoursSummary: formatVetPanelWorkingHours(DEMO_VET_WORKING_HOURS),
  adminDocumentStatus: {
    diploma: "approved",
    clinicLicense: "pending_review",
    identityVerification: "approved",
  },
  serviceOffer: {
    vaccination: true,
    surgery: true,
    general: true,
    emergency: true,
    homeVisit: true,
  },
};

/** Demo: klinik iletişim ve isim birleşimi (klinik telefon / e-posta kişiselden farklı). */
export const MOCK_VETERINARIAN_CLINIC_PROFILE: VeterinarianClinicProfile = mergeVeterinarianProfilesForDisplay(
  MOCK_VETERINARIAN_PERSONAL_PROFILE,
  MOCK_VETERINARIAN_CLINIC_BRANDING_PROFILE,
);

/** Demo: owner mock profili + hayvanlarla hizalı ilk bağlı sahip (Bağlantılarım). */
export const MOCK_LINKED_OWNER_SNAPSHOT: LinkedOwnerSnapshot = buildLinkedOwnerSnapshotFromOwnerData({
  profile: MOCK_PROFILE,
  pets: MOCK_PETS,
});

const pamukBase: Pet = {
  id: "vet-pet-3",
  name: "Pamuk",
  species: "Kedi",
  breed: "Tekir",
  photoUrl: null,
  ageYears: 8,
  birthDate: "2018-02-01",
  weightKg: 3.5,
  gender: "male",
  healthNotes: "Kronik böbrek takibi; sıvı desteği önerildi.",
  pastIllnesses: "Önceki üriner sorun (2023, stabil).",
  currentIllnesses: "Kronik böbrek hastalığı (CKD) — stabil faz.",
  allergies: "Antibiyotiklere duyarlılık tespiti beklemede.",
  medications: "Böbrek destek diyeti (Rx)",
  vetProceduresShared: "Kan tahlili, S/C sıvı (planlı), kontrol.",
  vetTreatmentShared: "Renal diyet + sıvı protokolü; 3 ayda kontrol.",
  isCritical: true,
  vaccinationCards: makeMinimalCards("vc-pam-"),
  vaccinationRemindersEnabled: true,
  nextVaccineDate: null,
  nextVaccineLabel: null,
  createdAt: "2024-01-10T10:00:00.000Z",
  updatedAt: "2026-01-02T10:00:00.000Z",
};

function withNextVaccine(p: VeterinarianPatient): VeterinarianPatient {
  const n = deriveNextVaccineSummary(p.vaccinationCards);
  return { ...p, nextVaccineDate: n.date, nextVaccineLabel: n.label };
}

/** Demo hastalar: owner mock pet verisinden türetilir; ID’ler panel arasında hizalanabilir. */
export const MOCK_VET_PATIENTS: VeterinarianPatient[] = [
  withNextVaccine(
    ownerPanelMockPetToVetPatient("pet-1", {
      ownerName: "Ayşe Yılmaz",
      ownerPhone: "+90 532 000 00 00",
      ownerEmail: "ayse.yilmaz@ornek.com",
      animaBuddyOwnerUserId: "user-owner-ayse",
      pastIllnesses: "Önceden üst solunum enfeksiyonu (2024)",
      currentIllnesses: "—",
      vetProceduresShared: "Dış parazit önlemi, genel klinik muayene, karma aşı yenileme.",
      vetTreatmentShared: "FeLV durumu bir sonraki kontrolde yeniden değerlendirilecek.",
      vetPrivateNotes: "",
      isCritical: false,
    }),
  ),
  withNextVaccine(
    ownerPanelMockPetToVetPatient("pet-2", {
      ownerName: "Mehmet Kaya",
      ownerPhone: "+90 555 123 45 67",
      ownerEmail: "mehmet@ornek.com",
      animaBuddyOwnerUserId: null,
      pastIllnesses: "Yok (önemli)",
      currentIllnesses: "Hızlı kilo artışı; eklem gelişimi izleniyor.",
      vetProceduresShared: "Yavru aşı serisi, kilo / eklem izleme.",
      vetTreatmentShared: "Beslenme planı ve hafif egzersiz önerisi.",
      vetPrivateNotes: "",
      isCritical: true,
    }),
  ),
  withNextVaccine(
    petToVetPatient(pamukBase, {
      ownerName: "Deniz Ak",
      ownerPhone: "+90 544 222 33 44",
      ownerEmail: "deniz@ornek.com",
      animaBuddyOwnerUserId: "user-owner-deniz",
      vetPrivateNotes: "",
    }),
  ),
];

function makeMinimalCards(prefix: string): VaccinationCard[] {
  const t = toIsoDateLocal(new Date());
  return [
    {
      id: `${prefix}1`,
      vaccineName: "FelV",
      vaccineType: "Feline",
      applicationDate: t,
      nextDueDate: t,
      applicationCompletedByUser: true,
      applicationCompletedAt: new Date().toISOString(),
      nextDueCompletedByUser: null,
      nextDueCompletedAt: null,
      nextDueManual: true,
      intervalMonths: 12,
      doseInfo: "1 ml",
      veterinarian: {
        name: "Dr. Can Yurt",
        clinicName: "Neşeli Patiler",
        clinicPhone: "+90 216 000 11 22",
        clinicEmail: "merhaba@neselipatiler.ornek",
        vetNote: "Yakın takip.",
      },
      healthObservations: "",
      reactionsAndWarnings: "",
      reminder: { enabled: true, value: 7, unit: "days" },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lastUpdatedByRole: "veterinarian",
      createdByRole: "veterinarian",
    },
  ];
}

const today = toIsoDateLocal(new Date());

export const MOCK_VET_APPOINTMENTS: VetAppointment[] = [
  {
    id: "apt-1",
    date: today,
    timeLabel: "10:00",
    endTimeLabel: "10:30",
    slotLoad: 0.55,
    petName: "Luna",
    ownerName: "Ayşe Yılmaz",
    ownerPhone: "+90 532 000 00 00",
    reason: "Aşı & genel kontrol",
    isEmergency: false,
    requestStatus: "confirmed",
    notes: "",
  },
  {
    id: "apt-2",
    date: today,
    timeLabel: "11:15",
    endTimeLabel: "12:00",
    slotLoad: 0.82,
    petName: "Milo",
    ownerName: "Mehmet Kaya",
    ownerPhone: "+90 555 123 45 67",
    reason: "Göz akıntısı — acil değerlendirme",
    isEmergency: true,
    requestStatus: "pending",
    notes: "Hızlı sınır: öğleden önce dönüş.",
  },
  {
    id: "apt-3",
    date: today,
    timeLabel: "14:00",
    endTimeLabel: "14:20",
    slotLoad: 0.35,
    petName: "Pamuk",
    ownerName: "Deniz Ak",
    ownerPhone: "+90 544 222 33 44",
    reason: "Sıvı değişimi (planlı)",
    isEmergency: false,
    requestStatus: "confirmed",
    notes: "",
  },
];

export const MOCK_VET_AVAILABILITY: VetAvailabilityBlock[] = [
  { id: "av-1", weekday: "mon", start: "09:00", end: "19:00" },
  { id: "av-2", weekday: "tue", start: "09:00", end: "19:00" },
  { id: "av-3", weekday: "wed", start: "10:00", end: "18:00" },
  { id: "av-4", weekday: "thu", start: "09:00", end: "19:00" },
  { id: "av-5", weekday: "fri", start: "09:00", end: "17:00" },
  { id: "av-6", weekday: "sat", start: "10:00", end: "16:00" },
  { id: "av-7", weekday: "sun", start: "10:00", end: "14:00" },
];

export const MOCK_VET_THREADS: VetMessageThread[] = [
  {
    id: "vt-1",
    ownerName: "Ayşe Yılmaz",
    petName: "Luna",
    lastPreview: "Teşekkürler, raporu inceledim. Reçeteyi eczacıya yönlendirdim.",
    lastAt: "2026-01-20T10:00:00.000Z",
    unread: 1,
    hasAttachmentHint: true,
    tags: ["post_visit", "document"],
  },
  {
    id: "vt-2",
    ownerName: "Mehmet Kaya",
    petName: "Milo",
    lastPreview: "Aşı sonrası hafif uyukluluk — normal mı?",
    lastAt: "2026-01-19T16:00:00.000Z",
    unread: 0,
    hasAttachmentHint: false,
    tags: ["direct"],
  },
];

export const MOCK_VET_REVIEWS: VetReview[] = [
  {
    id: "rev-1",
    ownerName: "Ayşe Y.",
    petName: "Luna",
    rating: 5,
    comment: "Açıklayıcı ve sakin; randevu akışı çok düzenli.",
    date: "2026-01-10",
    vetReply: "Geri bildiriminiz için teşekkürler, Luna’ya sevgiler.",
  },
  {
    id: "rev-2",
    ownerName: "Mehmet K.",
    petName: "Milo",
    rating: 4,
    comment: "Aşı günü yoğun ama ekip hızlıydı.",
    date: "2025-12-20",
    vetReply: null,
  },
];

export const MOCK_VET_NOTIFICATIONS: VetNotification[] = [
  {
    id: "n-1",
    kind: "vaccine",
    title: "Aşı vadesi: Luna",
    message: "FVRCP yenileme: 3 hafta içinde planla",
    createdAt: "2026-01-21T08:00:00.000Z",
    read: false,
  },
  {
    id: "n-2",
    kind: "urgent",
    title: "Acil bayrak: Milo",
    message: "Randevu talebi onay bekliyor (gündüz slot).",
    createdAt: "2026-01-20T12:00:00.000Z",
    read: true,
  },
  {
    id: "n-3",
    kind: "system",
    title: "Sistem: AnimaBuddy 2.x planı",
    message: "Mesajlarda dosya eki sürümlerini gözden geçirin (mock).",
    createdAt: "2026-01-15T09:00:00.000Z",
    read: true,
  },
];

export const MOCK_VET_STATS: VetStatsSummary = {
  todayPatientCount: 8,
  weekVaccinationCount: 12,
  topConditions: [
    { label: "Aşı & koruyucu hekimlik", count: 22 },
    { label: "Deri & alerji", count: 7 },
    { label: "Sindirim şikayeti", count: 4 },
  ],
  totalPatients: 3,
  linkedPatientCount: 2,
  criticalPatientCount: 1,
};
