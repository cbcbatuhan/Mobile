"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { TextField } from "@/components/form/TextField";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  createMessageAttachmentSignedUrl,
  uploadMessageAttachment,
} from "@/lib/supabase/message-attachment-storage";
import {
  ensureMessageThread,
  fetchCareProposalsForThread,
  fetchThreadMessages,
  markThreadReadRpc,
  respondCareServiceProposalRpc,
  sendThreadMessage,
} from "@/lib/supabase/messaging";
import type { CareProposalRow, ChatMessageRow, PanelMessageThreadSummary } from "@/types/messaging";
import type { UserRole } from "@/types/onboarding";
import { CAREGIVER_SERVICE_LABELS, type CaregiverServiceKind } from "@/types/caregiver-panel";
import { formatDateTimeTr } from "@/lib/format-tr";
import { cn } from "@/lib/cn";

function serviceKindLabel(kind: string): string {
  const k = kind as CaregiverServiceKind;
  return CAREGIVER_SERVICE_LABELS[k] ?? kind;
}

function proposalStatusLabelForOwner(status: string): string {
  switch (status) {
    case "pending":
      return "Onay bekleniyor";
    case "accepted":
      return "Onaylandı";
    case "rejected":
      return "Reddedildi";
    case "withdrawn":
      return "Geri çekildi";
    default:
      return status;
  }
}

function CareProposalDetailBody({
  p,
  serviceKindLabelFn,
}: {
  p: CareProposalRow;
  serviceKindLabelFn: (k: string) => string;
}) {
  const loc = [p.ownerDistrict, p.ownerCity].filter((x) => x && x.trim()).join(", ");
  return (
    <div className="space-y-3 font-sans text-sm text-slate-800">
      <div>
        <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Hayvan sahibi</p>
        <p className="mt-0.5 font-semibold text-slate-900">{p.ownerName || "—"}</p>
        {loc ? <p className="text-slate-600">{loc}</p> : null}
      </div>
      <div>
        <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Evcil hayvan</p>
        <p className="mt-0.5">{p.petName || "—"}</p>
      </div>
      <div>
        <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Hizmet</p>
        <p className="mt-0.5">{serviceKindLabelFn(p.serviceKind)}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Başlangıç</p>
          <p className="mt-0.5">{formatDateTimeTr(p.proposedStartAt)}</p>
        </div>
        <div>
          <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Süre</p>
          <p className="mt-0.5">{p.durationHours} saat</p>
        </div>
      </div>
      {p.priceTrySnapshot.trim() ? (
        <div>
          <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Ücret özeti</p>
          <p className="mt-0.5">{p.priceTrySnapshot}</p>
        </div>
      ) : null}
      <div>
        <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Not / açıklama</p>
        <p className="mt-0.5 whitespace-pre-wrap">{p.detail.trim() || "—"}</p>
      </div>
      <div>
        <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Talep durumu</p>
        <p className="mt-0.5 font-semibold text-primary">{proposalStatusLabelForOwner(p.status)}</p>
      </div>
      <p className="font-meta text-xs text-slate-500">Oluşturulma: {formatDateTimeTr(p.createdAt)}</p>
    </div>
  );
}

type Props = {
  thread: PanelMessageThreadSummary;
  viewerRole: UserRole;
  /** Yalnızca hayvan sahibi + bakıcı–sahip konuşmasında. */
  showOwnerCareRequestButton?: boolean;
  onOpenCareRequestModal?: () => void;
  onAfterSend?: () => void;
  onAfterProposalResolved?: () => void;
  /** Bağlantı var ama `message_threads` yokken ensure sonrası gerçek thread id (liste yenileme için). */
  onThreadResolved?: (realThreadId: string) => void;
};

export function ThreadChatPanel({
  thread,
  viewerRole,
  showOwnerCareRequestButton,
  onOpenCareRequestModal,
  onAfterSend,
  onAfterProposalResolved,
  onThreadResolved,
}: Props) {
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [resolvingThread, setResolvingThread] = useState(false);
  const [messages, setMessages] = useState<ChatMessageRow[]>([]);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [sendErr, setSendErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const [proposals, setProposals] = useState<CareProposalRow[]>([]);
  const [proposalBusy, setProposalBusy] = useState<string | null>(null);
  const [proposalDetail, setProposalDetail] = useState<CareProposalRow | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const onThreadResolvedRef = useRef(onThreadResolved);
  onThreadResolvedRef.current = onThreadResolved;

  const isCaregiverThread = thread.kind === "caregiver_owner";
  const isCaregiverViewer = viewerRole === "bakici";

  useEffect(() => {
    let cancelled = false;
    const existing = thread.threadId ?? (thread.id.startsWith("pending:") ? null : thread.id);
    if (existing) {
      setActiveThreadId(existing);
      setResolvingThread(false);
      setLoadErr(null);
      return () => {
        cancelled = true;
      };
    }
    setActiveThreadId(null);
    setMessages([]);
    setProposals([]);
    (async () => {
      try {
        if (!cancelled) setResolvingThread(true);
        setLoadErr(null);
        getSupabaseEnv();
        const supabase = createSupabaseBrowserClient();
        const tid = await ensureMessageThread(supabase, thread.kind, thread.partnerUserId, thread.petId ?? null);
        if (!cancelled) {
          setActiveThreadId(tid);
          onThreadResolvedRef.current?.(tid);
        }
      } catch (e) {
        if (!cancelled) setLoadErr(e instanceof Error ? e.message : "Konuşma açılamadı.");
      } finally {
        if (!cancelled) setResolvingThread(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [thread.id, thread.threadId, thread.kind, thread.partnerUserId, thread.petId]);

  const load = useCallback(async () => {
    if (!activeThreadId) return;
    setLoadErr(null);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) setMyUserId(user.id);
      const rows = await fetchThreadMessages(supabase, activeThreadId);
      setMessages(rows);
      if (isCaregiverThread) {
        const pr = await fetchCareProposalsForThread(supabase, activeThreadId);
        setProposals(pr);
      } else {
        setProposals([]);
      }
      const lastId = rows.length ? rows[rows.length - 1]?.id ?? null : null;
      await markThreadReadRpc(supabase, activeThreadId, lastId);
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "Mesajlar yüklenemedi.");
    }
  }, [activeThreadId, isCaregiverThread]);

  useEffect(() => {
    if (!activeThreadId) return;
    void load();
  }, [activeThreadId, load]);

  useEffect(() => {
    if (!activeThreadId) return;
    const t = window.setInterval(() => {
      void load();
    }, 5000);
    return () => window.clearInterval(t);
  }, [activeThreadId, load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const pendingForCaregiver = useMemo(
    () => (isCaregiverViewer ? proposals.filter((p) => p.status === "pending") : []),
    [isCaregiverViewer, proposals],
  );

  const threadCareProposals = useMemo(
    () => (isCaregiverThread ? [...proposals].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)) : []),
    [isCaregiverThread, proposals],
  );

  const isOwnerViewer = viewerRole === "hayvan_sahibi";

  async function onPickFile(file: File | null) {
    if (!file || !activeThreadId) return;
    setSendErr(null);
    setBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const up = await uploadMessageAttachment(supabase, activeThreadId, file);
      const caption = draft.trim() || "";
      await sendThreadMessage(supabase, {
        threadId: activeThreadId,
        body: caption,
        attachmentPath: up.path,
        attachmentMime: up.mime,
        attachmentName: up.originalName,
      });
      setDraft("");
      await load();
      onAfterSend?.();
    } catch (e) {
      setSendErr(e instanceof Error ? e.message : "Dosya gönderilemedi.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function submitText() {
    const text = draft.trim();
    if (!text || !activeThreadId) return;
    setSendErr(null);
    setBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      await sendThreadMessage(supabase, { threadId: activeThreadId, body: text });
      setDraft("");
      await load();
      onAfterSend?.();
    } catch (e) {
      setSendErr(e instanceof Error ? e.message : "Mesaj gönderilemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function resolveProposal(id: string, accept: boolean) {
    setProposalBusy(id);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      await respondCareServiceProposalRpc(supabase, id, accept);
      setProposalDetail((cur) => (cur?.id === id ? null : cur));
      await load();
      onAfterProposalResolved?.();
    } catch (e) {
      setSendErr(e instanceof Error ? e.message : "İşlem başarısız.");
    } finally {
      setProposalBusy(null);
    }
  }

  return (
    <Card className="flex max-h-[min(720px,85vh)] flex-col border-primary/20 bg-white p-4 sm:p-5">
      <div className="border-b border-primary/10 pb-3">
        <p className="font-meta text-sm font-bold text-slate-900">{thread.partnerName}</p>
        <p className="mt-0.5 font-sans text-xs text-slate-500">
          {thread.kind === "vet_owner" ? "Veteriner" : "Bakıcı"}
          {thread.petName ? ` · ${thread.petName}` : ""}
        </p>
      </div>

      {loadErr ? <p className="mt-3 text-sm text-accent">{loadErr}</p> : null}
      {resolvingThread ? (
        <p className="mt-3 font-sans text-sm text-slate-600">Konuşma hazırlanıyor…</p>
      ) : null}

      {pendingForCaregiver.length > 0 ? (
        <div className="mt-3 space-y-2 rounded-xl border border-amber-200/80 bg-amber-50/60 p-3">
          <p className="font-meta text-xs font-bold text-amber-900">Bekleyen bakım talepleri</p>
          {pendingForCaregiver.map((p) => (
            <div key={p.id} className="rounded-lg border border-amber-200/60 bg-white/90 p-3 text-xs text-slate-800">
              <p className="font-semibold text-slate-900">{p.petName || "Evcil hayvan"}</p>
              <p className="mt-0.5 text-slate-600">
                {p.ownerName}
                {p.ownerDistrict || p.ownerCity
                  ? ` · ${[p.ownerDistrict, p.ownerCity].filter(Boolean).join(", ")}`
                  : ""}
              </p>
              <p className="mt-2">
                <span className="font-semibold">{serviceKindLabel(p.serviceKind)}</span> · {p.durationHours} saat ·
                başlangıç: {formatDateTimeTr(p.proposedStartAt)}
              </p>
              {p.detail.trim() ? (
                <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-slate-600">{p.detail}</p>
              ) : null}
              <div className="mt-2 flex flex-wrap gap-2">
                <Button type="button" size="md" variant="outline" onClick={() => setProposalDetail(p)}>
                  Detayları gör
                </Button>
                <Button
                  type="button"
                  size="md"
                  variant="accent"
                  disabled={proposalBusy === p.id}
                  onClick={() => void resolveProposal(p.id, true)}
                >
                  Onayla
                </Button>
                <Button
                  type="button"
                  size="md"
                  variant="outline"
                  disabled={proposalBusy === p.id}
                  onClick={() => void resolveProposal(p.id, false)}
                >
                  Reddet
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {isOwnerViewer && isCaregiverThread && threadCareProposals.length > 0 ? (
        <div className="mt-3 space-y-2 rounded-xl border border-primary/15 bg-primary/[0.06] p-3">
          <p className="font-meta text-xs font-bold text-primary">Bu sohbete ait bakım talepleri</p>
          <div className="space-y-2">
            {threadCareProposals.map((p) => (
              <div key={p.id} className="rounded-lg border border-primary/10 bg-white/90 p-2 text-xs text-slate-800">
                <p className="font-semibold text-slate-900">{serviceKindLabel(p.serviceKind)}</p>
                <p className="mt-0.5 text-slate-600">
                  {p.petName} · {formatDateTimeTr(p.proposedStartAt)} · {p.durationHours} saat
                </p>
                <p className="mt-1 font-meta text-[11px] font-semibold text-primary">{proposalStatusLabelForOwner(p.status)}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <Modal
        open={proposalDetail !== null}
        onClose={() => setProposalDetail(null)}
        title="Bakım talebi detayı"
        description={
          isCaregiverViewer && proposalDetail?.status === "pending"
            ? "Tüm bilgileri kontrol edin; onay veya red kararı buradan verebilirsiniz."
            : "Talep kaydının ayrıntıları."
        }
        size="lg"
        footer={
          proposalDetail && isCaregiverViewer && proposalDetail.status === "pending" ? (
            <div className="flex w-full flex-wrap justify-end gap-2">
              <Button type="button" variant="ghost" size="md" onClick={() => setProposalDetail(null)}>
                Kapat
              </Button>
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={proposalBusy === proposalDetail.id}
                onClick={() => void resolveProposal(proposalDetail.id, false)}
              >
                Reddet
              </Button>
              <Button
                type="button"
                variant="accent"
                size="md"
                disabled={proposalBusy === proposalDetail.id}
                onClick={() => void resolveProposal(proposalDetail.id, true)}
              >
                Onayla
              </Button>
            </div>
          ) : (
            <div className="flex w-full justify-end">
              <Button type="button" variant="ghost" size="md" onClick={() => setProposalDetail(null)}>
                Kapat
              </Button>
            </div>
          )
        }
      >
        {proposalDetail ? (
          <CareProposalDetailBody p={proposalDetail} serviceKindLabelFn={serviceKindLabel} />
        ) : null}
      </Modal>

      <div className="mt-3 flex-1 space-y-3 overflow-y-auto pr-1">
        {messages.map((m) => (
          <MessageBubble key={m.id} m={m} mine={Boolean(myUserId && m.senderUserId === myUserId)} />
        ))}
        <div ref={bottomRef} />
      </div>

      {sendErr ? <p className="mt-2 text-xs text-accent">{sendErr}</p> : null}

      <div className="mt-3 space-y-2 border-t border-primary/10 pt-3">
        {showOwnerCareRequestButton && onOpenCareRequestModal && activeThreadId ? (
          <Button type="button" variant="outline" size="md" className="w-full" onClick={onOpenCareRequestModal}>
            Hizmet talep et
          </Button>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="hidden"
            onChange={(e) => void onPickFile(e.target.files?.[0] ?? null)}
          />
          <Button
            type="button"
            variant="outline"
            size="md"
            disabled={busy || !activeThreadId || resolvingThread}
            onClick={() => fileRef.current?.click()}
          >
            Dosya / fotoğraf
          </Button>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <TextField
            className="flex-1"
            label="Mesaj"
            name="msg"
            value={draft}
            disabled={!activeThreadId || resolvingThread}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void submitText();
              }
            }}
          />
          <Button
            type="button"
            variant="accent"
            size="md"
            disabled={busy || !draft.trim() || !activeThreadId || resolvingThread}
            onClick={() => void submitText()}
          >
            Gönder
          </Button>
        </div>
      </div>
    </Card>
  );
}

function MessageBubble({ m, mine }: { m: ChatMessageRow; mine: boolean }) {
  const [link, setLink] = useState<string | null>(null);
  const hasAtt = Boolean(m.attachmentStoragePath);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!m.attachmentStoragePath) {
        setLink(null);
        return;
      }
      try {
        getSupabaseEnv();
        const supabase = createSupabaseBrowserClient();
        const url = await createMessageAttachmentSignedUrl(supabase, m.attachmentStoragePath);
        if (!cancelled) setLink(url);
      } catch {
        if (!cancelled) setLink(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [m.attachmentStoragePath]);

  const isImg = (m.attachmentMimeType ?? "").startsWith("image/");

  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-3 py-2 text-sm shadow-sm",
          mine ? "bg-primary text-white" : "border border-primary/15 bg-muted/50 text-slate-900",
        )}
      >
        {m.body && m.body !== "[Ek]" ? <p className="whitespace-pre-wrap break-words">{m.body}</p> : null}
        {hasAtt ? (
          <div className={cn("mt-1", mine ? "text-white/90" : "text-primary")}>
            {isImg && link ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={link} alt={m.attachmentOriginalName ?? ""} className="max-h-48 max-w-full rounded-lg" />
            ) : link ? (
              <a href={link} target="_blank" rel="noreferrer" className="font-semibold underline">
                {m.attachmentOriginalName || "Ek dosya"}
              </a>
            ) : (
              <span className="text-xs">{m.attachmentOriginalName || "Ek"}</span>
            )}
          </div>
        ) : null}
        <p className={cn("mt-1 font-mono text-[10px]", mine ? "text-white/70" : "text-slate-500")}>
          {formatDateTimeTr(m.sentAt)}
        </p>
      </div>
    </div>
  );
}
