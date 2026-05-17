"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { TextAreaField } from "@/components/form/TextAreaField";
import { Card } from "@/components/ui/Card";
import { QuickComplaintModal } from "@/components/panels/QuickComplaintModal";
import { useCaregiverPanelStore } from "@/stores/useCaregiverPanelStore";
import { formatDateTr } from "@/lib/format-tr";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { fetchCaregiverDashboardBundle } from "@/lib/supabase/caregiver-dashboard-bundle";
import { CAREGIVER_SERVICE_LABELS, type CaregiverServiceKind } from "@/types/caregiver-panel";

function serviceKindLabel(kind: string): string {
  if (!kind) return "—";
  const k = kind as CaregiverServiceKind;
  return CAREGIVER_SERVICE_LABELS[k] ?? kind;
}

export function CaregiverReviewsView() {
  const reviews = useCaregiverPanelStore((s) => s.reviews);
  const ratingAvg = useCaregiverPanelStore((s) => s.dashboardRatingAvg);
  const reviewsPublished = useCaregiverPanelStore((s) => s.dashboardCounts.reviewsPublished);
  const syncFromCaregiverDashboardBundle = useCaregiverPanelStore((s) => s.syncFromCaregiverDashboardBundle);
  const setReviewReply = useCaregiverPanelStore((s) => s.setReviewReply);

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [reportId, setReportId] = useState<string | null>(null);
  const [loadBusy, setLoadBusy] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [replyErr, setReplyErr] = useState<Record<string, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);

  const reportRow = reportId ? reviews.find((x) => x.id === reportId) : null;

  const reload = useCallback(async () => {
    setLoadErr(null);
    setLoadBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const bundle = await fetchCaregiverDashboardBundle(supabase);
      syncFromCaregiverDashboardBundle(bundle);
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "Değerlendirmeler yüklenemedi.");
    } finally {
      setLoadBusy(false);
    }
  }, [syncFromCaregiverDashboardBundle]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const publishReply = useCallback(
    async (reviewId: string) => {
      const text = drafts[reviewId]?.trim() ?? "";
      if (!text) return;
      setReplyErr((m) => ({ ...m, [reviewId]: "" }));
      setReplyBusyId(reviewId);
      try {
        getSupabaseEnv();
        const supabase = createSupabaseBrowserClient();
        const { data: userRes } = await supabase.auth.getUser();
        const uid = userRes.user?.id;
        if (!uid) throw new Error("Oturum gerekli.");
        const { error } = await supabase.from("review_replies").insert({
          review_id: reviewId,
          author_user_id: uid,
          body: text,
        });
        if (error) throw new Error(error.message);
        setReviewReply(reviewId, text);
        setDrafts((d) => ({ ...d, [reviewId]: "" }));
      } catch (e) {
        setReplyErr((m) => ({
          ...m,
          [reviewId]: e instanceof Error ? e.message : "Yanıt kaydedilemedi.",
        }));
      } finally {
        setReplyBusyId(null);
      }
    },
    [drafts, setReviewReply],
  );

  const headerAvgText = (() => {
    if (reviewsPublished > 0 && ratingAvg > 0) return ratingAvg.toFixed(1);
    if (reviews.length > 0) {
      const local = reviews.reduce((a, r) => a + r.rating, 0) / reviews.length;
      return local.toFixed(1);
    }
    return null;
  })();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-meta text-2xl font-bold text-slate-900">Değerlendirmeler</h1>
        <p className="mt-1 font-sans text-sm text-slate-600">
          {headerAvgText !== null ? (
            <>
              Ortalama <span className="font-semibold text-slate-900">{headerAvgText} ★</span>
              {reviewsPublished > 0 ? (
                <> — yayınlanmış {reviewsPublished} değerlendirme.</>
              ) : (
                <> — listelenen yorumlara göre.</>
              )}{" "}
              Yorumlara profesyonelce yanıt verin.
            </>
          ) : (
            <>Henüz yayınlanmış değerlendirme yoksa ortalama gösterilmez; ilk yorumlarınız geldiğinde burada listelenir.</>
          )}
        </p>
      </div>

      {loadBusy ? <p className="font-sans text-sm text-slate-600">Yükleniyor…</p> : null}
      {loadErr ? (
        <div className="space-y-2">
          <p className="font-sans text-sm text-accent">{loadErr}</p>
          <Button type="button" variant="outline" size="md" onClick={() => void reload()}>
            Tekrar dene
          </Button>
        </div>
      ) : null}

      {!loadBusy && !loadErr && reviews.length === 0 ? (
        <Card className="border-dashed border-primary/25 p-8 text-center font-sans text-sm text-slate-600">
          Henüz size ait yayınlanmış bir değerlendirme yok. Tamamlanan hizmetlerden sonra hayvan sahipleri burada
          yorum bırakabilir.
        </Card>
      ) : null}

      <div className="space-y-5">
        {!loadBusy &&
          reviews.map((r) => (
            <Card key={r.id} className="border-primary/20 bg-gradient-to-br from-white to-muted p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-meta text-base font-bold text-slate-900">{r.authorName}</p>
                <p className="font-meta text-sm font-semibold text-amber-700">★ {r.rating}</p>
              </div>
              <p className="mt-1 font-sans text-xs text-slate-600">
                <span className="font-semibold text-slate-700">Hizmet:</span> {serviceKindLabel(r.serviceKind)}
              </p>
              <p className="mt-1 font-sans text-xs text-slate-500">{formatDateTr(r.date)}</p>
              <p className="mt-3 font-sans text-sm leading-relaxed text-slate-800">{r.comment}</p>
              {r.feedbackShort ? (
                <p className="mt-2 rounded-lg border border-slate-200 bg-white/80 px-3 py-2 font-sans text-xs text-slate-700">
                  <span className="font-semibold text-slate-800">Kısa geri bildirim:</span> {r.feedbackShort}
                </p>
              ) : null}
              <Button type="button" size="md" variant="outline" className="mt-3" onClick={() => setReportId(r.id)}>
                Şikayet et
              </Button>
              {r.caregiverReply ? (
                <div className="mt-4 rounded-xl border border-primary/15 bg-primary/[0.06] px-4 py-3">
                  <p className="font-meta text-xs font-semibold uppercase tracking-wide text-primary">Yanıtınız</p>
                  <p className="mt-1 font-sans text-sm text-slate-700">{r.caregiverReply}</p>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <TextAreaField
                    label="Yanıtınız (herkese açık)"
                    name={`reply-${r.id}`}
                    rows={3}
                    value={drafts[r.id] ?? ""}
                    onChange={(e) => setDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                    disabled={replyBusyId === r.id}
                  />
                  {replyErr[r.id] ? <p className="font-sans text-xs text-accent">{replyErr[r.id]}</p> : null}
                  <Button
                    type="button"
                    variant="accent"
                    size="md"
                    disabled={replyBusyId === r.id}
                    onClick={() => void publishReply(r.id)}
                  >
                    {replyBusyId === r.id ? "Kaydediliyor…" : "Yanıtı yayınla"}
                  </Button>
                </div>
              )}
            </Card>
          ))}
      </div>

      <QuickComplaintModal
        open={Boolean(reportId && reportRow)}
        onClose={() => setReportId(null)}
        role="bakici"
        category="yorum"
        targetKind="yorum"
        targetRef={reportRow?.id ?? ""}
        targetSummary={reportRow?.comment ?? ""}
      />
    </div>
  );
}
