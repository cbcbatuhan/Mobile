"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const ITEMS = [
  { href: "/panel/bakici", label: "Özet", match: (p: string) => p === "/panel/bakici" },
  { href: "/panel/bakici/profil", label: "Profil", match: (p: string) => p.startsWith("/panel/bakici/profil") },
  { href: "/panel/bakici/hizmetler", label: "Hizmetler", match: (p: string) => p.startsWith("/panel/bakici/hizmetler") },
  { href: "/panel/bakici/musaitlik", label: "Müsaitlik", match: (p: string) => p.startsWith("/panel/bakici/musaitlik") },
  { href: "/panel/bakici/talepler", label: "Talepler", match: (p: string) => p.startsWith("/panel/bakici/talepler") },
  { href: "/panel/bakici/mesajlar", label: "Mesajlar", match: (p: string) => p.startsWith("/panel/bakici/mesajlar") },
  { href: "/panel/bakici/degerlendirmeler", label: "Değerlendirmeler", match: (p: string) => p.startsWith("/panel/bakici/degerlendirmeler") },
  { href: "/panel/bakici/destek", label: "Destek", match: (p: string) => p.startsWith("/panel/bakici/destek") },
  { href: "/panel/bakici/sikayet", label: "Şikayet", match: (p: string) => p.startsWith("/panel/bakici/sikayet") },
  { href: "/panel/bakici/ucret-ve-kosullar", label: "Ücret & koşullar", match: (p: string) => p.startsWith("/panel/bakici/ucret-ve-kosullar") },
  { href: "/panel/bakici/guven", label: "Güven", match: (p: string) => p.startsWith("/panel/bakici/guven") },
  { href: "/panel/bakici/ayarlar", label: "Ayarlar", match: (p: string) => p.startsWith("/panel/bakici/ayarlar") },
];

export function CaregiverSubNav() {
  const pathname = usePathname();
  return (
    <nav
      className="flex w-full min-w-0 max-w-full flex-wrap gap-2"
      aria-label="Bakıcı panel menüsü"
    >
      {ITEMS.map((item) => {
        const active = item.match(pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "whitespace-nowrap rounded-full border px-3 py-2 font-meta text-xs font-semibold transition sm:text-sm",
              active
                ? "border-primary bg-primary text-white shadow-md shadow-primary/20"
                : "border-primary/15 bg-white text-slate-700 hover:border-primary/30 hover:bg-muted/60",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
