import { useCallback, useEffect, useMemo, useState } from "react";
import { sortCaregiversByOwnerLocation, sortVeterinariansByOwnerLocation } from "@/lib/owner-location-filter";
import { getEffectivePlanType } from "@/lib/plan-gating";
import { fetchDirectoryCaregivers } from "@/lib/supabase/caregiver-directory";
import { getSupabase } from "@/lib/supabase/client";
import {
  addFavoriteCaregiver,
  addFavoriteVeterinarian,
  fetchOwnerFavoriteIds,
  removeFavoriteCaregiver,
  removeFavoriteVeterinarian,
} from "@/lib/supabase/owner-favorites";
import { fetchOwnerProfile } from "@/lib/supabase/owner-profile";
import { fetchDirectoryVeterinarians } from "@/lib/supabase/vet-directory";
import {
  cancelOwnerConnectionRequest,
  endVetOwnerLinkAsOwner,
  fetchOwnerVetConnectionState,
  ownerRespondVetInvite,
  sendOwnerVetConnectionByAnimaBuddyId,
  sendOwnerVetConnectionRequest,
} from "@/lib/supabase/vet-connections";
import { useSessionStore } from "@/stores/useSessionStore";
import type { Caregiver, OwnerProfile, Veterinarian } from "@/types/owner-panel";
import type {
  OwnerPendingOutgoingRequest,
  VetToOwnerConnectionInvite,
} from "@/types/vet-connections";

export type DiscoverSegment = "veterinerler" | "bakicilar";

export function useOwnerDiscover() {
  const planType = useSessionStore((s) => s.planType);
  const isPremium = getEffectivePlanType({ planType }) === "premium";

  const [segment, setSegment] = useState<DiscoverSegment>("veterinerler");
  const [profile, setProfile] = useState<OwnerProfile | null>(null);
  const [vetsRaw, setVetsRaw] = useState<Veterinarian[]>([]);
  const [caregiversRaw, setCaregiversRaw] = useState<Caregiver[]>([]);
  const [linkedVets, setLinkedVets] = useState<Veterinarian[]>([]);
  const [pendingOutgoing, setPendingOutgoing] = useState<OwnerPendingOutgoingRequest[]>([]);
  const [vetInvites, setVetInvites] = useState<VetToOwnerConnectionInvite[]>([]);
  const [favoriteVetIds, setFavoriteVetIds] = useState<string[]>([]);
  const [favoriteCgIds, setFavoriteCgIds] = useState<string[]>([]);
  const [favoriteVetPending, setFavoriteVetPending] = useState<Record<string, boolean>>({});
  const [favoriteCgPending, setFavoriteCgPending] = useState<Record<string, boolean>>({});
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabase();
      const { data: authData } = await supabase.auth.getUser();
      const uid = authData.user?.id ?? null;
      setAuthUserId(uid);

      const [prof, vets, caregivers, conn, favs] = await Promise.all([
        fetchOwnerProfile(supabase),
        fetchDirectoryVeterinarians(supabase),
        fetchDirectoryCaregivers(supabase),
        fetchOwnerVetConnectionState(supabase),
        fetchOwnerFavoriteIds(supabase),
      ]);
      setProfile(prof);
      setVetsRaw(uid ? vets.filter((v) => v.id !== uid) : vets);
      setCaregiversRaw(uid ? caregivers.filter((c) => c.id !== uid) : caregivers);
      setLinkedVets(conn.linked);
      setPendingOutgoing(conn.pendingOutgoing);
      setVetInvites(conn.vetInvites);
      setFavoriteVetIds(favs.veterinarianIds);
      setFavoriteCgIds(favs.caregiverIds);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Dizin yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const ownerCity = profile?.city ?? "";
  const ownerDistrict = profile?.district ?? "";

  const veterinarians = useMemo(
    () => sortVeterinariansByOwnerLocation(vetsRaw, ownerCity, ownerDistrict),
    [vetsRaw, ownerCity, ownerDistrict],
  );

  const caregivers = useMemo(
    () => sortCaregiversByOwnerLocation(caregiversRaw, ownerCity, ownerDistrict),
    [caregiversRaw, ownerCity, ownerDistrict],
  );

  const linkedIds = useMemo(() => new Set(linkedVets.map((v) => v.id)), [linkedVets]);
  const pendingVetIds = useMemo(() => new Set(pendingOutgoing.map((r) => r.vetUserId)), [pendingOutgoing]);

  const getVet = useCallback(
    (id: string) => {
      const fromDir = veterinarians.find((v) => v.id === id);
      if (fromDir) return fromDir;
      return linkedVets.find((v) => v.id === id) ?? pendingOutgoing.find((r) => r.vetUserId === id)?.vet;
    },
    [veterinarians, linkedVets, pendingOutgoing],
  );

  const getCaregiver = useCallback(
    (id: string) => caregivers.find((c) => c.id === id),
    [caregivers],
  );

  const reloadConnections = useCallback(async () => {
    const supabase = getSupabase();
    const conn = await fetchOwnerVetConnectionState(supabase);
    setLinkedVets(conn.linked);
    setPendingOutgoing(conn.pendingOutgoing);
    setVetInvites(conn.vetInvites);
  }, []);

  const requirePremium = useCallback((): string | null => {
    if (!isPremium) return "Bu işlem Premium üyelik gerektirir.";
    return null;
  }, [isPremium]);

  const sendVetConnectionByAnimaBuddyId = useCallback(
    async (rawAnimaBuddyId: string) => {
      const prem = requirePremium();
      if (prem) return prem;
      setActionError(null);
      setActionBusy("connect-by-ab-id");
      try {
        const res = await sendOwnerVetConnectionByAnimaBuddyId(
          getSupabase(),
          rawAnimaBuddyId,
          veterinarians,
        );
        if (!res.ok) {
          setActionError(res.message);
          return res.message;
        }
        await reloadConnections();
        return null;
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Bağlantı isteği gönderilemedi.";
        setActionError(msg);
        return msg;
      } finally {
        setActionBusy(null);
      }
    },
    [requirePremium, reloadConnections, veterinarians],
  );

  const sendVetConnectionRequest = useCallback(
    async (vetUserId: string) => {
      const prem = requirePremium();
      if (prem) return prem;
      setActionError(null);
      setActionBusy(`send-${vetUserId}`);
      try {
        const res = await sendOwnerVetConnectionRequest(getSupabase(), vetUserId);
        if (!res.ok) {
          setActionError(res.message);
          return res.message;
        }
        await reloadConnections();
        return null;
      } catch (e) {
        const msg = e instanceof Error ? e.message : "İstek gönderilemedi.";
        setActionError(msg);
        return msg;
      } finally {
        setActionBusy(null);
      }
    },
    [requirePremium, reloadConnections],
  );

  const cancelVetConnectionRequest = useCallback(
    async (vetUserId: string) => {
      const row = pendingOutgoing.find((r) => r.vetUserId === vetUserId);
      if (!row) return null;
      setActionError(null);
      setActionBusy(`cancel-${vetUserId}`);
      try {
        const err = await cancelOwnerConnectionRequest(getSupabase(), row.requestId);
        if (err) {
          setActionError(err);
          return err;
        }
        await reloadConnections();
        return null;
      } catch (e) {
        const msg = e instanceof Error ? e.message : "İstek iptal edilemedi.";
        setActionError(msg);
        return msg;
      } finally {
        setActionBusy(null);
      }
    },
    [pendingOutgoing, reloadConnections],
  );

  const removeLinkedVeterinarian = useCallback(
    async (vetUserId: string) => {
      setActionError(null);
      setActionBusy(`unlink-${vetUserId}`);
      try {
        const err = await endVetOwnerLinkAsOwner(getSupabase(), vetUserId);
        if (err) {
          setActionError(err);
          return err;
        }
        await reloadConnections();
        return null;
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Bağlantı kaldırılamadı.";
        setActionError(msg);
        return msg;
      } finally {
        setActionBusy(null);
      }
    },
    [reloadConnections],
  );

  const acceptVetInvite = useCallback(
    async (inviteId: string) => {
      const prem = requirePremium();
      if (prem) return prem;
      setActionError(null);
      setActionBusy(`accept-${inviteId}`);
      try {
        const err = await ownerRespondVetInvite(getSupabase(), inviteId, true);
        if (err) {
          setActionError(err);
          return err;
        }
        await reloadConnections();
        return null;
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Teklif onaylanamadı.";
        setActionError(msg);
        return msg;
      } finally {
        setActionBusy(null);
      }
    },
    [requirePremium, reloadConnections],
  );

  const declineVetInvite = useCallback(
    async (inviteId: string) => {
      setActionError(null);
      setActionBusy(`decline-${inviteId}`);
      try {
        const err = await ownerRespondVetInvite(getSupabase(), inviteId, false);
        if (err) {
          setActionError(err);
          return err;
        }
        await reloadConnections();
        return null;
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Teklif reddedilemedi.";
        setActionError(msg);
        return msg;
      } finally {
        setActionBusy(null);
      }
    },
    [reloadConnections],
  );

  const toggleFavoriteVeterinarian = useCallback(async (vetId: string) => {
    if (favoriteVetPending[vetId]) return "İşlem sürüyor.";
    const has = favoriteVetIds.includes(vetId);
    const prev = favoriteVetIds;
    const next = has ? prev.filter((x) => x !== vetId) : [...prev, vetId];
    setFavoriteVetIds(next);
    setFavoriteVetPending((s) => ({ ...s, [vetId]: true }));
    setActionError(null);
    try {
      const err = has
        ? await removeFavoriteVeterinarian(getSupabase(), vetId)
        : await addFavoriteVeterinarian(getSupabase(), vetId);
      if (err) throw new Error(err);
      return null;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Favori güncellenemedi.";
      setFavoriteVetIds(prev);
      setActionError(msg);
      return msg;
    } finally {
      setFavoriteVetPending((s) => {
        const { [vetId]: _, ...rest } = s;
        return rest;
      });
    }
  }, [favoriteVetIds, favoriteVetPending]);

  const favoriteVets = useMemo(
    () => favoriteVetIds.flatMap((id) => veterinarians.find((v) => v.id === id) ?? linkedVets.find((v) => v.id === id) ?? []),
    [favoriteVetIds, veterinarians, linkedVets],
  );

  const toggleFavoriteCaregiver = useCallback(async (caregiverId: string) => {
    if (authUserId && caregiverId === authUserId) {
      const msg = "Kendi bakıcı profilinizi favorilere ekleyemezsiniz.";
      setActionError(msg);
      return msg;
    }
    if (favoriteCgPending[caregiverId]) return "İşlem sürüyor.";
    const has = favoriteCgIds.includes(caregiverId);
    const prev = favoriteCgIds;
    const next = has ? prev.filter((x) => x !== caregiverId) : [...prev, caregiverId];
    setFavoriteCgIds(next);
    setFavoriteCgPending((s) => ({ ...s, [caregiverId]: true }));
    setActionError(null);
    try {
      const err = has
        ? await removeFavoriteCaregiver(getSupabase(), caregiverId)
        : await addFavoriteCaregiver(getSupabase(), caregiverId);
      if (err) throw new Error(err);
      return null;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Favori güncellenemedi.";
      setFavoriteCgIds(prev);
      setActionError(msg);
      return msg;
    } finally {
      setFavoriteCgPending((s) => {
        const { [caregiverId]: _, ...rest } = s;
        return rest;
      });
    }
  }, [authUserId, favoriteCgIds, favoriteCgPending]);

  const toggleFavoriteVeterinarianGuarded = useCallback(async (vetId: string) => {
    if (authUserId && vetId === authUserId) {
      const msg = "Kendi veteriner profilinizi favorilere ekleyemezsiniz.";
      setActionError(msg);
      return msg;
    }
    return toggleFavoriteVeterinarian(vetId);
  }, [authUserId, toggleFavoriteVeterinarian]);

  const favoriteCaregivers = useMemo(
    () => favoriteCgIds.flatMap((id) => caregivers.find((c) => c.id === id) ?? []),
    [favoriteCgIds, caregivers],
  );

  return {
    segment,
    setSegment,
    profile,
    veterinarians,
    caregivers,
    linkedVets,
    linkedIds,
    pendingVetIds,
    pendingOutgoing,
    vetInvites,
    favoriteVetIds,
    favoriteCgIds,
    favoriteVets,
    favoriteCaregivers,
    favoriteVetPending,
    favoriteCgPending,
    actionBusy,
    actionError,
    setActionError,
    loading,
    error,
    refresh,
    getVet,
    getCaregiver,
    isPremium,
    sendVetConnectionRequest,
    sendVetConnectionByAnimaBuddyId,
    cancelVetConnectionRequest,
    removeLinkedVeterinarian,
    acceptVetInvite,
    declineVetInvite,
    toggleFavoriteVeterinarian: toggleFavoriteVeterinarianGuarded,
    toggleFavoriteCaregiver,
  };
}
