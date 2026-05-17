"use client";

import { Card } from "@/components/ui/Card";

type Props = {
  kind: "pending" | "rejected";
};

export function VeterinarianPendingScreen({ kind }: Props) {
  return (
    <div className="mx-auto w-full min-w-0 max-w-2xl px-4 py-12 sm:py-20">
      <Card className="border-primary/25 bg-white p-8 sm:p-10">
        {kind === "pending" ? (
          <>
            <p className="font-meta text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">Onay bekleniyor</p>
            <h1 className="mt-3 font-meta text-2xl font-bold text-slate-900">Hesabınız inceleniyor</h1>
            <p className="mt-4 font-sans text-sm leading-relaxed text-slate-600">
              Klinik ve kimlik belgeleriniz yalnızca yönetici incelemesi içindir; belge içeriği panelde
              tutulmaz. Onaylandığında e-posta ve uygulama bildirimi ile haber verilir (üretim senaryosu).
            </p>
            <p className="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/60 px-4 py-3 font-sans text-sm text-amber-950">
              Tam klinik akışa geçmek için yönetici onayı gerekir. Yönetici{" "}
              <code className="rounded bg-white/80 px-1">access_status</code> alanını onayladığında sayfayı yenileyin
              veya tekrar giriş yapın; oturum Supabase verisiyle güncellenir.
            </p>
          </>
        ) : (
          <>
            <p className="font-meta text-xs font-semibold uppercase tracking-[0.2em] text-rose-700">Başvuru sonucu</p>
            <h1 className="mt-3 font-meta text-2xl font-bold text-slate-900">Başvurunuz uygun bulunamadı</h1>
            <p className="mt-4 font-sans text-sm leading-relaxed text-slate-600">
              Detay ve itiraz süreçleri destek hattı üzerinden yürütülür.
            </p>
          </>
        )}
      </Card>
    </div>
  );
}
