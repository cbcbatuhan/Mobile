import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Hayvan sahibi favorileri: `owner_favorite_veterinarians` ve `owner_favorite_caregivers`
 * (hedef `profiles.id`). Birleşik “polymorphic” model yerine iki tablo + bileşik PK ile mükerrer kayıt engellenir.
 */

export type OwnerFavoriteIds = {
  veterinarianIds: string[];
  caregiverIds: string[];
};

async function requireAuthUid(supabase: SupabaseClient): Promise<string | null> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.id) return null;
  return data.user.id;
}

function translateFavoriteError(message: string): string {
  if (!message) return "Favori güncellenemedi.";
  const lower = message.toLowerCase();
  if (lower.includes("no_self") || lower.includes("owner_favorite_caregivers_no_self")) {
    return "Kendi bakıcı profilinizi favorilere ekleyemezsiniz.";
  }
  if (lower.includes("owner_favorite_veterinarians_no_self")) {
    return "Kendi veteriner profilinizi favorilere ekleyemezsiniz.";
  }
  return message;
}

export async function fetchOwnerFavoriteIds(supabase: SupabaseClient): Promise<OwnerFavoriteIds> {
  const uid = await requireAuthUid(supabase);
  if (!uid) return { veterinarianIds: [], caregiverIds: [] };

  const [vRes, cRes] = await Promise.all([
    supabase.from("owner_favorite_veterinarians").select("vet_user_id").eq("owner_user_id", uid),
    supabase.from("owner_favorite_caregivers").select("caregiver_user_id").eq("owner_user_id", uid),
  ]);

  if (vRes.error) throw vRes.error;
  if (cRes.error) throw cRes.error;

  const veterinarianIds = (vRes.data ?? [])
    .map((r) => (r as { vet_user_id?: string }).vet_user_id)
    .filter((x): x is string => typeof x === "string" && x.length > 0);

  const caregiverIds = (cRes.data ?? [])
    .map((r) => (r as { caregiver_user_id?: string }).caregiver_user_id)
    .filter((x): x is string => typeof x === "string" && x.length > 0);

  return { veterinarianIds, caregiverIds };
}

export async function addFavoriteVeterinarian(supabase: SupabaseClient, vetUserId: string): Promise<string | null> {
  const uid = await requireAuthUid(supabase);
  if (!uid) return "Oturum bulunamadı.";
  if (uid === vetUserId) return "Kendi veteriner profilinizi favorilere ekleyemezsiniz.";
  const { error } = await supabase.from("owner_favorite_veterinarians").insert({
    owner_user_id: uid,
    vet_user_id: vetUserId,
  });
  if (!error) return null;
  if (error.code === "23505") return null;
  if (error.code === "23514") return translateFavoriteError(error.message);
  return translateFavoriteError(error.message || "Favori eklenemedi.");
}

export async function removeFavoriteVeterinarian(supabase: SupabaseClient, vetUserId: string): Promise<string | null> {
  const uid = await requireAuthUid(supabase);
  if (!uid) return "Oturum bulunamadı.";
  const { error } = await supabase
    .from("owner_favorite_veterinarians")
    .delete()
    .eq("owner_user_id", uid)
    .eq("vet_user_id", vetUserId);
  if (!error) return null;
  return error.message || "Favori kaldırılamadı.";
}

export async function addFavoriteCaregiver(supabase: SupabaseClient, caregiverUserId: string): Promise<string | null> {
  const uid = await requireAuthUid(supabase);
  if (!uid) return "Oturum bulunamadı.";
  if (uid === caregiverUserId) return "Kendi bakıcı profilinizi favorilere ekleyemezsiniz.";
  const { error } = await supabase.from("owner_favorite_caregivers").insert({
    owner_user_id: uid,
    caregiver_user_id: caregiverUserId,
  });
  if (!error) return null;
  if (error.code === "23505") return null;
  if (error.code === "23514") return translateFavoriteError(error.message);
  return translateFavoriteError(error.message || "Favori eklenemedi.");
}

export async function removeFavoriteCaregiver(
  supabase: SupabaseClient,
  caregiverUserId: string,
): Promise<string | null> {
  const uid = await requireAuthUid(supabase);
  if (!uid) return "Oturum bulunamadı.";
  const { error } = await supabase
    .from("owner_favorite_caregivers")
    .delete()
    .eq("owner_user_id", uid)
    .eq("caregiver_user_id", caregiverUserId);
  if (!error) return null;
  return error.message || "Favori kaldırılamadı.";
}
