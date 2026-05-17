import type { SupabaseClient } from "@supabase/supabase-js";
import { uploadOwnerProfileAvatar } from "@/lib/supabase/profile-photo-storage";
import type { CaregiverGender, CaregiverPremiumSections, CaregiverProfile } from "@/types/caregiver-panel";
import { listTrProvinceNames, isDistrictValidForProvince } from "@/data/tr-provinces-districts";

type ProfileRow = {
  id: string;
  anima_buddy_id: string;
  display_name: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  district: string | null;
  avatar_url: string | null;
};

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function num(v: unknown, fallback = 0): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim()) {
    const n = Number.parseInt(v, 10);
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}

function bool(v: unknown): boolean {
  return v === true;
}

function mapGender(raw: unknown): CaregiverGender {
  const s = str(raw);
  if (s === "female" || s === "male" || s === "other" || s === "unspecified") return s;
  return "unspecified";
}

function splitDisplayName(displayName: string | null): { first: string; last: string } {
  const d = (displayName ?? "").trim();
  if (!d) return { first: "", last: "" };
  const parts = d.split(/\s+/);
  return { first: parts[0] ?? "", last: parts.slice(1).join(" ") };
}

function defaultPremium(): CaregiverPremiumSections {
  return {
    about: "",
    experienceStory: "",
    animalTypesExpertise: "",
    extraServices: "",
    houseRules: "",
  };
}

function parsePremiumSections(raw: unknown): {
  premium: CaregiverPremiumSections;
  bioShort: string;
  age: number;
  gender: CaregiverGender;
  experienceYears: number;
  animalExperience: string;
  speciesExpertTags: string;
  serviceAreas: string;
  hidePhoneOnProfile: boolean;
  certificatePdfFileName: string | null;
  certificateStoragePath: string | null;
} {
  const o = asRecord(raw) ?? {};
  const premium: CaregiverPremiumSections = {
    about: str(o.about),
    experienceStory: str(o.experienceStory),
    animalTypesExpertise: str(o.animalTypesExpertise),
    extraServices: str(o.extraServices),
    houseRules: str(o.houseRules),
  };
  return {
    premium,
    bioShort: str(o.bioShort),
    age: Math.min(90, Math.max(18, num(o.age, 18))),
    gender: mapGender(o.gender),
    experienceYears: Math.min(60, Math.max(0, num(o.experienceYears, 0))),
    animalExperience: str(o.animalExperience),
    speciesExpertTags: str(o.speciesExpertTags),
    serviceAreas: str(o.serviceAreas),
    hidePhoneOnProfile: bool(o.hidePhoneOnProfile),
    certificatePdfFileName:
      typeof o.certificatePdfFileName === "string" && o.certificatePdfFileName.trim()
        ? o.certificatePdfFileName.trim()
        : typeof o.certificate_display_name === "string" && o.certificate_display_name.trim()
          ? o.certificate_display_name.trim()
          : null,
    certificateStoragePath:
      typeof o.certificate_storage_path === "string" && o.certificate_storage_path.trim()
        ? o.certificate_storage_path.trim()
        : null,
  };
}

function buildPremiumJson(profile: CaregiverProfile, certificateStoragePath: string | null): Record<string, unknown> {
  return {
    about: profile.premium.about,
    experienceStory: profile.premium.experienceStory,
    animalTypesExpertise: profile.premium.animalTypesExpertise,
    extraServices: profile.premium.extraServices,
    houseRules: profile.premium.houseRules,
    bioShort: profile.bioShort,
    age: profile.age,
    gender: profile.gender,
    experienceYears: profile.experienceYears,
    animalExperience: profile.animalExperience,
    speciesExpertTags: profile.speciesExpertTags,
    serviceAreas: profile.serviceAreas,
    hidePhoneOnProfile: profile.hidePhoneOnProfile,
    certificatePdfFileName: profile.certificatePdfFileName,
    certificate_storage_path: certificateStoragePath,
    certificate_display_name: profile.certificatePdfFileName,
  };
}

export function mergeRoleCaregiverPremiumSections(
  existing: unknown,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const base =
    existing && typeof existing === "object" && !Array.isArray(existing)
      ? { ...(existing as Record<string, unknown>) }
      : {};
  return { ...base, ...patch };
}

export function rowsToCaregiverProfile(p: ProfileRow, premiumRaw: unknown): CaregiverProfile {
  const parsed = parsePremiumSections(premiumRaw);
  const split = splitDisplayName(p.display_name);
  const city = (p.city ?? "").trim();
  const district = (p.district ?? "").trim();
  const provinces = listTrProvinceNames();
  const cityNorm = provinces.includes(city) ? city : "";
  const districtNorm =
    cityNorm && isDistrictValidForProvince(cityNorm, district) ? district : "";

  return {
    firstName: split.first,
    lastName: split.last,
    email: (p.email ?? "").trim(),
    phone: (p.phone ?? "").trim(),
    animaBuddyId: (p.anima_buddy_id ?? "").toUpperCase(),
    hidePhoneOnProfile: parsed.hidePhoneOnProfile,
    bioShort: parsed.bioShort,
    age: parsed.age,
    city: cityNorm,
    district: districtNorm,
    serviceAreas: parsed.serviceAreas,
    gender: parsed.gender,
    experienceYears: parsed.experienceYears,
    animalExperience: parsed.animalExperience,
    speciesExpertTags: parsed.speciesExpertTags,
    certificatePdfFileName: parsed.certificatePdfFileName,
    certificateStoragePath: parsed.certificateStoragePath,
    profilePhotoPreviewUrl: p.avatar_url,
    premium: {
      ...defaultPremium(),
      ...parsed.premium,
    },
  };
}

export async function fetchCaregiverProfile(supabase: SupabaseClient): Promise<CaregiverProfile> {
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr) throw userErr;
  if (!user) throw new Error("Oturum bulunamadı.");

  const { data: p, error: pErr } = await supabase
    .from("profiles")
    .select("id, anima_buddy_id, display_name, email, phone, city, district, avatar_url")
    .eq("id", user.id)
    .maybeSingle();
  if (pErr) throw pErr;
  if (!p) throw new Error("Profil kaydı bulunamadı.");

  const { data: c, error: cErr } = await supabase
    .from("role_profiles_caregiver")
    .select("premium_sections")
    .eq("user_id", user.id)
    .maybeSingle();
  if (cErr) throw cErr;

  let profile = rowsToCaregiverProfile(p as ProfileRow, c?.premium_sections);
  const emailFromAuth = (user.email ?? "").trim();
  if (!profile.email && emailFromAuth) {
    profile = { ...profile, email: emailFromAuth };
  }
  const sp = splitDisplayName(p.display_name);
  if (!profile.firstName && sp.first) profile = { ...profile, firstName: sp.first };
  if (!profile.lastName && sp.last) profile = { ...profile, lastName: sp.last };
  return profile;
}

export type PersistCaregiverProfileOptions = {
  avatarFile?: File | null;
};

export async function persistCaregiverProfile(
  supabase: SupabaseClient,
  profile: CaregiverProfile,
  opts: PersistCaregiverProfileOptions = {},
): Promise<void> {
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr) throw userErr;
  if (!user) throw new Error("Oturum bulunamadı.");

  const displayName =
    [profile.firstName, profile.lastName].map((s) => s.trim()).filter(Boolean).join(" ") || null;

  let avatarUrl: string | null | undefined = undefined;
  if (opts.avatarFile) {
    avatarUrl = await uploadOwnerProfileAvatar(supabase, user.id, opts.avatarFile);
  }

  const { data: existingCg, error: readCgErr } = await supabase
    .from("role_profiles_caregiver")
    .select("premium_sections")
    .eq("user_id", user.id)
    .maybeSingle();
  if (readCgErr) throw readCgErr;

  const existingPremium =
    existingCg?.premium_sections && typeof existingCg.premium_sections === "object"
      ? (existingCg.premium_sections as Record<string, unknown>)
      : {};
  const existingCertPath =
    typeof existingPremium.certificate_storage_path === "string"
      ? (existingPremium.certificate_storage_path as string)
      : null;
  const existingCertName =
    typeof existingPremium.certificate_display_name === "string"
      ? (existingPremium.certificate_display_name as string)
      : typeof existingPremium.certificatePdfFileName === "string"
        ? (existingPremium.certificatePdfFileName as string)
        : null;

  const premiumPatch = buildPremiumJson(
    {
      ...profile,
      certificatePdfFileName: existingCertName,
      certificateStoragePath: existingCertPath,
    },
    existingCertPath,
  );

  const mergedPremium = mergeRoleCaregiverPremiumSections(existingCg?.premium_sections ?? {}, premiumPatch);

  const profilePatch: Record<string, unknown> = {
    display_name: displayName,
    phone: profile.phone.trim() || null,
    city: profile.city.trim() || null,
    district: profile.district.trim() || null,
    updated_at: new Date().toISOString(),
  };
  if (avatarUrl !== undefined) {
    profilePatch.avatar_url = avatarUrl;
  }

  const { error: upErr } = await supabase.from("profiles").update(profilePatch).eq("id", user.id);
  if (upErr) throw upErr;

  if (!existingCg) {
    throw new Error("Bakıcı rol profili bulunamadı. Rol kaydı / onboarding tamamlanmalıdır.");
  }
  const { error: cgErr } = await supabase
    .from("role_profiles_caregiver")
    .update({
      premium_sections: mergedPremium,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", user.id);
  if (cgErr) throw cgErr;
}

export function validateCaregiverProfileForSave(profile: CaregiverProfile): Record<string, string> {
  const err: Record<string, string> = {};
  if (!profile.firstName.trim()) err.firstName = "Ad zorunludur.";
  if (!profile.lastName.trim()) err.lastName = "Soyad zorunludur.";
  if (!profile.phone.trim()) err.phone = "Telefon zorunludur.";
  else {
    const digits = profile.phone.replace(/\D/g, "");
    if (digits.length < 10) err.phone = "En az 10 rakam içeren geçerli bir telefon girin.";
  }
  const city = profile.city.trim();
  const district = profile.district.trim();
  if (!city) err.city = "Şehir seçin.";
  else if (!listTrProvinceNames().includes(city)) err.city = "Geçerli bir şehir seçin.";
  if (!district) err.district = "İlçe seçin.";
  else if (city && !isDistrictValidForProvince(city, district)) {
    err.district = "Seçilen şehir için geçerli bir ilçe seçin.";
  }
  if (profile.age < 18 || profile.age > 90) err.age = "Yaş 18–90 arasında olmalıdır.";
  if (profile.experienceYears < 0 || profile.experienceYears > 60) err.experienceYears = "Deneyim 0–60 yıl olmalıdır.";
  return err;
}
