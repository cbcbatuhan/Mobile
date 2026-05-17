import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { submitVeterinarianOnboardingToSupabase } from "@/lib/supabase/veterinarian-profile";
import { summarizeWorkingHours } from "@/lib/working-hours";
import type { VeterinarianOnboardingPayload } from "@/types/onboarding";

function fileMeta(file: File | null) {
  if (!file) return null;
  return {
    name: file.name,
    size: file.size,
    type: file.type,
  };
}

/** Konsol / log için File nesnelerini JSON uyumlu özetlere dönüştürür. */
export function serializeVeterinarianPayload(payload: VeterinarianOnboardingPayload) {
  const d = payload.professionalVerification.data;
  return {
    identity: {
      firstName: payload.identity.firstName,
      lastName: payload.identity.lastName,
      email: payload.identity.email,
      phone: payload.identity.phone,
      profilePhoto: fileMeta(payload.identity.profilePhotoFile),
    },
    professionalVerification: {
      status: payload.professionalVerification.status,
      data: {
        diplomaReady: d.diplomaReady,
        clinicCertificateReady: d.clinicCertificateReady,
        identityDocumentReady: d.identityDocumentReady,
        diplomaPayload: fileMeta(d.diplomaPdf),
        clinicCertificatePayload: fileMeta(d.clinicCertificatePdf),
        identityDocumentPayload: fileMeta(d.identityDocumentPdf),
        universityName: d.universityName,
        graduationYear: d.graduationYear,
        licenseNumber: d.licenseNumber,
        workplaceName: d.workplaceName,
        specialty: d.specialty,
        experienceYears: d.experienceYears,
      },
    },
    location: {
      ...payload.location,
      workingHoursSummary: summarizeWorkingHours(payload.location.workingHours),
    },
  };
}

/** `profiles`, `role_profiles_veterinarian`, `vet_verification_documents` + Storage. */
export async function submitVeterinarianOnboarding(payload: VeterinarianOnboardingPayload): Promise<void> {
  // eslint-disable-next-line no-console
  console.log("[AnimaBuddy] Veteriner onboarding → Supabase", serializeVeterinarianPayload(payload));
  getSupabaseEnv();
  const supabase = createSupabaseBrowserClient();
  await submitVeterinarianOnboardingToSupabase(supabase, payload);
}
