"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/ui/Card";
import { TextField } from "@/components/form/TextField";
import { TextAreaField } from "@/components/form/TextAreaField";
import { Button } from "@/components/ui/Button";
import { ToggleRow } from "@/components/form/ToggleRow";
import { WorkingHoursScheduleField } from "@/components/form/WorkingHoursScheduleField";
import { ImageUploadField } from "@/components/form/ImageUploadField";
import { useVeterinarianPanelStore } from "@/stores/useVeterinarianPanelStore";
import { revokePetBlobUrl } from "@/lib/pet-photo-url";
import {
  VET_SERVICE_LABELS,
  type AdminDocumentPipelineStatus,
  type VetServiceType,
} from "@/types/veterinarian-panel";
import { AnimaBuddyIdReadonly } from "@/components/ui/AnimaBuddyIdReadonly";
import { cn } from "@/lib/cn";
import { formatVetPanelWorkingHours, validateVeterinarianWorkingHours } from "@/lib/working-hours";

const DOC_STATUS_LABEL: Record<AdminDocumentPipelineStatus, string> = {
  not_submitted: "Gönderilmedi",
  pending_review: "Yönetici incelemesinde",
  approved: "Onaylı",
  rejected: "Reddedildi",
};

type PhotoDraft = { kind: "none" } | { kind: "new"; file: File; url: string } | { kind: "remove" };

type ProfileTab = "personal" | "clinic";

export function VeterinarianProfileView() {
  const personal = useVeterinarianPanelStore((s) => s.personalProfile);
  const clinic = useVeterinarianPanelStore((s) => s.clinicProfile);
  const patchPersonal = useVeterinarianPanelStore((s) => s.patchPersonalProfile);
  const patchClinic = useVeterinarianPanelStore((s) => s.patchClinicProfile);
  const setSvc = useVeterinarianPanelStore((s) => s.setServiceOffer);
  const saveProfileToSupabase = useVeterinarianPanelStore((s) => s.saveProfileToSupabase);

  const [tab, setTab] = useState<ProfileTab>("personal");
  const [photoDraft, setPhotoDraft] = useState<PhotoDraft>({ kind: "none" });
  const [logoDraft, setLogoDraft] = useState<PhotoDraft>({ kind: "none" });
  const draftUrlRef = useRef<string | null>(null);
  const logoDraftUrlRef = useRef<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [saveOk, setSaveOk] = useState(false);

  useEffect(() => {
    draftUrlRef.current = photoDraft.kind === "new" ? photoDraft.url : null;
  }, [photoDraft]);

  useEffect(() => {
    logoDraftUrlRef.current = logoDraft.kind === "new" ? logoDraft.url : null;
  }, [logoDraft]);

  useEffect(() => {
    return () => {
      revokePetBlobUrl(draftUrlRef.current);
      revokePetBlobUrl(logoDraftUrlRef.current);
    };
  }, []);

  const displayPersonalPhotoUrl =
    photoDraft.kind === "new" ? photoDraft.url : photoDraft.kind === "remove" ? null : personal.profilePhotoUrl;

  const displayClinicLogoUrl =
    logoDraft.kind === "new" ? logoDraft.url : logoDraft.kind === "remove" ? null : clinic.clinicLogoUrl;

  function handlePersonalPhotoFile(file: File | null, previewUrl: string | null) {
    if (photoDraft.kind === "new") revokePetBlobUrl(photoDraft.url);
    if (!previewUrl || !file) {
      setPhotoDraft(personal.profilePhotoUrl ? { kind: "remove" } : { kind: "none" });
      return;
    }
    setPhotoDraft({ kind: "new", file, url: previewUrl });
  }

  function handleClinicLogoFile(file: File | null, previewUrl: string | null) {
    if (logoDraft.kind === "new") revokePetBlobUrl(logoDraft.url);
    if (!previewUrl || !file) {
      setLogoDraft(clinic.clinicLogoUrl ? { kind: "remove" } : { kind: "none" });
      return;
    }
    setLogoDraft({ kind: "new", file, url: previewUrl });
  }

  function cancelPersonalPhotoDraft() {
    if (photoDraft.kind === "new") revokePetBlobUrl(photoDraft.url);
    setPhotoDraft({ kind: "none" });
  }

  function cancelLogoDraft() {
    if (logoDraft.kind === "new") revokePetBlobUrl(logoDraft.url);
    setLogoDraft({ kind: "none" });
  }

  const hoursError = useMemo(
    () => validateVeterinarianWorkingHours(clinic.workingHours),
    [clinic.workingHours],
  );

  const personalInitials =
    `${personal.firstName?.[0] ?? ""}${personal.lastName?.[0] ?? ""}`.trim() || "—";

  const clinicInitials =
    `${clinic.doctorFirstName?.[0] ?? ""}${clinic.doctorLastName?.[0] ?? ""}`.trim() ||
    (clinic.workplaceName?.[0] ?? "—");

  async function handleSaveProfile() {
    setSaveOk(false);
    if (hoursError) {
      setSaveErr(hoursError);
      return;
    }
    setSaveErr(null);
    setSaving(true);
    try {
      if (photoDraft.kind === "remove") {
        patchPersonal({ profilePhotoUrl: null });
      }
      if (logoDraft.kind === "remove") {
        patchClinic({ clinicLogoUrl: null });
      }
      const err = await saveProfileToSupabase({
        avatarFile: photoDraft.kind === "new" ? photoDraft.file : undefined,
        clinicLogoFile: logoDraft.kind === "new" ? logoDraft.file : undefined,
      });
      if (err) {
        setSaveErr(err);
        return;
      }
      if (photoDraft.kind === "new") revokePetBlobUrl(photoDraft.url);
      if (logoDraft.kind === "new") revokePetBlobUrl(logoDraft.url);
      setPhotoDraft({ kind: "none" });
      setLogoDraft({ kind: "none" });
      setSaveOk(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-meta text-2xl font-bold text-slate-900">Profil &amp; klinik</h1>
        <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
          Hesap bilgileriniz (kişisel profil) ile sahiplere ve bağlantılarda görünen klinik profili ayrı tutulur; çoklu
          rolde veriler karışmaz. Klinik alanları boşsa panel, ilgili yerlerde kişisel bilgilerinize düşer.
        </p>
      </div>

      <div
        className="flex flex-wrap gap-2 rounded-xl border border-primary/15 bg-primary/[0.04] p-1.5"
        role="tablist"
        aria-label="Profil sekmeleri"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "personal"}
          className={cn(
            "rounded-lg px-4 py-2 font-meta text-sm font-semibold transition-colors",
            tab === "personal"
              ? "bg-white text-primary shadow-sm"
              : "text-slate-600 hover:text-slate-900",
          )}
          onClick={() => setTab("personal")}
        >
          Kişisel profil
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "clinic"}
          className={cn(
            "rounded-lg px-4 py-2 font-meta text-sm font-semibold transition-colors",
            tab === "clinic"
              ? "bg-white text-primary shadow-sm"
              : "text-slate-600 hover:text-slate-900",
          )}
          onClick={() => setTab("clinic")}
        >
          Klinik profili
        </button>
      </div>

      {saveErr ? (
        <p className="rounded-lg border border-red-200 bg-red-50/80 px-3 py-2 font-sans text-sm text-red-900">
          {saveErr}
        </p>
      ) : null}
      {saveOk ? (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50/80 px-3 py-2 font-sans text-sm text-emerald-900">
          Profil kaydedildi.
        </p>
      ) : null}

      {tab === "personal" ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="border-primary/20 p-5 sm:p-6 lg:col-span-2">
            <p className="font-meta text-sm font-bold">Hesap &amp; iletişim</p>
            <p className="mt-1 font-sans text-xs text-slate-500">
              Bu alan hesap profilinizi günceller; AnimaBuddy ID sabittir.
            </p>
            <div className="mt-4 max-w-md">
              <AnimaBuddyIdReadonly value={personal.animaBuddyId} />
            </div>
            <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-start">
              <div
                className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-primary/20 bg-slate-50 text-lg font-bold text-slate-500"
                aria-hidden={!!displayPersonalPhotoUrl}
              >
                {displayPersonalPhotoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={displayPersonalPhotoUrl} alt="" className="size-full object-cover" />
                ) : (
                  <span className="font-meta tracking-tight text-primary">{personalInitials}</span>
                )}
              </div>
              <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <ImageUploadField
                    label="Kişisel profil fotoğrafı"
                    hint="Hesap avatarınız; klinik logosundan bağımsızdır."
                    previewUrl={displayPersonalPhotoUrl}
                    onFileChange={handlePersonalPhotoFile}
                  />
                  {photoDraft.kind !== "none" ? (
                    <div className="mt-3">
                      <Button type="button" size="md" variant="ghost" onClick={cancelPersonalPhotoDraft}>
                        Fotoğraf seçimini iptal et
                      </Button>
                    </div>
                  ) : null}
                </div>
                <TextField
                  label="Ad"
                  name="fn"
                  value={personal.firstName}
                  onChange={(e) => patchPersonal({ firstName: e.target.value })}
                />
                <TextField
                  label="Soyad"
                  name="ln"
                  value={personal.lastName}
                  onChange={(e) => patchPersonal({ lastName: e.target.value })}
                />
                <TextField
                  label="E-posta"
                  name="em"
                  className="sm:col-span-2"
                  value={personal.email}
                  readOnly
                  hint="E-posta Supabase Auth ile yönetilir; burada salt okunur."
                />
                <TextField
                  label="Telefon"
                  name="ph"
                  className="sm:col-span-2"
                  value={personal.phone}
                  onChange={(e) => patchPersonal({ phone: e.target.value })}
                />
                <TextField
                  label="Şehir"
                  name="ci"
                  value={personal.city}
                  onChange={(e) => patchPersonal({ city: e.target.value })}
                />
                <TextField
                  label="İlçe"
                  name="di"
                  value={personal.district}
                  onChange={(e) => patchPersonal({ district: e.target.value })}
                />
              </div>
            </div>
          </Card>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="border-primary/20 p-5 sm:p-6 lg:col-span-2">
            <p className="font-meta text-sm font-bold">Klinikte görünen kimlik</p>
            <p className="mt-1 font-sans text-xs text-slate-500">
              Randevu, bağlantı ve aşı kartlarında öncelikle bu bilgiler kullanılır; boş bıraktığınız alanlar için
              kişisel profilinize düşülür.
            </p>
            <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-start">
              <div
                className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-primary/20 bg-slate-50 text-lg font-bold text-slate-500"
                aria-hidden={!!displayClinicLogoUrl}
              >
                {displayClinicLogoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={displayClinicLogoUrl} alt="" className="size-full object-cover" />
                ) : (
                  <span className="font-meta tracking-tight text-primary">{clinicInitials}</span>
                )}
              </div>
              <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <ImageUploadField
                    label="Klinik logosu / klinik görseli"
                    hint="Sahip arayüzünde klinik kartlarında kullanılır; boşsa kişisel avatarınız gösterilir."
                    previewUrl={displayClinicLogoUrl}
                    onFileChange={handleClinicLogoFile}
                  />
                  {logoDraft.kind !== "none" ? (
                    <div className="mt-3">
                      <Button type="button" size="md" variant="ghost" onClick={cancelLogoDraft}>
                        Logo seçimini iptal et
                      </Button>
                    </div>
                  ) : null}
                </div>
                <TextField
                  label="Doktor adı"
                  name="dfn"
                  value={clinic.doctorFirstName}
                  onChange={(e) => patchClinic({ doctorFirstName: e.target.value })}
                />
                <TextField
                  label="Doktor soyadı"
                  name="dln"
                  value={clinic.doctorLastName}
                  onChange={(e) => patchClinic({ doctorLastName: e.target.value })}
                />
                <TextField
                  label="Mezun olunan üniversite"
                  name="uni"
                  className="sm:col-span-2"
                  value={clinic.universityName}
                  onChange={(e) => patchClinic({ universityName: e.target.value })}
                />
                <TextField
                  label="Bölüm"
                  name="und"
                  className="sm:col-span-2"
                  value={clinic.universityDepartment}
                  onChange={(e) => patchClinic({ universityDepartment: e.target.value })}
                />
                <TextField
                  label="Mezuniyet yılı"
                  name="gy"
                  value={clinic.graduationYear}
                  onChange={(e) => patchClinic({ graduationYear: e.target.value })}
                />
                <TextField
                  label="Veteriner hekimlik ruhsat numarası"
                  name="lic"
                  value={clinic.licenseNumber}
                  onChange={(e) => patchClinic({ licenseNumber: e.target.value })}
                />
                <TextField
                  label="Deneyim (yıl)"
                  name="ex"
                  value={clinic.experienceYears}
                  onChange={(e) => patchClinic({ experienceYears: e.target.value })}
                />
                <TextField
                  label="Klinik / işletme adı"
                  name="wp"
                  className="sm:col-span-2"
                  value={clinic.workplaceName}
                  onChange={(e) => patchClinic({ workplaceName: e.target.value })}
                />
                <TextField
                  label="Uzmanlık alanı"
                  name="sp"
                  className="sm:col-span-2"
                  value={clinic.specialty}
                  onChange={(e) => patchClinic({ specialty: e.target.value })}
                />
                <TextField
                  label="Klinik telefon"
                  name="cph"
                  value={clinic.clinicPhone}
                  onChange={(e) => patchClinic({ clinicPhone: e.target.value })}
                />
                <TextField
                  label="Klinik e-posta"
                  name="cem"
                  value={clinic.clinicEmail}
                  onChange={(e) => patchClinic({ clinicEmail: e.target.value })}
                />
                <TextAreaField
                  className="sm:col-span-2"
                  label="Klinik adresi"
                  name="addr"
                  rows={3}
                  value={clinic.clinicAddress}
                  onChange={(e) => patchClinic({ clinicAddress: e.target.value })}
                />
                <TextAreaField
                  className="sm:col-span-2"
                  label="Klinik tanıtımı"
                  name="about"
                  rows={4}
                  value={clinic.aboutMe}
                  onChange={(e) => patchClinic({ aboutMe: e.target.value })}
                />
                <div className="sm:col-span-2">
                  <ToggleRow
                    title="Acil hizmet"
                    description="Kliniğinizin sunduğu acil hizmet bilgisi (sahip tarafındaki kartlarda)."
                    checked={clinic.hasEmergencyService}
                    onChange={(v) => patchClinic({ hasEmergencyService: v })}
                  />
                </div>
              </div>
            </div>
          </Card>

          <Card className="border-primary/20 p-5 sm:p-6">
            <p className="font-meta text-sm font-bold">Yönetici onayı &amp; belgeler</p>
            <p className="mt-1 font-sans text-xs text-slate-500">
              Diploma, klinik ruhsatı ve kimlik doğrulama yalnızca onay sürecine gönderilir; panelde yalnızca durum
              görüntülenir.
            </p>
            <ul className="mt-3 space-y-2 font-sans text-sm text-slate-800">
              <li className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-2">
                <span className="text-slate-600">Diploma</span>
                <span className="font-medium text-slate-900">
                  {DOC_STATUS_LABEL[clinic.adminDocumentStatus.diploma]}
                </span>
              </li>
              <li className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-2">
                <span className="text-slate-600">Klinik / işletme belgesi</span>
                <span className="font-medium text-slate-900">
                  {DOC_STATUS_LABEL[clinic.adminDocumentStatus.clinicLicense]}
                </span>
              </li>
              <li className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-slate-600">Kimlik doğrulama</span>
                <span className="font-medium text-slate-900">
                  {DOC_STATUS_LABEL[clinic.adminDocumentStatus.identityVerification]}
                </span>
              </li>
            </ul>
          </Card>

          <div className="min-w-0 space-y-3 lg:col-span-2">
            <WorkingHoursScheduleField
              label="Çalışma / müsaitlik saatleri"
              value={clinic.workingHours}
              error={hoursError ?? undefined}
              onChange={(next) => patchClinic({ workingHours: next })}
              className="w-full"
            />
            <p className="rounded-xl border border-primary/15 bg-primary/[0.04] px-3 py-2 font-sans text-sm text-slate-800">
              <span className="font-meta font-semibold text-primary">Özet: </span>
              {formatVetPanelWorkingHours(clinic.workingHours)}
            </p>
          </div>

          <Card className="border-primary/20 p-5 sm:p-6 lg:col-span-2">
            <p className="font-meta text-sm font-bold">Hizmet türleri (panel &amp; arama)</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(Object.keys(VET_SERVICE_LABELS) as VetServiceType[]).map((k) => (
                <Button
                  key={k}
                  type="button"
                  size="md"
                  variant={clinic.serviceOffer[k] ? "primary" : "outline"}
                  onClick={() => setSvc({ [k]: !clinic.serviceOffer[k] } as Partial<Record<VetServiceType, boolean>>)}
                  className={cn(!clinic.serviceOffer[k] && "opacity-70")}
                >
                  {VET_SERVICE_LABELS[k]}
                </Button>
              ))}
            </div>
          </Card>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-primary/10 pt-6">
        <Button type="button" variant="accent" size="lg" disabled={saving} onClick={() => void handleSaveProfile()}>
          {saving ? "Kaydediliyor…" : "Profili kaydet"}
        </Button>
      </div>
    </div>
  );
}
