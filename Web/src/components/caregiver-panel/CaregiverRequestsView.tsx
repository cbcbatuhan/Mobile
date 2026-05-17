"use client";

import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  fetchCarePipelineForCaregiver,
  pipelineStatusLabelTr,
  type CarePipelineRow,
} from "@/lib/supabase/care-pipeline";
import { respondCareServiceProposalRpc } from "@/lib/supabase/messaging";
import { CAREGIVER_SERVICE_LABELS, type CaregiverServiceKind } from "@/types/caregiver-panel";
import { formatDateTimeTr } from "@/lib/format-tr";
import { cn } from "@/lib/cn";

function serviceKindLabel(kind: string | null): string {
  if (!kind) return "—";
  const k = kind as CaregiverServiceKind;
  return CAREGIVER_SERVICE_LABELS[k] ?? kind;
}

function statusBadgeClass(pipelineStatus: string): string {
  if (pipelineStatus === "pending_proposal" || pipelineStatus === "pending") {
    return "bg-amber-100 text-amber-900";
  }
  if (pipelineStatus === "rejected_proposal") {
    return "bg-rose-100 text-rose-900";
  }
  if (pipelineStatus === "withdrawn_proposal" || pipelineStatus === "cancelled") {
    return "bg-slate-100 text-slate-600";
  }
  if (pipelineStatus === "active") {
    return "bg-primary/15 text-primary";
  }
  if (pipelineStatus === "completed") {
    return "bg-emerald-50 text-emerald-800";
  }
  if (pipelineStatus === "not_completed") {
    return "bg-orange-100 text-orange-950";
  }
  return "bg-slate-100 text-slate-700";
}

export function CaregiverRequestsView() {
  const [rows, setRows] = useState<CarePipelineRow[]>([]);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoadErr(null);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const list = await fetchCarePipelineForCaregiver(supabase);
      setRows(list);
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "Talepler yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function respond(proposalId: string, accept: boolean) {
    setBusyId(proposalId);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      await respondCareServiceProposalRpc(supabase, proposalId, accept);
      await reload();
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "İşlem başarısız.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-meta text-2xl font-bold text-slate-900">Bakım talepleri</h1>
        <p className="mt-1 font-sans text-sm text-slate-600">
          Gelen taleplerin durumunu takip edin; mesajlardan gönderilen talepler de burada listelenir.
        </p>
      </div>

      {loadErr ? <p className="text-sm text-accent">{loadErr}</p> : null}
      {loading ? <p className="font-sans text-sm text-slate-600">Yükleniyor…</p> : null}

      <div className="grid gap-4 md:grid-cols-2">
        {!loading && rows.length === 0 ? (
          <Card className="border-dashed border-primary/25 p-6 font-sans text-sm text-slate-600 md:col-span-2">
            Henüz kayıtlı bakım talebi yok. Hayvan sahipleri mesajlar üzerinden talep gönderdiğinde burada görünür.
          </Card>
        ) : null}
        {rows.map((r) => {
          const canRespond = r.rowKind === "proposal" && r.proposalStatus === "pending" && r.proposalId;
          const startLabel =
            r.proposedStartAt && r.rowKind === "proposal" ? formatDateTimeTr(r.proposedStartAt) : "—";
          const durationLabel =
            r.durationHours != null && r.rowKind === "proposal" ? `${r.durationHours} saat` : "—";
          return (
            <Card key={r.id} className="border-primary/20 bg-gradient-to-br from-white to-muted p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-meta text-lg font-bold text-slate-900">{r.petName}</p>
                <span
                  className={cn(
                    "rounded-full px-3 py-1 font-meta text-xs font-semibold",
                    statusBadgeClass(r.pipelineStatus),
                  )}
                >
                  {pipelineStatusLabelTr(r.pipelineStatus)}
                </span>
              </div>
              <p className="mt-1 font-sans text-sm text-slate-600">
                {r.ownerName}
                {r.district ? ` · ${r.district}` : ""}
              </p>
              <p className="mt-2 font-meta text-xs font-semibold uppercase tracking-wide text-primary">
                {serviceKindLabel(r.serviceKind)}
              </p>
              <p className="mt-1 font-sans text-sm text-slate-700">
                <span className="font-semibold">Başlangıç:</span> {startLabel} ·{" "}
                <span className="font-semibold">Süre:</span> {durationLabel}
              </p>
              {r.priceTrySnapshot?.trim() ? (
                <p className="mt-1 font-sans text-xs text-slate-500">Ücret özeti: {r.priceTrySnapshot.trim()}</p>
              ) : null}
              <p className="mt-2 font-sans text-sm leading-relaxed text-slate-700">
                {r.detail.trim() || r.title || "—"}
              </p>
              <p className="mt-3 font-meta text-xs text-slate-500">
                Oluşturulma: {r.createdAt ? formatDateTimeTr(r.createdAt) : "—"}
              </p>
              {canRespond && r.proposalId ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="accent"
                    size="md"
                    disabled={busyId === r.proposalId}
                    onClick={() => void respond(r.proposalId!, true)}
                  >
                    Onayla
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    disabled={busyId === r.proposalId}
                    onClick={() => void respond(r.proposalId!, false)}
                  >
                    Reddet
                  </Button>
                </div>
              ) : null}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
