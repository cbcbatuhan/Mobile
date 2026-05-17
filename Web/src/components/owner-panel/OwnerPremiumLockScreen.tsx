"use client";

import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PremiumUpsellModal } from "@/components/plan/PremiumUpsellModal";
import { getOwnerUpsellCopy, type OwnerUpsellFeature } from "@/lib/plan-gating";
import { cn } from "@/lib/cn";

const ROW_TONE = [
  "border-primary/24 bg-gradient-to-br from-primary/[0.22] via-white to-muted shadow-lg shadow-primary/22",
  "border-primary/22 bg-gradient-to-br from-muted via-white to-accent/[0.22] shadow-lg shadow-primary/20",
] as const;

function LockGlyph({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <path
        d="M7 10V8a5 5 0 0110 0v2M6 10h12v10H6V10z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export type OwnerPremiumLockPreview = { title: string; subtitle: string };

type OwnerPremiumLockScreenProps = {
  feature: OwnerUpsellFeature;
  /** Sayfa başlığı (h2). */
  heading: string;
  /** Başlık altı kısa açıklama (Free paket notu). */
  intro: string;
  /** Bulanık önizleme kartları (2 adet önerilir). */
  previews?: OwnerPremiumLockPreview[];
};

const SETTINGS_HREF = "/panel/hayvan-sahibi/ayarlar#paket";

export function OwnerPremiumLockScreen({ feature, heading, intro, previews }: OwnerPremiumLockScreenProps) {
  const [upsellOpen, setUpsellOpen] = useState(false);
  const { title: upsellTitle, description: upsellBody } = getOwnerUpsellCopy(feature);
  const cards: OwnerPremiumLockPreview[] =
    previews ??
    [
      { title: "Örnek kayıt", subtitle: "Bu alanın içeriği Premium ile açılır…" },
      { title: "Örnek kayıt", subtitle: "Liste ve aksiyonlar yalnızca yükseltme sonrası etkindir." },
    ];

  return (
    <div className="space-y-6">
      <PremiumUpsellModal open={upsellOpen} onClose={() => setUpsellOpen(false)} feature={feature} />
      <div>
        <h2 className="font-meta text-2xl font-bold text-slate-900">{heading}</h2>
        <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">{intro}</p>
      </div>

      <div className="relative">
        <div className="pointer-events-none space-y-3 opacity-[0.38] blur-[0.3px] saturate-50" aria-hidden>
          {cards.map((c, i) => (
            <Card key={i} className={cn("p-5 sm:p-6", ROW_TONE[i % ROW_TONE.length])}>
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
                <div>
                  <p className="font-meta text-lg font-bold text-slate-900">{c.title}</p>
                  <p className="mt-2 font-sans text-sm text-slate-700">{c.subtitle}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-primary/30 bg-white/75 p-6 text-center backdrop-blur-[2px]">
          <LockGlyph className="text-primary" />
          <p className="max-w-sm font-meta text-sm font-bold text-slate-900">{upsellTitle}</p>
          <p className="max-w-md font-sans text-xs text-slate-600">{upsellBody}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="primary" size="md" onClick={() => setUpsellOpen(true)}>
          Premium’a geç
        </Button>
        <Button type="button" variant="outline" size="md" href={SETTINGS_HREF}>
          Paketleri aç
        </Button>
      </div>
    </div>
  );
}
