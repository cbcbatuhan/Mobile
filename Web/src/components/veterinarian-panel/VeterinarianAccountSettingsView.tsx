"use client";

import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { TextField } from "@/components/form/TextField";
import { ToggleRow } from "@/components/form/ToggleRow";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  changeAccountPassword,
  fetchAccountSettingsBundle,
  listMfaFactors,
  requestAccountEmailChange,
  saveNotificationPrefsToSupabase,
  setAccountDeletionRequestedInSupabase,
  setAccountFrozenInSupabase,
  startTotpEnrollment,
  type AccountNotificationPrefs,
  type AccountSettingsBundle,
  type MfaFactorSummary,
  type TotpEnrollStart,
  unenrollTotpFactor,
  validateNewEmail,
  validateNewPassword,
  verifyTotpEnrollment,
} from "@/lib/supabase/account-settings";
import { cn } from "@/lib/cn";

const TABS = [
  { id: "security", label: "Şifre ve güvenlik" },
  { id: "notifications", label: "Bildirimler" },
  { id: "account", label: "Hesap yönetimi" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function VeterinarianAccountSettingsView() {
  const [tab, setTab] = useState<TabId>("security");
  const [bundle, setBundle] = useState<AccountSettingsBundle | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [loadBusy, setLoadBusy] = useState(true);

  const [notifPrefs, setNotifPrefs] = useState<AccountNotificationPrefs | null>(null);
  const [notifSaving, setNotifSaving] = useState(false);
  const [notifErr, setNotifErr] = useState<string | null>(null);

  const [currentPw, setCurrentPw] = useState("");
  const [nextPw, setNextPw] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwErr, setPwErr] = useState<string | null>(null);
  const [pwOk, setPwOk] = useState<string | null>(null);

  const [newEmail, setNewEmail] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailErr, setEmailErr] = useState<string | null>(null);
  const [emailOk, setEmailOk] = useState<string | null>(null);

  const [mfaFactors, setMfaFactors] = useState<MfaFactorSummary[]>([]);
  const [mfaErr, setMfaErr] = useState<string | null>(null);
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaEnroll, setMfaEnroll] = useState<TotpEnrollStart | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaVerifyBusy, setMfaVerifyBusy] = useState(false);

  const [freezeModalOpen, setFreezeModalOpen] = useState(false);
  const [unfreezeModalOpen, setUnfreezeModalOpen] = useState(false);
  const [freezeBusy, setFreezeBusy] = useState(false);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteAck, setDeleteAck] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [accountDangerMsg, setAccountDangerMsg] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoadErr(null);
    setLoadBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const b = await fetchAccountSettingsBundle(supabase);
      if (!b) {
        setLoadErr("Oturum veya profil bilgisi alınamadı.");
        setBundle(null);
        return;
      }
      setBundle(b);
      setNotifPrefs(b.notificationPrefs);
      const mf = await listMfaFactors(supabase);
      setMfaErr(mf.error);
      setMfaFactors(mf.factors);
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "Ayarlar yüklenemedi.");
    } finally {
      setLoadBusy(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const authEmail = bundle?.authEmail ?? "";

  const verifiedTotp = mfaFactors.find((f) => f.factorType === "totp" && f.status === "verified") ?? null;
  const unverifiedTotp = mfaFactors.find((f) => f.factorType === "totp" && f.status === "unverified") ?? null;

  async function persistNotif(next: AccountNotificationPrefs) {
    if (!bundle) return;
    setNotifErr(null);
    setNotifSaving(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const err = await saveNotificationPrefsToSupabase(supabase, bundle.userId, next);
      if (err) {
        setNotifErr(err);
        setNotifPrefs(bundle.notificationPrefs);
        return;
      }
      setBundle((prev) => (prev ? { ...prev, notificationPrefs: next } : prev));
    } finally {
      setNotifSaving(false);
    }
  }

  async function submitPassword() {
    setPwErr(null);
    setPwOk(null);
    if (!bundle) return;
    const v = validateNewPassword(currentPw, nextPw);
    if (v) {
      setPwErr(v);
      return;
    }
    setPwBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const err = await changeAccountPassword(supabase, bundle.authEmail, currentPw, nextPw);
      if (err) {
        setPwErr(err);
        return;
      }
      setPwOk("Şifreniz güncellendi.");
      setCurrentPw("");
      setNextPw("");
    } finally {
      setPwBusy(false);
    }
  }

  async function submitEmail() {
    setEmailErr(null);
    setEmailOk(null);
    if (!bundle) return;
    const v = validateNewEmail(bundle.authEmail, newEmail);
    if (v) {
      setEmailErr(v);
      return;
    }
    setEmailBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const err = await requestAccountEmailChange(supabase, bundle.authEmail, newEmail);
      if (err) {
        setEmailErr(err);
        return;
      }
      setEmailOk(
        "Yeni adresinize doğrulama bağlantısı gönderildi (Supabase Auth). Bağlantıyı onaylayana kadar oturum mevcut e-posta ile devam eder.",
      );
      setNewEmail("");
      await reload();
    } finally {
      setEmailBusy(false);
    }
  }

  const refreshMfa = useCallback(async () => {
    setMfaErr(null);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const mf = await listMfaFactors(supabase);
      setMfaErr(mf.error);
      setMfaFactors(mf.factors);
    } catch (e) {
      setMfaErr(e instanceof Error ? e.message : "MFA bilgisi alınamadı.");
    }
  }, []);

  const cancelMfaEnroll = useCallback(async () => {
    if (mfaVerifyBusy) return;
    const enroll = mfaEnroll;
    if (enroll) {
      try {
        getSupabaseEnv();
        const supabase = createSupabaseBrowserClient();
        await unenrollTotpFactor(supabase, enroll.factorId);
      } catch {
        /* yarım kalan kayıt yok say */
      }
      await refreshMfa();
    }
    setMfaEnroll(null);
    setMfaCode("");
  }, [mfaEnroll, mfaVerifyBusy, refreshMfa]);

  async function beginMfaEnroll() {
    setMfaErr(null);
    setMfaBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      if (unverifiedTotp) {
        await unenrollTotpFactor(supabase, unverifiedTotp.id);
        await refreshMfa();
      }
      const res = await startTotpEnrollment(supabase);
      if (!res.ok) {
        setMfaErr(res.message);
        return;
      }
      setMfaEnroll(res.data);
      setMfaCode("");
    } finally {
      setMfaBusy(false);
    }
  }

  async function confirmMfaEnroll() {
    if (!mfaEnroll) return;
    setMfaErr(null);
    setMfaVerifyBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const err = await verifyTotpEnrollment(supabase, mfaEnroll.factorId, mfaCode);
      if (err) {
        setMfaErr(err);
        return;
      }
      setMfaEnroll(null);
      setMfaCode("");
      await refreshMfa();
    } finally {
      setMfaVerifyBusy(false);
    }
  }

  async function disableMfa() {
    if (!verifiedTotp) return;
    setMfaErr(null);
    setMfaBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const err = await unenrollTotpFactor(supabase, verifiedTotp.id);
      if (err) {
        setMfaErr(err);
        return;
      }
      await refreshMfa();
    } finally {
      setMfaBusy(false);
    }
  }

  async function applyFreeze(frozen: boolean) {
    if (!bundle) return;
    setFreezeBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const err = await setAccountFrozenInSupabase(supabase, bundle.userId, frozen);
      if (err) {
        setAccountDangerMsg(err);
        return;
      }
      setBundle((prev) => (prev ? { ...prev, profilesFlags: { ...prev.profilesFlags, accountFrozen: frozen } } : prev));
      setFreezeModalOpen(false);
      setUnfreezeModalOpen(false);
    } finally {
      setFreezeBusy(false);
    }
  }

  async function submitDelete() {
    setDeleteErr(null);
    if (!bundle) return;
    if (!deletePassword.trim()) {
      setDeleteErr("Devam etmek için hesap şifrenizi girin.");
      return;
    }
    if (!deleteAck) {
      setDeleteErr("Kalıcı silmeyi onaylamanız gerekir.");
      return;
    }
    setDeleteBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const { error: signErr } = await supabase.auth.signInWithPassword({
        email: bundle.authEmail.trim().toLowerCase(),
        password: deletePassword,
      });
      if (signErr) {
        setDeleteErr(signErr.message.includes("Invalid") ? "Şifre doğrulanamadı." : signErr.message);
        return;
      }
      const err = await setAccountDeletionRequestedInSupabase(supabase, bundle.userId);
      if (err) {
        setDeleteErr(err);
        return;
      }
      setDeleteModalOpen(false);
      setDeletePassword("");
      setDeleteAck(false);
      setAccountDangerMsg(
        "Silme talebiniz kaydedildi. Hesabınız ve verileriniz platform politikasına göre arka planda işlenir; gerekirse destek ekibinden onay sürecini takip edebilirsiniz.",
      );
      await reload();
    } finally {
      setDeleteBusy(false);
    }
  }

  if (loadBusy) {
    return <p className="font-sans text-sm text-slate-600">Hesap ayarları yükleniyor…</p>;
  }
  if (loadErr || !bundle || !notifPrefs) {
    return (
      <div className="space-y-3">
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 font-sans text-sm text-rose-900">{loadErr ?? "Veri yok."}</p>
        <Button type="button" variant="outline" size="md" onClick={() => void reload()}>
          Yeniden dene
        </Button>
      </div>
    );
  }

  const accountFrozen = bundle.profilesFlags.accountFrozen;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-meta text-2xl font-bold text-slate-900">Hesap ayarları</h2>
        <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
          Giriş, güvenlik, bildirimler ve hesap yönetimi. Klinik bilgileriniz{" "}
          <span className="font-medium text-slate-800">Profil &amp; klinik</span> sayfasındaki «Klinik profili»
          sekmesindedir; burada yer almaz.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-primary/10 pb-3">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "rounded-full px-4 py-2 font-meta text-sm font-semibold transition",
              tab === t.id
                ? "bg-primary text-white shadow-md shadow-primary/20"
                : "bg-white text-slate-700 ring-1 ring-primary/15 hover:bg-muted/60",
            )}
          >
            {t.label}
            {t.id === "account" && accountFrozen ? (
              <span className="ml-1.5 inline-block size-2 rounded-full bg-amber-400" title="Hesap donduruldu" />
            ) : null}
          </button>
        ))}
      </div>

      {tab === "security" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="border-primary/26 bg-gradient-to-br from-primary/[0.22] via-white to-muted p-5 sm:p-6">
            <p className="font-meta text-sm font-bold text-slate-900">Şifre değiştir</p>
            <p className="mt-2 font-sans text-sm text-slate-600">
              Mevcut şifreniz doğrulanır; ardından Supabase Auth üzerinden yeni şifre kaydedilir.
            </p>
            <div className="mt-4 space-y-4">
              <TextField
                label="Mevcut şifre"
                name="current"
                type="password"
                autoComplete="current-password"
                value={currentPw}
                onChange={(e) => {
                  setCurrentPw(e.target.value);
                  setPwErr(null);
                  setPwOk(null);
                }}
              />
              <TextField
                label="Yeni şifre"
                name="next"
                type="password"
                autoComplete="new-password"
                value={nextPw}
                onChange={(e) => {
                  setNextPw(e.target.value);
                  setPwErr(null);
                  setPwOk(null);
                }}
              />
              {pwErr ? (
                <p className="rounded-lg border border-red-200 bg-red-50/80 px-3 py-2 font-sans text-sm text-red-900">{pwErr}</p>
              ) : null}
              {pwOk ? (
                <p className="rounded-lg border border-emerald-200 bg-emerald-50/80 px-3 py-2 font-sans text-sm text-emerald-900">{pwOk}</p>
              ) : null}
              <Button type="button" variant="accent" size="lg" disabled={pwBusy} onClick={() => void submitPassword()}>
                {pwBusy ? "Kaydediliyor…" : "Şifreyi güncelle"}
              </Button>
            </div>
          </Card>

          <Card className="border-accent/28 bg-gradient-to-br from-accent/[0.22] via-white to-primary/[0.18] p-5 sm:p-6">
            <p className="font-meta text-sm font-bold text-slate-900">İki aşamalı doğrulama (TOTP)</p>
            <p className="mt-2 font-sans text-sm text-slate-600">
              Authenticator uygulaması ile tek kullanımlık kod. Supabase Auth MFA; projenizde etkin olmalıdır.
            </p>
            {mfaErr ? (
              <p className="mt-3 rounded-lg border border-red-200 bg-red-50/80 px-3 py-2 font-sans text-sm text-red-900">{mfaErr}</p>
            ) : null}
            <div className="mt-4 space-y-3">
              {verifiedTotp ? (
                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-4 py-3 font-sans text-sm text-emerald-950">
                  <p className="font-meta font-semibold">TOTP etkin</p>
                  <p className="mt-1 text-emerald-900/90">{verifiedTotp.friendlyName}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    className="mt-3 border-rose-200 text-rose-900 hover:bg-rose-50"
                    disabled={mfaBusy}
                    onClick={() => void disableMfa()}
                  >
                    {mfaBusy ? "İşleniyor…" : "TOTP’yi kaldır"}
                  </Button>
                </div>
              ) : (
                <Button type="button" variant="primary" size="md" disabled={mfaBusy} onClick={() => void beginMfaEnroll()}>
                  {mfaBusy ? "Hazırlanıyor…" : "TOTP kurulumunu başlat"}
                </Button>
              )}
            </div>
            <div className="mt-4 rounded-2xl border border-primary/20 bg-gradient-to-br from-muted to-primary/[0.16] p-4 font-sans text-sm text-slate-600">
              Oturum ve cihaz listesi ileride burada gösterilebilir. Şimdilik şifre ve TOTP bu sekmede yönetilir.
            </div>
          </Card>
        </div>
      ) : null}

      {tab === "notifications" ? (
        <Card className="border-primary/24 bg-gradient-to-br from-white via-accent/[0.18] to-primary/[0.20] p-5 sm:p-6">
          <p className="font-meta text-sm font-bold text-slate-900">Bildirim tercihleri</p>
          <p className="mt-2 font-sans text-sm text-slate-600">
            Kanallar <code className="rounded bg-slate-100 px-1 text-xs">notification_prefs</code> tablosunda saklanır.
          </p>
          {notifErr ? (
            <p className="mt-3 rounded-lg border border-red-200 bg-red-50/80 px-3 py-2 font-sans text-sm text-red-900">{notifErr}</p>
          ) : null}
          {notifSaving ? <p className="mt-2 font-sans text-xs text-slate-500">Kaydediliyor…</p> : null}
          <div className="mt-4 space-y-3">
            <ToggleRow
              title="Uygulama içi bildirimler"
              description="Panel ve ileride mobil uygulamada görünen anlık bildirimler."
              checked={notifPrefs.inApp}
              onChange={(v) => {
                const next = { ...notifPrefs, inApp: v };
                setNotifPrefs(next);
                void persistNotif(next);
              }}
            />
            <ToggleRow
              title="E-posta bildirimleri"
              description="Randevu, mesaj ve aşı hatırlatmaları gibi önemli güncellemeler."
              checked={notifPrefs.email}
              onChange={(v) => {
                const next = { ...notifPrefs, email: v };
                setNotifPrefs(next);
                void persistNotif(next);
              }}
            />
            <ToggleRow
              title="E-posta ile ipuçları ve duyurular"
              description="AnimaBuddy’den haberler ve rehber içerikleri (isteğe bağlı)."
              checked={notifPrefs.marketing}
              onChange={(v) => {
                const next = { ...notifPrefs, marketing: v };
                setNotifPrefs(next);
                void persistNotif(next);
              }}
            />
          </div>
        </Card>
      ) : null}

      {tab === "account" ? (
        <div className="space-y-4">
          {accountFrozen ? (
            <div className="rounded-2xl border border-amber-300/80 bg-amber-50 px-4 py-3 font-sans text-sm text-amber-950">
              <p className="font-meta font-semibold">Hesabınız dondurulmuş durumda</p>
              <p className="mt-1 text-amber-900/90">
                Profiliniz geçici olarak pasif işaretlidir; yeniden etkinleştirebilirsiniz.
              </p>
              <Button
                type="button"
                variant="primary"
                size="md"
                className="mt-3"
                disabled={freezeBusy}
                onClick={() => setUnfreezeModalOpen(true)}
              >
                Hesabı yeniden etkinleştir
              </Button>
            </div>
          ) : null}

          {accountDangerMsg ? (
            <p className="rounded-xl border border-accent/25 bg-accent/5 px-4 py-3 font-meta text-sm text-slate-800">{accountDangerMsg}</p>
          ) : null}

          {bundle.profilesFlags.accountDeletionRequestedAt ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 font-sans text-sm text-amber-950">
              <p className="font-meta font-semibold">Kalıcı silme talebi kayıtlı</p>
              <p className="mt-1 text-xs">
                İstek zamanı: {new Date(bundle.profilesFlags.accountDeletionRequestedAt).toLocaleString("tr-TR")}
              </p>
            </div>
          ) : null}

          <Card className="border-primary/24 bg-gradient-to-br from-muted via-white to-primary/[0.18] p-5 sm:p-6">
            <p className="font-meta text-sm font-bold text-slate-900">E-posta değiştir</p>
            <p className="mt-2 font-sans text-sm text-slate-600">
              Supabase Auth yeni adrese doğrulama gönderir. Onay tamamlanana kadar oturum genelde mevcut e-posta ile
              devam eder.
            </p>
            <div className="mt-4 space-y-4">
              <TextField
                label="Mevcut e-posta"
                name="currentEmail"
                type="email"
                value={authEmail}
                readOnly
                tabIndex={-1}
                inputClassName="bg-slate-50 text-slate-700"
              />
              <TextField
                label="Yeni e-posta adresi"
                name="newEmail"
                type="email"
                autoComplete="email"
                value={newEmail}
                onChange={(e) => {
                  setNewEmail(e.target.value);
                  setEmailErr(null);
                  setEmailOk(null);
                }}
                error={emailErr ?? undefined}
              />
              {bundle.pendingNewEmail ? (
                <p className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm text-slate-800">
                  Bekleyen adres: <span className="font-mono text-xs">{bundle.pendingNewEmail}</span>
                </p>
              ) : null}
              {emailOk ? <p className="font-meta text-xs text-primary">{emailOk}</p> : null}
              <Button type="button" variant="accent" size="lg" disabled={emailBusy} onClick={() => void submitEmail()}>
                {emailBusy ? "Gönderiliyor…" : "Yeni e-postayı doğrulamaya gönder"}
              </Button>
            </div>
          </Card>

          <Card className="border-primary/20 bg-gradient-to-br from-white to-muted p-5 sm:p-6">
            <p className="font-meta text-sm font-bold text-slate-900">Hesabı dondur</p>
            <p className="mt-2 font-sans text-sm text-slate-600">
              <code className="rounded bg-slate-100 px-1 text-xs">profiles.account_frozen</code> alanı true yapılır.
              İleride panele erişim bu bayrağa göre kısıtlanabilir.
            </p>
            {!accountFrozen ? (
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="mt-4 border-amber-500/60 text-amber-900 hover:bg-amber-50"
                onClick={() => setFreezeModalOpen(true)}
              >
                Hesabı dondur
              </Button>
            ) : (
              <p className="mt-4 font-meta text-sm font-semibold text-amber-800">Hesap şu an dondurulmuş.</p>
            )}
          </Card>

          <Card className="border-accent/35 bg-gradient-to-br from-accent/[0.12] via-white to-muted p-5 sm:p-6">
            <p className="font-meta text-sm font-bold text-accent">Hesabı sil (talep)</p>
            <p className="mt-2 font-sans text-sm text-slate-700">
              Bu adım <span className="font-semibold text-accent">kalıcı silme talebini</span> veritabanına işler (
              <code className="rounded bg-slate-100 px-1 text-xs">account_deletion_requested_at</code>
              ). Tam veri silme ve oturum kapatma platform politikası / yönetici süreci ile tamamlanır.
            </p>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="mt-4 border-accent/70 text-accent hover:bg-accent/10"
              disabled={Boolean(bundle.profilesFlags.accountDeletionRequestedAt)}
              onClick={() => {
                setDeleteErr(null);
                setDeletePassword("");
                setDeleteAck(false);
                setDeleteModalOpen(true);
              }}
            >
              {bundle.profilesFlags.accountDeletionRequestedAt ? "Talep zaten kayıtlı" : "Kalıcı silme talebi oluştur…"}
            </Button>
          </Card>
        </div>
      ) : null}

      <Modal
        open={Boolean(mfaEnroll)}
        onClose={() => {
          if (mfaVerifyBusy) return;
          void cancelMfaEnroll();
        }}
        title="TOTP kurulumu"
        size="md"
        className="max-w-lg"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" size="md" disabled={mfaVerifyBusy} onClick={() => void cancelMfaEnroll()}>
              İptal
            </Button>
            <Button type="button" variant="primary" size="md" disabled={mfaVerifyBusy} onClick={() => void confirmMfaEnroll()}>
              {mfaVerifyBusy ? "Doğrulanıyor…" : "Doğrula ve etkinleştir"}
            </Button>
          </div>
        }
      >
        {mfaEnroll ? (
          <div className="space-y-4 font-sans text-sm text-slate-800">
            <p>Authenticator uygulamanızla QR kodu tarayın veya gizli anahtarı elle girin.</p>
            <div className="flex justify-center rounded-xl border border-slate-200 bg-white p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mfaEnroll.qrCode} alt="TOTP QR" className="max-h-48 w-auto" />
            </div>
            <p className="break-all font-mono text-xs text-slate-600">Gizli anahtar: {mfaEnroll.secret}</p>
            <TextField
              label="6 haneli kod"
              name="mfaCode"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value)}
            />
            {mfaErr ? <p className="text-sm text-rose-800">{mfaErr}</p> : null}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={freezeModalOpen}
        onClose={() => !freezeBusy && setFreezeModalOpen(false)}
        title="Hesabı dondur"
        description="Hesabınız geçici olarak pasifleştirilir. İstediğiniz zaman Hesap yönetimi sekmesinden yeniden açabilirsiniz."
        size="sm"
        footer={
          <>
            <Button type="button" variant="outline" size="md" disabled={freezeBusy} onClick={() => setFreezeModalOpen(false)}>
              Vazgeç
            </Button>
            <Button type="button" variant="primary" size="md" disabled={freezeBusy} onClick={() => void applyFreeze(true)}>
              {freezeBusy ? "Kaydediliyor…" : "Evet, dondur"}
            </Button>
          </>
        }
      />

      <Modal
        open={unfreezeModalOpen}
        onClose={() => !freezeBusy && setUnfreezeModalOpen(false)}
        title="Hesabı etkinleştir"
        description="Hesap dondurma bayrağı kaldırılır."
        size="sm"
        footer={
          <>
            <Button type="button" variant="outline" size="md" disabled={freezeBusy} onClick={() => setUnfreezeModalOpen(false)}>
              Vazgeç
            </Button>
            <Button type="button" variant="primary" size="md" disabled={freezeBusy} onClick={() => void applyFreeze(false)}>
              {freezeBusy ? "Kaydediliyor…" : "Etkinleştir"}
            </Button>
          </>
        }
      />

      <Modal
        open={deleteModalOpen}
        onClose={() => {
          if (deleteBusy) return;
          setDeleteModalOpen(false);
          setDeleteErr(null);
        }}
        title="Kalıcı silme talebi"
        description="Şifreniz doğrulanır ve silme talebi veritabanına yazılır."
        size="md"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={deleteBusy}
              onClick={() => {
                setDeleteModalOpen(false);
                setDeleteErr(null);
              }}
            >
              Vazgeç
            </Button>
            <Button type="button" variant="accent" size="md" disabled={deleteBusy} onClick={() => void submitDelete()}>
              {deleteBusy ? "İşleniyor…" : "Talebi gönder"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-accent/30 bg-accent/5 px-4 py-3 font-sans text-sm text-slate-800">
            Bu işlem hesabınızı anında silmez; talep zaman damgası kaydedilir. Klinik ve hasta verileri yürürlükteki
            mevzuata göre arşivlenebilir veya silinebilir.
          </div>
          <TextField
            label="Hesap şifreniz"
            name="deletePassword"
            type="password"
            autoComplete="current-password"
            value={deletePassword}
            onChange={(e) => {
              setDeletePassword(e.target.value);
              setDeleteErr(null);
            }}
            error={deleteErr ?? undefined}
          />
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-muted/40 px-4 py-3">
            <input
              type="checkbox"
              className="mt-1 size-4 shrink-0 rounded border-primary/30 text-primary focus:ring-primary/30"
              checked={deleteAck}
              onChange={(e) => {
                setDeleteAck(e.target.checked);
                setDeleteErr(null);
              }}
            />
            <span className="font-sans text-sm text-slate-700">
              Kalıcı silme talebi oluşturulacağını ve bu işlemin geri alınamayacağını anlıyorum.
            </span>
          </label>
        </div>
      </Modal>
    </div>
  );
}
