import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeStoredPhotoUrl } from "@/lib/photo-display-url";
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

export function formatOwnerDisplayName(profile: OwnerProfile | null, email: string): string {
  if (profile) {
    const full = [profile.firstName, profile.lastName].map((s) => s.trim()).filter(Boolean).join(" ");
    if (full) return full;
  }
  const local = email.split("@")[0] ?? "";
  if (!local) return "Kullanıcı";
  return local.charAt(0).toUpperCase() + local.slice(1);
}

export function ownerProfileInitials(profile: OwnerProfile | null, displayName: string): string {
  if (profile?.firstName) {
    const a = profile.firstName.charAt(0).toUpperCase();
    const b = profile.lastName?.charAt(0).toUpperCase() ?? "";
    return (a + b) || a;
  }
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]?.toUpperCase() ?? ""}${parts[1]![0]?.toUpperCase() ?? ""}`;
  }
  return displayName.charAt(0).toUpperCase() || "?";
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

/** `profiles.email` istemciden güncellenmez. Yerel önizleme URI’si `avatar_url` olarak yazılmaz. */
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
  } else {
    const stored = normalizeStoredPhotoUrl(next.avatarUrl);
    if (stored) profilePatch.avatar_url = stored;
  }

  const { data: updatedProfile, error: pErr } = await supabase
    .from("profiles")
    .update(profilePatch)
    .eq("id", user.id)
    .select("id, avatar_url")
    .single();
  if (pErr) throw pErr;
  if (!updatedProfile) throw new Error("Profil güncellenemedi.");

  if (profilePatch.avatar_url !== undefined) {
    const expected = (profilePatch.avatar_url as string | null) ?? null;
    const got = updatedProfile.avatar_url ?? null;
    if (expected !== got) {
      throw new Error("Profil fotoğrafı veritabanına yazılamadı. Lütfen tekrar deneyin.");
    }
  }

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

export type SaveOwnerProfileOptions = {
  photoUri?: string | null;
  photoMime?: string;
  removeAvatar?: boolean;
};

export async function saveOwnerProfile(
  supabase: SupabaseClient,
  next: OwnerProfile,
  opts?: SaveOwnerProfileOptions,
): Promise<OwnerProfile> {
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr) throw userErr;
  if (!user) throw new Error("Oturum bulunamadı.");

  const current = await fetchOwnerProfile(supabase);
  let merged: OwnerProfile = {
    ...next,
    email: current.email,
    animaBuddyId: current.animaBuddyId,
  };

  if (opts?.removeAvatar) {
    const { persistOwnerProfileAvatarUrl } = await import("@/lib/supabase/profile-photo-storage");
    const saved = await persistOwnerProfileAvatarUrl(supabase, user.id, null);
    merged = { ...merged, avatarUrl: saved };
  } else if (opts?.photoUri) {
    const { uploadOwnerProfileAvatarFromPicker, persistOwnerProfileAvatarUrl } = await import(
      "@/lib/supabase/profile-photo-storage",
    );
    const uploaded = await uploadOwnerProfileAvatarFromPicker(
      supabase,
      user.id,
      opts.photoUri,
      opts.photoMime ?? "image/jpeg",
    );
    const saved = await persistOwnerProfileAvatarUrl(supabase, user.id, uploaded);
    if (!saved) throw new Error("Profil fotoğrafı kaydedildi ancak profil satırına yazılamadı.");
    merged = { ...merged, avatarUrl: saved };
  }

  await persistOwnerProfile(supabase, merged);
  return fetchOwnerProfile(supabase);
}
