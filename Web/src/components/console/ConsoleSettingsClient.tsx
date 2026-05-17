"use client";

import { useMemo, useState } from "react";
import { useConsoleAuditStore } from "@/stores/useConsoleAuditStore";

const tabs = [
  { id: "roles", label: "Admin rolleri" },
  { id: "security", label: "Güvenlik politikaları" },
  { id: "notify", label: "Bildirimler" },
  { id: "moderation", label: "İçerik moderasyonu" },
  { id: "system", label: "Genel ayarlar" },
] as const;

type TabId = (typeof tabs)[number]["id"];

export function ConsoleSettingsClient({ adminEmail }: { adminEmail: string }) {
  const [tab, setTab] = useState<TabId>("roles");
  const entries = useConsoleAuditStore((s) => s.entries);
  const clear = useConsoleAuditStore((s) => s.clear);
  const append = useConsoleAuditStore((s) => s.append);

  const mine = useMemo(() => entries.filter((e) => e.adminEmail === adminEmail).slice(0, 40), [entries, adminEmail]);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2 border-b border-slate-800/80 pb-3">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={
                tab === t.id
                  ? "rounded-full bg-indigo-500/20 px-3 py-1.5 font-meta text-xs font-semibold text-indigo-100 ring-1 ring-indigo-400/40"
                  : "rounded-full border border-slate-700 px-3 py-1.5 font-meta text-xs text-slate-300 hover:border-slate-600"
              }
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "roles" ? (
          <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 text-sm text-slate-300 ring-1 ring-white/5">
            <p>
              <strong className="text-white">super_admin</strong>: tüm modüller ve politika değişiklikleri.
            </p>
            <p className="mt-2">
              <strong className="text-white">moderator</strong>: doğrulama kuyrukları, yorum ve mesaj moderasyonu,
              raporlar.
            </p>
            <p className="mt-2">
              <strong className="text-white">support</strong>: destek, şikayet ve bildirim; ayarlar salt okunur.
            </p>
            <p className="mt-2">
              <strong className="text-white">readonly</strong>: denetim ve raporlama; aksiyon yok.
            </p>
          </div>
        ) : null}

        {tab === "security" ? (
          <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 text-sm text-slate-300 ring-1 ring-white/5">
            <ul className="list-disc space-y-2 pl-5">
              <li>Çok faktörlü kimlik doğrulama zorunluluğu (konsol hesapları)</li>
              <li>Oturum süresi ve IP allowlist (kurumsal ağ)</li>
              <li>Şüpheli oturum sonlandırma ve zorunlu şifre sıfırlama</li>
            </ul>
          </div>
        ) : null}

        {tab === "notify" ? (
          <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 text-sm text-slate-300 ring-1 ring-white/5">
            Kritik sistem uyarıları için e-posta ve Slack/Webhook entegrasyonu burada yapılandırılır.
          </div>
        ) : null}

        {tab === "moderation" ? (
          <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 text-sm text-slate-300 ring-1 ring-white/5">
            Otomatik gizleme eşikleri, küfür listesi güncellemeleri ve rapor SLA süreleri.
          </div>
        ) : null}

        {tab === "system" ? (
          <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 text-sm text-slate-300 ring-1 ring-white/5">
            Bakım pencereleri, özellik bayrakları ve veri saklama politikaları.
          </div>
        ) : null}

        <button
          type="button"
          className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-200 hover:border-indigo-400/50"
          onClick={() =>
            append({
              adminEmail,
              action: "Sistem ayarları sekmesi görüntülendi",
              meta: tab,
            })
          }
        >
          Bu görünümü denetim günlüğüne işle
        </button>
      </div>

      <aside className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 ring-1 ring-white/5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-meta text-sm font-semibold text-white">Denetim günlüğü</h2>
          <button
            type="button"
            className="text-[11px] text-rose-300 hover:text-rose-200"
            onClick={() => clear()}
          >
            Temizle
          </button>
        </div>
        <p className="mt-1 text-[11px] text-slate-500">
          Kim, ne zaman, hangi kullanıcı kaynağında işlem yaptı — üretimde append-only depoda tutulur.
        </p>
        <ul className="mt-3 max-h-[480px] space-y-2 overflow-y-auto text-xs">
          {mine.length === 0 ? <li className="text-slate-500">Henüz kayıt yok.</li> : null}
          {mine.map((e) => (
            <li key={e.id} className="rounded-lg border border-slate-800/60 bg-slate-950/40 p-2">
              <p className="font-mono text-[10px] text-slate-500">{e.at}</p>
              <p className="mt-1 text-slate-200">{e.action}</p>
              {e.target ? <p className="text-[11px] text-slate-400">Hedef: {e.target}</p> : null}
              {e.meta ? <p className="text-[11px] text-slate-500">{e.meta}</p> : null}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
