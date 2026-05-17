"use client";

import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useUserSessionStore } from "@/stores/useUserSessionStore";

export function BakiciPanelHome() {
  const multiRole = useUserSessionStore((s) => s.enrolledRoles.length > 1);

  return (
    <div className="space-y-6">
      <Card className="border-primary/26 bg-gradient-to-br from-muted via-white to-primary/[0.18] p-6 shadow-xl shadow-primary/25 sm:p-8">
        <p className="font-meta text-xs font-semibold uppercase tracking-[0.22em] text-primary">
          Bakıcı paneli
        </p>
        <h1 className="mt-3 font-meta text-2xl font-bold text-slate-900 sm:text-3xl">
          Hoş geldiniz
        </h1>
        <p className="mt-3 max-w-2xl font-sans text-sm leading-relaxed text-slate-600 sm:text-base">
          Bakıcı rolü için panel burada büyüyecek. Talepler, takvim ve iletişim akışları
          ürünle birlikte eklenecek.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button href="/" variant="outline" size="lg">
            Ana sayfa
          </Button>
          {multiRole ? (
            <Button href="/giris/roller" variant="accent" size="lg">
              Rol değiştir
            </Button>
          ) : null}
        </div>
        {multiRole ? (
          <p className="mt-6 font-meta text-xs text-slate-500">
            Çoklu rol oturumunda hızlı geçiş için{" "}
            <Link href="/giris/roller" className="font-semibold text-primary underline-offset-2 hover:underline">
              rol seçimine
            </Link>{" "}
            dönebilirsiniz.
          </p>
        ) : null}
      </Card>
    </div>
  );
}
