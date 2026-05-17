"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { PremiumUpsellModal } from "@/components/plan/PremiumUpsellModal";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { getEffectivePlanType, type OwnerUpsellFeature } from "@/lib/plan-gating";
import { cn } from "@/lib/cn";

const ITEMS = [
  { href: "/panel/hayvan-sahibi", label: "Özet", match: (p: string) => p === "/panel/hayvan-sahibi" },
  { href: "/panel/hayvan-sahibi/hayvanlar", label: "Hayvanlarım", match: (p: string) => p.startsWith("/panel/hayvan-sahibi/hayvanlar") },
  { href: "/panel/hayvan-sahibi/veterinerler", label: "Veterinerler", match: (p: string) => p.startsWith("/panel/hayvan-sahibi/veterinerler") },
  { href: "/panel/hayvan-sahibi/randevular", label: "Randevular", match: (p: string) => p.startsWith("/panel/hayvan-sahibi/randevular") },
  { href: "/panel/hayvan-sahibi/bakicilar", label: "Bakıcılar", match: (p: string) => p.startsWith("/panel/hayvan-sahibi/bakicilar") },
  { href: "/panel/hayvan-sahibi/favoriler", label: "Favorilerim", match: (p: string) => p.startsWith("/panel/hayvan-sahibi/favoriler") },
  { href: "/panel/hayvan-sahibi/degerlendirmeler", label: "Değerlendirmeler", match: (p: string) => p.startsWith("/panel/hayvan-sahibi/degerlendirmeler") },
  { href: "/panel/hayvan-sahibi/mesajlar", label: "Mesajlar", match: (p: string) => p.startsWith("/panel/hayvan-sahibi/mesajlar") },
  { href: "/panel/hayvan-sahibi/bakim-talepleri", label: "Bakım talepleri", match: (p: string) => p.startsWith("/panel/hayvan-sahibi/bakim-talepleri") },
  { href: "/panel/hayvan-sahibi/destek", label: "Destek", match: (p: string) => p.startsWith("/panel/hayvan-sahibi/destek") },
  { href: "/panel/hayvan-sahibi/sikayet", label: "Şikayet", match: (p: string) => p.startsWith("/panel/hayvan-sahibi/sikayet") },
  { href: "/panel/hayvan-sahibi/ayarlar", label: "Hesap ayarları", match: (p: string) => p.startsWith("/panel/hayvan-sahibi/ayarlar") },
] as const;

/** Menüde görünür; Free iken tıklanınca upsell (doğrudan sayfaya gitmez). */
const PREMIUM_NAV: Partial<Record<(typeof ITEMS)[number]["href"], OwnerUpsellFeature>> = {
  "/panel/hayvan-sahibi/randevular": "owner_appointments",
  "/panel/hayvan-sahibi/bakim-talepleri": "owner_care_requests",
  "/panel/hayvan-sahibi/mesajlar": "messages",
};

function LockIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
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

export function OwnerSubNav() {
  const pathname = usePathname();
  const planType = useUserSessionStore((s) => s.planType);
  const isPremium = useMemo(() => getEffectivePlanType({ planType }) === "premium", [planType]);
  const [upsell, setUpsell] = useState<OwnerUpsellFeature | null>(null);

  return (
    <>
      <PremiumUpsellModal open={upsell !== null} onClose={() => setUpsell(null)} feature={upsell ?? "messages"} />
      <nav
        className="flex w-full min-w-0 max-w-full flex-wrap gap-2"
        aria-label="Panel menüsü"
      >
        {ITEMS.map((item) => {
          const active = item.match(pathname);
          const gated = !isPremium && PREMIUM_NAV[item.href];

          const pillClass = cn(
            "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-4 py-2 font-meta text-xs font-semibold transition sm:text-sm",
            active
              ? "border-primary bg-primary text-white shadow-md shadow-primary/20"
              : "border-primary/15 bg-white text-slate-700 hover:border-primary/30 hover:bg-muted/60",
            gated && !active && "border-amber-200/90 bg-amber-50/80 text-slate-800",
          );

          if (gated) {
            return (
              <button
                key={item.href}
                type="button"
                className={pillClass}
                title="Premium özelliği. Paketinizi yükseltmek için tıklayın."
                aria-current={active ? "page" : undefined}
                onClick={() => setUpsell(PREMIUM_NAV[item.href]!)}
              >
                {item.label}
                <LockIcon className={active ? "text-white/90" : "text-amber-700"} />
              </button>
            );
          }

          return (
            <Link key={item.href} href={item.href} className={pillClass} aria-current={active ? "page" : undefined}>
              {item.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
