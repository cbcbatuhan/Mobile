"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { formatDateTr } from "@/lib/format-tr";
import { todayIsoLocal } from "@/lib/vaccination-dates";
import { useVeterinarianPanelStore } from "@/stores/useVeterinarianPanelStore";
import { cn } from "@/lib/cn";
import { VaccinationStatusBadge } from "@/components/vaccination/VaccinationStatusBadge";
import { VaccinationStatusFilterChips } from "@/components/vaccination/VaccinationStatusFilterChips";
import { matchesVaccinationViewFilter, type VaccinationViewFilter } from "@/lib/vaccination-filters";
import {
  buildVetVaccinationHubRows,
  vetHubRowCalendarBucket,
  type VetVaccinationHubRow,
} from "@/lib/vet-vaccination-hub";

export function VeterinarianVaccineHubView() {
  const patients = useVeterinarianPanelStore((s) => s.patients);
  const loadPatientsFromSupabase = useVeterinarianPanelStore((s) => s.loadPatientsFromSupabase);

  const today = todayIsoLocal();
  const [vaxFilter, setVaxFilter] = useState<VaccinationViewFilter>("tumu");
  const [hubLoading, setHubLoading] = useState(true);
  const [hubError, setHubError] = useState<string | null>(null);

  const refreshHub = useCallback(async () => {
    setHubError(null);
    setHubLoading(true);
    const err = await loadPatientsFromSupabase();
    setHubLoading(false);
    if (err) setHubError(err);
  }, [loadPatientsFromSupabase]);

  useEffect(() => {
    void refreshHub();
  }, [refreshHub]);

  const allRows = useMemo(() => buildVetVaccinationHubRows(patients, today), [patients, today]);

  const rowsFiltered = useMemo(
    () =>
      allRows.filter((x) =>
        matchesVaccinationViewFilter(x.st, vaxFilter, { dueDateIso: x.dueDate, todayIso: today }),
      ),
    [allRows, vaxFilter, today],
  );

  const { overdue, todayRows, upcoming, completed } = useMemo(() => {
    const overdueR: VetVaccinationHubRow[] = [];
    const todayR: VetVaccinationHubRow[] = [];
    const upcomingR: VetVaccinationHubRow[] = [];
    const doneR: VetVaccinationHubRow[] = [];
    for (const r of rowsFiltered) {
      const b = vetHubRowCalendarBucket(r.st, r.dueDate, today);
      if (b === "gecikti") overdueR.push(r);
      else if (b === "bugun") todayR.push(r);
      else if (b === "yaklasiyor") upcomingR.push(r);
      else doneR.push(r);
    }
    return { overdue: overdueR, todayRows: todayR, upcoming: upcomingR, completed: doneR };
  }, [rowsFiltered, today]);

  if (hubLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-meta text-2xl font-bold text-slate-900">Aşı yönetimi</h1>
          <p className="mt-1 font-sans text-sm text-slate-600">Hasta ve aşı kayıtları yükleniyor…</p>
        </div>
        <Card className="border-primary/20 bg-muted/40 p-8 text-center font-sans text-sm text-slate-600">
          Veritabanından hasta listesi ve aşı kayıtları alınıyor.
        </Card>
      </div>
    );
  }

  if (hubError) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-meta text-2xl font-bold text-slate-900">Aşı yönetimi</h1>
        </div>
        <Card className="border-rose-200 bg-rose-50/60 p-6 text-center font-sans text-sm text-rose-900">
          <p>{hubError}</p>
          <Button type="button" variant="outline" size="md" className="mt-4" onClick={() => void refreshHub()}>
            Yeniden dene
          </Button>
        </Card>
      </div>
    );
  }

  const emptyNoHubRows =
    "Tarihli aşı kaydı yok. Hasta kartındaki aşı sekmesinden plan veya uygulama ekleyebilirsiniz.";
  const emptySection = "Bu grupta kayıt yok.";
  const emptyFilterNoRows = "Bu filtreye uyan kayıt yok. «Tümü» veya başka bir filtre deneyin.";

  function renderTable(
    title: string,
    rows: VetVaccinationHubRow[],
    cardClass: string,
    dateColBold?: boolean,
    emptyHint?: string,
  ) {
    const empty = emptyHint ?? (allRows.length === 0 ? emptyNoHubRows : emptySection);
    return (
      <section aria-label={title}>
        <h2 className="font-meta text-sm font-bold text-slate-800">{title}</h2>
        <Card className={cn("mt-2 overflow-x-auto p-0", cardClass)}>
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 text-xs font-meta uppercase text-slate-500">
                <th className="p-3">Hasta</th>
                <th className="p-3">Aşı</th>
                <th className="p-3">Plan / uygulama günü</th>
                <th className="p-3">Durum</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((r) => (
                  <tr key={`${r.petId}-${r.cardId}`} className="border-b border-slate-100">
                    <td className="p-3 font-medium text-slate-900">{r.petName}</td>
                    <td className="p-3">{r.vaccineName}</td>
                    <td className={cn("p-3", dateColBold && "font-semibold text-primary")}>{formatDateTr(r.dueDate)}</td>
                    <td className="p-3">
                      <VaccinationStatusBadge status={r.st} />
                    </td>
                    <td className="p-3 text-right">
                      <Link
                        className="font-meta text-xs font-bold text-primary underline"
                        href={`/panel/veteriner/hastalar/${r.petId}/asi`}
                      >
                        Aç
                      </Link>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-500">
                    {empty}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Card>
      </section>
    );
  }

  const showAllSections = vaxFilter === "tumu";
  const filteredEmptyHint = rowsFiltered.length === 0 ? emptyFilterNoRows : emptySection;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-meta text-2xl font-bold text-slate-900">Aşı yönetimi</h1>
        <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
          Yerel takvime göre gecikmiş, bugünkü, yaklaşan ve tamamlanmış aşılar hasta listenizdeki tüm tarihli kayıtlardan
          türetilir. «Tümü» dört bloğu birden gösterir; bir filtre seçildiğinde yalnızca o kategori görünür.
        </p>
        <p className="mt-1 font-sans text-xs text-slate-500">Tarih (yerel): {formatDateTr(today)}</p>
      </div>

      <div>
        <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Durum filtre</p>
        <VaccinationStatusFilterChips className="mt-2" value={vaxFilter} onChange={setVaxFilter} />
      </div>

      {showAllSections ? (
        <>
          {renderTable(
            "Gecikmiş (tarihi geçmiş, tamamlanmamış veya onay bekleyen)",
            overdue,
            "border-rose-200/90 bg-rose-50/30",
            undefined,
            allRows.length === 0 ? emptyNoHubRows : emptySection,
          )}
          {renderTable(
            "Bugünkü",
            todayRows,
            "border-2 border-primary/30 bg-primary/[0.06]",
            true,
            allRows.length === 0 ? emptyNoHubRows : emptySection,
          )}
          {renderTable(
            "Yaklaşan / planlı",
            upcoming,
            "border-amber-200/80 bg-amber-50/30",
            undefined,
            allRows.length === 0 ? emptyNoHubRows : emptySection,
          )}
          {renderTable(
            "Yapıldı / tamamlandı",
            completed,
            "border-emerald-200/80 bg-emerald-50/30",
            undefined,
            allRows.length === 0 ? emptyNoHubRows : emptySection,
          )}
        </>
      ) : vaxFilter === "gecikti" ? (
        renderTable("Gecikmiş aşılar", overdue, "border-rose-200/90 bg-rose-50/30", undefined, filteredEmptyHint)
      ) : vaxFilter === "bugun" ? (
        renderTable("Bugünkü aşılar", todayRows, "border-2 border-primary/30 bg-primary/[0.06]", true, filteredEmptyHint)
      ) : vaxFilter === "yaklasiyor" ? (
        renderTable("Yaklaşan aşılar", upcoming, "border-amber-200/80 bg-amber-50/30", undefined, filteredEmptyHint)
      ) : (
        renderTable("Yapıldı / tamamlandı", completed, "border-emerald-200/80 bg-emerald-50/30", undefined, filteredEmptyHint)
      )}
    </div>
  );
}
