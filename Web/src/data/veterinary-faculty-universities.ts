/**
 * Türkiye’de veteriner fakültesi bulunan devlet üniversiteleri (yaygın liste).
 * Alfabetik sıra `getVeterinaryUniversityOptions` içinde uygulanır.
 */
export const VETERINARY_FACULTY_UNIVERSITY_NAMES: readonly string[] = [
  "Afyon Kocatepe Üniversitesi",
  "Aksaray Üniversitesi",
  "Ankara Üniversitesi",
  "Atatürk Üniversitesi",
  "Aydın Adnan Menderes Üniversitesi",
  "Balıkesir Üniversitesi",
  "Bingöl Üniversitesi",
  "Burdur Mehmet Akif Ersoy Üniversitesi",
  "Bursa Uludağ Üniversitesi",
  "Çukurova Üniversitesi",
  "Dicle Üniversitesi",
  "Dokuz Eylül Üniversitesi",
  "Ege Üniversitesi",
  "Erciyes Üniversitesi",
  "Fırat Üniversitesi",
  "Harran Üniversitesi",
  "Hatay Mustafa Kemal Üniversitesi",
  "Hitit Üniversitesi",
  "İstanbul Üniversitesi-Cerrahpaşa",
  "Kafkas Üniversitesi",
  "Kastamonu Üniversitesi",
  "Kırıkkale Üniversitesi",
  "Konya Necmettin Erbakan Üniversitesi",
  "Konya Selçuk Üniversitesi",
  "Muğla Sıtkı Koçman Üniversitesi",
  "Ondokuz Mayıs Üniversitesi",
  "Siirt Üniversitesi",
  "Sivas Cumhuriyet Üniversitesi",
  "Tekirdağ Namık Kemal Üniversitesi",
  "Van Yüzüncü Yıl Üniversitesi",
  "Yozgat Bozok Üniversitesi",
] as const;

const trCollator = new Intl.Collator("tr", { sensitivity: "base" });

export function getVeterinaryUniversitySelectOptions(): { value: string; label: string }[] {
  return [...VETERINARY_FACULTY_UNIVERSITY_NAMES]
    .sort((a, b) => trCollator.compare(a, b))
    .map((name) => ({ value: name, label: name }));
}
