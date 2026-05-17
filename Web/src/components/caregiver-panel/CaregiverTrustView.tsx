"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ImageUploadField } from "@/components/form/ImageUploadField";
import { PdfUploadField } from "@/components/form/PdfUploadField";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useCaregiverBadges, useCaregiverPanelStore } from "@/stores/useCaregiverPanelStore";
import {
  CAREGIVER_BADGE_LABELS,
  type CaregiverVerificationAdminStatus,
  type CaregiverVerificationDocType,
  type CaregiverVerificationFlow,
  type CaregiverVerificationFlowState,
  type CaregiverVerificationSubmission,
} from "@/types/caregiver-panel";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  fetchCaregiverVerificationState,
  submitCaregiverVerificationFlow,
  type CaregiverVerificationProgress,
} from "@/lib/supabase/caregiver-verification";
import { CAREGIVER_VERIFICATION_DOC_LABELS } from "@/lib/supabase/caregiver-verification-storage";

const STATUS_LABELS: Record<CaregiverVerificationAdminStatus, string> = {
  none: "Belge yok",
  pending_review: "İncelemede",
  approved: "Onaylandı",
  rejected: "Reddedildi",
};

const STATUS_BADGE_CLASSES: Record<CaregiverVerificationAdminStatus, string> = {
  none: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
  pending_review: "bg-amber-100 text-amber-900 ring-1 ring-amber-300/70",
  approved: "bg-emerald-100 text-emerald-900 ring-1 ring-emerald-300/70",
  rejected: "bg-rose-100 text-rose-900 ring-1 ring-rose-300/70",
};

function formatDate(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

type FlowConfig = {
  flow: CaregiverVerificationFlow;
  title: string;
  description: string;
  badgeKey: "safe_caregiver" | "professional_caregiver";
  required: CaregiverVerificationDocType[];
};

const SAFE_CONFIG: FlowConfig = {
  flow: "safe",
  title: "Güvenli Bakıcı doğrulaması",
  description:
    "Kimlik fotoğrafı, adli sicil kaydı ve selfie üçü birlikte tek doğrulama olarak değerlendirilir. " +
    "Onaylandığında profilinizde 'Güvenli Bakıcı' rozeti açılır.",
  badgeKey: "safe_caregiver",
  required: ["identity", "background_check", "selfie"],
};

const PROFESSIONAL_CONFIG: FlowConfig = {
  flow: "professional",
  title: "Profesyonel Bakıcı (sertifika)",
  description:
    "Bakıcılık veya hayvan refahı alanındaki sertifika belgenizi PDF olarak yükleyin. " +
    "Onaylandığında 'Profesyonel Bakıcı' rozeti açılır. Sertifika doğrulaması güvenli bakıcı doğrulamasından bağımsızdır.",
  badgeKey: "professional_caregiver",
  required: ["certificate"],
};

export function CaregiverTrustView() {
  const verificationState = useCaregiverPanelStore((s) => s.verificationState);
  const setVerificationState = useCaregiverPanelStore((s) => s.setCaregiverVerificationState);
  const reviewCount = useCaregiverPanelStore((s) => s.reviews.length);
  const completedRequestCount = useCaregiverPanelStore(
    (s) => s.requests.filter((r) => r.status === "tamamlandi").length,
  );
  const badges = useCaregiverBadges();

  const [loadBusy, setLoadBusy] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoadErr(null);
    setLoadBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const next = await fetchCaregiverVerificationState(supabase);
      setVerificationState(next);
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "Doğrulama durumu yüklenemedi.");
    } finally {
      setLoadBusy(false);
    }
  }, [setVerificationState]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return (
    <div className="w-full min-w-0 max-w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 max-w-full">
          <h1 className="font-meta text-2xl font-bold text-slate-900">Güven ve doğrulama</h1>
          <p className="mt-1 max-w-full text-pretty font-sans text-sm text-slate-600 sm:max-w-2xl">
            İki ayrı doğrulama akışı: <strong>Güvenli Bakıcı</strong> (kimlik + sabıka + selfie) ve{" "}
            <strong>Profesyonel Bakıcı</strong> (sertifika). Her ikisi birbirinden bağımsız değerlendirilir;
            reddedilen belgeler için yeni dosyalar yükleyip tekrar inceleme isteyebilirsiniz.
          </p>
        </div>
        <Button type="button" variant="outline" size="md" disabled={loadBusy} onClick={() => void reload()}>
          {loadBusy ? "Yükleniyor…" : "Yenile"}
        </Button>
      </div>

      {loadErr ? (
        <Card className="border-rose-200/80 bg-rose-50/40 p-4 sm:p-5">
          <p className="font-sans text-sm text-rose-900">Doğrulama durumu yüklenemedi: {loadErr}</p>
          <Button type="button" variant="accent" size="md" className="mt-3" onClick={() => void reload()}>
            Tekrar dene
          </Button>
        </Card>
      ) : null}

      <Card className="w-full min-w-0 max-w-full border-primary/22 bg-gradient-to-br from-white via-primary/[0.06] to-muted p-5 sm:p-6">
        <p className="font-meta text-sm font-bold text-slate-900">Aktif rozetler</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {badges.length === 0 ? (
            <li className="font-sans text-sm text-slate-600">
              Henüz rozet yok; doğrulamaları tamamladıkça ve performans biriktikçe açılır.
            </li>
          ) : (
            badges.map((id) => (
              <li
                key={id}
                className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1 font-meta text-xs font-semibold text-primary"
                title={CAREGIVER_BADGE_LABELS[id].description}
              >
                {CAREGIVER_BADGE_LABELS[id].title}
              </li>
            ))
          )}
        </ul>
        <p className="mt-3 font-sans text-xs text-slate-500">
          Yüksek puan ve deneyim örnek göstergeleri: {reviewCount > 0 ? "≥4,7 ortalama" : "—"},{" "}
          {completedRequestCount} tamamlanan bakım.
        </p>
      </Card>

      <FlowSection
        config={SAFE_CONFIG}
        state={verificationState.safe}
        roleStatus={verificationState.role.safeStatus}
        roleRejectReason={verificationState.role.safeRejectReason}
        loadBusy={loadBusy}
        onSubmitted={reload}
      />

      <FlowSection
        config={PROFESSIONAL_CONFIG}
        state={verificationState.professional}
        roleStatus={verificationState.role.professionalStatus}
        roleRejectReason={verificationState.role.professionalRejectReason}
        loadBusy={loadBusy}
        onSubmitted={reload}
      />
    </div>
  );
}

function FlowSection({
  config,
  state,
  roleStatus,
  roleRejectReason,
  loadBusy,
  onSubmitted,
}: {
  config: FlowConfig;
  state: CaregiverVerificationFlowState;
  roleStatus: CaregiverVerificationAdminStatus;
  roleRejectReason: string | null;
  loadBusy: boolean;
  onSubmitted: () => Promise<void> | void;
}) {
  const active = state.active;
  const activeStatus = active?.status ?? null;
  const rejectReason =
    activeStatus === "rejected"
      ? active?.rejectReason || roleRejectReason
      : roleStatus === "rejected"
        ? roleRejectReason
        : null;

  const displayStatus: CaregiverVerificationAdminStatus = useMemo(() => {
    if (activeStatus === "pending_review") return "pending_review";
    if (activeStatus === "approved") return "approved";
    if (activeStatus === "rejected") return "rejected";
    return roleStatus;
  }, [activeStatus, roleStatus]);

  const showUploadForm =
    displayStatus === "none" || displayStatus === "rejected";

  return (
    <Card className="w-full min-w-0 max-w-full border-primary/22 bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-meta text-lg font-bold text-slate-900">{config.title}</h2>
          <p className="mt-1 max-w-full font-sans text-sm text-slate-600 sm:max-w-xl">{config.description}</p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center rounded-full px-3 py-1 font-meta text-xs font-semibold ${STATUS_BADGE_CLASSES[displayStatus]}`}
          aria-live="polite"
        >
          Durum: {STATUS_LABELS[displayStatus]}
        </span>
      </div>

      {active ? (
        <div className="mt-4 space-y-2 rounded-xl border border-slate-200/70 bg-slate-50/60 p-4">
          <p className="font-meta text-xs font-semibold text-slate-800">
            Aktif başvuru — {formatDate(active.submittedAt)}
          </p>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {config.required.map((docType) => {
              const found = active.documents.find((d) => d.docType === docType);
              return (
                <li
                  key={docType}
                  className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs ring-1 ring-slate-200"
                >
                  <span className="font-meta text-slate-800">
                    {CAREGIVER_VERIFICATION_DOC_LABELS[docType] || docType}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">
                    {found ? found.fileName : "—"}
                  </span>
                </li>
              );
            })}
          </ul>
          {active.reviewedAt ? (
            <p className="font-sans text-[11px] text-slate-500">
              Son inceleme: {formatDate(active.reviewedAt)}
            </p>
          ) : null}
        </div>
      ) : null}

      {rejectReason ? (
        <div className="mt-3 rounded-xl border border-rose-200/80 bg-rose-50/60 p-3 font-sans text-sm text-rose-900">
          <p className="font-meta font-semibold">Red nedeni</p>
          <p className="mt-1 whitespace-pre-line">{rejectReason}</p>
        </div>
      ) : null}

      {showUploadForm && !loadBusy ? (
        <UploadForm config={config} onSubmitted={onSubmitted} />
      ) : null}

      {state.history.length > 0 ? (
        <SubmissionHistory submissions={state.history} requiredDocTypes={config.required} />
      ) : null}
    </Card>
  );
}

function SubmissionHistory({
  submissions,
  requiredDocTypes,
}: {
  submissions: CaregiverVerificationSubmission[];
  requiredDocTypes: CaregiverVerificationDocType[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-5 border-t border-slate-200/80 pt-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="font-meta text-xs font-semibold text-primary hover:underline"
      >
        {open ? "Geçmişi gizle" : `Geçmiş gönderimler (${submissions.length})`}
      </button>
      {open ? (
        <ul className="mt-3 space-y-3">
          {submissions.map((s) => (
            <li
              key={s.id}
              className="rounded-lg border border-slate-200/80 bg-slate-50/40 px-3 py-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-meta text-slate-700">
                  {formatDate(s.submittedAt)}
                </span>
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 font-meta text-[10px] font-semibold ${STATUS_BADGE_CLASSES[s.status === "not_submitted" ? "none" : (s.status as CaregiverVerificationAdminStatus)]}`}
                >
                  {STATUS_LABELS[s.status === "not_submitted" ? "none" : (s.status as CaregiverVerificationAdminStatus)]}
                </span>
              </div>
              {s.rejectReason ? (
                <p className="mt-2 whitespace-pre-line text-rose-900">Red nedeni: {s.rejectReason}</p>
              ) : null}
              <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                {requiredDocTypes.map((dt) => {
                  const f = s.documents.find((d) => d.docType === dt);
                  return (
                    <li
                      key={dt}
                      className="flex items-center justify-between rounded bg-white px-2 py-1 ring-1 ring-slate-200"
                    >
                      <span>{CAREGIVER_VERIFICATION_DOC_LABELS[dt] || dt}</span>
                      <span className="font-mono text-[10px] text-slate-500">{f ? f.fileName : "—"}</span>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function UploadForm({
  config,
  onSubmitted,
}: {
  config: FlowConfig;
  onSubmitted: () => Promise<void> | void;
}) {
  const [files, setFiles] = useState<Partial<Record<CaregiverVerificationDocType, File>>>({});
  const [previewUrls, setPreviewUrls] = useState<Partial<Record<CaregiverVerificationDocType, string>>>({});
  const previewRevokeRef = useRef<string[]>([]);
  const [submitBusy, setSubmitBusy] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const [submitOk, setSubmitOk] = useState<string | null>(null);
  const [progress, setProgress] = useState<Partial<Record<CaregiverVerificationDocType, CaregiverVerificationProgress>>>({});

  useEffect(() => {
    return () => {
      for (const url of previewRevokeRef.current) {
        URL.revokeObjectURL(url);
      }
      previewRevokeRef.current = [];
    };
  }, []);

  function setFile(docType: CaregiverVerificationDocType, file: File | null, previewUrl?: string | null) {
    setFiles((prev) => {
      const next = { ...prev };
      if (file) next[docType] = file;
      else delete next[docType];
      return next;
    });
    setPreviewUrls((prev) => {
      const next = { ...prev };
      const old = next[docType];
      if (old) {
        URL.revokeObjectURL(old);
        previewRevokeRef.current = previewRevokeRef.current.filter((u) => u !== old);
      }
      if (previewUrl) {
        next[docType] = previewUrl;
        previewRevokeRef.current.push(previewUrl);
      } else {
        delete next[docType];
      }
      return next;
    });
    setSubmitErr(null);
    setSubmitOk(null);
    setProgress((p) => ({ ...p, [docType]: undefined }));
  }

  const allFilled = config.required.every((dt) => files[dt]);

  async function submit() {
    if (!allFilled) {
      setSubmitErr("Tüm belgeleri eklemeniz gerekiyor.");
      return;
    }
    setSubmitBusy(true);
    setSubmitErr(null);
    setSubmitOk(null);
    setProgress({});
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
        error: userErr,
      } = await supabase.auth.getUser();
      if (userErr) throw userErr;
      if (!user) throw new Error("Oturum bulunamadı.");

      const items = config.required.map((dt) => ({ docType: dt, file: files[dt] as File }));

      await submitCaregiverVerificationFlow(
        supabase,
        { userId: user.id, flow: config.flow, files: items },
        {
          onProgress: (p) => setProgress((prev) => ({ ...prev, [p.docType]: p })),
        },
      );

      setSubmitOk(
        config.flow === "safe"
          ? "Güvenli Bakıcı doğrulama belgeleriniz incelemeye gönderildi."
          : "Sertifika belgeniz incelemeye gönderildi.",
      );
      setFiles({});
      for (const url of Object.values(previewUrls)) {
        if (url) URL.revokeObjectURL(url);
      }
      setPreviewUrls({});
      previewRevokeRef.current = [];
      await onSubmitted();
    } catch (e) {
      setSubmitErr(e instanceof Error ? e.message : "Gönderim başarısız");
    } finally {
      setSubmitBusy(false);
    }
  }

  return (
    <div className="mt-5 space-y-4 rounded-xl border border-primary/15 bg-gradient-to-br from-white to-primary/[0.04] p-4 sm:p-5">
      <p className="font-meta text-sm font-bold text-slate-900">Belge yükle ve gönder</p>
      <p className="font-sans text-xs text-slate-500">
        Her dosya yüklemeden önce yerel olarak doğrulanır (boyut/format). Tüm dosyalar hazır olduğunda
        gönder düğmesi açılır; gönderim atomiktir, başarısız olursa yarım kalan dosyalar otomatik temizlenir.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        {config.required.map((docType) => {
          const file = files[docType] ?? null;
          const previewUrl = previewUrls[docType] ?? null;
          const prog = progress[docType];
          const isImage = docType === "identity" || docType === "selfie";
          const label = CAREGIVER_VERIFICATION_DOC_LABELS[docType] || docType;
          return (
            <div key={docType} className="space-y-2">
              {isImage ? (
                <ImageUploadField
                  required
                  label={label}
                  previewUrl={previewUrl}
                  onFileChange={(f, url) => setFile(docType, f, url)}
                  hint="JPG / PNG / WebP, en fazla 5 MB."
                />
              ) : (
                <PdfUploadField
                  required
                  label={label}
                  fileName={file?.name ?? null}
                  onFileChange={(f) => setFile(docType, f)}
                  hint="Yalnızca PDF, en fazla 10 MB."
                />
              )}
              {prog ? (
                <UploadProgressBar prog={prog} />
              ) : null}
            </div>
          );
        })}
      </div>

      {submitErr ? (
        <div className="rounded-lg border border-rose-200/80 bg-rose-50/60 px-3 py-2 font-sans text-sm text-rose-900">
          {submitErr}
        </div>
      ) : null}

      {submitOk ? (
        <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/60 px-3 py-2 font-sans text-sm text-emerald-900">
          {submitOk}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="accent"
          size="lg"
          disabled={submitBusy || !allFilled}
          onClick={() => void submit()}
        >
          {submitBusy ? "Gönderiliyor…" : "İncelemeye gönder"}
        </Button>
        {!allFilled && !submitBusy ? (
          <p className="max-w-md font-sans text-xs text-slate-600">
            Tüm zorunlu belgeleri yükleyin. {config.flow === "safe" ? "Sabıka kaydı ve selfie tek doğrulama olarak birlikte değerlendirilir." : ""}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function UploadProgressBar({ prog }: { prog: CaregiverVerificationProgress }) {
  const pct = Math.max(0, Math.min(100, prog.percent));
  const tone =
    prog.status === "failed"
      ? "bg-rose-500"
      : prog.status === "uploaded"
        ? "bg-emerald-500"
        : "bg-primary";
  return (
    <div className="space-y-1">
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div className={`h-full ${tone}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="font-sans text-[10px] text-slate-500">
        {prog.status === "uploading"
          ? `Yükleniyor… %${pct}`
          : prog.status === "uploaded"
            ? "Yüklendi"
            : prog.status === "failed"
              ? `Hata: ${prog.error || "yükleme başarısız"}`
              : "Sırada"}
      </p>
    </div>
  );
}
