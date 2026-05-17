"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { QuickComplaintModal } from "@/components/panels/QuickComplaintModal";
import { ThreadChatPanel } from "@/components/messaging/ThreadChatPanel";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { fetchMyMessageThreads } from "@/lib/supabase/messaging";
import type { PanelMessageThreadSummary } from "@/types/messaging";
import { formatDateTimeTr } from "@/lib/format-tr";
import { cn } from "@/lib/cn";

function hasRealThread(t: PanelMessageThreadSummary): boolean {
  return Boolean(t.threadId ?? (!t.id.startsWith("pending:") ? t.id : null));
}

export function CaregiverMessagesView() {
  const [threads, setThreads] = useState<PanelMessageThreadSummary[]>([]);
  const [listErr, setListErr] = useState<string | null>(null);
  const [listLoading, setListLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mid, setMid] = useState<string | null>(null);

  const cgThreads = useMemo(() => threads.filter((t) => t.kind === "caregiver_owner"), [threads]);
  const selected = useMemo(
    () => (selectedId ? cgThreads.find((t) => t.id === selectedId) ?? null : null),
    [selectedId, cgThreads],
  );
  const row = mid ? cgThreads.find((x) => x.id === mid) : null;

  const loadThreads = useCallback(async () => {
    setListErr(null);
    setListLoading(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const list = await fetchMyMessageThreads(supabase);
      setThreads(list);
      setSelectedId((cur) => {
        const only = list.filter((x) => x.kind === "caregiver_owner");
        if (cur && only.some((x) => x.id === cur)) return cur;
        return only[0]?.id ?? null;
      });
    } catch (e) {
      setListErr(e instanceof Error ? e.message : "Konuşmalar yüklenemedi.");
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  const handleThreadResolved = useCallback((newId: string) => {
    setSelectedId(newId);
    void loadThreads();
  }, [loadThreads]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-meta text-2xl font-bold text-slate-900">Mesajlar</h1>
        <p className="mt-1 font-sans text-sm text-slate-600">
          Sahiplerle güvenli sohbet; bekleyen bakım önerilerini burada onaylayabilir veya reddedebilirsiniz.
        </p>
      </div>

      {listErr ? <p className="text-sm text-accent">{listErr}</p> : null}
      {listLoading && cgThreads.length === 0 ? (
        <p className="font-sans text-sm text-slate-600">Konuşmalar yükleniyor…</p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          {cgThreads.length === 0 && !listLoading ? (
            <Card className="border-dashed border-primary/25 p-6 text-center font-sans text-sm text-slate-600">
              Aktif hayvan sahibi bağlantınız yoksa liste boş kalır. Bağlantınız varsa sohbet satırı görünür; ilk mesajla
              konuşma kaydı oluşur.
            </Card>
          ) : null}
          {cgThreads.map((m) => (
            <div key={m.id} className={cn(selectedId === m.id ? "rounded-2xl ring-2 ring-primary/30" : "")}>
              <Card className="flex flex-col gap-3 border-primary/20 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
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
                  <p className="font-meta text-base font-bold text-slate-900">{m.partnerName}</p>
                  <p className="mt-1 font-sans text-sm text-slate-700">{m.lastMessagePreview || "—"}</p>
                  <p className="mt-1 font-sans text-xs text-slate-500">
                    {m.lastMessageAt ? formatDateTimeTr(m.lastMessageAt) : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {m.unreadCount > 0 ? (
                    <span className="rounded-full bg-accent/15 px-3 py-1 font-meta text-xs font-semibold text-accent">
                      {m.unreadCount} okunmamış
                    </span>
                  ) : (
                    <span className="font-meta text-xs font-semibold text-slate-500">Okundu</span>
                  )}
                  {hasRealThread(m) ? (
                    <Button type="button" variant="outline" size="md" onClick={() => setMid(m.id)}>
                      Şikayet et
                    </Button>
                  ) : null}
                </div>
              </Card>
            </div>
          ))}
        </div>

        <div className="lg:col-span-7">
          {selected ? (
            <ThreadChatPanel
              thread={selected}
              viewerRole="bakici"
              onAfterSend={() => void loadThreads()}
              onAfterProposalResolved={() => void loadThreads()}
              onThreadResolved={handleThreadResolved}
            />
          ) : (
            <Card className="border-dashed border-primary/20 p-8 text-center font-sans text-sm text-slate-600">
              Sohbet için soldan bir konuşma seçin.
            </Card>
          )}
        </div>
      </div>

      <QuickComplaintModal
        open={Boolean(mid && row && hasRealThread(row))}
        onClose={() => setMid(null)}
        role="bakici"
        category="mesaj"
        targetKind="mesaj"
        targetRef={row ? (row.threadId ?? row.id) : ""}
        reportedMessageExcerpt={row?.lastMessagePreview ?? ""}
      />
    </div>
  );
}
