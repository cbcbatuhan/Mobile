"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CaregiverCard } from "@/components/owner-panel/CaregiverCard";
import { DirectoryProfileModal } from "@/components/owner-panel/DirectoryProfileModal";
import { EmptyState } from "@/components/owner-panel/EmptyState";
import { PremiumUpsellModal } from "@/components/plan/PremiumUpsellModal";
import { TextField } from "@/components/form/TextField";
import { SelectField } from "@/components/form/SelectField";
import { getCaregiverById, useOwnerPanelStore } from "@/stores/useOwnerPanelStore";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { getEffectivePlanType, type OwnerUpsellFeature } from "@/lib/plan-gating";
import { sortCaregiversByOwnerLocation } from "@/lib/owner-location-filter";
import { parseCaregiverServiceOfferings } from "@/lib/supabase/caregiver-services";
import {
  CAREGIVER_SERVICE_KINDS,
  CAREGIVER_SERVICE_LABELS,
  type CaregiverServiceKind,
} from "@/types/caregiver-panel";
import type { Caregiver } from "@/types/owner-panel";

function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-4">
      <h3 className="font-meta text-lg font-bold text-slate-900">{title}</h3>
      {subtitle ? <p className="mt-1 font-sans text-sm text-slate-600">{subtitle}</p> : null}
    </div>
  );
}

function parseTryPriceTry(raw: string): number | null {
  const t = raw.replace(/\s/g, "").replace(/₺/g, "").replace(/try/gi, "");
  const n = Number.parseInt(t.replace(/\D/g, ""), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function caregiverMinPriceTry(c: Caregiver): number | null {
  const offerings = parseCaregiverServiceOfferings(c.premiumSections);
  const prices: number[] = [];
  for (const o of offerings) {
    if (!o.enabled) continue;
    const p = parseTryPriceTry(o.priceTry);
    if (p !== null) prices.push(p);
  }
  return prices.length ? Math.min(...prices) : null;
}

function caregiverHasServiceKind(c: Caregiver, kind: CaregiverServiceKind): boolean {
  return parseCaregiverServiceOfferings(c.premiumSections).some((o) => o.kind === kind && o.enabled);
}

const AVAIL_FILTER_OPTIONS = [
  { value: "", label: "Tümü" },
  { value: "musait", label: "Müsait" },
  { value: "sinirli", label: "Sınırlı" },
  { value: "musait_degil", label: "Müsait değil" },
];

const RATING_FILTER_OPTIONS = [
  { value: "", label: "Tümü" },
  { value: "3", label: "3+ yıldız" },
  { value: "4", label: "4+ yıldız" },
  { value: "4.5", label: "4,5+ yıldız" },
];

export function CaregiversPageView() {
  const router = useRouter();
  const [profileTarget, setProfileTarget] = useState<{ kind: "caregiver"; id: string } | null>(null);
  const [upsell, setUpsell] = useState<OwnerUpsellFeature | null>(null);
  const [search, setSearch] = useState("");
  const [favoriteErr, setFavoriteErr] = useState<string | null>(null);
  const [directoryErr, setDirectoryErr] = useState<string | null>(null);
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [msgBusyId, setMsgBusyId] = useState<string | null>(null);

  const [filterCity, setFilterCity] = useState("");
  const [filterDistrict, setFilterDistrict] = useState("");
  const [filterServiceKind, setFilterServiceKind] = useState("");
  const [filterAvailability, setFilterAvailability] = useState("");
  const [filterMinRating, setFilterMinRating] = useState("");
  const [filterMaxPrice, setFilterMaxPrice] = useState("");

  const planType = useUserSessionStore((s) => s.planType);
  const isPremium = useMemo(() => getEffectivePlanType({ planType }) === "premium", [planType]);

  const profile = useOwnerPanelStore((s) => s.profile);
  const directoryCaregivers = useOwnerPanelStore((s) => s.directoryCaregivers);
  const favoriteIds = useOwnerPanelStore((s) => s.favoriteCaregiverIds);
  const favoritePending = useOwnerPanelStore((s) => s.favoriteCaregiverTogglePending);
  const toggleFavorite = useOwnerPanelStore((s) => s.toggleFavoriteCaregiver);
  const loadDirectoryCaregivers = useOwnerPanelStore((s) => s.loadDirectoryCaregivers);

  const reloadDirectory = useCallback(async () => {
    setDirectoryErr(null);
    setDirectoryLoading(true);
    const err = await loadDirectoryCaregivers();
    if (err) setDirectoryErr(err);
    setDirectoryLoading(false);
  }, [loadDirectoryCaregivers]);

  useEffect(() => {
    void reloadDirectory();
  }, [reloadDirectory]);

  const sortedCaregivers = useMemo(
    () => sortCaregiversByOwnerLocation(directoryCaregivers, profile.city, profile.district),
    [directoryCaregivers, profile.city, profile.district],
  );

  const cityOptions = useMemo(() => {
    const set = new Set<string>();
    for (const c of sortedCaregivers) {
      const x = c.city.trim();
      if (x && x !== "—") set.add(x);
    }
    const opts = [...set].sort((a, b) => a.localeCompare(b, "tr"));
    return [{ value: "", label: "Tüm iller" }, ...opts.map((v) => ({ value: v, label: v }))];
  }, [sortedCaregivers]);

  const districtOptions = useMemo(() => {
    const set = new Set<string>();
    for (const c of sortedCaregivers) {
      if (filterCity && c.city.trim() !== filterCity) continue;
      const x = c.district.trim();
      if (x && x !== "—") set.add(x);
    }
    const opts = [...set].sort((a, b) => a.localeCompare(b, "tr"));
    return [{ value: "", label: "Tüm ilçeler" }, ...opts.map((v) => ({ value: v, label: v }))];
  }, [sortedCaregivers, filterCity]);

  const serviceFilterOptions = useMemo(
    () => [
      { value: "", label: "Tüm hizmetler" },
      ...CAREGIVER_SERVICE_KINDS.map((k) => ({ value: k, label: CAREGIVER_SERVICE_LABELS[k] })),
    ],
    [],
  );

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        search.trim() ||
          filterCity ||
          filterDistrict ||
          filterServiceKind ||
          filterAvailability ||
          filterMinRating ||
          filterMaxPrice.trim(),
      ),
    [
      search,
      filterCity,
      filterDistrict,
      filterServiceKind,
      filterAvailability,
      filterMinRating,
      filterMaxPrice,
    ],
  );

  const filteredCaregivers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minR = filterMinRating ? Number.parseFloat(filterMinRating.replace(",", ".")) : 0;
    const maxDigits = filterMaxPrice.trim() ? filterMaxPrice.replace(/\D/g, "") : "";
    const maxParsed = maxDigits ? Number.parseInt(maxDigits, 10) : NaN;
    const maxP = Number.isFinite(maxParsed) && maxParsed > 0 ? maxParsed : null;

    return sortedCaregivers.filter((c) => {
      if (filterCity && c.city.trim() !== filterCity) return false;
      if (filterDistrict && c.district.trim() !== filterDistrict) return false;
      if (filterAvailability && c.availability !== filterAvailability) return false;
      if (minR > 0 && c.rating < minR) return false;
      if (filterServiceKind) {
        if (!caregiverHasServiceKind(c, filterServiceKind as CaregiverServiceKind)) return false;
      }
      if (maxP !== null) {
        const minPrice = caregiverMinPriceTry(c);
        if (minPrice !== null && minPrice > maxP) return false;
      }
      if (q) {
        const blob = [
          c.name,
          c.headline,
          c.bio,
          c.city,
          c.district,
          c.serviceAreas,
          ...c.serviceLabels,
          c.availabilityNote,
        ]
          .join(" ")
          .toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }, [
    sortedCaregivers,
    search,
    filterCity,
    filterDistrict,
    filterServiceKind,
    filterAvailability,
    filterMinRating,
    filterMaxPrice,
  ]);

  const favorites = useMemo(
    () => favoriteIds.flatMap((id) => (getCaregiverById(id) ? [getCaregiverById(id)!] : [])),
    [favoriteIds, directoryCaregivers],
  );

  async function tryToggleFavorite(caregiverId: string) {
    setFavoriteErr(null);
    const err = await toggleFavorite(caregiverId);
    if (err) setFavoriteErr(err);
  }

  function tryOpenCaregiverProfile(id: string) {
    setProfileTarget({ kind: "caregiver", id });
  }

  function openMessagesWithCaregiver(caregiverId: string) {
    if (!isPremium) {
      setUpsell("messages");
      return;
    }
    setMsgBusyId(caregiverId);
    try {
      router.push(`/panel/hayvan-sahibi/mesajlar?startCaregiver=${encodeURIComponent(caregiverId)}`);
    } finally {
      setMsgBusyId(null);
    }
  }

  return (
    <div className="space-y-10">
      <DirectoryProfileModal
        open={profileTarget !== null}
        onClose={() => setProfileTarget(null)}
        target={profileTarget}
        onRequestPremium={(f) => setUpsell(f)}
      />
      <PremiumUpsellModal open={upsell !== null} onClose={() => setUpsell(null)} feature={upsell ?? "generic"} />

      {favoriteErr ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 font-sans text-sm text-rose-900">
          {favoriteErr}
        </p>
      ) : null}
      {directoryErr ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 font-sans text-sm text-rose-900">
          {directoryErr}{" "}
          <button
            type="button"
            className="font-semibold text-primary underline"
            onClick={() => void reloadDirectory()}
          >
            Tekrar dene
          </button>
        </p>
      ) : null}

      <div>
        <h2 className="font-meta text-2xl font-bold text-slate-900">Bakıcılar</h2>
        <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
          Onaylı bakıcıları konumunuza göre keşfedin; detaylı profil ve filtreler herkese açıktır. Mesajlaşma ve
          hizmet talebi Premium üyelikle açılır.
        </p>
      </div>

      {directoryLoading && directoryCaregivers.length === 0 ? (
        <p className="font-sans text-sm text-slate-600">Bakıcı listesi yükleniyor…</p>
      ) : null}

      <div className="grid gap-4 rounded-2xl border border-primary/15 bg-white/80 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 sm:p-5">
        <TextField
          name="cg-search"
          label="Ara (isim, il, hizmet, açıklama)"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="sm:col-span-2"
        />
        <SelectField
          name="cg-city"
          label="İl"
          value={filterCity}
          onChange={(e) => {
            setFilterCity(e.target.value);
            setFilterDistrict("");
          }}
          options={cityOptions}
        />
        <SelectField
          name="cg-district"
          label="İlçe"
          value={filterDistrict}
          onChange={(e) => setFilterDistrict(e.target.value)}
          options={districtOptions}
        />
        <SelectField
          name="cg-service"
          label="Hizmet türü"
          value={filterServiceKind}
          onChange={(e) => setFilterServiceKind(e.target.value)}
          options={serviceFilterOptions}
        />
        <SelectField
          name="cg-avail"
          label="Müsaitlik"
          value={filterAvailability}
          onChange={(e) => setFilterAvailability(e.target.value)}
          options={AVAIL_FILTER_OPTIONS}
        />
        <SelectField
          name="cg-rating"
          label="Minimum puan"
          value={filterMinRating}
          onChange={(e) => setFilterMinRating(e.target.value)}
          options={RATING_FILTER_OPTIONS}
        />
        <TextField
          name="cg-max-price"
          label="Maks. başlangıç ücreti (₺)"
          value={filterMaxPrice}
          onChange={(e) => setFilterMaxPrice(e.target.value)}
          hint="Açık hizmet kartlarınızdaki en düşük fiyata göre süzülür."
        />
      </div>

      {!isPremium ? (
        <p className="max-w-xl rounded-xl border border-dashed border-primary/25 bg-primary/[0.04] px-4 py-3 font-sans text-sm text-slate-600">
          <span className="font-semibold text-primary">Premium</span> ile bakıcılarla mesajlaşabilir ve sohbetten
          hizmet talebi oluşturabilirsiniz.
        </p>
      ) : null}

      <section className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/90 via-white to-muted p-5 sm:p-6">
        <SectionTitle
          title="Favori bakıcılarınız"
          subtitle="Sık çalıştığınız kişilere tek bakışta ulaşın."
        />
        {favorites.length === 0 ? (
          <EmptyState
            title="Henüz favori bakıcınız yok"
            description="Aşağıdaki listeden bir bakıcıyı favoriye ekleyerek burada gösterebilirsiniz."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {favorites.map((c) => (
              <CaregiverCard
                key={c.id}
                caregiver={c}
                favorited
                highlightFavorite
                onViewProfile={() => tryOpenCaregiverProfile(c.id)}
                onToggleFavorite={() => void tryToggleFavorite(c.id)}
                favoriteBusy={Boolean(favoritePending[c.id])}
                onMessage={() => openMessagesWithCaregiver(c.id)}
                messageBusy={msgBusyId === c.id}
              />
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionTitle
          title="Yakınınızdaki bakıcılar"
          subtitle={`Profil konumunuz: ${profile.city} · ${profile.district}. Önce yakın kayıtlar listelenir.`}
        />
        {!directoryLoading && directoryCaregivers.length === 0 ? (
          <EmptyState
            title="Rehberde bakıcı yok"
            description="Şu an kayıtlı ve reddedilmemiş bakıcı profili bulunmuyor. Yönetim onayı veya profil tamamlama sonrası tekrar deneyin."
          />
        ) : !directoryLoading && hasActiveFilters && filteredCaregivers.length === 0 ? (
          <EmptyState
            title="Filtrelere uyan bakıcı yok"
            description="Arama veya filtreleri sıfırlayarak tüm bakıcıları yeniden görebilirsiniz."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredCaregivers.map((c) => (
              <CaregiverCard
                key={c.id}
                caregiver={c}
                favorited={favoriteIds.includes(c.id)}
                highlightFavorite={favoriteIds.includes(c.id)}
                onViewProfile={() => tryOpenCaregiverProfile(c.id)}
                onToggleFavorite={() => void tryToggleFavorite(c.id)}
                favoriteBusy={Boolean(favoritePending[c.id])}
                onMessage={() => openMessagesWithCaregiver(c.id)}
                messageBusy={msgBusyId === c.id}
              />
            ))}
          </div>
        )}
      </section>

      <p className="text-center font-sans text-xs text-slate-500">
        <Link
          href="/panel/hayvan-sahibi/favoriler"
          className="font-semibold text-primary underline-offset-2 hover:underline"
        >
          Favorilerim
        </Link>
        {" · "}
        <Link href="/panel/hayvan-sahibi" className="font-semibold text-primary underline-offset-2 hover:underline">
          Özete dön
        </Link>
      </p>
    </div>
  );
}
