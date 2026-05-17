"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const ITEMS = [
  { href: "/panel/veteriner", label: "Özet", match: (p: string) => p === "/panel/veteriner" },
  { href: "/panel/veteriner/baglantilar", label: "Bağlantılarım", match: (p: string) => p.startsWith("/panel/veteriner/baglantilar") },
  { href: "/panel/veteriner/hastalar", label: "Hastalar", match: (p: string) => p.startsWith("/panel/veteriner/hastalar") },
  { href: "/panel/veteriner/asilar", label: "Aşı yönetimi", match: (p: string) => p === "/panel/veteriner/asilar" },
  { href: "/panel/veteriner/randevu", label: "Randevular", match: (p: string) => p.startsWith("/panel/veteriner/randevu") },
  { href: "/panel/veteriner/mesajlar", label: "Mesajlar", match: (p: string) => p.startsWith("/panel/veteriner/mesajlar") },
  { href: "/panel/veteriner/raporlar", label: "Raporlar", match: (p: string) => p.startsWith("/panel/veteriner/raporlar") },
  { href: "/panel/veteriner/analiz", label: "Analiz", match: (p: string) => p.startsWith("/panel/veteriner/analiz") },
  { href: "/panel/veteriner/profil", label: "Profil & klinik", match: (p: string) => p.startsWith("/panel/veteriner/profil") },
  { href: "/panel/veteriner/ayarlar", label: "Hesap ayarları", match: (p: string) => p.startsWith("/panel/veteriner/ayarlar") },
  { href: "/panel/veteriner/destek", label: "Destek", match: (p: string) => p.startsWith("/panel/veteriner/destek") },
  { href: "/panel/veteriner/sikayet", label: "Şikayet", match: (p: string) => p.startsWith("/panel/veteriner/sikayet") },
];

export function VeterinarianSubNav() {
  const pathname = usePathname();
  return (
    <nav
      className="flex w-full min-w-0 max-w-full flex-wrap gap-2"
      aria-label="Veteriner panel menüsü"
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
