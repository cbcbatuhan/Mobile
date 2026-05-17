import type { AuthError, SupabaseClient } from "@supabase/supabase-js";
import { authErrorToTr } from "@/lib/supabase/auth-errors";

export type AccountNotificationPrefs = {
  inApp: boolean;
  email: boolean;
  marketing: boolean;
};

export type AccountPrivacyPrefs = {
  profileVisibleToPros: boolean;
  showPhoneToFavoritesOnly: boolean;
};

export type ProfilesAccountFlags = {
  accountFrozen: boolean;
  accountDeletionRequestedAt: string | null;
  privacy: AccountPrivacyPrefs;
};

export type AccountSettingsBundle = {
  userId: string;
  authEmail: string;
  /** Supabase Auth e-posta değişikliği bekliyorsa dolu olabilir. */
  pendingNewEmail: string | null;
  profilesFlags: ProfilesAccountFlags;
  notificationPrefs: AccountNotificationPrefs;
};

function asAuthErr(e: { message?: string; code?: string; name?: string }): AuthError {
  return e as AuthError;
}

export const defaultNotificationPrefs: AccountNotificationPrefs = {
  inApp: true,
  email: true,
  marketing: false,
};

export const defaultPrivacyPrefs: AccountPrivacyPrefs = {
  profileVisibleToPros: true,
  showPhoneToFavoritesOnly: false,
};

export async function fetchAccountSettingsBundle(supabase: SupabaseClient): Promise<AccountSettingsBundle | null> {
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user?.email) return null;

  const uid = user.id;
  const authEmail = user.email;
  const pendingNewEmail =
    typeof (user as { new_email?: string | null }).new_email === "string"
      ? (user as { new_email: string }).new_email
      : null;

  const { data: prof, error: pErr } = await supabase
    .from("profiles")
    .select("account_frozen, account_deletion_requested_at, privacy_profile_visible_to_pros, privacy_show_phone_to_favorites_only")
    .eq("id", uid)
    .maybeSingle();

  if (pErr) throw new Error(pErr.message);

  const row = prof as Record<string, unknown> | null;
  const profilesFlags: ProfilesAccountFlags = {
    accountFrozen: Boolean(row?.account_frozen),
    accountDeletionRequestedAt:
      typeof row?.account_deletion_requested_at === "string" ? row.account_deletion_requested_at : null,
    privacy: {
      profileVisibleToPros: row?.privacy_profile_visible_to_pros !== false,
      showPhoneToFavoritesOnly: Boolean(row?.privacy_show_phone_to_favorites_only),
    },
  };

  const { data: np, error: nErr } = await supabase.from("notification_prefs").select("email, in_app, marketing").eq("user_id", uid).maybeSingle();
  if (nErr) throw new Error(nErr.message);

  const nprow = np as Record<string, unknown> | null;
  const notificationPrefs: AccountNotificationPrefs = nprow
    ? {
        email: Boolean(nprow.email),
        inApp: Boolean(nprow.in_app),
        marketing: Boolean(nprow.marketing),
      }
    : { ...defaultNotificationPrefs };

  return {
    userId: uid,
    authEmail,
    pendingNewEmail,
    profilesFlags,
    notificationPrefs,
  };
}

export async function saveNotificationPrefsToSupabase(
  supabase: SupabaseClient,
  userId: string,
  prefs: AccountNotificationPrefs,
): Promise<string | null> {
  const { error } = await supabase.from("notification_prefs").upsert(
    {
      user_id: userId,
      email: prefs.email,
      in_app: prefs.inApp,
      marketing: prefs.marketing,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  return error ? error.message : null;
}

export async function savePrivacyPrefsToSupabase(
  supabase: SupabaseClient,
  userId: string,
  privacy: AccountPrivacyPrefs,
): Promise<string | null> {
  const { error } = await supabase
    .from("profiles")
    .update({
      privacy_profile_visible_to_pros: privacy.profileVisibleToPros,
      privacy_show_phone_to_favorites_only: privacy.showPhoneToFavoritesOnly,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);
  return error ? error.message : null;
}

export async function setAccountFrozenInSupabase(
  supabase: SupabaseClient,
  userId: string,
  frozen: boolean,
): Promise<string | null> {
  const { error } = await supabase
    .from("profiles")
    .update({
      account_frozen: frozen,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);
  return error ? error.message : null;
}

export async function setAccountDeletionRequestedInSupabase(
  supabase: SupabaseClient,
  userId: string,
): Promise<string | null> {
  const { error } = await supabase
    .from("profiles")
    .update({
      account_deletion_requested_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);
  return error ? error.message : null;
}

export function validateNewPassword(current: string, next: string): string | null {
  if (!current.trim()) return "Mevcut şifrenizi girin.";
  if (!next.trim()) return "Yeni şifrenizi girin.";
  if (next.length < 8) return "Yeni şifre en az 8 karakter olmalıdır.";
  if (next === current) return "Yeni şifre mevcut şifreden farklı olmalıdır.";
  return null;
}

/** Mevcut şifre ile oturum doğrulanır, ardından Supabase Auth şifresi güncellenir. */
export async function changeAccountPassword(
  supabase: SupabaseClient,
  email: string,
  currentPassword: string,
  newPassword: string,
): Promise<string | null> {
  const v = validateNewPassword(currentPassword, newPassword);
  if (v) return v;

  const { error: signErr } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password: currentPassword,
  });
  if (signErr) return authErrorToTr(asAuthErr(signErr));

  const { error: upErr } = await supabase.auth.updateUser({ password: newPassword });
  if (upErr) return authErrorToTr(asAuthErr(upErr));
  return null;
}

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateNewEmail(currentEmail: string, next: string): string | null {
  const n = next.trim().toLowerCase();
  if (!n) return "Yeni e-posta adresini girin.";
  if (!emailRe.test(n)) return "Geçerli bir e-posta adresi girin.";
  if (n === currentEmail.trim().toLowerCase()) return "Yeni adres mevcut adresinizden farklı olmalıdır.";
  return null;
}

/** Supabase Auth: yeni adrese doğrulama e-postası gönderir (proje ayarlarına bağlı). */
export async function requestAccountEmailChange(supabase: SupabaseClient, currentEmail: string, newEmail: string): Promise<string | null> {
  const v = validateNewEmail(currentEmail, newEmail);
  if (v) return v;
  const { error } = await supabase.auth.updateUser({ email: newEmail.trim().toLowerCase() });
  if (error) return authErrorToTr(asAuthErr(error));
  return null;
}

export type TotpEnrollStart = {
  factorId: string;
  qrCode: string;
  secret: string;
  uri: string;
};

export async function startTotpEnrollment(supabase: SupabaseClient): Promise<{ ok: true; data: TotpEnrollStart } | { ok: false; message: string }> {
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "AnimaBuddy",
    issuer: "AnimaBuddy",
  });
  if (error) return { ok: false, message: authErrorToTr(asAuthErr(error)) };
  const d = data as unknown as {
    id?: string;
    totp?: { qr_code?: string; secret?: string; uri?: string };
  };
  const factorId = d.id;
  const qr = d.totp?.qr_code;
  const secret = d.totp?.secret;
  const uri = d.totp?.uri;
  if (!factorId || !qr || !secret || !uri) {
    return { ok: false, message: "TOTP kaydı başlatılamadı (beklenmeyen yanıt)." };
  }
  return { ok: true, data: { factorId, qrCode: qr, secret, uri } };
}

export async function verifyTotpEnrollment(
  supabase: SupabaseClient,
  factorId: string,
  code: string,
): Promise<string | null> {
  const clean = code.replace(/\s/g, "");
  if (!clean) return "Doğrulama kodunu girin.";

  const ch = await supabase.auth.mfa.challenge({ factorId });
  if (ch.error) return authErrorToTr(asAuthErr(ch.error));
  const challengeId = (ch.data as { id?: string } | null)?.id;
  if (!challengeId) return "Doğrulama oturumu oluşturulamadı.";

  const ver = await supabase.auth.mfa.verify({
    factorId,
    challengeId,
    code: clean,
  });
  if (ver.error) return authErrorToTr(asAuthErr(ver.error));
  return null;
}

export async function unenrollTotpFactor(supabase: SupabaseClient, factorId: string): Promise<string | null> {
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) return authErrorToTr(asAuthErr(error));
  return null;
}

export type MfaFactorSummary = { id: string; friendlyName: string; status: string; factorType: string };

export async function listMfaFactors(supabase: SupabaseClient): Promise<{ factors: MfaFactorSummary[]; error: string | null }> {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) return { factors: [], error: authErrorToTr(asAuthErr(error)) };
  const raw = (data as { all?: unknown[] } | null)?.all ?? [];
  const factors: MfaFactorSummary[] = [];
  for (const row of raw) {
    const o = row as Record<string, unknown>;
    if (typeof o.id !== "string") continue;
    factors.push({
      id: o.id,
      friendlyName: typeof o.friendly_name === "string" ? o.friendly_name : "TOTP",
      status: typeof o.status === "string" ? o.status : "",
      factorType: typeof o.factor_type === "string" ? o.factor_type : "",
    });
  }
  return { factors, error: null };
}
