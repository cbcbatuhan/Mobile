import type { ConsoleAuditRow } from "@/types/console";
import { asArray, asRecord, str, strOrNull, type SC } from "./shared";

function mapAudit(raw: unknown): ConsoleAuditRow | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r, "id");
  if (!id) return null;
  return {
    id,
    at: str(r, "at"),
    adminUserId: strOrNull(r, "adminUserId"),
    adminEmail: strOrNull(r, "adminEmail"),
    action: str(r, "action"),
    target: strOrNull(r, "target"),
    meta: asRecord(r.meta),
  };
}

export async function fetchConsoleRecentAudit(supabase: SC, limit = 50): Promise<ConsoleAuditRow[]> {
  const res = await supabase.rpc("console_recent_audit", { p_limit: limit });
  if (res.error) throw new Error(res.error.message);
  return asArray(res.data)
    .map(mapAudit)
    .filter((x): x is ConsoleAuditRow => x !== null);
}

export async function consoleLogAction(
  supabase: SC,
  action: string,
  target?: string,
  meta?: Record<string, unknown>,
): Promise<void> {
  const { error } = await supabase.rpc("console_log_action", {
    p_action: action,
    p_target: target ?? null,
    p_meta: meta ?? null,
  });
  if (error) throw new Error(error.message);
}
