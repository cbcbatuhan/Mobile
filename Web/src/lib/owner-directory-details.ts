import type { VeterinarianDirectoryDetail } from "@/types/owner-reviews-and-directory";

const VETS: VeterinarianDirectoryDetail[] = [
  {
    id: "vet-1",
    name: "Dr. Can Yurt",
    clinicName: "Neşeli Patiler Veteriner Kliniği",
    specialty: "İç hastalıklar",
    city: "İstanbul",
    district: "Kadıköy",
    summary: "Kedi ve köpek iç hastalıkları; kronik takip ve laboratuvar yorumlama.",
    rating: 4.9,
    reviewCount: 128,
    services: ["Aşı", "Görüntüleme (mock)", "Ev hizmeti (önceden)", "Acil (dış saat)"],
    reviews: [
      { author: "A.Yılmaz", text: "Luna aşı dönüşü çok net açıklandı.", date: "2026-01-10", stars: 5 },
    ],
    workingHours: "Pzt–Cum 09:00–19:00 · Cmt 10:00–16:00",
    hasEmergency: true,
    trustNote: "Mock veri — üretimde veteriner kamu detayı Supabase’den gelir.",
  },
  {
    id: "vet-2",
    name: "Dr. Selin Aksoy",
    clinicName: "Pati Sağlık Merkezi",
    specialty: "Dermatoloji",
    city: "İstanbul",
    district: "Üsküdar",
    summary: "Deri, alerji ve kulak enfeksiyonları.",
    rating: 4.7,
    reviewCount: 64,
    services: ["Aşı", "Deri testi (mock)", "Beslenme danışmanlığı"],
    reviews: [],
    workingHours: "Pzt–Cmt 10:00–18:00",
    hasEmergency: false,
    trustNote: "Mock bölge kliniği.",
  },
  {
    id: "vet-3",
    name: "Dr. Mert Arslan",
    clinicName: "VetPlus Acıbadem",
    specialty: "Ortopedi",
    city: "İstanbul",
    district: "Kadıköy",
    summary: "Kırık, çıkık ve post-op kontroller.",
    rating: 4.8,
    reviewCount: 41,
    services: ["Röntgen (mock)", "Cerrahi sonrası kontrol"],
    reviews: [],
    workingHours: "Salı–Cum 11:00–19:00",
    hasEmergency: false,
    trustNote: "Mock aile pratiği.",
  },
  {
    id: "vet-4",
    name: "Dr. Ayşe Demir",
    clinicName: "Çankaya Pati Merkezi",
    specialty: "Genel cerrahi",
    city: "Ankara",
    district: "Çankaya",
    summary: "Küçük hayvan genel muayene ve rutin cerrahi.",
    rating: 4.6,
    reviewCount: 22,
    services: ["Check-up", "Küçük cerrahi (mock)"],
    reviews: [],
    workingHours: "Her gün 08:00–20:00",
    hasEmergency: true,
    trustNote: "Mock bölge kliniği.",
  },
];

const vetMap = new Map<string, VeterinarianDirectoryDetail>(VETS.map((x) => [x.id, x]));

export function getVeterinarianDirectoryDetail(id: string): VeterinarianDirectoryDetail | null {
  return vetMap.get(id) ?? null;
}
