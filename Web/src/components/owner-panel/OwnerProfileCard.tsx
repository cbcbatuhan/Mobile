"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { TextAreaField } from "@/components/form/TextAreaField";
import { SearchableSelectField } from "@/components/form/SearchableSelectField";
import { TextField } from "@/components/form/TextField";
import {
  getTurkeyCitySelectOptions,
  getTurkeyDistrictSelectOptions,
  withLegacyLocationOption,
} from "@/lib/turkey-locations";
import { ImageUploadField } from "@/components/form/ImageUploadField";
import { useOwnerPanelStore } from "@/stores/useOwnerPanelStore";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { getEffectivePlanType } from "@/lib/plan-gating";
import { AnimaBuddyIdReadonly } from "@/components/ui/AnimaBuddyIdReadonly";
import { cn } from "@/lib/cn";

export function OwnerProfileCard() {
  const planType = useUserSessionStore((s) => s.planType);
  const isPremium = useMemo(() => getEffectivePlanType({ planType }) === "premium", [planType]);
  const profile = useOwnerPanelStore((s) => s.profile);
  const saveOwnerProfile = useOwnerPanelStore((s) => s.saveOwnerProfile);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(profile);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editing) setDraft(profile);
  }, [profile, editing]);

  async function save() {
    setSaveError(null);
    setSaving(true);
    const err = await saveOwnerProfile(
      {
        ...draft,
        email: profile.email,
        animaBuddyId: profile.animaBuddyId,
      },
      pendingAvatarFile ? { avatarFile: pendingAvatarFile } : undefined,
    );
    setSaving(false);
    if (err) {
      setSaveError(err);
      return;
    }
    if (draft.avatarUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(draft.avatarUrl);
    }
    setPendingAvatarFile(null);
    setEditing(false);
  }

  function cancel() {
    if (draft.avatarUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(draft.avatarUrl);
    }
    setPendingAvatarFile(null);
    setDraft(profile);
    setEditing(false);
  }

  const initials = `${profile.firstName?.[0] ?? ""}${profile.lastName?.[0] ?? ""}`.toUpperCase();

  const citySelectOptions = useMemo(
    () => withLegacyLocationOption(getTurkeyCitySelectOptions(), draft.city),
    [draft.city],
  );
  const districtSelectOptions = useMemo(
    () => withLegacyLocationOption(getTurkeyDistrictSelectOptions(draft.city), draft.district),
    [draft.city, draft.district],
  );

  return (
    <Card className="border-primary/26 bg-gradient-to-br from-primary/[0.24] via-primary/[0.08] to-accent/[0.20] shadow-xl shadow-primary/25">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-meta text-xs font-semibold uppercase tracking-wide text-primary">
            Profil
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h2 className="font-meta text-lg font-bold text-slate-900">Görünür bilgiler</h2>
            {isPremium ? (
              <span className="rounded-full bg-gradient-to-r from-amber-500 to-amber-600 px-2.5 py-0.5 font-meta text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">
                Premium
              </span>
            ) : null}
          </div>
        </div>
        {!editing ? (
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => {
              setDraft(profile);
              setPendingAvatarFile(null);
              setEditing(true);
            }}
          >
            Düzenle
          </Button>
        ) : null}
      </div>

      <div className="mt-4 max-w-md">
        <AnimaBuddyIdReadonly value={profile.animaBuddyId} />
      </div>

      <div className="mt-6 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <div
          className={cn(
            "relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-primary/15 bg-muted text-primary",
            profile.avatarUrl && "border-primary/25 bg-white",
          )}
        >
          {profile.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.avatarUrl}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="font-meta text-2xl font-bold">{initials}</span>
          )}
        </div>
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="font-meta text-xl font-bold text-slate-900">
            {profile.firstName} {profile.lastName}
          </p>
          <p className="mt-1 break-all font-sans text-sm text-slate-600">{profile.email}</p>
          <p className="mt-0.5 font-sans text-sm text-slate-600">{profile.phone}</p>
          <p className="mt-1 font-sans text-sm text-slate-600">
            {profile.city}, {profile.district}
          </p>
        </div>
      </div>

      {profile.about ? (
        <p className="mt-5 rounded-xl border border-primary/18 bg-muted/70 p-4 font-sans text-sm leading-relaxed text-slate-700">
          {profile.about}
        </p>
      ) : (
        <p className="mt-5 font-sans text-sm italic text-slate-500">Kısa bir “hakkımda” ekleyebilirsiniz.</p>
      )}

      {editing ? (
        <div className="mt-6 space-y-4 border-t border-primary/10 pt-6">
          <ImageUploadField
            label="Profil fotoğrafı"
            hint="Kaydettiğinizde fotoğraf hesabınıza özel klasöre yüklenir; buradan tekrar değiştirebilir veya kaldırabilirsiniz."
            previewUrl={draft.avatarUrl}
            onFileChange={(file, preview) => {
              setPendingAvatarFile(file);
              setDraft((d) => ({
                ...d,
                avatarUrl: preview,
              }));
            }}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Ad"
              name="firstName"
              value={draft.firstName}
              onChange={(e) => setDraft((d) => ({ ...d, firstName: e.target.value }))}
            />
            <TextField
              label="Soyad"
              name="lastName"
              value={draft.lastName}
              onChange={(e) => setDraft((d) => ({ ...d, lastName: e.target.value }))}
            />
          </div>
          <TextField
            label="E-posta (salt okunur)"
            name="email"
            type="email"
            value={profile.email}
            readOnly
          />
          <p className="-mt-2 font-sans text-xs text-slate-500">
            E-posta hesabınızla senkron kalır; değişiklik için Ayarlar → Hesap yönetimi akışını kullanın.
          </p>
          <TextField
            label="Telefon"
            name="phone"
            value={draft.phone}
            onChange={(e) => setDraft((d) => ({ ...d, phone: e.target.value }))}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <SearchableSelectField
              name="city"
              label="Şehir (il)"
              placeholder="İl seçin…"
              searchPlaceholder="İl ara…"
              options={citySelectOptions}
              value={draft.city}
              onChange={(city) => setDraft((d) => ({ ...d, city, district: "" }))}
            />
            <SearchableSelectField
              name="district"
              label="İlçe"
              disabled={!draft.city}
              placeholder={draft.city ? "İlçe seçin…" : "Önce il seçin"}
              searchPlaceholder="İlçe ara…"
              hint={draft.city ? undefined : "Önce şehir seçin."}
              options={districtSelectOptions}
              value={draft.district}
              onChange={(district) => setDraft((d) => ({ ...d, district }))}
            />
          </div>
          <TextAreaField
            label="Hakkımda"
            name="about"
            rows={4}
            value={draft.about}
            onChange={(e) => setDraft((d) => ({ ...d, about: e.target.value }))}
          />
          {saveError ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-sans text-sm text-red-900">
              {saveError}
            </p>
          ) : null}
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" size="md" onClick={cancel} disabled={saving}>
              Vazgeç
            </Button>
            <Button type="button" variant="accent" size="md" onClick={() => void save()} disabled={saving}>
              {saving ? "Kaydediliyor…" : "Kaydet"}
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
