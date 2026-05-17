import type { SupabaseClient } from "@supabase/supabase-js";
import { defaultVeterinarianWorkingHours, formatVetPanelWorkingHours } from "@/lib/working-hours";
import { uploadOwnerProfileAvatar, uploadVeterinarianClinicLogo } from "@/lib/supabase/profile-photo-storage";
import type { VeterinarianOnboardingPayload } from "@/types/onboarding";
import type {
  AdminDocumentPipelineStatus,
  VeterinarianClinicBrandingProfile,
  VeterinarianClinicProfile,
  VeterinarianPersonalProfile,
  VeterinarianServiceOffer,
} from "@/types/veterinarian-panel";
import type { VeterinarianWorkingHours } from "@/types/onboarding";
import { uploadVetVerificationPdf, type VetVerificationDocType } from "@/lib/supabase/vet-verification-storage";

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

type VetRoleRow = {
  user_id: string;
  working_hours: unknown;
  service_offer: unknown;
  clinic_profile: unknown;
};

type DocRow = {
  doc_type: string;
  status: string;
};

const DOC_KEYS: { db: VetVerificationDocType; ui: keyof VeterinarianClinicProfile["adminDocumentStatus"] }[] = [
  { db: "diploma", ui: "diploma" },
  { db: "clinic_license", ui: "clinicLicense" },
  { db: "identity_verification", ui: "identityVerification" },
];

function mapDocStatus(s: string): AdminDocumentPipelineStatus {
  if (s === "not_submitted" || s === "pending_review" || s === "approved" || s === "rejected") return s;
  return "pending_review";
}

function parseWorkingHours(raw: unknown): VeterinarianWorkingHours {
  if (!raw || typeof raw !== "object") return defaultVeterinarianWorkingHours();
  const o = raw as Record<string, unknown>;
  const wd = o.weekday;
  const we = o.weekend;
  if (!wd || typeof wd !== "object" || !we || typeof we !== "object") return defaultVeterinarianWorkingHours();
  const wdo = wd as Record<string, unknown>;
  const weo = we as Record<string, unknown>;
  return {
    weekday: {
      start: typeof wdo.start === "string" ? wdo.start : "09:00",
      end: typeof wdo.end === "string" ? wdo.end : "18:00",
    },
    weekend: {
      closed: Boolean(weo.closed),
      start: typeof weo.start === "string" ? weo.start : "10:00",
      end: typeof weo.end === "string" ? weo.end : "14:00",
    },
  };
}

function parseServiceOffer(raw: unknown): VeterinarianServiceOffer {
  const base: VeterinarianServiceOffer = {
    vaccination: false,
    surgery: false,
    general: false,
    emergency: false,
    homeVisit: false,
  };
  if (!raw || typeof raw !== "object") return base;
  const o = raw as Record<string, unknown>;
  (Object.keys(base) as (keyof VeterinarianServiceOffer)[]).forEach((k) => {
    if (typeof o[k] === "boolean") base[k] = o[k];
  });
  return base;
}

type ClinicProfileJson = {
  doctorFirstName?: string;
  doctorLastName?: string;
  universityName?: string;
  universityDepartment?: string;
  graduationYear?: string;
  licenseNumber?: string;
  workplaceName?: string;
  specialty?: string;
  experienceYears?: string;
  clinicAddress?: string;
  clinicPhone?: string;
  clinicEmail?: string;
  /** Eski kayıtlar */
  phone?: string;
  email?: string;
  clinicLogoUrl?: string | null;
  hasEmergencyService?: boolean;
  aboutMe?: string;
};

function parseClinicProfile(raw: unknown): ClinicProfileJson {
  if (!raw || typeof raw !== "object") return {};
  return raw as ClinicProfileJson;
}

function splitDisplayName(displayName: string | null): { first: string; last: string } {
  const d = (displayName ?? "").trim();
  if (!d) return { first: "", last: "" };
  const parts = d.split(/\s+/);
  return { first: parts[0] ?? "", last: parts.slice(1).join(" ") };
}

async function fetchLatestDocStatuses(
  supabase: SupabaseClient,
  userId: string,
): Promise<VeterinarianClinicProfile["adminDocumentStatus"]> {
  const out: VeterinarianClinicProfile["adminDocumentStatus"] = {
    diploma: "not_submitted",
    clinicLicense: "not_submitted",
    identityVerification: "not_submitted",
  };
  const { data, error } = await supabase
    .from("vet_verification_documents")
    .select("doc_type, status, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error || !data?.length) return out;

  const seen = new Set<string>();
  for (const row of data as DocRow[]) {
    if (seen.has(row.doc_type)) continue;
    seen.add(row.doc_type);
    const map = DOC_KEYS.find((d) => d.db === row.doc_type);
    if (!map) continue;
    out[map.ui] = mapDocStatus(row.status);
  }
  return out;
}

export function createEmptyPersonalProfile(): VeterinarianPersonalProfile {
  return {
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    city: "",
    district: "",
    profilePhotoUrl: null,
    animaBuddyId: "",
  };
}

export function createEmptyVeterinarianClinicBrandingProfile(): VeterinarianClinicBrandingProfile {
  const wh = defaultVeterinarianWorkingHours();
  return {
    doctorFirstName: "",
    doctorLastName: "",
    universityName: "",
    universityDepartment: "",
    graduationYear: "",
    licenseNumber: "",
    experienceYears: "",
    workplaceName: "",
    specialty: "",
    clinicAddress: "",
    clinicPhone: "",
    clinicEmail: "",
    clinicLogoUrl: null,
    hasEmergencyService: false,
    aboutMe: "",
    workingHours: wh,
    workingHoursSummary: formatVetPanelWorkingHours(wh),
    adminDocumentStatus: {
      diploma: "not_submitted",
      clinicLicense: "not_submitted",
      identityVerification: "not_submitted",
    },
    serviceOffer: {
      vaccination: false,
      surgery: false,
      general: false,
      emergency: false,
      homeVisit: false,
    },
  };
}

export function mergeVeterinarianProfilesForDisplay(
  personal: VeterinarianPersonalProfile,
  clinic: VeterinarianClinicBrandingProfile,
): VeterinarianClinicProfile {
  const docFirst = clinic.doctorFirstName.trim();
  const docLast = clinic.doctorLastName.trim();
  const cPhone = clinic.clinicPhone.trim();
  const cEmail = clinic.clinicEmail.trim();
  return {
    firstName: docFirst || personal.firstName,
    lastName: docLast || personal.lastName,
    email: cEmail || personal.email,
    phone: cPhone || personal.phone,
    profilePhotoUrl: clinic.clinicLogoUrl ?? personal.profilePhotoUrl,
    universityName: clinic.universityName,
    universityDepartment: clinic.universityDepartment,
    graduationYear: clinic.graduationYear,
    licenseNumber: clinic.licenseNumber,
    workplaceName: clinic.workplaceName,
    specialty: clinic.specialty,
    experienceYears: clinic.experienceYears,
    city: personal.city,
    district: personal.district,
    clinicAddress: clinic.clinicAddress,
    hasEmergencyService: clinic.hasEmergencyService,
    animaBuddyId: personal.animaBuddyId,
    aboutMe: clinic.aboutMe,
    workingHours: clinic.workingHours,
    workingHoursSummary: clinic.workingHoursSummary,
    adminDocumentStatus: clinic.adminDocumentStatus,
    serviceOffer: clinic.serviceOffer,
  };
}

export function createEmptyVeterinarianClinicProfile(): VeterinarianClinicProfile {
  return mergeVeterinarianProfilesForDisplay(
    createEmptyPersonalProfile(),
    createEmptyVeterinarianClinicBrandingProfile(),
  );
}

function rowsToPersonalProfile(p: ProfileRow): VeterinarianPersonalProfile {
  const fn = splitDisplayName(p.display_name);
  return {
    firstName: fn.first,
    lastName: fn.last,
    email: (p.email ?? "").trim(),
    phone: p.phone ?? "",
    city: p.city ?? "",
    district: p.district ?? "",
    profilePhotoUrl: p.avatar_url,
    animaBuddyId: (p.anima_buddy_id ?? "").toUpperCase(),
  };
}

function vetRowToClinicBranding(
  v: VetRoleRow | null,
  docStatus: VeterinarianClinicProfile["adminDocumentStatus"],
): VeterinarianClinicBrandingProfile {
  if (!v) {
    const empty = createEmptyVeterinarianClinicBrandingProfile();
    return { ...empty, adminDocumentStatus: docStatus };
  }
  const cp = parseClinicProfile(v.clinic_profile);
  const wh = parseWorkingHours(v.working_hours);
  const cPhone = (cp.clinicPhone ?? cp.phone ?? "").trim();
  const cEmail = (cp.clinicEmail ?? cp.email ?? "").trim();
  const logoRaw = cp.clinicLogoUrl;
  const clinicLogoUrl = typeof logoRaw === "string" && logoRaw.trim() ? logoRaw.trim() : null;

  return {
    doctorFirstName: (cp.doctorFirstName ?? "").trim(),
    doctorLastName: (cp.doctorLastName ?? "").trim(),
    universityName: cp.universityName ?? "",
    universityDepartment: cp.universityDepartment ?? "",
    graduationYear: cp.graduationYear ?? "",
    licenseNumber: cp.licenseNumber ?? "",
    experienceYears: cp.experienceYears ?? "",
    workplaceName: cp.workplaceName ?? "",
    specialty: cp.specialty ?? "",
    clinicAddress: cp.clinicAddress ?? "",
    clinicPhone: cPhone,
    clinicEmail: cEmail,
    clinicLogoUrl,
    hasEmergencyService: Boolean(cp.hasEmergencyService),
    aboutMe: cp.aboutMe ?? "",
    workingHours: wh,
    workingHoursSummary: formatVetPanelWorkingHours(wh),
    adminDocumentStatus: docStatus,
    serviceOffer: parseServiceOffer(v.service_offer),
  };
}

function clinicBrandingToJsonPayload(c: VeterinarianClinicBrandingProfile): Record<string, unknown> {
  return {
    doctorFirstName: c.doctorFirstName.trim() || undefined,
    doctorLastName: c.doctorLastName.trim() || undefined,
    universityName: c.universityName.trim() || undefined,
    universityDepartment: c.universityDepartment.trim() || undefined,
    graduationYear: c.graduationYear.trim() || undefined,
    licenseNumber: c.licenseNumber.trim() || undefined,
    workplaceName: c.workplaceName.trim() || undefined,
    specialty: c.specialty.trim() || undefined,
    experienceYears: c.experienceYears.trim() || undefined,
    clinicAddress: c.clinicAddress.trim() || undefined,
    clinicPhone: c.clinicPhone.trim() || undefined,
    clinicEmail: c.clinicEmail.trim() || undefined,
    clinicLogoUrl: c.clinicLogoUrl && c.clinicLogoUrl.trim() ? c.clinicLogoUrl.trim() : null,
    hasEmergencyService: c.hasEmergencyService,
    aboutMe: c.aboutMe.trim() || undefined,
  };
}

export type VeterinarianPanelProfileBundle = {
  personal: VeterinarianPersonalProfile;
  clinic: VeterinarianClinicBrandingProfile;
};

export async function fetchVeterinarianPanelProfileBundle(
  supabase: SupabaseClient,
): Promise<VeterinarianPanelProfileBundle> {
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

  const { data: v, error: vErr } = await supabase
    .from("role_profiles_veterinarian")
    .select("user_id, working_hours, service_offer, clinic_profile")
    .eq("user_id", user.id)
    .maybeSingle();
  if (vErr) throw vErr;

  const docStatus = await fetchLatestDocStatuses(supabase, user.id);
  const personal = rowsToPersonalProfile(p as ProfileRow);
  const clinic = vetRowToClinicBranding(v as VetRoleRow | null, docStatus);
  return { personal, clinic };
}

export async function fetchVeterinarianClinicProfile(supabase: SupabaseClient): Promise<VeterinarianClinicProfile> {
  const { personal, clinic } = await fetchVeterinarianPanelProfileBundle(supabase);
  return mergeVeterinarianProfilesForDisplay(personal, clinic);
}

export type PersistVeterinarianPanelProfilesOpts = {
  avatarFile?: File | null;
  clinicLogoFile?: File | null;
};

/**
 * Kişisel alanlar yalnız `profiles`; klinik alanlar yalnız `role_profiles_veterinarian`.
 * `profiles.email` auth ile senkron; güncellenmez. Blob önizleme `avatar_url` olarak yazılmaz.
 */
export async function persistVeterinarianPanelProfiles(
  supabase: SupabaseClient,
  personal: VeterinarianPersonalProfile,
  clinic: VeterinarianClinicBrandingProfile,
  opts?: PersistVeterinarianPanelProfilesOpts,
): Promise<void> {
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr) throw userErr;
  if (!user) throw new Error("Oturum bulunamadı.");

  let avatarUrl = personal.profilePhotoUrl;
  if (opts && "avatarFile" in opts && opts.avatarFile === null) {
    avatarUrl = null;
  } else if (opts?.avatarFile) {
    avatarUrl = await uploadOwnerProfileAvatar(supabase, user.id, opts.avatarFile);
  }

  let clinicLogoUrl = clinic.clinicLogoUrl;
  if (opts && "clinicLogoFile" in opts && opts.clinicLogoFile === null) {
    clinicLogoUrl = null;
  } else if (opts?.clinicLogoFile) {
    clinicLogoUrl = await uploadVeterinarianClinicLogo(supabase, user.id, opts.clinicLogoFile);
  }

  const clinicForPersist: VeterinarianClinicBrandingProfile = { ...clinic, clinicLogoUrl };

  const displayName =
    [personal.firstName, personal.lastName].map((s) => s.trim()).filter(Boolean).join(" ") || null;

  const profilePatch: Record<string, unknown> = {
    display_name: displayName,
    phone: personal.phone.trim() || null,
    city: personal.city.trim() || null,
    district: personal.district.trim() || null,
    updated_at: new Date().toISOString(),
  };

  if (avatarUrl === null || avatarUrl === "") {
    profilePatch.avatar_url = null;
  } else if (avatarUrl && !avatarUrl.startsWith("blob:")) {
    profilePatch.avatar_url = avatarUrl;
  }

  const { error: pErr } = await supabase.from("profiles").update(profilePatch).eq("id", user.id);
  if (pErr) throw pErr;

  const clinicPayload = clinicBrandingToJsonPayload(clinicForPersist);
  const { error: vErr } = await supabase
    .from("role_profiles_veterinarian")
    .update({
      working_hours: clinicForPersist.workingHours,
      service_offer: clinicForPersist.serviceOffer,
      clinic_profile: clinicPayload,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", user.id);
  if (vErr) throw vErr;
}

async function replacePendingVerificationDoc(
  supabase: SupabaseClient,
  userId: string,
  docType: VetVerificationDocType,
  storagePath: string,
): Promise<void> {
  await supabase
    .from("vet_verification_documents")
    .delete()
    .eq("user_id", userId)
    .eq("doc_type", docType)
    .eq("status", "pending_review");

  const { error } = await supabase.from("vet_verification_documents").insert({
    user_id: userId,
    doc_type: docType,
    storage_path: storagePath,
    status: "pending_review",
  });
  if (error) throw error;
}

/** Onboarding tamamlama: profil + rol satırı + doğrulama PDF’leri + (sonrasında) setup_complete RPC çağrısı ayrı. */
export async function submitVeterinarianOnboardingToSupabase(
  supabase: SupabaseClient,
  payload: VeterinarianOnboardingPayload,
): Promise<void> {
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr) throw userErr;
  if (!user) throw new Error("Oturum bulunamadı.");

  const { identity, professionalVerification, location } = payload;
  const prof = professionalVerification.data;

  let avatarUrl: string | null = null;
  if (identity.profilePhotoFile) {
    avatarUrl = await uploadOwnerProfileAvatar(supabase, user.id, identity.profilePhotoFile);
  }

  const displayName =
    [identity.firstName, identity.lastName].map((s) => s.trim()).filter(Boolean).join(" ") || null;

  const profilePatch: Record<string, unknown> = {
    display_name: displayName,
    phone: identity.phone.trim() || null,
    city: location.city.trim() || null,
    district: location.district.trim() || null,
    updated_at: new Date().toISOString(),
  };
  if (avatarUrl) profilePatch.avatar_url = avatarUrl;

  const { error: pErr } = await supabase.from("profiles").update(profilePatch).eq("id", user.id);
  if (pErr) throw pErr;

  const clinicPayload: ClinicProfileJson = {
    doctorFirstName: identity.firstName.trim(),
    doctorLastName: identity.lastName.trim(),
    universityName: prof.universityName.trim(),
    graduationYear: prof.graduationYear.trim(),
    licenseNumber: prof.licenseNumber.trim(),
    workplaceName: prof.workplaceName.trim(),
    specialty: prof.specialty.trim(),
    experienceYears: prof.experienceYears.trim(),
    clinicAddress: location.clinicAddress.trim(),
    clinicPhone: identity.phone.trim(),
    clinicEmail: identity.email.trim(),
    hasEmergencyService: location.hasEmergencyService === true,
    aboutMe: undefined,
  };

  const { error: vErr } = await supabase
    .from("role_profiles_veterinarian")
    .update({
      working_hours: location.workingHours,
      service_offer: location.serviceOffer,
      clinic_profile: clinicPayload,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", user.id);
  if (vErr) throw vErr;

  if (!prof.diplomaPdf) throw new Error("Diploma PDF eksik.");
  const diplomaPath = await uploadVetVerificationPdf(supabase, user.id, "diploma", prof.diplomaPdf);
  await replacePendingVerificationDoc(supabase, user.id, "diploma", diplomaPath);

  if (!prof.clinicCertificatePdf) throw new Error("Klinik belgesi PDF eksik.");
  const clinicPath = await uploadVetVerificationPdf(
    supabase,
    user.id,
    "clinic_license",
    prof.clinicCertificatePdf,
  );
  await replacePendingVerificationDoc(supabase, user.id, "clinic_license", clinicPath);

  if (!prof.identityDocumentPdf) throw new Error("Kimlik doğrulama PDF eksik.");
  const idPath = await uploadVetVerificationPdf(
    supabase,
    user.id,
    "identity_verification",
    prof.identityDocumentPdf,
  );
  await replacePendingVerificationDoc(supabase, user.id, "identity_verification", idPath);
}
