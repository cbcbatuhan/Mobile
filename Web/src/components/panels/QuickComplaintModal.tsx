"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { TextAreaField } from "@/components/form/TextAreaField";
import { usePlatformIntakeStore } from "@/stores/usePlatformIntakeStore";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import type { UserRole } from "@/types/onboarding";
import type { ComplaintCategory, ComplaintTargetKind } from "@/types/platform-intake";
import { ROLE_LABELS } from "@/types/onboarding";

type QuickComplaintModalProps = {
  open: boolean;
  onClose: () => void;
  role: UserRole;
  category: ComplaintCategory;
  targetKind: ComplaintTargetKind;
  targetRef: string;
  targetSummary?: string;
  reportedMessageExcerpt?: string | null;
};

export function QuickComplaintModal({
  open,
  onClose,
  role,
  category,
  targetKind,
  targetRef,
  targetSummary,
  reportedMessageExcerpt,
}: QuickComplaintModalProps) {
  const add = usePlatformIntakeStore((s) => s.addComplaint);
  const [description, setDescription] = useState("");
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  function submit() {
    setErr(null);
    if (!description.trim()) {
      setErr("Kısa bir açıklama yazın.");
      return;
    }
    const email = useUserSessionStore.getState().email ?? "";
    const roleTitle = ROLE_LABELS[role].title;
    add({
      reporterRole: role,
      reporterLabel: email ? `${roleTitle} · ${email}` : roleTitle,
      category,
      description: description.trim(),
      targetKind,
      targetRef,
      targetSummary,
      reportedMessageExcerpt: reportedMessageExcerpt ?? null,
    });
    setDescription("");
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
      role="dialog"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="font-meta text-lg font-bold text-slate-900">Şikayet bildir</p>
        {reportedMessageExcerpt ? (
          <p className="mt-2 rounded-lg bg-slate-50 p-3 font-sans text-xs text-slate-700">
            <span className="font-semibold text-slate-900">İncelenecek mesaj özeti: </span>
            {reportedMessageExcerpt}
          </p>
        ) : null}
        {targetSummary ? (
          <p className="mt-2 rounded-lg bg-slate-50 p-3 font-sans text-xs text-slate-700">
            <span className="font-semibold text-slate-900">Yorum: </span>
            {targetSummary}
          </p>
        ) : null}
        <div className="mt-4">
          <TextAreaField
            name="qc-desc"
            label="Şikayet açıklamanız"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
        </div>
        {err ? (
          <p className="mt-2 font-meta text-sm text-rose-700" role="alert">
            {err}
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" size="md" onClick={onClose}>
            Vazgeç
          </Button>
          <Button type="button" variant="primary" size="md" onClick={submit}>
            Gönder
          </Button>
        </div>
      </div>
    </div>
  );
}
