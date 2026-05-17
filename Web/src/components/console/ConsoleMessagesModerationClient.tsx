"use client";

import type { ConsoleComplaintRow } from "@/types/console";
import { ConsoleComplaintsClient } from "@/components/console/ConsoleComplaintsClient";

type StatusFilter = "all" | ConsoleComplaintRow["status"];

export function ConsoleMessagesModerationClient({
  rows,
  adminEmail,
  initialStatus,
}: {
  rows: ConsoleComplaintRow[];
  adminEmail: string;
  initialStatus: StatusFilter;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4 text-sm text-slate-300 ring-1 ring-cyan-400/15">
        <p className="font-meta text-xs font-semibold uppercase tracking-[0.16em] text-cyan-200/90">
          Gizlilik ilkesi
        </p>
        <p className="mt-2">
          Yöneticiler tüm mesajları keyfi okuyamaz. Yalnızca kullanıcı raporu, güvenlik sinyali veya yasal
          talep ile açılmış şikayetler burada listelenir. Mesaj içeriği için yeterli yetki ve gerekçe kaydı
          gereklidir.
        </p>
      </div>
      <ConsoleComplaintsClient
        rows={rows}
        adminEmail={adminEmail}
        initialStatus={initialStatus}
        variant="message"
      />
    </div>
  );
}
