"use client";

import { useState } from "react";
import { TextAreaField } from "@/components/form/TextAreaField";
import { TextField } from "@/components/form/TextField";
import { Card } from "@/components/ui/Card";
import { useCaregiverPanelStore } from "@/stores/useCaregiverPanelStore";
import { cn } from "@/lib/cn";

const TABS = [
  { id: "rates", label: "Ücret özeti" },
  { id: "pets", label: "Hayvan tercihleri" },
  { id: "conditions", label: "Bakım koşulları" },
  { id: "area", label: "Hizmet alanı" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function CaregiverPricingView() {
  const plan = useCaregiverPanelStore((s) => s.plan);
  const patchPlan = useCaregiverPanelStore((s) => s.patchPlan);
  const [tab, setTab] = useState<TabId>("rates");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-meta text-2xl font-bold text-slate-900">Ücret ve koşullar</h1>
        <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
          Detaylı fiyatlar her hizmet kartında; burada genel ücret notları, kabul ettiğiniz hayvan profili, bakım
          şartları ve hizmet yarıçapınızı tek merkezde tutun.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-primary/10 pb-3">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "rounded-full px-4 py-2 font-meta text-sm font-semibold transition",
              tab === t.id
                ? "bg-primary text-white shadow-md shadow-primary/20"
                : "bg-white text-slate-700 ring-1 ring-primary/15 hover:bg-muted/60",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "rates" ? (
        <Card className="border-primary/22 bg-gradient-to-br from-white to-muted p-5 sm:p-6">
          <p className="font-meta text-sm font-bold text-slate-900">Genel ücret notları</p>
          <p className="mt-2 font-sans text-sm text-slate-600">
            Hafta sonu, mesai dışı veya özel gün ekleri gibi genel kuralları yazın; kalem bazlı fiyatlar Hizmetler
            sekmesindedir.
          </p>
          <div className="mt-4">
            <TextAreaField
              label="Ücret politikası"
              name="baseRates"
              rows={6}
              value={plan.baseRatesNote}
              onChange={(e) => patchPlan({ baseRatesNote: e.target.value })}
            />
          </div>
        </Card>
      ) : null}

      {tab === "pets" ? (
        <Card className="border-primary/22 bg-white p-5 sm:p-6">
          <p className="font-meta text-sm font-bold text-slate-900">Kabul edilen hayvan profili</p>
          <p className="mt-2 font-sans text-sm text-slate-600">Irk boyutu, yaş aralığı veya tür kısıtlarınız.</p>
          <div className="mt-4">
            <TextAreaField
              label="Hayvan tercihleri"
              name="petSizes"
              rows={6}
              value={plan.acceptedPetSizes}
              onChange={(e) => patchPlan({ acceptedPetSizes: e.target.value })}
            />
          </div>
        </Card>
      ) : null}

      {tab === "conditions" ? (
        <Card className="border-primary/22 bg-gradient-to-br from-muted via-white to-primary/[0.12] p-5 sm:p-6">
          <p className="font-meta text-sm font-bold text-slate-900">Bakım koşulları</p>
          <p className="mt-2 font-sans text-sm text-slate-600">
            Aşı, sağlık belgesi, davranış veya ev kuralları gibi ön koşullarınızı net yazın.
          </p>
          <div className="mt-4">
            <TextAreaField
              label="Koşullar ve beklentiler"
              name="careCond"
              rows={7}
              value={plan.careConditions}
              onChange={(e) => patchPlan({ careConditions: e.target.value })}
            />
          </div>
        </Card>
      ) : null}

      {tab === "area" ? (
        <Card className="border-primary/22 bg-white p-5 sm:p-6">
          <p className="font-meta text-sm font-bold text-slate-900">Hizmet alanı</p>
          <p className="mt-2 font-sans text-sm text-slate-600">
            Tek bir sayısal yarıçap + profildeki bölge metni birlikte kullanılabilir (API’de birleştirilebilir).
          </p>
          <div className="mt-4 max-w-md">
            <TextField
              label="Hizmet yarıçapı (km)"
              name="radius"
              inputMode="decimal"
              value={plan.serviceRadiusKm}
              onChange={(e) => patchPlan({ serviceRadiusKm: e.target.value })}
            />
          </div>
        </Card>
      ) : null}
    </div>
  );
}
