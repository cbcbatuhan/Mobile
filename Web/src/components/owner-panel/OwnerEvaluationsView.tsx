"use client";

import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { QuickComplaintModal } from "@/components/panels/QuickComplaintModal";
import { TextAreaField } from "@/components/form/TextAreaField";
import { TextField } from "@/components/form/TextField";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  fetchOwnerEvaluationsDashboard,
  ownerSubmitVeterinarianReviewForAppointment,
  type OwnerPendingCareEvaluation,
  type OwnerPendingVetEvaluation,
  type OwnerSubmittedServiceReviewRow,
} from "@/lib/supabase/owner-service-evaluations";
import { ownerSubmitCaregiverReviewForCareRequest } from "@/lib/supabase/owner-care-reviews";
import { formatDateTr } from "@/lib/format-tr";
import { CAREGIVER_SERVICE_LABELS, type CaregiverServiceKind } from "@/types/caregiver-panel";
import { cn } from "@/lib/cn";

const STAR = [1, 2, 3, 4, 5] as const;

function serviceKindLabel(kind: string): string {
  if (!kind) return "—";
  const k = kind as CaregiverServiceKind;
  return CAREGIVER_SERVICE_LABELS[k] ?? kind;
}

function dateLabel(iso: string): string {
  if (!iso) return "—";
  return formatDateTr(iso.slice(0, 10));
}

export function OwnerEvaluationsView() {
  const [pendingCare, setPendingCare] = useState<OwnerPendingCareEvaluation[]>([]);
  const [pendingVet, setPendingVet] = useState<OwnerPendingVetEvaluation[]>([]);
  const [submitted, setSubmitted] = useState<OwnerSubmittedServiceReviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [ratingByKey, setRatingByKey] = useState<Record<string, number>>({});
  const [commentByKey, setCommentByKey] = useState<Record<string, string>>({});
  const [shortByKey, setShortByKey] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<Record<string, string | undefined>>({});
  const [successKey, setSuccessKey] = useState<string | null>(null);
  const [submitBusyKey, setSubmitBusyKey] = useState<string | null>(null);
  const [complaintReview, setComplaintReview] = useState<OwnerSubmittedServiceReviewRow | null>(null);

  const reload = useCallback(async () => {
    setLoadErr(null);
    setLoading(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const dash = await fetchOwnerEvaluationsDashboard(supabase);
      setPendingCare(dash.pendingCare);
      setPendingVet(dash.pendingVet);
      setSubmitted(dash.submitted);
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "Veriler yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const submitCare = useCallback(
    async (key: string, row: OwnerPendingCareEvaluation) => {
      const rating = ratingByKey[key] ?? 0;
      const comment = (commentByKey[key] ?? "").trim();
      const fb = (shortByKey[key] ?? "").trim();
      if (rating < 1 || rating > 5) {
        setFormError((m) => ({ ...m, [key]: "1–5 arası puan seçin." }));
        return;
      }
      if (!comment) {
        setFormError((m) => ({ ...m, [key]: "Yorum metni zorunludur." }));
        return;
      }
      setFormError((m) => ({ ...m, [key]: undefined }));
      setSubmitBusyKey(key);
      try {
        getSupabaseEnv();
        const supabase = createSupabaseBrowserClient();
        await ownerSubmitCaregiverReviewForCareRequest(supabase, {
          careRequestId: row.careRequestId,
          rating,
          comment,
          feedbackShort: fb || undefined,
        });
        setSuccessKey(key);
        setOpenKey(null);
        await reload();
      } catch (e) {
        setFormError((m) => ({
          ...m,
          [key]: e instanceof Error ? e.message : "Gönderilemedi.",
        }));
      } finally {
        setSubmitBusyKey(null);
      }
    },
    [ratingByKey, commentByKey, shortByKey, reload],
  );

  const submitVet = useCallback(
    async (key: string, row: OwnerPendingVetEvaluation) => {
      const rating = ratingByKey[key] ?? 0;
      const comment = (commentByKey[key] ?? "").trim();
      const fb = (shortByKey[key] ?? "").trim();
      if (rating < 1 || rating > 5) {
        setFormError((m) => ({ ...m, [key]: "1–5 arası puan seçin." }));
        return;
      }
      if (!comment) {
        setFormError((m) => ({ ...m, [key]: "Yorum metni zorunludur." }));
        return;
      }
      setFormError((m) => ({ ...m, [key]: undefined }));
      setSubmitBusyKey(key);
      try {
        getSupabaseEnv();
        const supabase = createSupabaseBrowserClient();
        await ownerSubmitVeterinarianReviewForAppointment(supabase, {
          appointmentId: row.appointmentId,
          rating,
          comment,
          feedbackShort: fb || undefined,
        });
        setSuccessKey(key);
        setOpenKey(null);
        await reload();
      } catch (e) {
        setFormError((m) => ({
          ...m,
          [key]: e instanceof Error ? e.message : "Gönderilemedi.",
        }));
      } finally {
        setSubmitBusyKey(null);
      }
    },
    [ratingByKey, commentByKey, shortByKey, reload],
  );

  return (
    <div className="space-y-10">
      <div>
        <h2 className="font-meta text-2xl font-bold text-slate-900">Değerlendirmeler</h2>
        <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
          Tamamlanmış bakıcı veya veteriner hizmetlerinizden sonra deneyiminizi yıldız ve yorumla paylaşın. Liste ve
          geçmiş yorumlar hesabınıza bağlı gerçek kayıtlardan gelir; talep veya randevu başına yalnızca bir
          değerlendirme gönderebilirsiniz.
        </p>
      </div>

      {loadErr ? (
        <div className="space-y-2">
          <p className="font-sans text-sm text-accent">{loadErr}</p>
          <Button type="button" variant="outline" size="md" onClick={() => void reload()}>
            Tekrar dene
          </Button>
        </div>
      ) : null}
      {loading ? <p className="font-sans text-sm text-slate-600">Yükleniyor…</p> : null}

      <section className="space-y-3">
        <h3 className="font-meta text-lg font-bold text-slate-900">Değerlendirmenizi bekleyen hizmetler</h3>
        {!loading && !loadErr && pendingCare.length === 0 && pendingVet.length === 0 ? (
          <p className="font-sans text-sm text-slate-500">
            Şu an değerlendirme bekleyen tamamlanmış bakım talebi veya uygun veteriner randevusu yok.
          </p>
        ) : null}

        <ul className="space-y-3">
          {!loading &&
            pendingCare.map((ev) => {
              const key = `care:${ev.careRequestId}`;
              const open = openKey === key;
              return (
                <li key={key}>
                  <Card className="border-primary/20 p-4 sm:p-5">
                    <p className="font-meta text-sm font-bold text-primary">Bakıcı: {ev.caregiverName}</p>
                    <p className="mt-1 font-sans text-sm text-slate-700">
                      Hizmet: {serviceKindLabel(ev.serviceKind)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Hayvan: {ev.petName || "—"} · Tamamlanma: {dateLabel(ev.completedAt)}
                    </p>
                    {!open ? (
                      <Button
                        className="mt-3"
                        type="button"
                        size="md"
                        variant="primary"
                        onClick={() => {
                          setOpenKey(key);
                          setSuccessKey(null);
                          setFormError((e) => ({ ...e, [key]: undefined }));
                        }}
                      >
                        Değerlendir
                      </Button>
                    ) : (
                      <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                        <p className="font-meta text-xs font-bold text-slate-500">Puan (1–5)</p>
                        <div className="flex flex-wrap gap-1">
                          {STAR.map((n) => {
                            const sel = (ratingByKey[key] ?? 0) >= n;
                            return (
                              <button
                                key={n}
                                type="button"
                                disabled={submitBusyKey === key}
                                onClick={() => setRatingByKey((r) => ({ ...r, [key]: n }))}
                                className={cn(
                                  "h-9 w-9 rounded-lg border text-slate-500 hover:bg-slate-50",
                                  sel
                                    ? "border-amber-400 bg-amber-100 text-amber-900"
                                    : "border-slate-200",
                                )}
                                aria-label={`${n} yıldız`}
                              >
                                ★
                              </button>
                            );
                          })}
                        </div>
                        <TextAreaField
                          name={`c-${key}`}
                          label="Yorum"
                          rows={3}
                          required
                          value={commentByKey[key] ?? ""}
                          onChange={(e) => setCommentByKey((c) => ({ ...c, [key]: e.target.value }))}
                          disabled={submitBusyKey === key}
                        />
                        <TextField
                          label="Kısa geri bildirim (isteğe bağlı)"
                          name={`s-${key}`}
                          maxLength={500}
                          value={shortByKey[key] ?? ""}
                          onChange={(e) => setShortByKey((c) => ({ ...c, [key]: e.target.value }))}
                          disabled={submitBusyKey === key}
                        />
                        {formError[key] ? (
                          <p className="font-meta text-sm text-rose-700" role="alert">
                            {formError[key]}
                          </p>
                        ) : null}
                        {successKey === key ? (
                          <p className="font-sans text-sm text-emerald-800">Gönderildi, teşekkürler.</p>
                        ) : null}
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="md"
                            variant="accent"
                            disabled={submitBusyKey === key}
                            onClick={() => void submitCare(key, ev)}
                          >
                            {submitBusyKey === key ? "Gönderiliyor…" : "Gönder"}
                          </Button>
                          <Button
                            type="button"
                            size="md"
                            variant="ghost"
                            disabled={submitBusyKey === key}
                            onClick={() => setOpenKey(null)}
                          >
                            Vazgeç
                          </Button>
                        </div>
                      </div>
                    )}
                  </Card>
                </li>
              );
            })}

          {!loading &&
            pendingVet.map((ev) => {
              const key = `vet:${ev.appointmentId}`;
              const open = openKey === key;
              return (
                <li key={key}>
                  <Card className="border-accent/20 p-4 sm:p-5">
                    <p className="font-meta text-sm font-bold text-accent">Veteriner: {ev.vetName}</p>
                    <p className="mt-1 font-sans text-sm text-slate-700">{ev.serviceContext}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Hayvan: {ev.petName || "—"} · Randevu: {dateLabel(ev.completedAt)}
                    </p>
                    {!open ? (
                      <Button
                        className="mt-3"
                        type="button"
                        size="md"
                        variant="primary"
                        onClick={() => {
                          setOpenKey(key);
                          setSuccessKey(null);
                          setFormError((e) => ({ ...e, [key]: undefined }));
                        }}
                      >
                        Değerlendir
                      </Button>
                    ) : (
                      <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                        <p className="font-meta text-xs font-bold text-slate-500">Puan (1–5)</p>
                        <div className="flex flex-wrap gap-1">
                          {STAR.map((n) => {
                            const sel = (ratingByKey[key] ?? 0) >= n;
                            return (
                              <button
                                key={n}
                                type="button"
                                disabled={submitBusyKey === key}
                                onClick={() => setRatingByKey((r) => ({ ...r, [key]: n }))}
                                className={cn(
                                  "h-9 w-9 rounded-lg border text-slate-500 hover:bg-slate-50",
                                  sel
                                    ? "border-amber-400 bg-amber-100 text-amber-900"
                                    : "border-slate-200",
                                )}
                                aria-label={`${n} yıldız`}
                              >
                                ★
                              </button>
                            );
                          })}
                        </div>
                        <TextAreaField
                          name={`v-${key}`}
                          label="Yorum"
                          rows={3}
                          required
                          value={commentByKey[key] ?? ""}
                          onChange={(e) => setCommentByKey((c) => ({ ...c, [key]: e.target.value }))}
                          disabled={submitBusyKey === key}
                        />
                        <TextField
                          label="Kısa geri bildirim (isteğe bağlı)"
                          name={`vs-${key}`}
                          maxLength={500}
                          value={shortByKey[key] ?? ""}
                          onChange={(e) => setShortByKey((c) => ({ ...c, [key]: e.target.value }))}
                          disabled={submitBusyKey === key}
                        />
                        {formError[key] ? (
                          <p className="font-meta text-sm text-rose-700" role="alert">
                            {formError[key]}
                          </p>
                        ) : null}
                        {successKey === key ? (
                          <p className="font-sans text-sm text-emerald-800">Gönderildi, teşekkürler.</p>
                        ) : null}
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="md"
                            variant="accent"
                            disabled={submitBusyKey === key}
                            onClick={() => void submitVet(key, ev)}
                          >
                            {submitBusyKey === key ? "Gönderiliyor…" : "Gönder"}
                          </Button>
                          <Button
                            type="button"
                            size="md"
                            variant="ghost"
                            disabled={submitBusyKey === key}
                            onClick={() => setOpenKey(null)}
                          >
                            Vazgeç
                          </Button>
                        </div>
                      </div>
                    )}
                  </Card>
                </li>
              );
            })}
        </ul>
      </section>

      {!loading && submitted.length > 0 ? (
        <section>
          <h3 className="font-meta text-lg font-bold text-slate-900">Gönderdiğiniz değerlendirmeler</h3>
          <ul className="mt-3 space-y-3">
            {submitted.map((s) => (
              <li key={s.reviewId}>
                <Card className="border-slate-200/90 p-4 sm:p-5">
                  <p className="font-meta font-bold text-slate-900">
                    {s.targetKind === "caregiver" ? "Bakıcı" : "Veteriner"}: {s.targetLabel}{" "}
                    <span className="text-amber-600">{"★".repeat(Math.min(5, Math.max(0, s.rating)))}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {s.petName ? `${s.petName} · ` : null}
                    {s.serviceContext ? `${s.serviceContext} · ` : null}
                    {dateLabel(s.submittedAt)}
                  </p>
                  {s.feedbackShort ? (
                    <p className="mt-2 font-sans text-xs text-slate-600">
                      <span className="font-semibold">Kısa geri bildirim:</span> {s.feedbackShort}
                    </p>
                  ) : null}
                  <p className="mt-2 font-sans text-sm text-slate-800">{s.comment}</p>
                  <Button
                    type="button"
                    className="mt-3"
                    size="md"
                    variant="outline"
                    onClick={() => setComplaintReview(s)}
                  >
                    Şikayet et
                  </Button>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <QuickComplaintModal
        open={complaintReview !== null}
        onClose={() => setComplaintReview(null)}
        role="hayvan_sahibi"
        category="yorum"
        targetKind="yorum"
        targetRef={complaintReview?.reviewId ?? ""}
        targetSummary={complaintReview?.comment ?? ""}
      />
    </div>
  );
}
