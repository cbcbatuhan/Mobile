"use client";

import Link from "next/link";

/** Üçüncü parti reklam değil; Premium teşvik placeholder’ı */
export function FreeInternalAdBanner() {
  return (
    <aside
      className="mt-8 rounded-2xl border border-dashed border-primary/35 bg-gradient-to-r from-primary/[0.12] via-white to-accent/[0.15] p-4 shadow-inner sm:p-5"
      aria-label="AnimaBuddy Premium tanıtımı"
    >
      <p className="font-meta text-xs font-bold uppercase tracking-wide text-primary">AnimaBuddy içi</p>
      <p className="mt-1 font-meta text-base font-bold text-slate-900">Premium ile sınırsız kullanın</p>
      <p className="mt-2 max-w-2xl font-sans text-sm text-slate-600">
        Reklamlar yerine: mesajlaşma, veteriner bağlantısı, çoklu hayvan, gelişmiş arama ve öncelikli destek — tek pakette.
      </p>
      <Link
        href="/panel/hayvan-sahibi/ayarlar#paket"
        className="mt-3 inline-flex font-meta text-sm font-semibold text-primary underline-offset-2 hover:underline"
      >
        Paketleri incele →
      </Link>
    </aside>
  );
}
