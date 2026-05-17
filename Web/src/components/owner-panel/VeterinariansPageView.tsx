"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ownerVeterinarianDetailPath } from "@/components/owner-panel/VeterinarianPublicDetailView";
import { EmptyState } from "@/components/owner-panel/EmptyState";
import { VeterinarianDirectoryCard } from "@/components/owner-panel/VeterinarianDirectoryCard";
import { PremiumUpsellModal } from "@/components/plan/PremiumUpsellModal";
import { TextField } from "@/components/form/TextField";
import { getDirectoryVeterinarianById, useOwnerPanelStore } from "@/stores/useOwnerPanelStore";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { getEffectivePlanType, type OwnerUpsellFeature } from "@/lib/plan-gating";
import { sortVeterinariansByOwnerLocation } from "@/lib/owner-location-filter";

function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-4">
      <h3 className="font-meta text-lg font-bold text-slate-900">{title}</h3>
      {subtitle ? <p className="mt-1 font-sans text-sm text-slate-600">{subtitle}</p> : null}
    </div>
  );
}

export function VeterinariansPageView() {
  const router = useRouter();
  const [upsell, setUpsell] = useState<OwnerUpsellFeature | null>(null);
  const [search, setSearch] = useState("");
  const [vetLoadErr, setVetLoadErr] = useState<string | null>(null);
  const [vetLoading, setVetLoading] = useState(false);
  const [actionErr, setActionErr] = useState<string | null>(null);
  const planType = useUserSessionStore((s) => s.planType);
  const isPremium = useMemo(() => getEffectivePlanType({ planType }) === "premium", [planType]);

  const profile = useOwnerPanelStore((s) => s.profile);
  const favoriteIds = useOwnerPanelStore((s) => s.favoriteVeterinarianIds);
  const favoriteVetPending = useOwnerPanelStore((s) => s.favoriteVetTogglePending);
  const linkedVets = useOwnerPanelStore((s) => s.linkedVeterinarians);
  const pendingIds = useOwnerPanelStore((s) => s.pendingVetConnectionIds);
  const toggleFavoriteVeterinarian = useOwnerPanelStore((s) => s.toggleFavoriteVeterinarian);
  const sendVetConnectionRequest = useOwnerPanelStore((s) => s.sendVetConnectionRequest);
  const cancelVetConnectionRequestForVet = useOwnerPanelStore((s) => s.cancelVetConnectionRequestForVet);
  const removeLinkedVeterinarian = useOwnerPanelStore((s) => s.removeLinkedVeterinarian);
  const vetToOwnerInvites = useOwnerPanelStore((s) => s.vetToOwnerConnectionInvites);
  const acceptVetToOwnerConnectionInvite = useOwnerPanelStore((s) => s.acceptVetToOwnerConnectionInvite);
  const declineVetToOwnerConnectionInvite = useOwnerPanelStore((s) => s.declineVetToOwnerConnectionInvite);
  const directoryVeterinarians = useOwnerPanelStore((s) => s.directoryVeterinarians);
  const isLoggedIn = useUserSessionStore((s) => s.isLoggedIn);

  const refreshVets = useCallback(async () => {
    if (!isLoggedIn) return;
    setVetLoading(true);
    setVetLoadErr(null);
    const { loadDirectoryVeterinarians, loadOwnerVetConnections, loadOwnerFavorites } = useOwnerPanelStore.getState();
    const [dErr, cErr, fErr] = await Promise.all([
      loadDirectoryVeterinarians(),
      loadOwnerVetConnections(),
      loadOwnerFavorites(),
    ]);
    setVetLoading(false);
    setVetLoadErr(dErr ?? cErr ?? fErr);
  }, [isLoggedIn]);

  useEffect(() => {
    void refreshVets();
  }, [refreshVets]);

  const sortedVets = useMemo(
    () => sortVeterinariansByOwnerLocation(directoryVeterinarians, profile.city, profile.district),
    [directoryVeterinarians, profile.city, profile.district],
  );

  const filteredVets = useMemo(() => {
    if (!isPremium || !search.trim()) return sortedVets;
    const q = search.trim().toLowerCase();
    return sortedVets.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.clinicName.toLowerCase().includes(q) ||
        v.city.toLowerCase().includes(q) ||
        v.district.toLowerCase().includes(q) ||
        v.specialty.toLowerCase().includes(q) ||
        (v.clinicAddress ?? "").toLowerCase().includes(q) ||
        (v.summary ?? "").toLowerCase().includes(q),
    );
  }, [sortedVets, search, isPremium]);

  const linkedIds = useMemo(() => linkedVets.map((v) => v.id), [linkedVets]);

  const favoriteVets = useMemo(
    () => favoriteIds.flatMap((id) => (getDirectoryVeterinarianById(id) ? [getDirectoryVeterinarianById(id)!] : [])),
    [favoriteIds, directoryVeterinarians, linkedVets],
  );

  function goVetProfile(id: string) {
    if (!isPremium) {
      setUpsell("directory_detail");
      return;
    }
    router.push(ownerVeterinarianDetailPath(id));
  }

  async function trySendConnection(vetId: string) {
    setActionErr(null);
    if (!isPremium) {
      setUpsell("vet_connection");
      return;
    }
    const err = await sendVetConnectionRequest(vetId);
    if (err) setActionErr(err);
  }

  async function tryCancelRequest(vetId: string) {
    setActionErr(null);
    const err = await cancelVetConnectionRequestForVet(vetId);
    if (err) setActionErr(err);
  }

  async function tryRemoveLink(vetId: string) {
    setActionErr(null);
    const err = await removeLinkedVeterinarian(vetId);
    if (err) setActionErr(err);
  }

  async function tryToggleFavoriteVet(vetId: string) {
    setActionErr(null);
    const err = await toggleFavoriteVeterinarian(vetId);
    if (err) setActionErr(err);
  }

  async function tryAcceptInvite(inviteId: string) {
    setActionErr(null);
    if (!isPremium) {
      setUpsell("vet_connection");
      return;
    }
    const err = await acceptVetToOwnerConnectionInvite(inviteId);
    if (err) setActionErr(err);
  }

  async function tryDeclineInvite(inviteId: string) {
    setActionErr(null);
    const err = await declineVetToOwnerConnectionInvite(inviteId);
    if (err) setActionErr(err);
  }

  return (
    <div className="space-y-10">
      <PremiumUpsellModal open={upsell !== null} onClose={() => setUpsell(null)} feature={upsell ?? "generic"} />

      <div>
        <h2 className="font-meta text-2xl font-bold text-slate-900">Veterinerler</h2>
        <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
          Profilinizdeki <span className="font-semibold text-slate-800">{profile.city}</span> /{" "}
          <span className="font-semibold text-slate-800">{profile.district}</span> konumuna göre sıralanan veterinerleri
          keşfedin. Free pakette liste ve yakınlık önerisi açıktır; tam profil, bağlantı ve gelişmiş arama Premium ile
          açılır.
        </p>
      </div>

      {vetLoading ? (
        <p className="font-sans text-sm text-slate-600">Veteriner listesi yükleniyor…</p>
      ) : null}
      {vetLoadErr ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 font-sans text-sm text-rose-900">
          <p>{vetLoadErr}</p>
          <Button type="button" size="md" variant="outline" className="mt-2" onClick={() => void refreshVets()}>
            Yeniden dene
          </Button>
        </div>
      ) : null}
      {actionErr ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 font-sans text-sm text-amber-950">
          {actionErr}
        </p>
      ) : null}

      {isPremium ? (
        <TextField
          name="vet-search"
          label="Gelişmiş arama (isim, klinik, uzmanlık, ilçe)"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xl"
        />
      ) : (
        <p className="max-w-xl rounded-xl border border-dashed border-primary/25 bg-primary/[0.04] px-4 py-3 font-sans text-sm text-slate-600">
          Metin araması ve detaylı filtreleme <span className="font-semibold text-primary">Premium</span> üyelerine
          özeldir.
        </p>
      )}

      {vetToOwnerInvites.length > 0 ? (
        <section
          className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-5 sm:p-6"
          aria-label="Veteriner bağlantı teklifleri"
        >
          <SectionTitle
            title="Gelen veteriner bağlantı teklifleri"
            subtitle={
              isPremium
                ? "Bir hekim, AnimaBuddy ID’niz üzerinden sizinle bağlantı kurmayı teklif etti. Onayladığınızda bağlı veteriner listesine eklenir."
                : "Bir hekim bağlantı teklif etti. Free pakette kabul etmek için Premium gerekir."
            }
          />
          <ul className="space-y-3">
            {vetToOwnerInvites.map((inv) => (
              <li
                key={inv.id}
                className="flex flex-col gap-2 rounded-xl border border-amber-200/60 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-meta font-bold text-slate-900">
                    {inv.vetName} — {inv.clinicName}
                  </p>
                  <p className="font-sans text-xs text-slate-600">Klinik, hesabınızla eşleşmeyi talep ediyor.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="md" variant="primary" onClick={() => void tryAcceptInvite(inv.id)}>
                    Onayla
                  </Button>
                  <Button type="button" size="md" variant="ghost" onClick={() => void tryDeclineInvite(inv.id)}>
                    Reddet
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.08] via-white to-muted p-5 sm:p-6">
        <SectionTitle
          title="Bağlı veterinerleriniz"
          subtitle="Aşı takviminde varsayılan bilgiler için ilk bağlı veteriner kullanılır."
        />
        {linkedVets.length === 0 ? (
          <EmptyState
            title="Henüz bağlı veteriner yok"
            description="Premium ile bağlantı isteği göndererek kayıtlarınızı tek yerden ilişkilendirebilirsiniz."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {linkedVets.map((v) => (
              <VeterinarianDirectoryCard
                key={v.id}
                vet={v}
                favorited={favoriteIds.includes(v.id)}
                favoriteBusy={Boolean(favoriteVetPending[v.id])}
                linked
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

      <section>
        <SectionTitle
          title="Favori veterinerleriniz"
          subtitle="Sık başvurduğunuz hekimlere buradan hızlıca ulaşın."
        />
        {favoriteVets.length === 0 ? (
          <p className="rounded-xl border border-dashed border-primary/25 bg-muted/40 px-4 py-6 text-center font-sans text-sm text-slate-600">
            Henüz favori veteriner eklemediniz. Kartlardaki &quot;Favoriye ekle&quot; ile işaretleyebilirsiniz.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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

      <section>
        <SectionTitle
          title="Yakınınızdaki veterinerler"
          subtitle="Liste, profil konumunuza göre önceliklendirilir; tüm seçenekler kart üzerinden yönetilir."
        />
        {!vetLoading && !vetLoadErr && filteredVets.length === 0 ? (
          <EmptyState
            title="Rehberde veteriner yok"
            description="Onaylı veteriner hesabı bulunamadı veya liste henüz boş."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredVets.map((v) => (
              <VeterinarianDirectoryCard
                key={v.id}
                vet={v}
                favorited={favoriteIds.includes(v.id)}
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

      <p className="text-center font-sans text-xs text-slate-500">
        Detaylı profil ve bağlantı yönetimi Premium ile tam açılır.{" "}
        <Link href="/panel/hayvan-sahibi/favoriler" className="font-semibold text-primary underline-offset-2 hover:underline">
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
