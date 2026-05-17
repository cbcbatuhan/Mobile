import { VETERINARY_FACULTY_UNIVERSITY_NAMES } from "@/data/veterinary-faculty-universities";
import { getTurkeyCitySelectOptions, getTurkeyDistrictSelectOptions } from "@/lib/turkey-locations";
import { validateVeterinarianWorkingHours } from "@/lib/working-hours";
import type {
  VeterinarianIdentity,
  VeterinarianLocation,
  VeterinarianProfessional,
} from "@/types/onboarding";

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function digitsOnly(s: string): string {
  return s.replace(/\D/g, "");
}

export function validateVeterinarianIdentity(
  v: VeterinarianIdentity,
): Record<string, string> {
  const e: Record<string, string> = {};
  if (!v.firstName.trim()) e.firstName = "Ad gereklidir.";
  if (!v.lastName.trim()) e.lastName = "Soyad gereklidir.";
  if (!v.email.trim()) e.email = "E-posta gereklidir.";
  else if (!emailRe.test(v.email.trim())) e.email = "Geçerli bir e-posta girin.";
  if (!v.phone.trim()) e.phone = "Telefon numarası gereklidir.";
  else if (digitsOnly(v.phone).length < 10) {
    e.phone = "Telefon numarası en az 10 rakam içermelidir.";
  }
  return e;
}

const veterinaryUniversitySet = new Set(VETERINARY_FACULTY_UNIVERSITY_NAMES);
const validCitySet = new Set(getTurkeyCitySelectOptions().map((o) => o.value));

export function validateVeterinarianProfessional(
  v: VeterinarianProfessional,
): Record<string, string> {
  const e: Record<string, string> = {};
  if (!v.diplomaPdf || !v.diplomaReady) {
    e.diplomaPdf = "Diploma (PDF) yüklemeniz gerekir (dosya adı gösterilmez).";
  }
  if (!v.clinicCertificatePdf || !v.clinicCertificateReady) {
    e.clinicCertificate = "Klinik belgesi (PDF) yükleyin.";
  }
  if (!v.identityDocumentPdf || !v.identityDocumentReady) {
    e.identityDocument = "Kimlik doğrulama belgesi (PDF) yükleyin.";
  }
  if (!v.universityName.trim()) {
    e.universityName = "Üniversite seçimi gereklidir.";
  } else if (!veterinaryUniversitySet.has(v.universityName.trim())) {
    e.universityName = "Listeden veteriner fakültesi bulunan bir üniversite seçin.";
  }
  if (!v.graduationYear.trim()) e.graduationYear = "Mezuniyet yılı gereklidir.";
  else {
    const y = Number(v.graduationYear);
    if (!Number.isFinite(y) || y < 1950 || y > new Date().getFullYear()) {
      e.graduationYear = "Geçerli bir mezuniyet yılı girin.";
    }
  }
  if (!v.licenseNumber.trim()) e.licenseNumber = "Ruhsat numarası gereklidir.";
  if (!v.workplaceName.trim()) {
    e.workplaceName = "Klinik veya hastane adı gereklidir.";
  }
  if (!v.specialty.trim()) e.specialty = "Uzmanlık alanı gereklidir.";
  if (!v.experienceYears.trim()) e.experienceYears = "Deneyim yılı gereklidir.";
  else {
    const ex = Number(v.experienceYears);
    if (!Number.isFinite(ex) || ex < 0 || ex > 60) {
      e.experienceYears = "0 ile 60 arasında bir değer girin.";
    }
  }
  return e;
}

export function validateVeterinarianLocation(
  v: VeterinarianLocation,
): Record<string, string> {
  const e: Record<string, string> = {};
  if (!v.city.trim()) e.city = "Şehir gereklidir.";
  else if (!validCitySet.has(v.city.trim())) e.city = "Geçerli bir il seçin.";
  if (!v.district.trim()) e.district = "İlçe gereklidir.";
  else if (
    !getTurkeyDistrictSelectOptions(v.city.trim()).some((o) => o.value === v.district.trim())
  ) {
    e.district = "Seçilen ile ait bir ilçe seçin.";
  }
  if (!v.clinicAddress.trim()) e.clinicAddress = "Açık adres gereklidir.";
  const wh = validateVeterinarianWorkingHours(v.workingHours);
  if (wh) e.workingHours = wh;
  if (v.hasEmergencyService === null) {
    e.hasEmergencyService = "Acil hizmet bilgisini seçin.";
  }
  if (!v.serviceOffer || !Object.values(v.serviceOffer).some(Boolean)) {
    e.serviceOffer = "En az bir hizmet türü seçin.";
  }
  return e;
}
