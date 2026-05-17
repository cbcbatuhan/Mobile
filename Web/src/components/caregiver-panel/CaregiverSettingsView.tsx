"use client";

import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { TextField } from "@/components/form/TextField";
import { ToggleRow } from "@/components/form/ToggleRow";
import { useCaregiverPanelStore } from "@/stores/useCaregiverPanelStore";
import { cn } from "@/lib/cn";

const TABS = [
  { id: "security", label: "Şifre ve güvenlik" },
  { id: "notifications", label: "Bildirimler" },
  { id: "account", label: "Hesap yönetimi" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function CaregiverSettingsView() {
  const [tab, setTab] = useState<TabId>("security");
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);

  const notificationPrefs = useCaregiverPanelStore((s) => s.notificationPrefs);
  const profile = useCaregiverPanelStore((s) => s.profile);
  const accountFrozen = useCaregiverPanelStore((s) => s.accountFrozen);
  const pendingEmailChange = useCaregiverPanelStore((s) => s.pendingEmailChange);
  const setNotificationPrefs = useCaregiverPanelStore((s) => s.setNotificationPrefs);
  const setAccountFrozen = useCaregiverPanelStore((s) => s.setAccountFrozen);
  const requestEmailChangeMock = useCaregiverPanelStore((s) => s.requestEmailChangeMock);
  const clearPendingEmailChange = useCaregiverPanelStore((s) => s.clearPendingEmailChange);
  const requestAccountDeletionMock = useCaregiverPanelStore((s) => s.requestAccountDeletionMock);
  const requestPasswordChangeMock = useCaregiverPanelStore((s) => s.requestPasswordChangeMock);

  const [currentPw, setCurrentPw] = useState("");
  const [nextPw, setNextPw] = useState("");
  const [passwordFormMsg, setPasswordFormMsg] = useState<string | null>(null);

  const [newEmail, setNewEmail] = useState("");
  const [emailErr, setEmailErr] = useState<string | null>(null);
  const [emailMsg, setEmailMsg] = useState<string | null>(null);

  const [freezeModalOpen, setFreezeModalOpen] = useState(false);
  const [unfreezeModalOpen, setUnfreezeModalOpen] = useState(false);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteAck, setDeleteAck] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);
  const [accountDangerMsg, setAccountDangerMsg] = useState<string | null>(null);

  function submitEmailChange() {
    setEmailErr(null);
    setEmailMsg(null);
    const next = newEmail.trim();
    if (!next) {
      setEmailErr("Yeni e-posta adresini girin.");
      return;
    }
    if (!emailRe.test(next)) {
      setEmailErr("Geçerli bir e-posta adresi girin.");
      return;
    }
    if (next.toLowerCase() === profile.email.trim().toLowerCase()) {
      setEmailErr("Yeni adres mevcut adresinizden farklı olmalıdır.");
      return;
    }
    requestEmailChangeMock(next);
    setEmailMsg(
      "Doğrulama süreci (mock): Yeni adresinize onay bağlantısı gönderilecek. Üretimde bu adım e-posta doğrulaması ile tamamlanır.",
    );
    setNewEmail("");
  }

  function submitDelete() {
    setDeleteErr(null);
    if (!deletePassword.trim()) {
      setDeleteErr("Devam etmek için hesap şifrenizi girin.");
      return;
    }
    if (!deleteAck) {
      setDeleteErr("Kalıcı silmeyi onaylamanız gerekir.");
      return;
    }
    requestAccountDeletionMock({ password: deletePassword });
    setDeleteModalOpen(false);
    setDeletePassword("");
    setDeleteAck(false);
    setAccountDangerMsg(
      "Silme talebiniz kaydedildi (mock). Gerçek ortamda oturumunuz kapatılır ve verileriniz politikaya göre silinir.",
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-meta text-2xl font-bold text-slate-900">Hesap ayarları</h1>
        <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
          Profil içeriği Profil sekmesindedir. Burada şifre, bildirim kanalları (yalnızca uygulama içi ve e-posta) ve
          hesap yönetimi yer alır.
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
            <p className="mt-2 font-sans text-sm text-slate-600">Bu aşamada istek mock olarak konsola yazılır.</p>
            <div className="mt-4 space-y-4">
              <TextField
                label="Mevcut şifre"
                name="current"
                type="password"
                autoComplete="current-password"
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
              />
              <TextField
                label="Yeni şifre"
                name="next"
                type="password"
                autoComplete="new-password"
                value={nextPw}
                onChange={(e) => setNextPw(e.target.value)}
              />
              <Button
                type="button"
                variant="accent"
                size="lg"
                onClick={() => {
                  requestPasswordChangeMock({ current: currentPw, next: nextPw });
                  setPasswordFormMsg("İstek mock olarak kaydedildi.");
                  setCurrentPw("");
                  setNextPw("");
                }}
              >
                Şifre güncelleme isteği gönder
              </Button>
              {passwordFormMsg ? <p className="font-meta text-xs text-primary">{passwordFormMsg}</p> : null}
            </div>
          </Card>

          <Card className="border-accent/28 bg-gradient-to-br from-accent/[0.22] via-white to-primary/[0.18] p-5 sm:p-6">
            <p className="font-meta text-sm font-bold text-slate-900">Hesap güvenliği</p>
            <div className="mt-4 space-y-3">
              <ToggleRow
                title="İki aşamalı doğrulama"
                description="OTP ile ek doğrulama (entegrasyon sonrası kalıcı olarak kaydedilir)."
                checked={twoFactorEnabled}
                onChange={setTwoFactorEnabled}
              />
              <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-muted to-primary/[0.16] p-4 font-sans text-sm text-slate-600">
                Oturum yönetimi ve cihaz listesi üretim aşamasında burada listelenecek.
              </div>
            </div>
          </Card>
        </div>
      ) : null}

      {tab === "notifications" ? (
        <Card className="border-primary/24 bg-gradient-to-br from-white via-accent/[0.18] to-primary/[0.20] p-5 sm:p-6">
          <p className="font-meta text-sm font-bold text-slate-900">Bildirim tercihleri</p>
          <p className="mt-2 font-sans text-sm text-slate-600">
            Yalnızca uygulama içi ve e-posta kanalları kullanılır; SMS ile bildirim gönderilmez.
          </p>
          <div className="mt-4 space-y-3">
            <ToggleRow
              title="Uygulama içi bildirimler"
              description="Panel ve ileride mobil uygulamada görünen anlık bildirimler."
              checked={notificationPrefs.inApp}
              onChange={(v) => setNotificationPrefs({ inApp: v })}
            />
            <ToggleRow
              title="E-posta bildirimleri"
              description="Talep, mesaj ve doğrulama güncellemeleri gibi önemli uyarılar."
              checked={notificationPrefs.email}
              onChange={(v) => setNotificationPrefs({ email: v })}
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
                Profiliniz geçici olarak pasif görünür; yeni talep alımı kısıtlanabilir. İstediğiniz zaman yeniden
                etkinleştirebilirsiniz.
              </p>
              <Button type="button" variant="primary" size="md" className="mt-3" onClick={() => setUnfreezeModalOpen(true)}>
                Hesabı yeniden etkinleştir
              </Button>
            </div>
          ) : null}

          {accountDangerMsg ? (
            <p className="rounded-xl border border-accent/25 bg-accent/5 px-4 py-3 font-meta text-sm text-slate-800">
              {accountDangerMsg}
            </p>
          ) : null}

          <Card className="border-primary/24 bg-gradient-to-br from-muted via-white to-primary/[0.18] p-5 sm:p-6">
            <p className="font-meta text-sm font-bold text-slate-900">E-posta değiştir</p>
            <p className="mt-2 font-sans text-sm text-slate-600">
              Yeni adresinizi girin. Üretimde yeni e-postaya doğrulama bağlantısı gider; şimdilik talep mock olarak
              kaydedilir.
            </p>
            <div className="mt-4 space-y-4">
              <TextField
                label="Mevcut e-posta"
                name="currentEmail"
                type="email"
                value={profile.email}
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
                }}
                error={emailErr ?? undefined}
              />
              {pendingEmailChange ? (
                <div className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm text-slate-800">
                  <p>
                    <span className="font-meta font-semibold">Bekleyen doğrulama: </span>
                    {pendingEmailChange}
                  </p>
                  <Button type="button" variant="ghost" size="md" className="mt-2 px-0" onClick={() => clearPendingEmailChange()}>
                    Bekleyen isteği iptal et (mock)
                  </Button>
                </div>
              ) : null}
              {emailMsg ? <p className="font-meta text-xs text-primary">{emailMsg}</p> : null}
              <Button type="button" variant="accent" size="lg" onClick={submitEmailChange}>
                Doğrulama e-postası gönder (mock)
              </Button>
            </div>
          </Card>

          <Card className="border-primary/20 bg-gradient-to-br from-white to-muted p-5 sm:p-6">
            <p className="font-meta text-sm font-bold text-slate-900">Hesabı dondur</p>
            <p className="mt-2 font-sans text-sm text-slate-600">
              Hesabınız geçici olarak pasifleşir; talep ve görünürlük kuralları ürün politikasına göre kısıtlanır.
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
            <p className="font-meta text-sm font-bold text-accent">Hesabı sil</p>
            <p className="mt-2 font-sans text-sm text-slate-700">
              Bu işlem <span className="font-semibold text-accent">geri alınamaz</span>. Bakıcı profiliniz, doğrulama
              belgeleriniz ve mesaj geçmişiniz kalıcı olarak silinir (üretim politikasına göre).
            </p>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="mt-4 border-accent/70 text-accent hover:bg-accent/10"
              onClick={() => {
                setDeleteErr(null);
                setDeletePassword("");
                setDeleteAck(false);
                setDeleteModalOpen(true);
              }}
            >
              Hesabı kalıcı olarak sil…
            </Button>
          </Card>
        </div>
      ) : null}

      <Modal
        open={freezeModalOpen}
        onClose={() => setFreezeModalOpen(false)}
        title="Hesabı dondur"
        description="Hesabınız geçici olarak pasifleştirilir. İstediğiniz zaman Hesap yönetimi sekmesinden yeniden açabilirsiniz."
        size="sm"
        footer={
          <>
            <Button type="button" variant="outline" size="md" onClick={() => setFreezeModalOpen(false)}>
              Vazgeç
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => {
                setAccountFrozen(true);
                setFreezeModalOpen(false);
              }}
            >
              Evet, dondur
            </Button>
          </>
        }
      />

      <Modal
        open={unfreezeModalOpen}
        onClose={() => setUnfreezeModalOpen(false)}
        title="Hesabı etkinleştir"
        description="Hesabınız yeniden tam kullanıma açılır (mock)."
        size="sm"
        footer={
          <>
            <Button type="button" variant="outline" size="md" onClick={() => setUnfreezeModalOpen(false)}>
              Vazgeç
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => {
                setAccountFrozen(false);
                setUnfreezeModalOpen(false);
              }}
            >
              Etkinleştir
            </Button>
          </>
        }
      />

      <Modal
        open={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setDeleteErr(null);
        }}
        title="Hesabı kalıcı olarak sil"
        description="Bu adım geri alınamaz. Devam etmek için hesap şifrenizi girin ve onay kutusunu işaretleyin."
        size="md"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => {
                setDeleteModalOpen(false);
                setDeleteErr(null);
              }}
            >
              Vazgeç
            </Button>
            <Button type="button" variant="accent" size="md" onClick={submitDelete}>
              Hesabı sil
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-accent/30 bg-accent/5 px-4 py-3 font-sans text-sm text-slate-800">
            Bakıcı profiliniz, güven belgeleriniz ve panel verileriniz silinme kuyruğuna alınır. Oturumunuz kapatılır.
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
              Hesabımın ve ilişkili verilerimin <strong className="text-accent">kalıcı olarak silineceğini</strong>{" "}
              anlıyorum; bu işlemin geri döndürülemeyeceğini kabul ediyorum.
            </span>
          </label>
        </div>
      </Modal>
    </div>
  );
}
