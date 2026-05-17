"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CaregiverCard } from "@/components/owner-panel/CaregiverCard";
import { DirectoryProfileModal } from "@/components/owner-panel/DirectoryProfileModal";
import { EmptyState } from "@/components/owner-panel/EmptyState";
import { ownerVeterinarianDetailPath } from "@/components/owner-panel/VeterinarianPublicDetailView";
import { VeterinarianDirectoryCard } from "@/components/owner-panel/VeterinarianDirectoryCard";
import { PremiumUpsellModal } from "@/components/plan/PremiumUpsellModal";
import { cn } from "@/lib/cn";
import { getCaregiverById, getDirectoryVeterinarianById, useOwnerPanelStore } from "@/stores/useOwnerPanelStore";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { getEffectivePlanType, type OwnerUpsellFeature } from "@/lib/plan-gating";

type Filter = "all" | "veterinarians" | "caregivers";

function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-4">
      <h3 className="font-meta text-lg font-bold text-slate-900">{title}</h3>
      {subtitle ? <p className="mt-1 font-sans text-sm text-slate-600">{subtitle}</p> : null}
    </div>
  );
}

export function OwnerFavoritesPageView() {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const [profileTarget, setProfileTarget] = useState<{ kind: "caregiver"; id: string } | null>(null);
  const [upsell, setUpsell] = useState<OwnerUpsellFeature | null>(null);
  const [msgBusyId, setMsgBusyId] = useState<string | null>(null);
  const [vetErr, setVetErr] = useState<string | null>(null);
  const [cgErr, setCgErr] = useState<string | null>(null);

  const planType = useUserSessionStore((s) => s.planType);
  const isPremium = useMemo(() => getEffectivePlanType({ planType }) === "premium", [planType]);

  const favoriteVetIds = useOwnerPanelStore((s) => s.favoriteVeterinarianIds);
  const favoriteCgIds = useOwnerPanelStore((s) => s.favoriteCaregiverIds);
  const favoriteVetPending = useOwnerPanelStore((s) => s.favoriteVetTogglePending);
  const favoriteCgPending = useOwnerPanelStore((s) => s.favoriteCaregiverTogglePending);
  const directoryCaregivers = useOwnerPanelStore((s) => s.directoryCaregivers);
  const directoryVeterinarians = useOwnerPanelStore((s) => s.directoryVeterinarians);
  const linkedVets = useOwnerPanelStore((s) => s.linkedVeterinarians);
  const pendingIds = useOwnerPanelStore((s) => s.pendingVetConnectionIds);
  const toggleFavoriteVeterinarian = useOwnerPanelStore((s) => s.toggleFavoriteVeterinarian);
  const toggleFavoriteCaregiver = useOwnerPanelStore((s) => s.toggleFavoriteCaregiver);
  const sendVetConnectionRequest = useOwnerPanelStore((s) => s.sendVetConnectionRequest);
  const cancelVetConnectionRequestForVet = useOwnerPanelStore((s) => s.cancelVetConnectionRequestForVet);
  const removeLinkedVeterinarian = useOwnerPanelStore((s) => s.removeLinkedVeterinarian);

  const linkedIds = useMemo(() => linkedVets.map((v) => v.id), [linkedVets]);

  const favoriteVets = useMemo(
    () => favoriteVetIds.flatMap((id) => (getDirectoryVeterinarianById(id) ? [getDirectoryVeterinarianById(id)!] : [])),
    [favoriteVetIds, directoryVeterinarians, linkedVets],
  );

  const favoriteCaregivers = useMemo(
    () => favoriteCgIds.flatMap((id) => (getCaregiverById(id) ? [getCaregiverById(id)!] : [])),
    [favoriteCgIds, directoryCaregivers],
  );

  const totalCount = favoriteVetIds.length + favoriteCgIds.length;

  function goVetProfile(id: string) {
    if (!isPremium) {
      setUpsell("directory_detail");
      return;
    }
    router.push(ownerVeterinarianDetailPath(id));
  }

  async function tryToggleFavoriteVet(vetId: string) {
    setVetErr(null);
    const err = await toggleFavoriteVeterinarian(vetId);
    if (err) setVetErr(err);
  }

  async function tryToggleFavoriteCg(caregiverId: string) {
    setCgErr(null);
    const err = await toggleFavoriteCaregiver(caregiverId);
    if (err) setCgErr(err);
  }

  async function trySendConnection(vetId: string) {
    setVetErr(null);
    if (!isPremium) {
      setUpsell("vet_connection");
      return;
    }
    const err = await sendVetConnectionRequest(vetId);
    if (err) setVetErr(err);
  }

  async function tryCancelRequest(vetId: string) {
    setVetErr(null);
    const err = await cancelVetConnectionRequestForVet(vetId);
    if (err) setVetErr(err);
  }

  async function tryRemoveLink(vetId: string) {
    setVetErr(null);
    const err = await removeLinkedVeterinarian(vetId);
    if (err) setVetErr(err);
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

  const showVets = filter === "all" || filter === "veterinarians";
  const showCgs = filter === "all" || filter === "caregivers";

  const filterPill = (key: Filter, label: string) => (
    <button
      key={key}
      type="button"
      onClick={() => setFilter(key)}
      className={cn(
        "rounded-full border px-4 py-2 font-meta text-xs font-semibold transition sm:text-sm",
        filter === key
          ? "border-primary bg-primary text-white shadow-md shadow-primary/20"
          : "border-primary/15 bg-white text-slate-700 hover:border-primary/30",
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-10">
      <DirectoryProfileModal
        open={profileTarget !== null}
        onClose={() => setProfileTarget(null)}
        target={profileTarget}
        onRequestPremium={(f) => setUpsell(f)}
      />
      <PremiumUpsellModal open={upsell !== null} onClose={() => setUpsell(null)} feature={upsell ?? "generic"} />

      <div>
        <h2 className="font-meta text-2xl font-bold text-slate-900">Favorilerim</h2>
        <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
          Favori eklediğiniz veteriner ve bakıcılar hesabınıza özel olarak saklanır; sayfa yenilense de aynı liste
          gelir.
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Favori filtresi">
        {filterPill("all", `Tümü (${totalCount})`)}
        {filterPill("veterinarians", `Veterinerler (${favoriteVetIds.length})`)}
        {filterPill("caregivers", `Bakıcılar (${favoriteCgIds.length})`)}
      </div>

      {vetErr ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 font-sans text-sm text-rose-900">
          {vetErr}
        </p>
      ) : null}
      {cgErr ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 font-sans text-sm text-rose-900">
          {cgErr}
        </p>
      ) : null}

      {totalCount === 0 ? (
        <EmptyState
          title="Henüz favori yok"
          description="Veterinerler veya Bakıcılar sayfasındaki kartlardan favoriye ekleyebilirsiniz."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href="/panel/hayvan-sahibi/veterinerler"
                className="font-meta text-sm font-semibold text-primary underline-offset-2 hover:underline"
              >
                Veterinerler →
              </Link>
              <Link
                href="/panel/hayvan-sahibi/bakicilar"
                className="font-meta text-sm font-semibold text-primary underline-offset-2 hover:underline"
              >
                Bakıcılar →
              </Link>
            </div>
          }
        />
      ) : null}

      {showVets ? (
        <section>
          <SectionTitle
            title="Favori veterinerler"
            subtitle="Rehberde veya bağlı kartlardan ekledikleriniz; profilden çıkarılmış kayıtlar listede görünmez."
          />
          {favoriteVets.length === 0 ? (
            <p className="rounded-xl border border-dashed border-primary/25 bg-muted/40 px-4 py-6 text-center font-sans text-sm text-slate-600">
              Bu filtrede veteriner yok.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {favoriteVets.map((v) => (
                <VeterinarianDirectoryCard
                  key={v.id}
                  vet={v}
                  favorited
                  favoriteBusy={Boolean(favoriteVetPending[v.id])}
                  linked={linkedIds.includes(v.id)}
                  pendingInvite={pendingIds.includes(v.id)}
                  onToggleFavorite={() => void tryToggleFavoriteVet(v.id)}
                  onSendConnectionRequest={() => void trySendConnection(v.id)}
                  onCancelConnectionRequest={() => void tryCancelRequest(v.id)}
                  onRemoveConnection={() => void tryRemoveLink(v.id)}
                  onOpenProfile={() => goVetProfile(v.id)}
                />
              ))}
            </div>
          )}
        </section>
      ) : null}

      {showCgs ? (
        <section>
          <SectionTitle title="Favori bakıcılar" subtitle="Onaylı bakıcı rehberinden ekledikleriniz." />
          {favoriteCaregivers.length === 0 ? (
            <p className="rounded-xl border border-dashed border-primary/25 bg-muted/40 px-4 py-6 text-center font-sans text-sm text-slate-600">
              Bu filtrede bakıcı yok.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {favoriteCaregivers.map((c) => (
                <CaregiverCard
                  key={c.id}
                  caregiver={c}
                  favorited
                  highlightFavorite
                  favoriteBusy={Boolean(favoriteCgPending[c.id])}
                  onViewProfile={() => tryOpenCaregiverProfile(c.id)}
                  onToggleFavorite={() => void tryToggleFavoriteCg(c.id)}
                  onMessage={() => openMessagesWithCaregiver(c.id)}
                  messageBusy={msgBusyId === c.id}
                />
              ))}
            </div>
          )}
        </section>
      ) : null}

      <p className="text-center font-sans text-xs text-slate-500">
        <Link href="/panel/hayvan-sahibi" className="font-semibold text-primary underline-offset-2 hover:underline">
          Özete dön
        </Link>
      </p>
    </div>
  );
}
