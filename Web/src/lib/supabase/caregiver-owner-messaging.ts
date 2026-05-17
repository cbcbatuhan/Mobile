import type { SupabaseClient } from "@supabase/supabase-js";

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function parseRpcJson(data: unknown): unknown {
  let parsed: unknown = data;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      return null;
    }
  }
  return parsed;
}

/** Sahip ile onaylı bakıcı arasında aktif caregiver_owner_links satırı yoksa oluşturur. */
export async function ensureCaregiverOwnerLinkFromOwnerRpc(
  supabase: SupabaseClient,
  caregiverUserId: string,
): Promise<{ created: boolean }> {
  const { data, error } = await supabase.rpc("ensure_caregiver_owner_link_from_owner", {
    p_caregiver_user_id: caregiverUserId,
  });
  if (error) throw new Error(error.message);
  const root = asRecord(parseRpcJson(data));
  if (root?.ok !== true) {
    const msg = typeof root?.error === "string" ? root.error : "Bağlantı oluşturulamadı.";
    throw new Error(msg);
  }
  return { created: root.created === true };
}
