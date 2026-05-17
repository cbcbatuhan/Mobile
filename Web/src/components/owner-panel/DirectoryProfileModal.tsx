"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { formatDateTr } from "@/lib/format-tr";
import { cn } from "@/lib/cn";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { fetchCaregiverDirectoryDetail } from "@/lib/supabase/caregiver-directory-detail";
import type { CaregiverDirectoryDetail } from "@/types/owner-reviews-and-directory";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { getEffectivePlanType } from "@/lib/plan-gating";
import type { OwnerUpsellFeature } from "@/lib/plan-gating";

type DirectoryProfileModalProps = {
  open: boolean;
  onClose: () => void;
  target: { kind: "caregiver"; id: string } | null;
  onRequestPremium?: (feature: OwnerUpsellFeature) => void;
};

export function DirectoryProfileModal({ open, onClose, target, onRequestPremium }: DirectoryProfileModalProps) {
  const router = useRouter();
  const planType = useUserSessionStore((s) => s.planType);
  const isPremium = getEffectivePlanType({ planType }) === "premium";

  const [detail, setDetail] = useState<CaregiverDirectoryDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msgBusy, setMsgBusy] = useState(false);
  const [msgErr, setMsgErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !target) {
      setDetail(null);
      setErr(null);
      setLoading(false);
      setMsgErr(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      setErr(null);
      setDetail(null);
      try {
        getSupabaseEnv();
        const supabase = createSupabaseBrowserClient();
        const d = await fetchCaregiverDirectoryDetail(supabase, target.id);
        if (!cancelled) {
          if (!d) setErr("Profil bulunamadı veya bu kullanıcı onaylı bakıcı değil.");
          else setDetail(d);
        }
      } catch (e) {
        if (!cancelled) setErr(e instanceof Error ? e.message : "Profil yüklenemedi.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, target?.id]);

  const goMessagesWithCaregiver = useCallback(() => {
    if (!target) return;
    if (!isPremium) {
      onRequestPremium?.("messages");
      return;
    }
    setMsgErr(null);
    setMsgBusy(true);
    try {
      onClose();
      router.push(`/panel/hayvan-sahibi/mesajlar?startCaregiver=${encodeURIComponent(target.id)}`);
    } finally {
      setMsgBusy(false);
    }
  }, [isPremium, onClose, onRequestPremium, router, target]);

  if (!open || !target) return null;

  const caregiverCertificates = detail?.certificates ?? [];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4" role="dialog" aria-modal>
      <button type="button" className="absolute inset-0 bg-slate-900/50" aria-label="Kapat" onClick={onClose} />
      <div
        className={cn(
          "relative max-h-[90vh] w-full min-w-0 max-w-2xl overflow-y-auto overflow-x-hidden rounded-2xl border border-primary/20 bg-white p-5 shadow-2xl sm:p-7",
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-meta text-xs font-semibold uppercase text-primary">Bakıcı profili</p>
            {loading ? (
              <p className="mt-3 font-sans text-sm text-slate-600">Profil yükleniyor…</p>
            ) : err ? (
              <p className="mt-3 font-sans text-sm text-accent">{err}</p>
            ) : detail ? (
              <>
                <h2 className="mt-1 font-meta text-2xl font-bold text-slate-900">{detail.name}</h2>
                <p className="mt-1 text-sm text-slate-600">
                  {detail.city} · {detail.district} · ★ {detail.rating.toFixed(1)} · {detail.reviewCount} değerlendirme
                </p>
              </>
            ) : (
              <p className="mt-3 font-sans text-sm text-slate-600">Profil bulunamadı.</p>
            )}
          </div>
          <Button type="button" variant="ghost" size="md" onClick={onClose} aria-label="Kapat">
            ×
          </Button>
        </div>

        {msgErr ? (
          <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-sans text-sm text-rose-900">
            {msgErr}
          </p>
        ) : null}

        {!loading && !err && detail ? (
          <>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="accent"
                size="md"
                disabled={msgBusy}
                aria-busy={msgBusy || undefined}
                onClick={() => goMessagesWithCaregiver()}
              >
                {msgBusy ? "Yönlendiriliyor…" : "Mesajlaş"}
              </Button>
              {!isPremium ? (
                <p className="w-full font-sans text-xs text-slate-500">
                  Mesajlaşma Premium üyelikle açılır; düğmeye basınca yükseltme seçenekleri gösterilir.
                </p>
              ) : null}
            </div>
            <p className="mt-3 font-sans text-sm font-semibold text-slate-800">{detail.headline}</p>
            <p className="mt-2 font-sans text-sm leading-relaxed text-slate-700">{detail.bio}</p>
            <p className="mt-3 font-sans text-sm text-slate-600">
              <span className="font-meta font-semibold text-slate-800">Müsaitlik: </span>
              {detail.availabilityLabel}
            </p>
            <p className="mt-1 font-sans text-sm text-slate-600">
              <span className="font-meta font-semibold text-slate-800">Hizmet bölgesi: </span>
              {detail.serviceAreas.length ? detail.serviceAreas.join(" · ") : "—"}
            </p>
            <p className="mt-1 font-sans text-sm text-slate-600">
              <span className="font-meta font-semibold text-slate-800">Çalışma / pencereler: </span>
              {detail.workSchedule}
            </p>
            {detail.badges.length > 0 ? (
              <div className="mt-4">
                <p className="font-meta text-xs font-bold uppercase text-slate-500">Güven / rozet</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {detail.badges.map((b) => (
                    <li
                      key={b.id}
                      title={b.description}
                      className="rounded-full border border-emerald-200/90 bg-emerald-50/80 px-2.5 py-1 font-meta text-[11px] font-semibold text-emerald-900"
                    >
                      {b.label}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="mt-4 border-t border-slate-100 pt-4">
              <p className="font-meta text-xs font-bold uppercase text-slate-500">Sertifikalar</p>
              {caregiverCertificates.length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {caregiverCertificates.map((c, i) => (
                    <li
                      key={`${c.title}-${i}`}
                      className="rounded-lg border border-primary/12 bg-primary/[0.04] px-3 py-2.5"
                    >
                      <p className="break-words font-sans text-sm font-semibold text-slate-900">{c.title}</p>
                      {c.description ? (
                        <p className="mt-1 break-words font-sans text-sm text-slate-600">{c.description}</p>
                      ) : null}
                      {c.documentFileName ? (
                        <p className="mt-1.5 break-all font-mono text-[11px] text-slate-500">
                          Yüklenen belge: {c.documentFileName}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 font-sans text-sm text-slate-500">Sertifika bilgisi bulunmuyor.</p>
              )}
            </div>
            {detail.reviews.length > 0 ? (
              <div className="mt-4 border-t border-slate-100 pt-4">
                <p className="font-meta text-xs font-bold text-slate-500">Yorumlar</p>
                <ul className="mt-2 space-y-2">
                  {detail.reviews.map((r) => (
                    <li key={r.date + r.text} className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-slate-800">
                      <span className="text-amber-600">{"★".repeat(r.stars)}</span>{" "}
                      <span className="text-xs text-slate-500">
                        — {r.author} · {formatDateTr(r.date)}
                      </span>
                      <p className="mt-0.5">{r.text}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        ) : null}

        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Kapat
          </Button>
        </div>
      </div>
    </div>
  );
}
