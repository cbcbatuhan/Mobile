import type { SupabaseClient } from "@supabase/supabase-js";
import type { OwnerProfile } from "@/types/owner-panel";

type ProfileRow = {
  id: string;
  anima_buddy_id: string;
  display_name: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  district: string | null;
  avatar_url: string | null;
};

type OwnerRoleRow = {
  user_id: string;
  first_name: string | null;
  last_name: string | null;
  about: string | null;
};

export const EMPTY_OWNER_PROFILE: OwnerProfile = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  city: "",
  district: "",
  about: "",
  avatarUrl: null,
  animaBuddyId: "",
};

export function rowsToOwnerProfile(p: ProfileRow, o: OwnerRoleRow | null): OwnerProfile {
  const fn = (o?.first_name ?? "").trim();
  const ln = (o?.last_name ?? "").trim();
  let firstName = fn;
  let lastName = ln;
  if (!firstName && !lastName && p.display_name?.trim()) {
    const parts = p.display_name.trim().split(/\s+/);
    firstName = parts[0] ?? "";
    lastName = parts.slice(1).join(" ");
  }
  return {
    firstName,
    lastName,
    email: (p.email ?? "").trim(),
    phone: p.phone ?? "",
    city: p.city ?? "",
    district: p.district ?? "",
    about: o?.about ?? "",
    avatarUrl: p.avatar_url,
    animaBuddyId: (p.anima_buddy_id ?? "").toUpperCase(),
  };
}

export async function fetchOwnerProfile(supabase: SupabaseClient): Promise<OwnerProfile> {
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr) throw userErr;
  if (!user) throw new Error("Oturum bulunamadı.");

  const { data: p, error: pErr } = await supabase
    .from("profiles")
    .select("id, anima_buddy_id, display_name, email, phone, city, district, avatar_url")
    .eq("id", user.id)
    .maybeSingle();
  if (pErr) throw pErr;
  if (!p) throw new Error("Profil kaydı bulunamadı.");

  const { data: o, error: oErr } = await supabase
    .from("role_profiles_owner")
    .select("user_id, first_name, last_name, about")
    .eq("user_id", user.id)
    .maybeSingle();
  if (oErr) throw oErr;

  return rowsToOwnerProfile(p as ProfileRow, o as OwnerRoleRow | null);
}

/** `profiles.email` istemciden güncellenmez (auth tetikleyicisi). Blob önizleme URL’si `avatar_url` olarak yazılmaz. */
export async function persistOwnerProfile(supabase: SupabaseClient, next: OwnerProfile): Promise<void> {
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr) throw userErr;
  if (!user) throw new Error("Oturum bulunamadı.");

  const displayName =
    [next.firstName, next.lastName].map((s) => s.trim()).filter(Boolean).join(" ") || null;

  const profilePatch: Record<string, unknown> = {
    display_name: displayName,
    phone: next.phone.trim() || null,
    city: next.city.trim() || null,
    district: next.district.trim() || null,
    updated_at: new Date().toISOString(),
  };

  if (next.avatarUrl === null || next.avatarUrl === "") {
    profilePatch.avatar_url = null;
  } else if (next.avatarUrl && !next.avatarUrl.startsWith("blob:")) {
    profilePatch.avatar_url = next.avatarUrl;
  }

  const { error: pErr } = await supabase.from("profiles").update(profilePatch).eq("id", user.id);
  if (pErr) throw pErr;

  const { error: rErr } = await supabase.from("role_profiles_owner").upsert(
    {
      user_id: user.id,
      first_name: next.firstName.trim() || null,
      last_name: next.lastName.trim() || null,
      about: next.about.trim() || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (rErr) throw rErr;
}
