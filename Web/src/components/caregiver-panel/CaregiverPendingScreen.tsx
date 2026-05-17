"use client";

import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

type Props = { kind: "pending" | "rejected" };

/**
 * Veteriner ekranıyla aynı sözleşme: yönetici onayı mock.
 */
export function CaregiverPendingScreen({ kind }: Props) {
  const setStatus = useUserSessionStore((s) => s.setCaregiverAccessStatus);
  return (
    <div className="mx-auto w-full min-w-0 max-w-2xl px-4 py-12 sm:py-20">
      <Card className="border-primary/25 bg-white p-8 sm:p-10">
        {kind === "pending" ? (
          <>
            <p className="font-meta text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">Onay bekleniyor</p>
            <h1 className="mt-3 font-meta text-2xl font-bold text-slate-900">Bakıcı profili inceleniyor</h1>
            <p className="mt-4 font-sans text-sm leading-relaxed text-slate-600">
              Kimlik / güven belgeleri yalnızca inceleme içindir; detay bu panelde tutulmaz. Onay sonrası tam
              hizmet akışı açılır (üretim senaryosu).
            </p>
            <p className="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/60 px-4 py-3 font-sans text-sm text-amber-950">
              Demo: aşağıdaki düğme yönetici onayını simüle eder.
            </p>
            <div className="mt-8">
              <Button type="button" variant="accent" size="lg" onClick={() => setStatus("approved")}>
                Mock: Yönetici onayı (demo)
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="font-meta text-xs font-semibold uppercase tracking-[0.2em] text-rose-700">Başvuru sonucu</p>
            <h1 className="mt-3 font-meta text-2xl font-bold text-slate-900">Bakıcı başvurusu uygun bulunamadı</h1>
            <p className="mt-4 font-sans text-sm leading-relaxed text-slate-600">İtiraz / yeniden başvuru: destek hattı (mock).</p>
          </>
        )}
      </Card>
    </div>
  );
}
