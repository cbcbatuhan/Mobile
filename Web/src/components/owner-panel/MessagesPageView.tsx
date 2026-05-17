"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { QuickComplaintModal } from "@/components/panels/QuickComplaintModal";
import { OwnerPremiumLockScreen } from "@/components/owner-panel/OwnerPremiumLockScreen";
import { ThreadChatPanel } from "@/components/messaging/ThreadChatPanel";
import { OwnerCareRequestFromChatModal } from "@/components/messaging/OwnerCareRequestFromChatModal";
import { useOwnerPanelStore } from "@/stores/useOwnerPanelStore";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { getEffectivePlanType } from "@/lib/plan-gating";
import { formatDateTimeTr } from "@/lib/format-tr";
import { cn } from "@/lib/cn";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { ensureMessageThread, fetchMyMessageThreads } from "@/lib/supabase/messaging";
import { ensureCaregiverOwnerLinkFromOwnerRpc } from "@/lib/supabase/caregiver-owner-messaging";
import type { PanelMessageThreadSummary } from "@/types/messaging";

const ROW_TONE = [
  "border-primary/24 bg-gradient-to-br from-primary/[0.22] via-white to-muted shadow-lg shadow-primary/22",
  "border-primary/22 bg-gradient-to-br from-muted via-white to-accent/[0.22] shadow-lg shadow-primary/20",
] as const;

export function MessagesPageView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const planType = useUserSessionStore((s) => s.planType);
  const isPremium = useMemo(() => getEffectivePlanType({ planType }) === "premium", [planType]);

  const pets = useOwnerPanelStore((s) => s.pets);
  const reloadPetsFromSupabase = useOwnerPanelStore((s) => s.reloadPetsFromSupabase);
  const loadOwnerDashboardBundle = useOwnerPanelStore((s) => s.loadOwnerDashboardBundle);
  const loadOwnerVetConnections = useOwnerPanelStore((s) => s.loadOwnerVetConnections);

  const [threads, setThreads] = useState<PanelMessageThreadSummary[]>([]);
  const [listErr, setListErr] = useState<string | null>(null);
  const [listLoading, setListLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [careModalOpen, setCareModalOpen] = useState(false);
  const [careRequestSentBanner, setCareRequestSentBanner] = useState(false);
  const [complaintThreadId, setComplaintThreadId] = useState<string | null>(null);
  /** `list_my_message_threads` satırı henüz `pending:` iken gerçek `message_threads` kimliği. */
  const [careThreadOverride, setCareThreadOverride] = useState<string | null>(null);

  const startCaregiverHandled = useRef<string | null>(null);

  const selected = useMemo(
    () => (selectedId ? threads.find((t) => t.id === selectedId) ?? null : null),
    [selectedId, threads],
  );
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  const prevCaregiverPartnerRef = useRef<string | null>(null);
  useEffect(() => {
    const cur = selected?.kind === "caregiver_owner" ? selected.partnerUserId : null;
    const prev = prevCaregiverPartnerRef.current;
    if (cur !== prev) {
      if (prev !== null && cur !== null && prev !== cur) {
        setCareThreadOverride(null);
      }
      prevCaregiverPartnerRef.current = cur;
    }
  }, [selected?.kind, selected?.partnerUserId]);

  const caregiverCareThreadId = useMemo(() => {
    if (!selected || selected.kind !== "caregiver_owner") return null;
    const fromRow = selected.threadId ?? (selected.id.startsWith("pending:") ? null : selected.id);
    return careThreadOverride ?? fromRow;
  }, [selected, careThreadOverride]);

  const complaintThread = complaintThreadId ? threads.find((x) => x.id === complaintThreadId) : null;

  const loadThreads = useCallback(async (): Promise<PanelMessageThreadSummary[]> => {
    setListErr(null);
    setListLoading(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const list = await fetchMyMessageThreads(supabase);
      setThreads(list);
      setSelectedId((cur) => {
        if (cur && list.some((t) => t.id === cur)) return cur;
        return list[0]?.id ?? null;
      });
      return list;
    } catch (e) {
      setListErr(e instanceof Error ? e.message : "Konuşmalar yüklenemedi.");
      return [];
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isPremium) return;
    void Promise.all([loadOwnerVetConnections(), loadThreads()]);
    if (!pets.length) void reloadPetsFromSupabase();
  }, [isPremium, loadOwnerVetConnections, loadThreads, pets.length, reloadPetsFromSupabase]);

  const refreshAfterChat = useCallback(() => {
    void loadOwnerVetConnections();
    void loadThreads();
    void loadOwnerDashboardBundle();
  }, [loadOwnerVetConnections, loadThreads, loadOwnerDashboardBundle]);

  const onCareRequestCreated = useCallback(() => {
    setCareRequestSentBanner(true);
    window.setTimeout(() => setCareRequestSentBanner(false), 8000);
    refreshAfterChat();
  }, [refreshAfterChat]);

  const handleThreadResolved = useCallback(
    (tid: string) => {
      if (selectedRef.current?.kind === "caregiver_owner") {
        setCareThreadOverride(tid);
      }
      setSelectedId(tid);
      void refreshAfterChat();
    },
    [refreshAfterChat],
  );

  useEffect(() => {
    const cg = searchParams.get("startCaregiver");
    if (!cg) {
      startCaregiverHandled.current = null;
      return;
    }
    if (!isPremium) return;
    if (startCaregiverHandled.current === cg) return;
    let cancelled = false;
    (async () => {
      try {
        getSupabaseEnv();
        const supabase = createSupabaseBrowserClient();
        await ensureCaregiverOwnerLinkFromOwnerRpc(supabase, cg);
        const tid = await ensureMessageThread(supabase, "caregiver_owner", cg, null);
        const list = await loadThreads();
        if (cancelled) return;
        const match =
          list.find(
            (t) =>
              t.kind === "caregiver_owner" &&
              t.partnerUserId === cg &&
              (t.threadId === tid || t.id === tid || Boolean(t.threadId)),
          ) ?? list.find((t) => t.kind === "caregiver_owner" && t.partnerUserId === cg);
        const pickId = match?.id ?? tid;
        setCareThreadOverride(tid);
        setSelectedId(pickId);
        startCaregiverHandled.current = cg;
        router.replace("/panel/hayvan-sahibi/mesajlar", { scroll: false });
      } catch (e) {
        if (!cancelled) {
          setListErr(e instanceof Error ? e.message : "Sohbet açılamadı.");
          startCaregiverHandled.current = null;
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [searchParams, isPremium, loadThreads, router]);

  const hasRealThread = (t: PanelMessageThreadSummary) =>
    Boolean(t.threadId ?? (!t.id.startsWith("pending:") ? t.id : null));

  if (!isPremium) {
    return (
      <OwnerPremiumLockScreen
        feature="messages"
        heading="Mesajlar"
        intro="Free pakette mesajlaşma kapalıdır. Aşağıda özelliğin yerleşimi gösterilir; içerik Premium ile açılır."
        previews={[
          { title: "Örnek konuşma", subtitle: "Son mesaj önizlemesi burada görünür…" },
          { title: "Örnek konuşma", subtitle: "Bakıcı veya veteriner ile güvenli iletişim…" },
        ]}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-meta text-2xl font-bold text-slate-900">Mesajlar</h2>
        <p className="mt-1 font-sans text-sm text-slate-600">
          Bağlı veteriner ve bakıcılarınızla güvenli mesajlaşma; bakıcı sohbetlerinde bakım talebi oluşturabilirsiniz.
        </p>
      </div>

      {listErr ? <p className="text-sm text-accent">{listErr}</p> : null}
      {listLoading && threads.length === 0 ? (
        <p className="font-sans text-sm text-slate-600">Konuşmalar yükleniyor…</p>
      ) : null}

      {careRequestSentBanner ? (
        <div
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 font-sans text-sm text-emerald-900"
          role="status"
        >
          Talebiniz gönderildi. Durumu &quot;Bakım talepleri&quot; sekmesinden veya bu sohbetteki özetten
          takip edebilirsiniz.
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          {threads.length === 0 && !listLoading ? (
            <Card className="border-dashed border-primary/25 p-6 text-center font-sans text-sm text-slate-600">
              Aktif veteriner veya bakıcı bağlantınız yoksa burada liste görünmez. Bağlantınız varsa sohbet satırı
              görünür; ilk mesajınızla konuşma kaydı oluşur.
            </Card>
          ) : null}
          {threads.map((m, i) => (
            <div key={m.id} className={cn(selectedId === m.id ? "rounded-2xl ring-2 ring-primary/30" : "")}>
              <Card className={cn("p-5 sm:p-6 transition", ROW_TONE[i % ROW_TONE.length])}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div
                    className="min-w-0 flex-1 cursor-pointer text-left"
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId(m.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedId(m.id);
                      }
                    }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-meta text-lg font-bold text-slate-900">{m.partnerName}</p>
                      <span className="rounded-full bg-muted px-2 py-0.5 font-meta text-xs font-semibold text-slate-600">
                        {m.kind === "caregiver_owner" ? "Bakıcı" : "Veteriner"}
                      </span>
                      {m.unreadCount > 0 ? (
                        <span className="rounded-full bg-accent px-2 py-0.5 font-meta text-xs font-semibold text-white">
                          {m.unreadCount} yeni
                        </span>
                      ) : null}
                      {m.hasAttachment ? (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 font-meta text-[10px] font-semibold text-primary">
                          Ek
                        </span>
                      ) : null}
                    </div>
                    {m.petName ? (
                      <p className="mt-1 font-sans text-xs text-slate-500">Hayvan: {m.petName}</p>
                    ) : null}
                    <p className="mt-2 font-sans text-sm text-slate-700">{m.lastMessagePreview || "—"}</p>
                    <p className="mt-2 font-meta text-xs text-slate-500">
                      Son mesaj: {m.lastMessageAt ? formatDateTimeTr(m.lastMessageAt) : "—"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 sm:shrink-0">
                    {hasRealThread(m) ? (
                      <Button type="button" variant="outline" size="md" onClick={() => setComplaintThreadId(m.id)}>
                        Şikayet et
                      </Button>
                    ) : null}
                  </div>
                </div>
              </Card>
            </div>
          ))}
        </div>

        <div className="lg:col-span-7">
          {selected ? (
            <ThreadChatPanel
              thread={selected}
              viewerRole="hayvan_sahibi"
              showOwnerCareRequestButton={selected.kind === "caregiver_owner"}
              onOpenCareRequestModal={() => setCareModalOpen(true)}
              onAfterSend={refreshAfterChat}
              onAfterProposalResolved={refreshAfterChat}
              onThreadResolved={handleThreadResolved}
            />
          ) : (
            <Card className="border-dashed border-primary/20 p-8 text-center font-sans text-sm text-slate-600">
              Sohbet görmek için soldan bir konuşma seçin.
            </Card>
          )}
        </div>
      </div>

      {selected && selected.kind === "caregiver_owner" && caregiverCareThreadId ? (
        <OwnerCareRequestFromChatModal
          open={careModalOpen}
          onClose={() => setCareModalOpen(false)}
          threadId={caregiverCareThreadId}
          caregiverUserId={selected.partnerUserId}
          pets={pets}
          onCreated={onCareRequestCreated}
        />
      ) : null}

      <QuickComplaintModal
        open={Boolean(complaintThreadId && complaintThread && hasRealThread(complaintThread))}
        onClose={() => setComplaintThreadId(null)}
        role="hayvan_sahibi"
        category="mesaj"
        targetKind="mesaj"
        targetRef={complaintThread ? (complaintThread.threadId ?? complaintThread.id) : ""}
        reportedMessageExcerpt={complaintThread?.lastMessagePreview ?? ""}
      />
    </div>
  );
}
