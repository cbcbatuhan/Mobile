"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { QuickComplaintModal } from "@/components/panels/QuickComplaintModal";
import { ThreadChatPanel } from "@/components/messaging/ThreadChatPanel";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { fetchMyMessageThreads } from "@/lib/supabase/messaging";
import type { PanelMessageThreadSummary } from "@/types/messaging";
import { formatDateTimeTr } from "@/lib/format-tr";
import { cn } from "@/lib/cn";
import { useVeterinarianPanelStore } from "@/stores/useVeterinarianPanelStore";

function hasRealThread(t: PanelMessageThreadSummary): boolean {
  return Boolean(t.threadId ?? (!t.id.startsWith("pending:") ? t.id : null));
}

export function VeterinarianMessagesView() {
  const syncVetConnections = useVeterinarianPanelStore((s) => s.loadVetConnectionsFromSupabase);
  const [threads, setThreads] = useState<PanelMessageThreadSummary[]>([]);
  const [listErr, setListErr] = useState<string | null>(null);
  const [listLoading, setListLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tid, setTid] = useState<string | null>(null);

  const vetThreads = useMemo(() => threads.filter((t) => t.kind === "vet_owner"), [threads]);
  const selected = useMemo(
    () => (selectedId ? vetThreads.find((t) => t.id === selectedId) ?? null : null),
    [selectedId, vetThreads],
  );
  const t = tid ? vetThreads.find((x) => x.id === tid) : null;

  const loadThreads = useCallback(async () => {
    setListErr(null);
    setListLoading(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const list = await fetchMyMessageThreads(supabase);
      setThreads(list);
      setSelectedId((cur) => {
        const vetOnly = list.filter((x) => x.kind === "vet_owner");
        if (cur && vetOnly.some((x) => x.id === cur)) return cur;
        return vetOnly[0]?.id ?? null;
      });
    } catch (e) {
      setListErr(e instanceof Error ? e.message : "Konuşmalar yüklenemedi.");
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.all([syncVetConnections(), loadThreads()]);
  }, [syncVetConnections, loadThreads]);

  const handleThreadResolved = useCallback(
    (newId: string) => {
      setSelectedId(newId);
      void syncVetConnections();
      void loadThreads();
    },
    [syncVetConnections, loadThreads],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-meta text-2xl font-bold text-slate-900">Mesajlaşma</h1>
        <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
          Bağlı hayvan sahipleriyle metin ve ek dosyalı mesajlaşma; liste birkaç saniyede bir güncellenir.
        </p>
      </div>

      {listErr ? <p className="text-sm text-accent">{listErr}</p> : null}
      {listLoading && vetThreads.length === 0 ? (
        <p className="font-sans text-sm text-slate-600">Konuşmalar yükleniyor…</p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <ul className="space-y-3 lg:col-span-5">
          {vetThreads.length === 0 && !listLoading ? (
            <Card className="border-dashed border-primary/25 p-6 text-center font-sans text-sm text-slate-600">
              Aktif hayvan sahibi bağlantınız yoksa liste boş kalır. Bağlantınız varsa sohbet satırı görünür; ilk mesajla
              konuşma kaydı oluşur.
            </Card>
          ) : null}
          {vetThreads.map((row) => (
            <li key={row.id} className={cn(selectedId === row.id ? "rounded-2xl ring-2 ring-primary/30" : "")}>
              <Card
                className={cn(
                  "p-4 transition",
                  row.unreadCount > 0 ? "border-primary/40 bg-primary/[0.04]" : "border-slate-200",
                )}
              >
                <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                  <div
                    className="min-w-0 flex-1 cursor-pointer text-left"
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId(row.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedId(row.id);
                      }
                    }}
                  >
                    <p className="font-meta font-bold text-slate-900">
                      {row.partnerName}
                      {row.petName ? ` · ${row.petName}` : ""}
                    </p>
                    <p className="font-sans text-sm text-slate-600">{row.lastMessagePreview || "—"}</p>
                    <p className="text-xs text-slate-500">{row.lastMessageAt ? formatDateTimeTr(row.lastMessageAt) : ""}</p>
                    {row.hasAttachment ? (
                      <p className="mt-1 text-xs text-primary">Son mesajda ek olabilir</p>
                    ) : null}
                  </div>
                  <div className="flex flex-col items-stretch gap-1 sm:items-end">
                    {row.unreadCount > 0 ? (
                      <span className="rounded-full bg-accent/15 px-2 py-0.5 font-meta text-[10px] font-semibold text-accent">
                        {row.unreadCount} okunmamış
                      </span>
                    ) : null}
                    {hasRealThread(row) ? (
                      <Button type="button" size="md" variant="outline" onClick={() => setTid(row.id)}>
                        Şikayet et
                      </Button>
                    ) : null}
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>

        <div className="lg:col-span-7">
          {selected ? (
            <ThreadChatPanel
              thread={selected}
              viewerRole="veteriner"
              onAfterSend={() => {
                void syncVetConnections();
                void loadThreads();
              }}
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
        open={Boolean(tid && t && hasRealThread(t))}
        onClose={() => setTid(null)}
        role="veteriner"
        category="mesaj"
        targetKind="mesaj"
        targetRef={t ? (t.threadId ?? t.id) : ""}
        reportedMessageExcerpt={t?.lastMessagePreview ?? ""}
      />
    </div>
  );
}
