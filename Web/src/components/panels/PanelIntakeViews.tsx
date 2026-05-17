"use client";

import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/form/TextField";
import { TextAreaField } from "@/components/form/TextAreaField";
import { SelectField } from "@/components/form/SelectField";
import { usePlatformIntakeStore } from "@/stores/usePlatformIntakeStore";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { getEffectivePlanType } from "@/lib/plan-gating";
import type { UserRole } from "@/types/onboarding";
import { ROLE_LABELS } from "@/types/onboarding";
import type {
  ComplaintCategory,
  ComplaintTargetKind,
  SupportContactPreference,
  SupportTicketPriority,
} from "@/types/platform-intake";

const PRIORITY_OPTS: { value: SupportTicketPriority; label: string }[] = [
  { value: "dusuk", label: "Düşük" },
  { value: "normal", label: "Normal" },
  { value: "yuksek", label: "Yüksek" },
  { value: "acil", label: "Acil" },
];

const CONTACT_OPTS: { value: SupportContactPreference; label: string }[] = [
  { value: "email", label: "E-posta" },
  { value: "telefon", label: "Telefon" },
  { value: "uygulama_ici", label: "Uygulama içi bildirim" },
];

const COMPLAINT_CAT: { value: ComplaintCategory; label: string }[] = [
  { value: "uygunsuz_profil", label: "Uygunsuz profil" },
  { value: "yorum", label: "Yorum" },
  { value: "mesaj", label: "Mesaj" },
  { value: "hizmet_deneyimi", label: "Hizmet deneyimi" },
  { value: "diger", label: "Diğer" },
];

const TARGET_KIND: { value: ComplaintTargetKind; label: string }[] = [
  { value: "kullanici", label: "Kullanıcı / profil" },
  { value: "yorum", label: "Yorum" },
  { value: "mesaj", label: "Mesaj / konuşma" },
  { value: "hizmet", label: "Hizmet kaydı" },
  { value: "diger", label: "Diğer" },
];

function reporterLabel(role: UserRole): string {
  const email = useUserSessionStore.getState().email ?? "";
  const roleTitle = ROLE_LABELS[role].title;
  return email ? `${roleTitle} · ${email}` : roleTitle;
}

const MAX_ATTACHMENT_BYTES = 180_000;

async function fileToSmallDataUrl(file: File): Promise<{ ok: true; dataUrl: string; name: string } | { ok: false; message: string }> {
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return { ok: false, message: `Ek dosya en fazla ${Math.round(MAX_ATTACHMENT_BYTES / 1024)} KB olmalıdır (mock sınırı).` };
  }
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => {
      const dataUrl = typeof r.result === "string" ? r.result : "";
      if (!dataUrl) resolve({ ok: false, message: "Dosya okunamadı." });
      else resolve({ ok: true, dataUrl, name: file.name });
    };
    r.onerror = () => resolve({ ok: false, message: "Dosya okunamadı." });
    r.readAsDataURL(file);
  });
}

export function PanelDestekView({ role }: { role: UserRole }) {
  const add = usePlatformIntakeStore((s) => s.addSupportTicket);
  const planType = useUserSessionStore((s) => s.planType);
  const isPremium = getEffectivePlanType({ planType }) === "premium";
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<SupportTicketPriority>("normal");
  const [contact, setContact] = useState<SupportContactPreference>("email");
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!subject.trim() || !description.trim()) {
      setErr("Konu ve açıklama zorunludur.");
      return;
    }
    const subscriberPlan = getEffectivePlanType(useUserSessionStore.getState());
    add({
      reporterRole: role,
      reporterLabel: reporterLabel(role),
      subject: subject.trim(),
      description: description.trim(),
      priority,
      contactPreference: contact,
      subscriberPlan,
    });
    setSubject("");
    setDescription("");
    setPriority("normal");
    setContact("email");
    setDone(true);
    window.setTimeout(() => setDone(false), 4000);
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-meta text-2xl font-bold text-slate-900">Destek talebi</h1>
        <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
          Yaşadığınız sorunu bize iletin. Talepler yönetim konsolunda listelenir (aynı tarayıcıda mock olarak saklanır).
        </p>
        {isPremium ? (
          <p className="mt-2 inline-flex rounded-full border border-amber-200/80 bg-amber-50 px-3 py-1 font-meta text-xs font-semibold text-amber-900">
            Premium: öncelikli destek kuyruğu
          </p>
        ) : (
          <p className="mt-2 font-sans text-xs text-slate-500">
            Free pakette standart sıra. Premium ile öncelikli destek ve reklamsız deneyim.
          </p>
        )}
      </div>
      <Card className="max-w-2xl border-primary/20 p-5 sm:p-6">
        <form className="space-y-4" onSubmit={submit}>
          <TextField name="subj" label="Konu" value={subject} onChange={(e) => setSubject(e.target.value)} required />
          <TextAreaField
            name="desc"
            label="Açıklama"
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
          <SelectField
            name="pri"
            label="Öncelik"
            value={priority}
            onChange={(e) => setPriority(e.target.value as SupportTicketPriority)}
            options={PRIORITY_OPTS}
          />
          <SelectField
            name="ct"
            label="İletişim tercihi"
            value={contact}
            onChange={(e) => setContact(e.target.value as SupportContactPreference)}
            options={CONTACT_OPTS}
          />
          {err ? (
            <p className="font-meta text-sm text-rose-700" role="alert">
              {err}
            </p>
          ) : null}
          {done ? <p className="font-sans text-sm text-emerald-800">Talebiniz kaydedildi.</p> : null}
          <Button type="submit" variant="primary" size="md">
            Gönder
          </Button>
        </form>
      </Card>
    </div>
  );
}

export function PanelSikayetView({ role }: { role: UserRole }) {
  const add = usePlatformIntakeStore((s) => s.addComplaint);
  const [category, setCategory] = useState<ComplaintCategory>("diger");
  const [description, setDescription] = useState("");
  const [targetKind, setTargetKind] = useState<ComplaintTargetKind>("diger");
  const [targetRef, setTargetRef] = useState("");
  const [relatedUserLabel, setRelatedUserLabel] = useState("");
  const [attachmentErr, setAttachmentErr] = useState<string | null>(null);
  const [attachment, setAttachment] = useState<{ dataUrl: string; name: string } | null>(null);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function onAttachmentChange(e: React.ChangeEvent<HTMLInputElement>) {
    setAttachmentErr(null);
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const res = await fileToSmallDataUrl(f);
    if (!res.ok) {
      setAttachmentErr(res.message);
      return;
    }
    setAttachment({ dataUrl: res.dataUrl, name: res.name });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!description.trim()) {
      setErr("Açıklama zorunludur.");
      return;
    }
    add({
      reporterRole: role,
      reporterLabel: reporterLabel(role),
      category,
      description: description.trim(),
      targetKind,
      targetRef: targetRef.trim() || "—",
      relatedUserLabel: relatedUserLabel.trim() || undefined,
      attachmentDataUrl: attachment?.dataUrl ?? null,
      attachmentFileName: attachment?.name ?? null,
    });
    setDescription("");
    setTargetRef("");
    setRelatedUserLabel("");
    setAttachment(null);
    setDone(true);
    window.setTimeout(() => setDone(false), 4000);
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-meta text-2xl font-bold text-slate-900">Şikayet</h1>
        <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
          Uygunsuz profil, yorum, mesaj veya hizmet deneyimi için şikayet oluşturun. Yorum ve mesaj şikayetleri moderasyon
          kuyruğunda da listelenir.
        </p>
      </div>
      <Card className="max-w-2xl border-primary/20 p-5 sm:p-6">
        <form className="space-y-4" onSubmit={submit}>
          <SelectField
            name="cat"
            label="Kategori"
            value={category}
            onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
            options={COMPLAINT_CAT}
          />
          <TextAreaField
            name="cdesc"
            label="Açıklama"
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
          <SelectField
            name="tk"
            label="İlgili bağlantı türü"
            value={targetKind}
            onChange={(e) => setTargetKind(e.target.value as ComplaintTargetKind)}
            options={TARGET_KIND}
          />
          <TextField
            name="tref"
            label="İlgili kullanıcı / yorum / mesaj / hizmet referansı"
            hint="Örn. yorum kimliği, konuşma özeti veya AnimaBuddy ID."
            value={targetRef}
            onChange={(e) => setTargetRef(e.target.value)}
          />
          <TextField
            name="ru"
            label="İlgili kullanıcı adı (isteğe bağlı)"
            value={relatedUserLabel}
            onChange={(e) => setRelatedUserLabel(e.target.value)}
          />
          <div>
            <label className="block font-meta text-sm font-semibold text-slate-800">Ek belge (isteğe bağlı)</label>
            <p className="mt-1 font-sans text-xs text-slate-500">Küçük dosyalar (ör. görüntü, PDF) — en fazla ~180 KB.</p>
            <input
              type="file"
              className="mt-2 block w-full text-sm text-slate-600"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={onAttachmentChange}
            />
            {attachmentErr ? <p className="mt-1 font-meta text-xs text-rose-700">{attachmentErr}</p> : null}
            {attachment ? (
              <p className="mt-1 font-sans text-xs text-slate-600">
                Seçildi: {attachment.name}{" "}
                <button
                  type="button"
                  className="font-semibold text-primary underline"
                  onClick={() => setAttachment(null)}
                >
                  Kaldır
                </button>
              </p>
            ) : null}
          </div>
          {err ? (
            <p className="font-meta text-sm text-rose-700" role="alert">
              {err}
            </p>
          ) : null}
          {done ? <p className="font-sans text-sm text-emerald-800">Şikayet kaydedildi.</p> : null}
          <Button type="submit" variant="primary" size="md">
            Şikayeti gönder
          </Button>
        </form>
      </Card>
    </div>
  );
}
