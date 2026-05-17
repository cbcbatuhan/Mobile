import type {
  ConsoleAccountState,
  ConsoleAuditRow,
  ConsolePagedResult,
  ConsoleUserDetail,
  ConsoleUserRow,
} from "@/types/console";
import type { UserRole } from "@/types/onboarding";
import type { PlanType } from "@/types/plan";
import {
  asArray,
  asRecord,
  bool,
  num,
  str,
  strArray,
  strOrNull,
  throwIfError,
  type SC,
} from "./shared";

const ROLES: UserRole[] = ["veteriner", "bakici", "hayvan_sahibi"];

function pickRoles(arr: unknown): UserRole[] {
  if (!Array.isArray(arr)) return [];
  return arr.filter((x): x is UserRole => typeof x === "string" && (ROLES as string[]).includes(x));
}

function pickPlan(v: unknown): PlanType {
  return v === "premium" ? "premium" : "free";
}

function pickAccountState(row: Record<string, unknown>): ConsoleAccountState {
  if (row.deleted_at || row.account_deletion_requested_at) return "deleted_pending";
  if (row.is_suspended === true) return "suspended";
  return "active";
}

function pickVerificationSummary(row: Record<string, unknown>): string {
  const v = str(row, "vet_status");
  const c = str(row, "caregiver_status");
  const isAdmin = bool(row, "is_platform_admin");
  if (isAdmin) return "Konsol yöneticisi";
  const parts: string[] = [];
  if (v === "approved") parts.push("Onaylı veteriner");
  else if (v === "pending") parts.push("Veteriner: beklemede");
  else if (v === "rejected") parts.push("Veteriner: reddedildi");
  if (c === "approved") parts.push("Doğrulanmış bakıcı");
  else if (c === "pending_review") parts.push("Bakıcı: incelemede");
  else if (c === "rejected") parts.push("Bakıcı: reddedildi");
  return parts.join(" · ") || "E-posta doğrulandı";
}

function pickFlags(row: Record<string, unknown>, roles: UserRole[]): ConsoleUserRow["flags"] {
  const out: ConsoleUserRow["flags"] = [];
  if (roles.length > 1) out.push("multi_role");
  const createdAt = strOrNull(row, "created_at");
  if (createdAt) {
    const age = Date.now() - new Date(createdAt).getTime();
    if (Number.isFinite(age) && age >= 0 && age < 1000 * 60 * 60 * 24 * 14) out.push("new");
  }
  return out;
}

function mapUserRow(raw: unknown): ConsoleUserRow | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r, "id");
  if (!id) return null;
  const roles = pickRoles(r.roles);
  const isPlatformAdmin = bool(r, "is_platform_admin");
  const flags = pickFlags(r, roles);
  return {
    id,
    animaBuddyId: str(r, "anima_buddy_id"),
    fullName: str(r, "display_name") || str(r, "email") || "—",
    email: str(r, "email"),
    roles,
    isPlatformAdmin,
    planType: pickPlan(r.plan_type),
    accountState: pickAccountState(r),
    verificationSummary: pickVerificationSummary(r),
    registeredAt: str(r, "created_at"),
    isSuspended: bool(r, "is_suspended"),
    deletedAt: strOrNull(r, "deleted_at"),
    accountFrozen: bool(r, "account_frozen"),
    accountDeletionRequestedAt: strOrNull(r, "account_deletion_requested_at"),
    flags,
  };
}

export type ConsoleListUsersFilters = {
  role?: "all" | "admin" | "multi" | UserRole;
  plan?: "all" | PlanType;
  state?: "all" | ConsoleAccountState | "active" | "suspended" | "deleted";
  search?: string;
  limit?: number;
  offset?: number;
};

export async function fetchConsoleUsers(
  supabase: SC,
  filters: ConsoleListUsersFilters = {},
): Promise<ConsolePagedResult<ConsoleUserRow>> {
  const stateParam =
    filters.state === "active" || filters.state === "suspended" || filters.state === "deleted"
      ? filters.state
      : filters.state === "deleted_pending"
        ? "deleted"
        : filters.state ?? null;
  const res = await supabase.rpc("console_list_users", {
    p_role: filters.role && filters.role !== "all" ? filters.role : null,
    p_plan: filters.plan && filters.plan !== "all" ? filters.plan : null,
    p_state: stateParam && stateParam !== "all" ? stateParam : null,
    p_search: filters.search?.trim() || null,
    p_limit: filters.limit ?? 50,
    p_offset: filters.offset ?? 0,
  });
  const data = throwIfError(res);
  const r = asRecord(data) ?? {};
  const total = num(r, "total");
  const rows = asArray(r.rows).map(mapUserRow).filter((x): x is ConsoleUserRow => x !== null);
  return { total, rows };
}

function mapPet(raw: unknown): ConsoleUserDetail["pets"][number] | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r, "id");
  if (!id) return null;
  return {
    id,
    name: str(r, "name"),
    species: str(r, "species"),
    breed: str(r, "breed"),
    photoUrl: strOrNull(r, "photoUrl"),
    createdAt: str(r, "createdAt") || str(r, "created_at"),
  };
}

function mapAudit(raw: unknown): ConsoleAuditRow | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r, "id");
  if (!id) return null;
  return {
    id,
    at: str(r, "at") || str(r, "created_at"),
    adminUserId: strOrNull(r, "adminUserId"),
    adminEmail: strOrNull(r, "adminEmail"),
    action: str(r, "action"),
    target: strOrNull(r, "target"),
    meta: asRecord(r.meta),
  };
}

export async function fetchConsoleUserDetail(supabase: SC, userId: string): Promise<ConsoleUserDetail | null> {
  const res = await supabase.rpc("console_get_user_detail", { p_user_id: userId });
  if (res.error) {
    if (res.error.message?.includes("USER_NOT_FOUND")) return null;
    throw new Error(res.error.message);
  }
  const data = asRecord(res.data);
  if (!data) return null;
  const profile = asRecord(data.profile);
  if (!profile) return null;
  const sub = asRecord(data.subscription);
  const composedRow: ConsoleUserRow = {
    id: str(profile, "id"),
    animaBuddyId: str(profile, "anima_buddy_id"),
    fullName: str(profile, "display_name") || str(profile, "email") || "—",
    email: str(profile, "email"),
    roles: strArray(data, "roles") as UserRole[],
    isPlatformAdmin: bool(data, "isPlatformAdmin"),
    planType: pickPlan(sub?.plan_type),
    accountState: pickAccountState(profile),
    verificationSummary: pickVerificationSummary({
      ...profile,
      vet_status: asRecord(data.vetProfile)?.access_status,
      caregiver_status: asRecord(data.caregiverProfile)?.verification_admin_status,
      is_platform_admin: bool(data, "isPlatformAdmin"),
    }),
    registeredAt: str(profile, "created_at"),
    isSuspended: bool(profile, "is_suspended"),
    deletedAt: strOrNull(profile, "deleted_at"),
    accountFrozen: bool(profile, "account_frozen"),
    accountDeletionRequestedAt: strOrNull(profile, "account_deletion_requested_at"),
    flags: [],
  };
  const vetStatus = str(asRecord(data.vetProfile), "access_status") || null;
  const caregiverStatus = str(asRecord(data.caregiverProfile), "verification_admin_status") || null;
  return {
    row: composedRow,
    petsCount: num(data, "petsCount"),
    pets: asArray(data.pets).map(mapPet).filter((p): p is ConsoleUserDetail["pets"][number] => p !== null),
    vetDocsCount: num(data, "vetDocsCount"),
    caregiverDocsCount: num(data, "caregiverDocsCount"),
    vetAccessStatus: (vetStatus as ConsoleUserDetail["vetAccessStatus"]) ?? null,
    caregiverVerificationStatus:
      (caregiverStatus as ConsoleUserDetail["caregiverVerificationStatus"]) ?? null,
    recentAudit: asArray(data.recentAudit)
      .map(mapAudit)
      .filter((x): x is ConsoleAuditRow => x !== null),
  };
}

// ---------- Mutations ----------

export async function consoleSetUserSuspension(
  supabase: SC,
  userId: string,
  suspended: boolean,
  reason?: string,
): Promise<void> {
  const { error } = await supabase.rpc("console_set_user_suspension", {
    p_user_id: userId,
    p_suspended: suspended,
    p_reason: reason ?? null,
  });
  if (error) throw new Error(error.message);
}

export async function consoleSoftDeleteUser(supabase: SC, userId: string): Promise<void> {
  const { error } = await supabase.rpc("console_soft_delete_user", { p_user_id: userId });
  if (error) throw new Error(error.message);
}

export async function consoleRestoreUser(supabase: SC, userId: string): Promise<void> {
  const { error } = await supabase.rpc("console_restore_user", { p_user_id: userId });
  if (error) throw new Error(error.message);
}

export async function consoleSetUserPlan(supabase: SC, userId: string, plan: PlanType): Promise<void> {
  const { error } = await supabase.rpc("console_set_user_plan", { p_user_id: userId, p_plan: plan });
  if (error) throw new Error(error.message);
}
