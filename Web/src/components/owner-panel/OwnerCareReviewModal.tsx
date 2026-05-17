"use client";

import { useCallback, useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { TextAreaField } from "@/components/form/TextAreaField";
import { TextField } from "@/components/form/TextField";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { ownerSubmitCaregiverReviewForCareRequest } from "@/lib/supabase/owner-care-reviews";
import { cn } from "@/lib/cn";

export type OwnerCareReviewModalProps = {
  open: boolean;
  onClose: () => void;
  careRequestId: string;
  caregiverName: string;
  serviceLabel: string;
  onSubmitted: () => void;
};

export function OwnerCareReviewModal({
  open,
  onClose,
  careRequestId,
  caregiverName,
  serviceLabel,
  onSubmitted,
}: OwnerCareReviewModalProps) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [feedbackShort, setFeedbackShort] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  useEffect(() => {
    if (!open) return;
    setRating(5);
    setComment("");
    setFeedbackShort("");
    setBusy(false);
    setErr(null);
    setOk(false);
  }, [open, careRequestId]);

  const submit = useCallback(async () => {
    setErr(null);
    setOk(false);
    const c = comment.trim();
    if (c.length === 0) {
      setErr("Yorum metni zorunludur.");
      return;
    }
    setBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      await ownerSubmitCaregiverReviewForCareRequest(supabase, {
        careRequestId,
        rating,
        comment: c,
        feedbackShort: feedbackShort.trim() || undefined,
      });
      setOk(true);
      onSubmitted();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Kayıt başarısız.");
    } finally {
      setBusy(false);
    }
  }, [careRequestId, rating, comment, feedbackShort, onSubmitted]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Hizmeti değerlendirin"
      description={`${caregiverName} — ${serviceLabel}`}
      size="lg"
      footer={
        <div className="flex w-full flex-wrap items-center justify-end gap-2">
          <Button type="button" variant="outline" size="md" disabled={busy} onClick={onClose}>
            Kapat
          </Button>
          <Button type="button" variant="accent" size="md" disabled={busy} onClick={() => void submit()}>
            {busy ? "Gönderiliyor…" : "Değerlendirmeyi gönder"}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div>
          <p className="font-meta text-sm font-semibold text-slate-800">Yıldız puanı</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                disabled={busy}
                onClick={() => setRating(n)}
                className={cn(
                  "rounded-lg border px-3 py-2 font-meta text-sm font-semibold transition",
                  rating === n
                    ? "border-primary bg-primary/12 text-primary"
                    : "border-slate-200 bg-white text-slate-700 hover:border-primary/40",
                )}
              >
                {n} ★
              </button>
            ))}
          </div>
        </div>
        <TextAreaField
          label="Yorumunuz"
          name="care-review-comment"
          rows={4}
          required
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          disabled={busy}
        />
        <TextField
          label="Kısa geri bildirim (isteğe bağlı)"
          name="care-review-short"
          maxLength={500}
          value={feedbackShort}
          onChange={(e) => setFeedbackShort(e.target.value)}
          disabled={busy}
          hint="Örn. zamanlama, iletişim — en fazla 500 karakter."
        />
        {err ? <p className="font-sans text-sm text-accent">{err}</p> : null}
        {ok ? (
          <p className="font-sans text-sm font-medium text-emerald-800">Değerlendirmeniz kaydedildi. Teşekkürler.</p>
        ) : null}
      </div>
    </Modal>
  );
}
