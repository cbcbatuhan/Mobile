"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { BinaryChoiceField } from "@/components/form/BinaryChoiceField";
import { ImageUploadField } from "@/components/form/ImageUploadField";
import { PdfUploadField } from "@/components/form/PdfUploadField";
import { SearchableSelectField } from "@/components/form/SearchableSelectField";
import { SelectField } from "@/components/form/SelectField";
import { TextAreaField } from "@/components/form/TextAreaField";
import { TextField } from "@/components/form/TextField";
import { WorkingHoursScheduleField } from "@/components/form/WorkingHoursScheduleField";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { submitVeterinarianOnboarding } from "@/lib/veterinarian-onboarding-submit";
import {
  validateVeterinarianIdentity,
  validateVeterinarianLocation,
  validateVeterinarianProfessional,
} from "@/lib/veterinarian-onboarding-validate";
import { getVeterinaryUniversitySelectOptions } from "@/data/veterinary-faculty-universities";
import { cn } from "@/lib/cn";
import { getTurkeyCitySelectOptions, getTurkeyDistrictSelectOptions } from "@/lib/turkey-locations";
import { dashboardPathForRole } from "@/lib/role-routing";
import { markRoleSetupCompleteRpc } from "@/lib/supabase/complete-role-setup";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { hydrateSessionStoreFromSupabase } from "@/lib/supabase/sync-user-session";
import { useOnboardingFlowStore } from "@/stores/useOnboardingFlowStore";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { useVeterinarianPanelStore } from "@/stores/useVeterinarianPanelStore";
import type { OnboardingVetServiceOffer } from "@/types/onboarding";
import {
  useVeterinarianOnboardingStore,
} from "@/stores/useVeterinarianOnboardingStore";
import type { VetFormStep } from "@/stores/useVeterinarianOnboardingStore";

const STEPS: { id: VetFormStep; title: string; subtitle: string }[] = [
  {
    id: 0,
    title: "Temel Kimlik Bilgileri",
    subtitle: "Profilinizde görünecek iletişim bilgilerinizi girin.",
  },
  {
    id: 1,
    title: "Mesleki Bilgiler",
    subtitle:
      "Bu bölümdeki bilgiler yönetici onayına gönderilir ve “onay bekliyor” statüsünde işlenir.",
  },
  {
    id: 2,
    title: "Lokasyon ve Hizmet Bilgileri",
    subtitle: "Hastalarınızın sizi bulmasına yardımcı olacak detayları paylaşın.",
  },
];

export function VeterinarianOnboardingClient() {
  const router = useRouter();
  const step = useVeterinarianOnboardingStore((s) => s.step);
  const setStep = useVeterinarianOnboardingStore((s) => s.setStep);
  const identity = useVeterinarianOnboardingStore((s) => s.identity);
  const patchIdentity = useVeterinarianOnboardingStore((s) => s.patchIdentity);
  const professional = useVeterinarianOnboardingStore((s) => s.professional);
  const patchProfessional = useVeterinarianOnboardingStore((s) => s.patchProfessional);
  const setDiplomaPdf = useVeterinarianOnboardingStore((s) => s.setDiplomaPdf);
  const location = useVeterinarianOnboardingStore((s) => s.location);
  const patchLocation = useVeterinarianOnboardingStore((s) => s.patchLocation);
  const setProfilePhoto = useVeterinarianOnboardingStore((s) => s.setProfilePhoto);
  const buildPayload = useVeterinarianOnboardingStore((s) => s.buildPayload);
  const resetForm = useVeterinarianOnboardingStore((s) => s.reset);
  const advanceAfterRoleOnboarding = useOnboardingFlowStore((s) => s.advanceAfterRoleOnboarding);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [rpcError, setRpcError] = useState<string | null>(null);
  const didPrefillEmail = useRef(false);

  useEffect(() => {
    if (didPrefillEmail.current) return;
    const sessionEmail = useUserSessionStore.getState().email?.trim();
    const current = useVeterinarianOnboardingStore.getState().identity.email.trim();
    if (sessionEmail && !current) {
      patchIdentity({ email: sessionEmail });
      didPrefillEmail.current = true;
    }
  }, [patchIdentity]);

  useEffect(() => {
    const { onboardingQueue, activeQueueIndex } = useOnboardingFlowStore.getState();
    const session = useUserSessionStore.getState();

    const inRegisterQueue =
      onboardingQueue.length > 0 && onboardingQueue[activeQueueIndex] === "veteriner";

    const resumeIncompleteVet =
      session.enrolledRoles.includes("veteriner") &&
      !session.roleSetupComplete.veteriner &&
      onboardingQueue.length === 0;

    if (inRegisterQueue || resumeIncompleteVet) {
      return;
    }

    if (session.enrolledRoles.includes("veteriner") && session.roleSetupComplete.veteriner) {
      router.replace(dashboardPathForRole("veteriner"));
      return;
    }

    router.replace(session.isLoggedIn ? "/giris/roller" : "/giris");
  }, [router]);

  const yearOptions = useMemo(() => {
    const y = new Date().getFullYear();
    const opts: { value: string; label: string }[] = [];
    for (let i = y; i >= 1950; i -= 1) {
      opts.push({ value: String(i), label: String(i) });
    }
    return opts;
  }, []);

  const citySelectOptions = useMemo(() => getTurkeyCitySelectOptions(), []);
  const districtSelectOptions = useMemo(
    () => getTurkeyDistrictSelectOptions(location.city),
    [location.city],
  );
  const universitySelectOptions = useMemo(() => getVeterinaryUniversitySelectOptions(), []);

  function clearError(key: string) {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function validateCurrent(): boolean {
    if (step === 0) {
      const e = validateVeterinarianIdentity(identity);
      setErrors(e);
      return Object.keys(e).length === 0;
    }
    if (step === 1) {
      const e = validateVeterinarianProfessional(professional);
      setErrors(e);
      return Object.keys(e).length === 0;
    }
    const e = validateVeterinarianLocation(location);
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleNext() {
    if (!validateCurrent()) return;
    if (step < 2) {
      setStep((step + 1) as VetFormStep);
      setErrors({});
      return;
    }
    setSubmitting(true);
    setRpcError(null);
    try {
      const payload = buildPayload();
      await submitVeterinarianOnboarding(payload);
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const { error: rpcErr } = await markRoleSetupCompleteRpc(supabase, "veteriner");
      if (rpcErr) {
        const m = rpcErr.message.toLowerCase();
        setRpcError(
          m.includes("role_not_enrolled")
            ? "Önce veteriner rolünü seçmelisiniz. Rol seçimine dönün."
            : rpcErr.message
        );
        return;
      }
      await hydrateSessionStoreFromSupabase(supabase);
      void useVeterinarianPanelStore.getState().reloadProfileFromSupabase();
      resetForm();
      const next = advanceAfterRoleOnboarding();
      if (next) router.push(next.nextPath);
    } catch (e) {
      setRpcError(e instanceof Error ? e.message : "Kayıt tamamlanamadı.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleBack() {
    if (step === 0) {
      const { onboardingQueue } = useOnboardingFlowStore.getState();
      const { isLoggedIn, enrolledRoles } = useUserSessionStore.getState();
      if (onboardingQueue.length > 0) {
        router.push("/onboarding/roller");
        return;
      }
      if (isLoggedIn && enrolledRoles.length > 1) {
        router.push("/giris/roller");
        return;
      }
      if (isLoggedIn) {
        router.push("/giris");
        return;
      }
      router.push("/onboarding/roller");
      return;
    }
    setStep((step - 1) as VetFormStep);
    setErrors({});
  }

  function handleProfileChange(file: File | null, previewUrl: string | null) {
    const prev = useVeterinarianOnboardingStore.getState().identity.profilePhotoPreviewUrl;
    if (prev) URL.revokeObjectURL(prev);
    setProfilePhoto(file, previewUrl);
    clearError("profilePhoto");
  }

  return (
    <Card className="border-primary/26 bg-gradient-to-br from-white via-muted to-primary/[0.22] shadow-xl shadow-primary/25">
      <div className="flex flex-col gap-2 border-b border-primary/10 pb-6">
        <p className="font-meta text-xs font-semibold uppercase tracking-[0.22em] text-primary">
          Veteriner onboarding
        </p>
        <h1 className="font-meta text-2xl font-bold text-slate-900 sm:text-3xl">
          {STEPS[step].title}
        </h1>
        <p className="font-sans text-sm leading-relaxed text-slate-600 sm:text-base">
          {STEPS[step].subtitle}
        </p>
      </div>

      <div className="mt-6" aria-label="Onboarding adımları">
        <div className="flex gap-2">
          {STEPS.map((s, idx) => {
            const reached = step >= s.id;
            return (
              <div key={s.id} className="flex-1">
                <div
                  className={cn(
                    "h-2 rounded-full transition",
                    reached ? "bg-primary" : "bg-primary/15",
                  )}
                  aria-hidden
                />
                <p
                  className={cn(
                    "mt-2 font-meta text-[11px] font-semibold leading-snug sm:text-xs",
                    step === s.id ? "text-slate-900" : "text-slate-500",
                  )}
                >
                  <span className="sr-only">
                    Adım {idx + 1} / {STEPS.length}:{" "}
                  </span>
                  {s.title}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-8 space-y-6">
        {step === 0 ? (
          <div className="space-y-5 rounded-2xl border border-primary/20 bg-muted/70 p-5 sm:p-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                name="firstName"
                autoComplete="given-name"
                label="Ad"
                required
                value={identity.firstName}
                onChange={(e) => {
                  patchIdentity({ firstName: e.target.value });
                  clearError("firstName");
                }}
                error={errors.firstName}
              />
              <TextField
                name="lastName"
                autoComplete="family-name"
                label="Soyad"
                required
                value={identity.lastName}
                onChange={(e) => {
                  patchIdentity({ lastName: e.target.value });
                  clearError("lastName");
                }}
                error={errors.lastName}
              />
            </div>
            <TextField
              name="email"
              type="email"
              autoComplete="email"
              label="E-posta"
              required
              value={identity.email}
              onChange={(e) => {
                patchIdentity({ email: e.target.value });
                clearError("email");
              }}
              error={errors.email}
            />
            <TextField
              name="phone"
              type="tel"
              autoComplete="tel"
              label="Telefon numarası"
              required
              hint="Örn. 05xx xxx xx xx veya +90 5xx xxx xx xx"
              value={identity.phone}
              onChange={(e) => {
                patchIdentity({ phone: e.target.value });
                clearError("phone");
              }}
              error={errors.phone}
            />
            <ImageUploadField
              label="Profil fotoğrafı"
              hint="Bu alan isteğe bağlıdır; yüklerseniz önizleme gösterilir."
              previewUrl={identity.profilePhotoPreviewUrl}
              onFileChange={handleProfileChange}
              error={errors.profilePhoto}
            />
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-5 rounded-2xl border border-accent/28 bg-accent/[0.14] p-5 sm:p-6">
            <p className="rounded-xl border border-accent/25 bg-white/80 px-4 py-3 font-sans text-sm text-slate-700">
              <span className="font-meta font-semibold text-accent">Onay süreci: </span>
              Diploma ve ruhsat gibi mesleki bilgiler kayıtta{" "}
              <span className="font-semibold text-slate-900">pending_admin_review</span>{" "}
              statüsüyle işlenecek şekilde tasarlanmıştır.
            </p>
            <PdfUploadField
              label="Diploma belgesi (PDF)"
              required
              sensitive
              hasDocument={professional.diplomaReady}
              onFileChange={(file) => {
                setDiplomaPdf(file);
                clearError("diplomaPdf");
              }}
              error={errors.diplomaPdf}
            />
            <PdfUploadField
              label="Klinik / işletme belgesi (PDF)"
              required
              sensitive
              hasDocument={professional.clinicCertificateReady}
              onFileChange={(file) => {
                patchProfessional({
                  clinicCertificatePdf: file,
                  clinicCertificateReady: Boolean(file),
                });
                clearError("clinicCertificate");
              }}
              error={errors.clinicCertificate}
            />
            <PdfUploadField
              label="Kimlik doğrulama belgesi (PDF)"
              required
              sensitive
              hasDocument={professional.identityDocumentReady}
              onFileChange={(file) => {
                patchProfessional({
                  identityDocumentPdf: file,
                  identityDocumentReady: Boolean(file),
                });
                clearError("identityDocument");
              }}
              error={errors.identityDocument}
            />
            <SearchableSelectField
              name="universityName"
              label="Veteriner fakültesi (üniversite)"
              required
              hint="Türkiye’de veteriner fakültesi bulunan üniversiteler listelenir; yazarak arayabilirsiniz."
              placeholder="Üniversite seçin…"
              searchPlaceholder="Üniversite ara…"
              options={universitySelectOptions}
              value={professional.universityName}
              onChange={(v) => {
                patchProfessional({ universityName: v });
                clearError("universityName");
              }}
              error={errors.universityName}
            />
            <SelectField
              name="graduationYear"
              label="Mezuniyet yılı"
              required
              placeholder="Seçin"
              options={yearOptions}
              value={professional.graduationYear}
              onChange={(e) => {
                patchProfessional({ graduationYear: e.target.value });
                clearError("graduationYear");
              }}
              error={errors.graduationYear}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                name="licenseNumber"
                label="Ruhsat numarası"
                required
                value={professional.licenseNumber}
                onChange={(e) => {
                  patchProfessional({ licenseNumber: e.target.value });
                  clearError("licenseNumber");
                }}
                error={errors.licenseNumber}
              />
              <TextField
                name="experienceYears"
                type="number"
                inputMode="numeric"
                min={0}
                max={60}
                label="Deneyim yılı"
                required
                value={professional.experienceYears}
                onChange={(e) => {
                  patchProfessional({ experienceYears: e.target.value });
                  clearError("experienceYears");
                }}
                error={errors.experienceYears}
              />
            </div>
            <TextField
              name="workplaceName"
              label="Çalıştığı klinik veya hastane"
              required
              value={professional.workplaceName}
              onChange={(e) => {
                patchProfessional({ workplaceName: e.target.value });
                clearError("workplaceName");
              }}
              error={errors.workplaceName}
            />
            <TextField
              name="specialty"
              label="Uzmanlık alanı"
              required
              value={professional.specialty}
              onChange={(e) => {
                patchProfessional({ specialty: e.target.value });
                clearError("specialty");
              }}
              error={errors.specialty}
            />
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-5 rounded-2xl border border-primary/20 bg-muted/70 p-5 sm:p-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <SearchableSelectField
                name="city"
                label="Şehir (il)"
                required
                hint="Liste uzun; arama kutusu ve kaydırma ile seçim yapın."
                placeholder="İl seçin…"
                searchPlaceholder="İl ara…"
                options={citySelectOptions}
                value={location.city}
                onChange={(city) => {
                  patchLocation({ city, district: "" });
                  clearError("city");
                  clearError("district");
                }}
                error={errors.city}
              />
              <SearchableSelectField
                name="district"
                label="İlçe"
                required
                disabled={!location.city}
                hint={
                  location.city
                    ? "Yalnızca seçtiğiniz ile bağlı ilçeler gösterilir."
                    : "Önce il seçin."
                }
                placeholder={location.city ? "İlçe seçin…" : "Önce il seçin"}
                searchPlaceholder="İlçe ara…"
                options={districtSelectOptions}
                value={location.district}
                onChange={(district) => {
                  patchLocation({ district });
                  clearError("district");
                }}
                error={errors.district}
              />
            </div>
            <TextAreaField
              name="clinicAddress"
              label="Klinik açık adresi"
              required
              rows={4}
              value={location.clinicAddress}
              onChange={(e) => {
                patchLocation({ clinicAddress: e.target.value });
                clearError("clinicAddress");
              }}
              error={errors.clinicAddress}
            />
            <WorkingHoursScheduleField
              value={location.workingHours}
              onChange={(workingHours) => {
                patchLocation({ workingHours });
                clearError("workingHours");
              }}
              error={errors.workingHours}
            />
            <BinaryChoiceField
              label="Acil hizmet var mı?"
              name="emergency"
              required
              value={location.hasEmergencyService}
              onChange={(v) => {
                patchLocation({ hasEmergencyService: v });
                clearError("hasEmergencyService");
              }}
              error={errors.hasEmergencyService}
            />
            <div>
              <p className="font-meta text-sm font-bold text-slate-900">Sunulan hizmet türleri (en az biri)</p>
              <p className="mt-0.5 font-sans text-xs text-slate-500">
                Panel ve arama filtrelerinde görünür. Supabase: service_offer tabloları ile hizalandırılabilir.
              </p>
              <div className="mt-3 flex flex-wrap gap-3 sm:gap-4">
                {(
                  [
                    ["vaccination", "Aşı / koruyucu hekimlik"],
                    ["surgery", "Cerrahi"],
                    ["general", "Genel kontrol"],
                    ["emergency", "Acil müdahale"],
                    ["homeVisit", "Ev hizmeti"],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex cursor-pointer items-center gap-2 rounded-full border border-primary/15 bg-white px-3 py-2 font-meta text-xs font-semibold text-slate-800 shadow-sm"
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-primary/30 text-primary"
                      checked={location.serviceOffer[key as keyof OnboardingVetServiceOffer]}
                      onChange={(e) => {
                        patchLocation({
                          serviceOffer: {
                            ...location.serviceOffer,
                            [key]: e.target.checked,
                          } as OnboardingVetServiceOffer,
                        });
                        clearError("serviceOffer");
                      }}
                    />
                    {label}
                  </label>
                ))}
              </div>
              {errors.serviceOffer ? (
                <p className="mt-2 font-meta text-xs text-accent" role="alert">
                  {errors.serviceOffer}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {rpcError ? (
        <p className="mt-8 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-center font-sans text-sm text-rose-900">
          {rpcError}
        </p>
      ) : null}

      <div className="mt-10 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <Button type="button" variant="outline" size="lg" onClick={handleBack}>
          {step === 0 ? "Rol seçimine dön" : "Geri"}
        </Button>
        <Button
          type="button"
          variant="accent"
          size="lg"
          className="sm:min-w-[220px]"
          disabled={submitting}
          onClick={() => void handleNext()}
        >
          {step < 2 ? "İleri" : submitting ? "Gönderiliyor…" : "Gönder ve devam et"}
        </Button>
      </div>
    </Card>
  );
}
