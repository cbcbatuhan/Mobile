"use client";

import Link from "next/link";
import { useEffect } from "react";
import { BrandName } from "@/components/ui/BrandName";
import { Button } from "@/components/ui/Button";
import { LogoIcon } from "@/components/ui/LogoIcon";
import { useLandingUiStore } from "@/stores/useLandingUiStore";
import { cn } from "@/lib/cn";

const nav = [
  { href: "#hakkimizda", label: "Hakkımızda" },
  { href: "#ne-yapiyoruz", label: "Ne Yapıyoruz" },
  { href: "#amacimiz", label: "Amacımız" },
  { href: "#ozellikler", label: "Özellikler" },
  { href: "#paketler", label: "Ayrıcalıklar" },
  { href: "#guven", label: "Güven" },
];

export function LandingHeader() {
  const mobileMenuOpen = useLandingUiStore((s) => s.mobileMenuOpen);
  const setMobileMenuOpen = useLandingUiStore((s) => s.setMobileMenuOpen);
  const toggleMobileMenu = useLandingUiStore((s) => s.toggleMobileMenu);

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  return (
    <header className="sticky top-0 z-50 border-b border-primary/10 bg-white/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2 text-primary"
          onClick={() => setMobileMenuOpen(false)}
        >
          <LogoIcon />
          <BrandName className="text-xl font-semibold tracking-tight sm:text-2xl" />
        </Link>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Ana menü">
          {nav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="font-meta text-sm font-medium text-slate-600 transition hover:text-primary"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Button href="/giris" variant="ghost" size="md">
            Giriş
          </Button>
          <Button href="/kayit" variant="accent" size="md">
            Kayıt Ol
          </Button>
        </div>

        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-primary/15 text-slate-700 md:hidden"
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-menu"
          onClick={toggleMobileMenu}
        >
          <span className="sr-only">Menüyü aç veya kapat</span>
          <span className="relative block h-3.5 w-5">
            <span
              className={cn(
                "absolute left-0 top-0 h-0.5 w-full rounded-full bg-slate-800 transition",
                mobileMenuOpen && "translate-y-1.5 rotate-45",
              )}
            />
            <span
              className={cn(
                "absolute left-0 top-1.5 h-0.5 w-full rounded-full bg-slate-800 transition",
                mobileMenuOpen && "opacity-0",
              )}
            />
            <span
              className={cn(
                "absolute left-0 top-3 h-0.5 w-full rounded-full bg-slate-800 transition",
                mobileMenuOpen && "-translate-y-1.5 -rotate-45",
              )}
            />
          </span>
        </button>
      </div>

      <div
        id="mobile-menu"
        className={cn(
          "border-t border-primary/10 bg-white md:hidden",
          mobileMenuOpen ? "block" : "hidden",
        )}
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 sm:px-6">
          {nav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-xl px-3 py-3 font-meta text-sm font-medium text-slate-700 hover:bg-muted"
              onClick={() => setMobileMenuOpen(false)}
            >
              {item.label}
            </a>
          ))}
          <div className="mt-3 flex flex-col gap-2 border-t border-primary/10 pt-4">
            <Button href="/giris" variant="outline" size="lg">
              Giriş
            </Button>
            <Button href="/kayit" variant="accent" size="lg">
              Kayıt Ol
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
