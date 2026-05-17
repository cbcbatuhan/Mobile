import type { ConsoleDashboardMetrics } from "@/types/console";
import { asRecord, num, type SC, throwIfError } from "./shared";

export async function fetchConsoleDashboardSummary(supabase: SC): Promise<ConsoleDashboardMetrics> {
  const res = await supabase.rpc("console_dashboard_summary");
  const data = throwIfError(res);
  const r = asRecord(data) ?? {};
  return {
    usersTotal: num(r, "usersTotal"),
    ownersTotal: num(r, "ownersTotal"),
    vetsTotal: num(r, "vetsTotal"),
    caregiversTotal: num(r, "caregiversTotal"),
    suspendedTotal: num(r, "suspendedTotal"),
    deletedTotal: num(r, "deletedTotal"),
    premiumTotal: num(r, "premiumTotal"),
    petsTotal: num(r, "petsTotal"),
    vaccinationsToday: num(r, "vaccinationsToday"),
    vaccinationsOverdue: num(r, "vaccinationsOverdue"),
    openTicketsTotal: num(r, "openTicketsTotal"),
    pendingVetApps: num(r, "pendingVetApps"),
    pendingCaregiverApps: num(r, "pendingCaregiverApps"),
    flaggedReviewsTotal: num(r, "flaggedReviewsTotal"),
    openComplaintsTotal: num(r, "openComplaintsTotal"),
  };
}
