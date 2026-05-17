import type { SupabaseClient } from "@supabase/supabase-js";
import { mapDirectoryJsonToVeterinarian } from "@/lib/supabase/vet-directory";
import type { Veterinarian } from "@/types/owner-panel";
import { fetchDirectoryVeterinarians } from "@/lib/supabase/vet-directory";
import type {
  OwnerPendingOutgoingRequest,
  OwnerVetConnectionState,
  VetToOwnerConnectionInvite,
} from "@/types/vet-connections";

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
}

export function normalizeAnimaBuddyId(raw: string): string {
  return raw.trim().toUpperCase();
}

export function findVeterinarianByAnimaBuddyId(
  veterinarians: Veterinarian[],
  rawAnimaBuddyId: string,
): Veterinarian | undefined {
  const target = normalizeAnimaBuddyId(rawAnimaBuddyId);
  if (!target) return undefined;
  return veterinarians.find((v) => normalizeAnimaBuddyId(v.animaBuddyId ?? "") === target);
}

/** Rehber listesinde veterineri AnimaBuddy ID ile bulur; gerekirse dizini yeniden çeker. */
export async function resolveDirectoryVeterinarianByAnimaBuddyId(
  supabase: SupabaseClient,
  rawAnimaBuddyId: string,
  cachedDirectory?: Veterinarian[],
): Promise<Veterinarian | null> {
  const target = normalizeAnimaBuddyId(rawAnimaBuddyId);
  if (!target) return null;
  const fromCache = findVeterinarianByAnimaBuddyId(cachedDirectory ?? [], target);
  if (fromCache) return fromCache;
  const fresh = await fetchDirectoryVeterinarians(supabase);
  return findVeterinarianByAnimaBuddyId(fresh, target) ?? null;
}

export async function sendOwnerVetConnectionByAnimaBuddyId(
  supabase: SupabaseClient,
  rawAnimaBuddyId: string,
  cachedDirectory?: Veterinarian[],
): Promise<{ ok: true; vet: Veterinarian } | { ok: false; message: string }> {
  const vet = await resolveDirectoryVeterinarianByAnimaBuddyId(supabase, rawAnimaBuddyId, cachedDirectory);
  if (!vet) {
    return {
      ok: false,
      message: "Bu AnimaBuddy ID ile onaylı ve rehberde listelenen veteriner bulunamadı.",
    };
  }
  const res = await sendOwnerVetConnectionRequest(supabase, vet.id);
  if (!res.ok) return res;
  return { ok: true, vet };
}

export function mapOwnerRpcErrorMessage(raw: string): string {
  if (raw.includes("owner_not_premium")) return "Bu işlem için Premium üyelik gereklidir.";
  if (raw.includes("duplicate_pending") || raw.includes("23505"))
    return "Bu veteriner için zaten bekleyen bir isteğiniz var.";
  if (raw.includes("already_linked")) return "Bu veteriner ile zaten bağlısınız.";
  if (raw.includes("vet_not_listed")) return "Bu veteriner şu an rehberde listelenmiyor veya onaylı değil.";
  if (raw.includes("not_owner")) return "Bu işlem yalnızca hayvan sahibi hesapları için geçerlidir.";
  if (raw.includes("invalid_status")) return "Bu kayıt artık yanıtlanamaz.";
  if (raw.includes("forbidden")) return "Bu işlemi yapma yetkiniz yok.";
  if (raw.includes("not_found")) return "Kayıt bulunamadı.";
  return raw;
}

export async function fetchOwnerVetConnectionState(supabase: SupabaseClient): Promise<OwnerVetConnectionState> {
  const { data, error } = await supabase.rpc("list_owner_vet_connection_state");
  if (error) throw error;
  let parsed: unknown = data;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      return { linked: [], pendingOutgoing: [], vetInvites: [] };
    }
  }
  const root = asRecord(parsed) ?? {};
  const linkedRaw = root.linked;
  const pendingRaw = root.pendingOutgoing;
  const invitesRaw = root.vetInvites;
  const linked = Array.isArray(linkedRaw)
    ? linkedRaw.map(mapDirectoryJsonToVeterinarian).filter((x): x is Veterinarian => x !== null)
    : [];
  const pendingOutgoing: OwnerPendingOutgoingRequest[] = [];
  if (Array.isArray(pendingRaw)) {
    for (const row of pendingRaw) {
      const p = asRecord(row);
      if (!p || typeof p.requestId !== "string" || typeof p.vetUserId !== "string") continue;
      const vet = mapDirectoryJsonToVeterinarian(p.vet);
      if (!vet) continue;
      pendingOutgoing.push({
        requestId: p.requestId,
        vetUserId: p.vetUserId,
        createdAt: typeof p.createdAt === "string" ? p.createdAt : new Date().toISOString(),
        message: typeof p.message === "string" ? p.message : null,
        vet,
      });
    }
  }
  const vetInvites: VetToOwnerConnectionInvite[] = [];
  if (Array.isArray(invitesRaw)) {
    for (const row of invitesRaw) {
      const p = asRecord(row);
      if (!p || typeof p.id !== "string" || typeof p.vetUserId !== "string") continue;
      vetInvites.push({
        id: p.id,
        vetUserId: p.vetUserId,
        vetName: typeof p.vetName === "string" ? p.vetName : "",
        clinicName: typeof p.clinicName === "string" ? p.clinicName : "",
        createdAt: typeof p.createdAt === "string" ? p.createdAt : new Date().toISOString(),
      });
    }
  }
  return { linked, pendingOutgoing, vetInvites };
}

export async function fetchLinkedVeterinarians(supabase: SupabaseClient): Promise<Veterinarian[]> {
  const state = await fetchOwnerVetConnectionState(supabase);
  return state.linked;
}

export async function fetchVeterinarianPublicProfileDetail(
  supabase: SupabaseClient,
  vetUserId: string,
): Promise<Veterinarian | null> {
  const { data, error } = await supabase.rpc("get_veterinarian_public_profile", {
    p_vet_user_id: vetUserId,
  });
  if (error) throw error;
  let raw: unknown = data;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw) as unknown;
    } catch {
      return null;
    }
  }
  return mapDirectoryJsonToVeterinarian(raw);
}

export async function sendOwnerVetConnectionRequest(
  supabase: SupabaseClient,
  vetUserId: string,
  message?: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const { error } = await supabase.rpc("owner_send_vet_connection_request", {
      p_vet_user_id: vetUserId,
      p_message: message ?? "",
    });
    if (error) return { ok: false, message: mapOwnerRpcErrorMessage(error.message) };
    return { ok: true };
  } catch (e) {
    return { ok: false, message: mapOwnerRpcErrorMessage(e instanceof Error ? e.message : "İstek gönderilemedi.") };
  }
}

export async function cancelOwnerConnectionRequest(
  supabase: SupabaseClient,
  requestId: string,
): Promise<string | null> {
  const { error } = await supabase
    .from("connection_requests")
    .update({ status: "cancelled" })
    .eq("id", requestId)
    .eq("status", "pending");
  return error ? error.message : null;
}

export async function endVetOwnerLinkAsOwner(supabase: SupabaseClient, vetUserId: string): Promise<string | null> {
  const { data: userRes } = await supabase.auth.getUser();
  const uid = userRes.user?.id;
  if (!uid) return "Oturum bulunamadı.";
  const { error } = await supabase
    .from("vet_owner_links")
    .update({ status: "ended", ended_at: new Date().toISOString() })
    .eq("vet_user_id", vetUserId)
    .eq("owner_user_id", uid)
    .eq("status", "active")
    .is("ended_at", null);
  return error ? error.message : null;
}

export async function ownerRespondVetInvite(
  supabase: SupabaseClient,
  inviteId: string,
  accept: boolean,
): Promise<string | null> {
  const { error } = await supabase.rpc("owner_respond_vet_invite", {
    p_invite_id: inviteId,
    p_accept: accept,
  });
  if (!error) return null;
  return mapOwnerRpcErrorMessage(error.message);
}
