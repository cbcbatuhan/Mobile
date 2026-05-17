"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { OwnerPremiumLockScreen } from "@/components/owner-panel/OwnerPremiumLockScreen";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { getEffectivePlanType } from "@/lib/plan-gating";
import { formatDateTimeTr } from "@/lib/format-tr";
import { cn } from "@/lib/cn";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  fetchCarePipelineForOwner,
  pipelineStatusLabelTr,
  ownerSetCareRequestOutcomeRpc,
  canOwnerDeclareCareOutcome,
  type CarePipelineRow,
} from "@/lib/supabase/care-pipeline";
import {
  listOwnerCareReviewsPending,
  type OwnerPendingCareReview,
} from "@/lib/supabase/owner-care-reviews";
import { OwnerCareReviewModal } from "@/components/owner-panel/OwnerCareReviewModal";
import { CAREGIVER_SERVICE_LABELS, type CaregiverServiceKind } from "@/types/caregiver-panel";

const ROW_TONE = [
  "border-primary/24 bg-gradient-to-br from-primary/[0.20] via-white to-accent/[0.20] shadow-lg shadow-primary/22",
  "border-accent/26 bg-gradient-to-br from-accent/[0.22] via-white to-primary/[0.16] shadow-lg shadow-accent/18",
] as const;

function serviceKindLabel(kind: string | null): string {
  if (!kind) return "—";
  const k = kind as CaregiverServiceKind;
  return CAREGIVER_SERVICE_LABELS[k] ?? kind;
}

function statusBadgeClass(pipelineStatus: string): string {
  if (pipelineStatus === "pending_proposal" || pipelineStatus === "pending") {
    return "bg-accent/15 text-accent";
  }
  if (pipelineStatus === "rejected_proposal") {
    return "bg-rose-100 text-rose-900";
  }
  if (pipelineStatus === "withdrawn_proposal" || pipelineStatus === "cancelled") {
    return "bg-slate-100 text-slate-600";
  }
  if (pipelineStatus === "active") {
    return "bg-primary/10 text-primary";
  }
  if (pipelineStatus === "completed") {
    return "bg-emerald-50 text-emerald-800";
  }
  if (pipelineStatus === "not_completed") {
    return "bg-orange-100 text-orange-950";
  }
  return "bg-muted text-slate-700";
}

export function CareRequestsPageView() {
  const planType = useUserSessionStore((s) => s.planType);
  const isPremium = useMemo(() => getEffectivePlanType({ planType }) === "premium", [planType]);

  const [rows, setRows] = useState<CarePipelineRow[]>([]);
  const [pendingReviews, setPendingReviews] = useState<OwnerPendingCareReview[]>([]);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [reviewModal, setReviewModal] = useState<{
    careRequestId: string;
    caregiverName: string;
    serviceLabel: string;
  } | null>(null);

  const pendingByCareRequestId = useMemo(() => {
    const m = new Map<string, OwnerPendingCareReview>();
    for (const p of pendingReviews) m.set(p.careRequestId, p);
    return m;
  }, [pendingReviews]);

  const reload = useCallback(async () => {
    setLoadErr(null);
    setLoading(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const [list, pending] = await Promise.all([
        fetchCarePipelineForOwner(supabase),
        listOwnerCareReviewsPending(supabase),
      ]);
      setRows(list);
      setPendingReviews(pending);
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "Talepler yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, []);

  const submitOutcome = useCallback(async (careRequestId: string, completed: boolean) => {
    setActionBusyId(careRequestId);
    setLoadErr(null);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      await ownerSetCareRequestOutcomeRpc(supabase, careRequestId, completed);
      const [list, pending] = await Promise.all([
        fetchCarePipelineForOwner(supabase),
        listOwnerCareReviewsPending(supabase),
      ]);
      setRows(list);
      setPendingReviews(pending);
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "İşlem yapılamadı.");
    } finally {
      setActionBusyId(null);
    }
  }, []);

  useEffect(() => {
    if (!isPremium) return;
    void reload();
  }, [isPremium, reload]);

  if (!isPremium) {
    return (
      <OwnerPremiumLockScreen
        feature="owner_care_requests"
        heading="Bakım talepleri"
        intro="Free pakette bakım talepleri sekmesi kapalıdır. Aşağıda yerleşim önizlemesi; liste ve aksiyonlar Premium ile açılır."
        previews={[
          { title: "Örnek talep", subtitle: "Bakıcıya giden talep başlığı ve detayı burada görünür…" },
          { title: "Örnek durum", subtitle: "Beklemede, devam ve tamamlandı durumları burada yönetilir…" },
        ]}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-meta text-2xl font-bold text-slate-900">Bakım talepleri</h2>
        <p className="mt-1 font-sans text-sm text-slate-600">
          Bakıcı onayından sonra talebin durumunu güncelleyebilir; hizmet sonrası &quot;Tamamlandı&quot; veya
          &quot;Tamamlanmadı&quot; seçebilirsiniz. Tamamlandı olarak işaretlediğiniz hizmetler için bakıcıya bir kez
          yıldız ve yorumla değerlendirme gönderebilirsiniz.
        </p>
      </div>

      {loadErr ? <p className="text-sm text-accent">{loadErr}</p> : null}
      {loading ? <p className="font-sans text-sm text-slate-600">Yükleniyor…</p> : null}

      <div className="space-y-3">
        {!loading && rows.length === 0 ? (
          <Card className="border-dashed border-primary/25 p-6 font-sans text-sm text-slate-600">
            Henüz bakım talebiniz yok. Bakıcı ile mesajlaşırken &quot;Hizmet talep et&quot; ile talep oluşturabilirsiniz.
          </Card>
        ) : null}
        {rows.map((c, i) => {
          const cg = c.caregiverName?.trim() || "Bakıcı";
          const startLabel =
            c.proposedStartAt && c.rowKind === "proposal" ? formatDateTimeTr(c.proposedStartAt) : null;
          const durationLabel =
            c.durationHours != null && c.rowKind === "proposal" ? `${c.durationHours} saat` : null;
          return (
            <Card key={c.id} className={cn("p-5 sm:p-6", ROW_TONE[i % ROW_TONE.length])}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="font-meta text-lg font-bold text-slate-900">{serviceKindLabel(c.serviceKind)}</p>
                  <p className="mt-1 font-sans text-sm text-slate-600">
                    Bakıcı: <span className="font-semibold text-slate-800">{cg}</span>
                  </p>
                  <p className="mt-1 font-sans text-sm text-slate-600">
                    Dost: <span className="font-semibold text-slate-800">{c.petName}</span>
                  </p>
                  {startLabel ? (
                    <p className="mt-2 font-sans text-sm text-slate-700">
                      <span className="font-semibold">Başlangıç:</span> {startLabel}
                      {durationLabel ? (
                        <>
                          {" "}
                          · <span className="font-semibold">Süre:</span> {durationLabel}
                        </>
                      ) : null}
                    </p>
                  ) : null}
                  <p className="mt-2 font-sans text-sm leading-relaxed text-slate-700">{c.detail.trim() || "—"}</p>
                  <p className="mt-3 font-meta text-xs text-slate-500">
                    Oluşturulma: {c.createdAt ? formatDateTimeTr(c.createdAt) : "—"}
                  </p>
                  {canOwnerDeclareCareOutcome(c) && c.careRequestId ? (
                    <div className="mt-4 border-t border-primary/10 pt-4">
                      <p className="font-sans text-xs text-slate-600">
                        Hizmet tamamlandıysa veya uyuşmazlık / gerçekleşmedi olarak kaydetmek için seçin.
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="accent"
                          size="md"
                          disabled={actionBusyId === c.careRequestId}
                          onClick={() => void submitOutcome(c.careRequestId!, true)}
                        >
                          Tamamlandı
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="md"
                          disabled={actionBusyId === c.careRequestId}
                          onClick={() => void submitOutcome(c.careRequestId!, false)}
                        >
                          Tamamlanmadı
                        </Button>
                      </div>
                      {actionBusyId === c.careRequestId ? (
                        <p className="mt-2 font-sans text-xs text-slate-500">Kaydediliyor…</p>
                      ) : null}
                    </div>
                  ) : null}
                  {c.pipelineStatus === "completed" &&
                  c.careRequestId &&
                  pendingByCareRequestId.has(c.careRequestId) ? (
                    <div className="mt-4 border-t border-emerald-200/60 pt-4">
                      <p className="font-sans text-xs text-slate-600">
                        Bu tamamlanan hizmet için bakıcıya yıldız, yorum ve isteğe bağlı kısa geri bildirim
                        bırakabilirsiniz (talep başına yalnızca bir kez).
                      </p>
                      <Button
                        type="button"
                        variant="accent"
                        size="md"
                        className="mt-2"
                        onClick={() =>
                          setReviewModal({
                            careRequestId: c.careRequestId!,
                            caregiverName: cg,
                            serviceLabel: serviceKindLabel(c.serviceKind),
                          })
                        }
                      >
                        Bakıcıyı değerlendir
                      </Button>
                    </div>
                  ) : null}
                </div>
                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <span
                    className={cn(
                      "rounded-full px-3 py-1 font-meta text-xs font-semibold",
                      statusBadgeClass(c.pipelineStatus),
                    )}
                  >
                    {pipelineStatusLabelTr(c.pipelineStatus)}
                  </span>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <OwnerCareReviewModal
        open={reviewModal !== null}
        onClose={() => setReviewModal(null)}
        careRequestId={reviewModal?.careRequestId ?? ""}
        caregiverName={reviewModal?.caregiverName ?? ""}
        serviceLabel={reviewModal?.serviceLabel ?? ""}
        onSubmitted={() => void reload()}
      />
    </div>
  );
}
