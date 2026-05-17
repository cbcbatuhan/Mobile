"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ImageUploadField } from "@/components/form/ImageUploadField";
import { SelectField } from "@/components/form/SelectField";
import type { SelectOption } from "@/components/form/SelectField";
import { TextAreaField } from "@/components/form/TextAreaField";
import { TextField } from "@/components/form/TextField";
import { ToggleRow } from "@/components/form/ToggleRow";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { AnimaBuddyIdReadonly } from "@/components/ui/AnimaBuddyIdReadonly";
import { useCaregiverPanelStore } from "@/stores/useCaregiverPanelStore";
import { revokePetBlobUrl } from "@/lib/pet-photo-url";
import type { CaregiverGender } from "@/types/caregiver-panel";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  fetchCaregiverProfile,
  persistCaregiverProfile,
  validateCaregiverProfileForSave,
} from "@/lib/supabase/caregiver-profile";
import { listDistrictsForProvince, listTrProvinceNames } from "@/data/tr-provinces-districts";

const GENDER_OPTIONS: { value: CaregiverGender; label: string }[] = [
  { value: "female", label: "Kadın" },
  { value: "male", label: "Erkek" },
  { value: "other", label: "Diğer" },
  { value: "unspecified", label: "Belirtmek istemiyorum" },
];

export function CaregiverProfileView() {
  const profile = useCaregiverPanelStore((s) => s.profile);
  const patchProfile = useCaregiverPanelStore((s) => s.patchProfile);
  const patchPremium = useCaregiverPanelStore((s) => s.patchPremium);
  const setProfilePhoto = useCaregiverPanelStore((s) => s.setProfilePhoto);

  const photoRef = useRef<string | null>(null);
  const pendingAvatarFileRef = useRef<File | null>(null);

  const [loadBusy, setLoadBusy] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [saveOk, setSaveOk] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const provinceOptions: SelectOption[] = useMemo(
    () => listTrProvinceNames().map((name) => ({ value: name, label: name })),
    [],
  );

  const districtOptions: SelectOption[] = useMemo(() => {
    if (!profile.city.trim()) return [];
    return listDistrictsForProvince(profile.city.trim()).map((d) => ({ value: d, label: d }));
  }, [profile.city]);

  const reload = useCallback(async () => {
    setLoadErr(null);
    setLoadBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const next = await fetchCaregiverProfile(supabase);
      useCaregiverPanelStore.getState().replaceCaregiverProfile(next);
      pendingAvatarFileRef.current = null;
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "Profil yüklenemedi.");
    } finally {
      setLoadBusy(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    photoRef.current = profile.profilePhotoPreviewUrl;
  }, [profile.profilePhotoPreviewUrl]);

  useEffect(() => {
    return () => revokePetBlobUrl(photoRef.current);
  }, []);

  useEffect(() => {
    if (!saveOk) return;
    const t = window.setTimeout(() => setSaveOk(null), 5000);
    return () => window.clearTimeout(t);
  }, [saveOk]);

  function handlePhoto(file: File | null, previewUrl: string | null) {
    const prev = profile.profilePhotoPreviewUrl;
    if (prev?.startsWith("blob:")) revokePetBlobUrl(prev);
    pendingAvatarFileRef.current = file;
    setProfilePhoto(previewUrl);
  }

  function handleCityChange(nextCity: string) {
    const d = profile.district.trim();
    const nextDistrict =
      nextCity && listDistrictsForProvince(nextCity).includes(d) ? d : "";
    patchProfile({ city: nextCity, district: nextDistrict });
  }

  async function handleSave() {
    setSaveErr(null);
    setSaveOk(null);
    const v = validateCaregiverProfileForSave(profile);
    setFieldErrors(v);
    if (Object.keys(v).length > 0) return;

    setSaveBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      await persistCaregiverProfile(supabase, profile, {
        avatarFile: pendingAvatarFileRef.current,
      });
      const fresh = await fetchCaregiverProfile(supabase);
      useCaregiverPanelStore.getState().replaceCaregiverProfile(fresh);
      pendingAvatarFileRef.current = null;
      setSaveOk("Profiliniz kaydedildi.");
    } catch (e) {
      setSaveErr(e instanceof Error ? e.message : "Kayıt başarısız.");
    } finally {
      setSaveBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div>
          <h1 className="font-meta text-2xl font-bold text-slate-900">Profil</h1>
          <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
            Bilgileriniz hesabınıza bağlıdır; kaydettiğinizde veritabanına yazılır ve yenilediğinizde korunur.
          </p>
          <div className="mt-4 max-w-md">
            <AnimaBuddyIdReadonly value={profile.animaBuddyId} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="md" disabled={loadBusy} onClick={() => void reload()}>
            {loadBusy ? "Yükleniyor…" : "Yenile"}
          </Button>
          <Button type="button" variant="accent" size="md" disabled={saveBusy || loadBusy} onClick={() => void handleSave()}>
            {saveBusy ? "Kaydediliyor…" : "Kaydet"}
          </Button>
        </div>
      </div>

      {loadErr ? (
        <Card className="border-rose-200/80 bg-rose-50/40 p-4 sm:p-5">
          <p className="font-sans text-sm text-rose-900">Profil yüklenemedi: {loadErr}</p>
          <Button type="button" className="mt-3" variant="accent" size="md" onClick={() => void reload()}>
            Tekrar dene
          </Button>
        </Card>
      ) : null}

      {saveErr ? (
        <Card className="border-rose-200/80 bg-rose-50/40 p-4 sm:p-5">
          <p className="font-sans text-sm text-rose-900">{saveErr}</p>
        </Card>
      ) : null}

      {saveOk ? (
        <Card className="border-emerald-200/80 bg-emerald-50/50 p-4 sm:p-5">
          <p className="font-sans text-sm text-emerald-900">{saveOk}</p>
        </Card>
      ) : null}

      {loadBusy && !loadErr ? (
        <Card className="border-primary/20 bg-white/80 p-5">
          <p className="font-sans text-sm text-slate-600">Profil bilgileri yükleniyor…</p>
        </Card>
      ) : null}

      {!loadBusy && !loadErr ? (
        <div className={`space-y-6 ${saveBusy ? "pointer-events-none opacity-70" : ""}`}>
          <Card className="border-primary/22 bg-gradient-to-br from-muted via-white to-primary/[0.14] p-5 sm:p-6">
            <p className="font-meta text-sm font-bold text-slate-900">Kimlik & iletişim</p>
            <div className="mt-4">
              <ImageUploadField
                label="Profil fotoğrafı"
                hint="İsteğe bağlı; güven için önerilir. Kaydet ile sunucuya yüklenir."
                previewUrl={profile.profilePhotoPreviewUrl}
                onFileChange={handlePhoto}
              />
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <TextField
                label="Ad"
                name="fn"
                value={profile.firstName}
                onChange={(e) => patchProfile({ firstName: e.target.value })}
                error={fieldErrors.firstName}
                required
              />
              <TextField
                label="Soyad"
                name="ln"
                value={profile.lastName}
                onChange={(e) => patchProfile({ lastName: e.target.value })}
                error={fieldErrors.lastName}
                required
              />
              <TextField
                label="E-posta"
                name="em"
                type="email"
                value={profile.email}
                disabled
                readOnly
                hint="E-posta hesap / kimlik doğrulama ile yönetilir; buradan değiştirilemez."
              />
              <TextField
                label="Telefon"
                name="ph"
                type="tel"
                value={profile.phone}
                onChange={(e) => patchProfile({ phone: e.target.value })}
                error={fieldErrors.phone}
                required
              />
              <ToggleRow
                title="Telefonu profilde gizle"
                description="Sahipler talep kabulünden sonra iletişim bilgisini görebilir (üretim kuralı)."
                checked={profile.hidePhoneOnProfile}
                onChange={(v) => patchProfile({ hidePhoneOnProfile: v })}
              />
              <SelectField
                label="Cinsiyet"
                name="gender"
                options={GENDER_OPTIONS}
                value={profile.gender}
                onChange={(e) => patchProfile({ gender: e.target.value as CaregiverGender })}
              />
              <TextField
                label="Yaş"
                name="age"
                type="number"
                min={18}
                max={90}
                value={String(profile.age)}
                onChange={(e) => patchProfile({ age: Number(e.target.value) || 18 })}
                error={fieldErrors.age}
              />
            </div>
          </Card>

          <Card className="border-primary/22 bg-white p-5 sm:p-6">
            <p className="font-meta text-sm font-bold text-slate-900">Konum & hizmet alanı</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <SelectField
                label="Şehir"
                name="city"
                options={provinceOptions}
                value={profile.city}
                onChange={(e) => handleCityChange(e.target.value)}
                placeholder="Şehir seçin"
                required
                error={fieldErrors.city}
              />
              <SelectField
                label="İlçe"
                name="district"
                options={districtOptions}
                value={profile.district}
                onChange={(e) => patchProfile({ district: e.target.value })}
                placeholder={profile.city.trim() ? "İlçe seçin" : "Önce şehir seçin"}
                disabled={!profile.city.trim()}
                required
                error={fieldErrors.district}
              />
              <TextAreaField
                label="Hizmet verilen bölgeler"
                name="areas"
                rows={3}
                className="sm:col-span-2"
                value={profile.serviceAreas}
                onChange={(e) => patchProfile({ serviceAreas: e.target.value })}
                hint="Mahalle / hat / ek bilgi (serbest metin)."
              />
              <TextAreaField
                label="Kısa biyografi"
                name="bio"
                rows={3}
                className="sm:col-span-2"
                value={profile.bioShort}
                onChange={(e) => patchProfile({ bioShort: e.target.value })}
              />
            </div>
          </Card>

          <Card className="border-primary/22 bg-gradient-to-br from-white to-muted p-5 sm:p-6">
            <p className="font-meta text-sm font-bold text-slate-900">Deneyim & uzmanlık</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <TextField
                label="Deneyim (yıl)"
                name="exy"
                type="number"
                min={0}
                max={60}
                value={String(profile.experienceYears)}
                onChange={(e) => patchProfile({ experienceYears: Number(e.target.value) || 0 })}
                error={fieldErrors.experienceYears}
              />
              <TextField
                label="Uzman olduğu hayvan türleri (etiket)"
                name="tags"
                hint="Örn. Kedi, köpek S/M"
                value={profile.speciesExpertTags}
                onChange={(e) => patchProfile({ speciesExpertTags: e.target.value })}
              />
              <TextAreaField
                label="Hayvanlarla ilgili tecrübe"
                name="exp"
                rows={4}
                className="sm:col-span-2"
                value={profile.animalExperience}
                onChange={(e) => patchProfile({ animalExperience: e.target.value })}
              />
            </div>
            <p className="mt-4 rounded-lg border border-primary/15 bg-primary/[0.05] px-3 py-2 font-sans text-xs text-primary/90">
              Sertifika yükleme alanı <strong>Güven</strong> sekmesine taşındı; onaylanan sertifika sahiplerine
              <span className="ml-1 font-meta font-semibold">Profesyonel Bakıcı</span> rozeti açılır.
            </p>
          </Card>

          <Card className="border-accent/25 bg-gradient-to-br from-accent/[0.08] via-white to-muted p-5 sm:p-6">
            <p className="font-meta text-sm font-bold text-slate-900">Hakkımda & çalışma tarzı</p>
            <div className="mt-4 space-y-4">
              <TextAreaField
                label="Hakkımda"
                name="about"
                rows={4}
                value={profile.premium.about}
                onChange={(e) => patchPremium({ about: e.target.value })}
              />
              <TextAreaField
                label="Deneyim hikayem"
                name="story"
                rows={4}
                value={profile.premium.experienceStory}
                onChange={(e) => patchPremium({ experienceStory: e.target.value })}
              />
              <TextAreaField
                label="Baktığım hayvan türleri (detay)"
                name="types"
                rows={3}
                value={profile.premium.animalTypesExpertise}
                onChange={(e) => patchPremium({ animalTypesExpertise: e.target.value })}
              />
              <TextAreaField
                label="Ek hizmetler"
                name="extra"
                rows={3}
                value={profile.premium.extraServices}
                onChange={(e) => patchPremium({ extraServices: e.target.value })}
              />
              <TextAreaField
                label="Kurallarım"
                name="rules"
                rows={3}
                value={profile.premium.houseRules}
                onChange={(e) => patchPremium({ houseRules: e.target.value })}
              />
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
