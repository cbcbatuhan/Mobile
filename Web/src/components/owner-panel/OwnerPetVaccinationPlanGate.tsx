"use client";

import { PetVaccinationWorkspace } from "@/components/vaccination/PetVaccinationWorkspace";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useOwnerPanelStore } from "@/stores/useOwnerPanelStore";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { getEffectivePlanType } from "@/lib/plan-gating";

export function OwnerPetVaccinationPlanGate({ petId }: { petId: string }) {
  const pets = useOwnerPanelStore((s) => s.pets);
  const planType = useUserSessionStore((s) => s.planType);
  const isPremium = getEffectivePlanType({ planType }) === "premium";
  const primaryId = pets[0]?.id;

  if (!isPremium && primaryId && petId !== primaryId) {
    return (
      <div className="space-y-6">
        <Card className="border-primary/25 bg-gradient-to-br from-primary/[0.08] to-white p-6 sm:p-8">
          <h1 className="font-meta text-xl font-bold text-slate-900">Aşı takvimi — Premium gerekli</h1>
          <p className="mt-2 font-sans text-sm text-slate-600">
            Free pakette aşı kartları ve takvim yalnızca ilk kayıtlı hayvanınız için tam yönetilebilir. Bu hayvan için
            tam erişim için Premium’a yükseltin veya ilk hayvanınızın sayfasına dönün.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button variant="primary" size="md" href="/panel/hayvan-sahibi/ayarlar#paket">
              Premium’a geç
            </Button>
            {primaryId ? (
              <Button variant="outline" size="md" href={`/panel/hayvan-sahibi/hayvanlar/${primaryId}`}>
                İlk hayvana git
              </Button>
            ) : null}
          </div>
        </Card>
      </div>
    );
  }

  return <PetVaccinationWorkspace petId={petId} panelRole="owner" />;
}
