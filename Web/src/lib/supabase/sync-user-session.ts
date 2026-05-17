import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizePlanEmail } from "@/lib/normalize-plan-email";
import { syncOwnerPanelForHayvanSahibi } from "@/lib/sync-owner-panel-plan";
import type { CaregiverAccessState } from "@/stores/useUserSessionStore";
import { useUserPlanRegistryStore } from "@/stores/useUserPlanRegistryStore";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import type { UserRole } from "@/types/onboarding";
import { mergeSubscriptionPlanWithLocalOverride } from "@/lib/plan-gating";
import type { PlanType } from "@/types/plan";
import type { VeterinarianAccessState } from "@/types/veterinarian-panel";

const VALID_ROLES: UserRole[] = ["veteriner", "bakici", "hayvan_sahibi"];

function isUserRole(v: string): v is UserRole {
  return (VALID_ROLES as readonly string[]).includes(v);
}

/** Supabase oturumu + `user_roles` / `subscriptions` ile Zustand oturumunu eşitler. */
export async function hydrateSessionStoreFromSupabase(supabase: SupabaseClient) {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user?.email) {
    throw new Error(userError?.message ?? "Oturum bilgisi alınamadı.");
  }

  const userId = user.id;
  const { data: roleRows, error: rolesError } = await supabase
    .from("user_roles")
    .select("role, setup_complete_at")
    .eq("user_id", userId);

  if (rolesError) {
    throw new Error(rolesError.message);
  }

  const enrolledRoles: UserRole[] = [];
  const roleSetupComplete: Partial<Record<UserRole, boolean>> = {};
  for (const row of roleRows ?? []) {
    const r = row.role as string;
    if (!isUserRole(r)) continue;
    enrolledRoles.push(r);
    if (row.setup_complete_at) {
      roleSetupComplete[r] = true;
    }
  }

  const { data: sub } = await supabase
    .from("subscriptions")
    .select("plan_type")
    .eq("user_id", userId)
    .maybeSingle();

  const rawPlan = sub?.plan_type as string | undefined;
  const dbPlan: PlanType = rawPlan === "premium" ? "premium" : "free";

  let veterinarianAccessStatus: VeterinarianAccessState | null = null;
  if (enrolledRoles.includes("veteriner")) {
    const { data: vetRow } = await supabase
      .from("role_profiles_veterinarian")
      .select("access_status")
      .eq("user_id", userId)
      .maybeSingle();
    const st = vetRow?.access_status as string | undefined;
    if (st === "pending" || st === "approved" || st === "rejected") {
      veterinarianAccessStatus = st;
    }
  }

  let caregiverAccessStatus: CaregiverAccessState | null = null;
  if (enrolledRoles.includes("bakici")) {
    const { data: cgRow } = await supabase
      .from("role_profiles_caregiver")
      .select("verification_admin_status")
      .eq("user_id", userId)
      .maybeSingle();
    const v = cgRow?.verification_admin_status as string | undefined;
    if (v === "pending_review") {
      caregiverAccessStatus = "pending";
    } else if (v === "approved") {
      caregiverAccessStatus = "approved";
    } else if (v === "rejected") {
      caregiverAccessStatus = "rejected";
    }
  }

  const email = user.email.trim().toLowerCase();
  const localOverride =
    useUserPlanRegistryStore.getState().overrides[normalizePlanEmail(email)];
  const planType = mergeSubscriptionPlanWithLocalOverride(dbPlan, localOverride);

  useUserSessionStore.setState({
    email,
    enrolledRoles,
    roleSetupComplete,
    isLoggedIn: true,
    activeRole: enrolledRoles.length === 1 ? enrolledRoles[0] : null,
    veterinarianAccessStatus,
    caregiverAccessStatus,
    planType,
  });

  syncOwnerPanelForHayvanSahibi(enrolledRoles, planType);
}
