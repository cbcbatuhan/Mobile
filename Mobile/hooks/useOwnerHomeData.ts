import { useCallback, useEffect, useMemo, useState } from "react";
import { buildOwnerUpcomingItems } from "@/lib/owner-upcoming";
import { getSupabase } from "@/lib/supabase/client";
import {
  fetchOwnerDashboardBundle,
  fetchOwnerPetsBrief,
} from "@/lib/supabase/owner-dashboard-bundle";
import { fetchOwnerAppointmentsForPanel } from "@/lib/supabase/owner-appointments";
import { fetchOwnerPets } from "@/lib/supabase/owner-pets";
import { fetchOwnerProfile, formatOwnerDisplayName } from "@/lib/supabase/owner-profile";
import { getEffectivePlanType } from "@/lib/plan-gating";
import { useSessionStore } from "@/stores/useSessionStore";
import type { OwnerDashboardBundle, OwnerPetBrief, OwnerProfile, Pet } from "@/types/owner-panel";
import type { SharedOwnerAppointment } from "@/types/appointment-bridge";

export function useOwnerHomeData() {
  const planType = useSessionStore((s) => s.planType);
  const sessionEmail = useSessionStore((s) => s.email);
  const isPremium = getEffectivePlanType({ planType }) === "premium";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bundle, setBundle] = useState<OwnerDashboardBundle | null>(null);
  const [pets, setPets] = useState<OwnerPetBrief[]>([]);
  const [petsFull, setPetsFull] = useState<Pet[]>([]);
  const [appointments, setAppointments] = useState<SharedOwnerAppointment[]>([]);
  const [profile, setProfile] = useState<OwnerProfile | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabase();
      const prof = await fetchOwnerProfile(supabase).catch(() => null);
      const displayName = formatOwnerDisplayName(prof, sessionEmail);
      const [b, p, fullPets, appts] = await Promise.all([
        fetchOwnerDashboardBundle(supabase),
        fetchOwnerPetsBrief(supabase),
        fetchOwnerPets(supabase),
        isPremium && prof?.animaBuddyId
          ? fetchOwnerAppointmentsForPanel(supabase, {
              animaBuddyId: prof.animaBuddyId,
              displayName,
              phone: prof.phone ?? "",
            }).catch(() => [] as SharedOwnerAppointment[])
          : Promise.resolve([] as SharedOwnerAppointment[]),
      ]);
      setBundle(b);
      setPets(p);
      setPetsFull(fullPets);
      setAppointments(appts);
      setProfile(prof);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Veri yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, [isPremium, sessionEmail]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const activeCare = (bundle?.careRequests ?? []).filter(
    (c) => c.status === "beklemede" || c.status === "devam"
  );
  const unreadNotif = (bundle?.notifications ?? []).filter((n) => n.readAt == null).length;

  const upcomingItems = useMemo(
    () =>
      buildOwnerUpcomingItems({
        pets: petsFull,
        appointments,
        careRequests: bundle?.careRequests ?? [],
        ownerAnimaBuddyId: profile?.animaBuddyId ?? "",
        isPremium,
        limit: 6,
      }),
    [petsFull, appointments, bundle?.careRequests, profile?.animaBuddyId, isPremium],
  );

  return {
    loading,
    error,
    bundle,
    pets,
    profile,
    activeCare,
    unreadNotif,
    upcomingItems,
    isPremium,
    refresh,
  };
}
