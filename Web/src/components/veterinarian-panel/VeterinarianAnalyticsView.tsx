"use client";

import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import { TextField } from "@/components/form/TextField";
import { QuickComplaintModal } from "@/components/panels/QuickComplaintModal";
import { useVeterinarianPanelStore } from "@/stores/useVeterinarianPanelStore";
import { formatDateTr, formatDateTimeTr } from "@/lib/format-tr";
import { Button } from "@/components/ui/Button";

const DOW_TR = ["", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

function dowLabel(dow: number): string {
  if (dow >= 1 && dow <= 7) return DOW_TR[dow] ?? String(dow);
  return String(dow);
}

function hourRangeLabel(hourStart: number): string {
  const a = String(hourStart).padStart(2, "0");
  const b = String(hourStart + 2).padStart(2, "0");
  return `${a}:00–${b}:00`;
}

function pct(part: number, total: number): string {
  if (total <= 0) return "0";
  return ((100 * part) / total).toFixed(1);
}

function warningKindLabel(kind: string): string {
  if (kind === "contact") return "İletişim";
  if (kind === "patient") return "Hasta bilgisi";
  if (kind === "health") return "Sağlık notu";
  if (kind === "vaccine") return "Aşı";
  if (kind === "linked_pet") return "Bağlı hayvan";
  return kind;
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <p className="font-meta text-sm font-bold text-slate-900">{children}</p>;
}

function EmptyHint({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-sm text-slate-500">{children}</p>;
}

function LoadingBlock() {
  return (
    <div className="mt-3 space-y-2" aria-hidden>
      <div className="h-4 w-full max-w-lg animate-pulse rounded bg-slate-200" />
      <div className="h-4 w-full max-w-md animate-pulse rounded bg-slate-200" />
      <div className="h-4 w-full max-w-sm animate-pulse rounded bg-slate-200" />
    </div>
  );
}

export function VeterinarianAnalyticsView() {
  const reviews = useVeterinarianPanelStore((s) => s.reviews);
  const stats = useVeterinarianPanelStore((s) => s.stats);
  const vetAnalytics = useVeterinarianPanelStore((s) => s.vetAnalytics);
  const vetAnalyticsLoading = useVeterinarianPanelStore((s) => s.vetAnalyticsLoading);
  const vetAnalyticsError = useVeterinarianPanelStore((s) => s.vetAnalyticsError);
  const loadVetAnalytics = useVeterinarianPanelStore((s) => s.loadVetAnalyticsFromSupabase);
  const setReply = useVeterinarianPanelStore((s) => s.setReviewReply);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [reportReviewId, setReportReviewId] = useState<string | null>(null);
  const [diseaseWindow, setDiseaseWindow] = useState<7 | 30>(30);

  useEffect(() => {
    void loadVetAnalytics();
  }, [loadVetAnalytics]);

  const reportReview = reportReviewId ? reviews.find((x) => x.id === reportReviewId) : null;
  const avg = reviews.length
    ? (reviews.reduce((a, r) => a + r.rating, 0) / reviews.length).toFixed(1)
    : "—";

  const a = vetAnalytics;
  const diseases = diseaseWindow === 7 ? a?.diseases7 ?? [] : a?.diseases30 ?? [];
  const apSt = a?.appointmentStatus;
  const maxWeekly = useMemo(() => {
    const s = a?.newConnections.weeklySeries ?? [];
    return Math.max(1, ...s.map((x) => x.count));
  }, [a?.newConnections.weeklySeries]);

  const trendDelta = useMemo(() => {
    const t = a?.ratingTrend ?? [];
    if (t.length < 2) return null;
    const first = t[0]?.avgRating;
    const last = t[t.length - 1]?.avgRating;
    if (first == null || last == null) return null;
    const d = Math.round((last - first) * 100) / 100;
    return { d, up: d > 0, flat: d === 0 };
  }, [a?.ratingTrend]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-meta text-2xl font-bold text-slate-900">Değerlendirme & performans</h1>
        <p className="mt-1 font-sans text-sm text-slate-600">
          Özet kartlar panel özetinden; analiz blokları tek RPC ile veritabanından hesaplanır.
        </p>
      </div>

      {vetAnalyticsError ? (
        <Card className="border-red-200 bg-red-50/80 p-4 text-sm text-red-800">{vetAnalyticsError}</Card>
      ) : null}

      {vetAnalyticsLoading && !a ? (
        <p className="text-sm text-slate-600">Analiz verileri yükleniyor…</p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-primary/20 p-4 text-center">
          <p className="font-mono text-3xl font-bold text-primary">{avg}</p>
          <p className="text-xs text-slate-600">Ortalama puan (yorumlar)</p>
        </Card>
        <Card className="border-primary/20 p-4 text-center">
          <p className="font-mono text-3xl font-bold text-primary">{stats.todayPatientCount}</p>
          <p className="text-xs text-slate-600">Bugünkü randevu</p>
        </Card>
        <Card className="border-primary/20 p-4 text-center">
          <p className="font-mono text-3xl font-bold text-primary">{stats.weekVaccinationCount}</p>
          <p className="text-xs text-slate-600">Bu hafta yapılacak aşı (takvim haftası)</p>
        </Card>
        <Card className="border-primary/20 p-4 text-center">
          <p className="font-mono text-3xl font-bold text-primary">{a?.activePatients30d ?? (vetAnalyticsLoading ? "…" : "—")}</p>
          <p className="text-xs text-slate-600">Aktif hasta (son 30 gün)</p>
        </Card>
      </div>

      <Card className="border-slate-200 p-5">
        <SectionTitle>Hasta tür dağılımı (klinik kayıt)</SectionTitle>
        {stats.topConditions.length ? (
          <ul className="mt-2 space-y-1 text-sm text-slate-700">
            {stats.topConditions.map((c) => (
              <li key={c.label}>
                {c.label} <span className="text-slate-400">({c.count})</span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyHint>Bu özet için tür dağılımı bulunmuyor.</EmptyHint>
        )}
      </Card>

      <Card className="border-slate-200 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionTitle>En sık gelen hastalıklar (muayene tanısı)</SectionTitle>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="md" variant={diseaseWindow === 7 ? "primary" : "outline"} onClick={() => setDiseaseWindow(7)}>
              Son 7 gün
            </Button>
            <Button type="button" size="md" variant={diseaseWindow === 30 ? "primary" : "outline"} onClick={() => setDiseaseWindow(30)}>
              Son 30 gün
            </Button>
          </div>
        </div>
        {!a && vetAnalyticsLoading ? (
          <LoadingBlock />
        ) : diseases.length ? (
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-slate-700">
            {diseases.map((row, i) => (
              <li key={`${row.label}-${i}`}>
                <span className="font-medium capitalize">{row.label}</span>{" "}
                <span className="text-slate-400">({row.count} kayıt)</span>
              </li>
            ))}
          </ol>
        ) : (
          <EmptyHint>Seçilen dönemde yeterli tanı metni olan muayene kaydı yok.</EmptyHint>
        )}
      </Card>

      <Card className="border-slate-200 p-5">
        <SectionTitle>Randevu durumu analizi (son 180 gün)</SectionTitle>
        <p className="mt-1 text-xs text-slate-500">
          “Kaçırılan” için onaylı ancak başlangıç saatinden 24 saat geçmiş randevular tahmini olarak sayılır; gerçek no-show
          işaretiniz yoksa yalnızca sezgisel bir üst sınırdır.
        </p>
        {!a && vetAnalyticsLoading ? (
          <LoadingBlock />
        ) : apSt && apSt.total > 0 ? (
          <ul className="mt-3 space-y-2 text-sm text-slate-700">
            <li className="flex justify-between gap-2">
              <span>Onaylı</span>
              <span>
                {apSt.confirmed} <span className="text-slate-400">({pct(apSt.confirmed, apSt.total)}%)</span>
              </span>
            </li>
            <li className="flex justify-between gap-2">
              <span>Bekleyen</span>
              <span>
                {apSt.pending} <span className="text-slate-400">({pct(apSt.pending, apSt.total)}%)</span>
              </span>
            </li>
            <li className="flex justify-between gap-2">
              <span>İptal</span>
              <span>
                {apSt.cancelled} <span className="text-slate-400">({pct(apSt.cancelled, apSt.total)}%)</span>
              </span>
            </li>
            <li className="flex justify-between gap-2">
              <span>Red</span>
              <span>
                {apSt.rejected} <span className="text-slate-400">({pct(apSt.rejected, apSt.total)}%)</span>
              </span>
            </li>
            <li className="flex justify-between gap-2 border-t border-slate-100 pt-2">
              <span>Kaçırılan (tahmini)</span>
              <span>
                {apSt.missedStaleConfirmed}{" "}
                <span className="text-slate-400">
                  ({pct(apSt.missedStaleConfirmed, apSt.total)}% toplam kayıtlara göre)
                </span>
              </span>
            </li>
          </ul>
        ) : (
          <EmptyHint>Randevu kaydı yok veya tüm dönem için toplam sıfır.</EmptyHint>
        )}
      </Card>

      <Card className="border-slate-200 p-5">
        <SectionTitle>Yoğun gün ve saat analizi</SectionTitle>
        <p className="mt-1 text-xs text-slate-500">Son 120 gün; ISO hafta günü (1=Pzt) ve 2 saatlik dilimler.</p>
        {!a && vetAnalyticsLoading ? (
          <LoadingBlock />
        ) : a && a.busyDayHour.length ? (
          <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
            {a.busyDayHour.map((row, i) => (
              <li key={`${row.dow}-${row.hourStart}-${i}`} className="flex justify-between gap-2">
                <span>
                  {dowLabel(row.dow)} · {hourRangeLabel(row.hourStart)}
                </span>
                <span className="font-mono text-slate-600">{row.count}</span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyHint>Yeterli randevu verisi yok.</EmptyHint>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-slate-200 p-5">
          <SectionTitle>Tekrar gelen hasta oranı</SectionTitle>
          <p className="mt-1 text-xs text-slate-500">Randevu veya muayene kaydı olan benzersiz hayvanlar; 2+ temas “tekrar” sayılır.</p>
          {!a && vetAnalyticsLoading ? (
            <LoadingBlock />
          ) : a ? (
            <dl className="mt-3 space-y-1 text-sm text-slate-700">
              <div className="flex justify-between">
                <dt>Tekrar oranı</dt>
                <dd className="font-mono font-semibold text-primary">{a.repeatPatient.ratePercent}%</dd>
              </div>
              <div className="flex justify-between">
                <dt>Tekrarlayan hayvan</dt>
                <dd className="font-mono">{a.repeatPatient.repeatPets}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Toplam (benzersiz)</dt>
                <dd className="font-mono">{a.repeatPatient.totalPets}</dd>
              </div>
            </dl>
          ) : (
            <EmptyHint>Veri yok.</EmptyHint>
          )}
        </Card>
        <Card className="border-slate-200 p-5">
          <SectionTitle>Aşı tamamlama oranı</SectionTitle>
          <p className="mt-1 text-xs text-slate-500">Klinik hastanızdaki kayıtlar: tamamlanmış / (açık plan + tamamlanmış).</p>
          {!a && vetAnalyticsLoading ? (
            <LoadingBlock />
          ) : a ? (
            <dl className="mt-3 space-y-1 text-sm text-slate-700">
              <div className="flex justify-between">
                <dt>Tamamlanma</dt>
                <dd className="font-mono font-semibold text-primary">{a.vaccinationCompletion.ratePercent}%</dd>
              </div>
              <div className="flex justify-between">
                <dt>Tamamlanan</dt>
                <dd className="font-mono">{a.vaccinationCompletion.completed}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Açık plan</dt>
                <dd className="font-mono">{a.vaccinationCompletion.openScheduled}</dd>
              </div>
            </dl>
          ) : (
            <EmptyHint>Veri yok.</EmptyHint>
          )}
        </Card>
      </div>

      <Card className="border-slate-200 p-5">
        <SectionTitle>Kritik hasta takibi</SectionTitle>
        {!a && vetAnalyticsLoading ? (
          <LoadingBlock />
        ) : a && a.criticalPatients.count > 0 ? (
          <>
            <p className="mt-2 text-sm text-slate-700">
              Kritik işaretli hasta: <span className="font-mono font-semibold">{a.criticalPatients.count}</span>
            </p>
            <ul className="mt-3 space-y-2 text-sm text-slate-700">
              {a.criticalPatients.items.map((p) => (
                <li key={p.clinicRecordId} className="rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2">
                  <p className="font-medium text-slate-900">
                    <span className="text-slate-500">Hasta:</span> {p.petName}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-800">
                    <span className="text-slate-500">Sahip:</span> {p.ownerName}
                  </p>
                  {p.species ? <p className="mt-0.5 text-xs text-slate-600">Tür: {p.species}</p> : null}
                  <p className="mt-1 text-xs text-slate-600">
                    Son işlem: {p.lastActionKind === "randevu" ? "Randevu" : p.lastActionKind === "muayene" ? "Muayene" : p.lastActionKind}
                    {p.lastActionAt ? ` · ${formatDateTimeTr(p.lastActionAt)}` : " · —"}
                  </p>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <EmptyHint>Kritik işaretli hasta yok veya liste boş.</EmptyHint>
        )}
      </Card>

      <Card className="border-slate-200 p-5">
        <SectionTitle>Ortalama değerlendirme trendi</SectionTitle>
        <p className="mt-1 text-xs text-slate-500">Yayınlanmış yorumlar; aylık, son 6 ay.</p>
        {!a && vetAnalyticsLoading ? (
          <LoadingBlock />
        ) : a && a.ratingTrend.length ? (
          <>
            {trendDelta && !trendDelta.flat ? (
              <p className="mt-2 text-sm text-slate-700">
                Dönem başına göre ortalama puan{" "}
                <span className={trendDelta.up ? "font-semibold text-emerald-700" : "font-semibold text-amber-800"}>
                  {trendDelta.up ? "↑" : "↓"} {Math.abs(trendDelta.d)}
                </span>
              </p>
            ) : null}
            <ul className="mt-2 space-y-1 text-sm text-slate-700">
              {a.ratingTrend.map((row) => (
                <li key={row.periodStart} className="flex justify-between gap-2">
                  <span>{formatDateTr(row.periodStart)}</span>
                  <span>
                    <span className="font-mono">{row.avgRating}</span>
                    <span className="text-slate-400"> ({row.count})</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <EmptyHint>Son 6 ayda yayınlanmış değerlendirme yok.</EmptyHint>
        )}
      </Card>

      <Card className="border-slate-200 p-5">
        <SectionTitle>Yeni bağlantı analizi</SectionTitle>
        <p className="mt-1 text-xs text-slate-500">Aktif sahip bağlantıları; bu hafta / bu ay ve son 8 hafta.</p>
        {!a && vetAnalyticsLoading ? (
          <LoadingBlock />
        ) : a ? (
          <div className="mt-3 space-y-4">
            <dl className="flex flex-wrap gap-6 text-sm text-slate-700">
              <div>
                <dt className="text-xs text-slate-500">Bu hafta</dt>
                <dd className="font-mono text-xl font-semibold text-primary">{a.newConnections.thisWeek}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Bu ay</dt>
                <dd className="font-mono text-xl font-semibold text-primary">{a.newConnections.thisMonth}</dd>
              </div>
            </dl>
            {a.newConnections.weeklySeries.length ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-600">Haftalık seri</p>
                <ul className="space-y-1.5">
                  {a.newConnections.weeklySeries.map((w) => (
                    <li key={w.weekStart} className="flex items-center gap-2 text-xs text-slate-700">
                      <span className="w-24 shrink-0">{formatDateTr(w.weekStart)}</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-primary/70"
                          style={{ width: `${Math.round((100 * w.count) / maxWeekly)}%` }}
                        />
                      </div>
                      <span className="w-6 shrink-0 text-right font-mono">{w.count}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <EmptyHint>Haftalık seri için veri yok.</EmptyHint>
            )}
          </div>
        ) : (
          <EmptyHint>Veri yok.</EmptyHint>
        )}
      </Card>

      <Card className="border-amber-200/80 bg-amber-50/40 p-5">
        <SectionTitle>Yaklaşan yoğunluk uyarısı</SectionTitle>
        <p className="mt-1 text-xs text-slate-600">Önümüzdeki 7 gün; aynı saat diliminde 3+ bekleyen veya onaylı randevu.</p>
        {!a && vetAnalyticsLoading ? (
          <LoadingBlock />
        ) : a && a.congestionWarnings.length ? (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-800">
            {a.congestionWarnings.map((w, i) => (
              <li key={`${w.slotDate}-${w.hourLabel}-${i}`}>{w.message}</li>
            ))}
          </ul>
        ) : (
          <EmptyHint>Önümüzdeki hafta için yoğunluk uyarısı yok.</EmptyHint>
        )}
      </Card>

      <Card className="border-slate-200 p-5">
        <SectionTitle>Eksik profil / veri uyarıları</SectionTitle>
        <p className="mt-1 text-xs text-slate-500">Manuel hasta ve bağlı hayvan kayıtlarında eksik alanlar (örnek küme).</p>
        {!a && vetAnalyticsLoading ? (
          <LoadingBlock />
        ) : a && a.dataWarnings.length ? (
          <ul className="mt-3 space-y-2 text-sm text-slate-700">
            {a.dataWarnings.map((w, i) => (
              <li key={`${w.kind}-${w.patientLabel}-${i}`} className="flex flex-col gap-0.5 rounded-lg border border-slate-100 px-3 py-2 sm:flex-row sm:justify-between">
                <span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-700">
                    {warningKindLabel(w.kind)}
                  </span>{" "}
                  {w.detail}
                </span>
                <span className="text-slate-500 sm:text-right">{w.patientLabel}</span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyHint>Listelenecek eksik veri uyarısı yok.</EmptyHint>
        )}
      </Card>

      <div>
        <h2 className="font-meta text-sm font-bold text-slate-900">Yorumlar</h2>
        {reviews.length === 0 && !vetAnalyticsLoading ? (
          <EmptyHint>Henüz yorum yok.</EmptyHint>
        ) : null}
        <ul className="mt-2 space-y-3">
          {reviews.map((r) => {
            const isEditing = editingId === r.id;
            const hasReply = Boolean(r.vetReply?.trim());
            return (
              <li key={r.id}>
                <Card className="border-slate-200 p-4">
                  <p className="font-meta text-sm font-bold text-slate-900">
                    {r.rating}/5 — {r.ownerName} / {r.petName} · {formatDateTr(r.date)}
                  </p>
                  <p className="mt-1 text-sm text-slate-700">{r.comment}</p>
                  <Button type="button" size="md" variant="outline" className="mt-2" onClick={() => setReportReviewId(r.id)}>
                    Şikayet et
                  </Button>
                  {hasReply && !isEditing ? (
                    <p className="mt-2 rounded-lg border border-primary/20 bg-primary/[0.06] p-2 text-sm text-slate-800">
                      <span className="font-meta font-bold text-primary">Yanıt: </span>
                      {r.vetReply}
                    </p>
                  ) : null}
                  {isEditing ? (
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
                      <TextField
                        className="flex-1"
                        label="Yanıt metni"
                        name={`r-${r.id}`}
                        value={draft[r.id] ?? r.vetReply ?? ""}
                        onChange={(e) => setDraft((d) => ({ ...d, [r.id]: e.target.value }))}
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="primary"
                          size="md"
                          onClick={() => {
                            const t = (draft[r.id] ?? r.vetReply ?? "").trim();
                            setReply(r.id, t || null);
                            setEditingId(null);
                            setDraft((d) => {
                              const c = { ...d };
                              delete c[r.id];
                              return c;
                            });
                          }}
                        >
                          Kaydet
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="md"
                          onClick={() => {
                            setEditingId(null);
                            setDraft((d) => {
                              const c = { ...d };
                              delete c[r.id];
                              return c;
                            });
                          }}
                        >
                          Vazgeç
                        </Button>
                      </div>
                    </div>
                  ) : hasReply ? (
                    <div className="mt-2">
                      <Button
                        type="button"
                        size="md"
                        variant="outline"
                        onClick={() => {
                          setEditingId(r.id);
                          setDraft((d) => ({ ...d, [r.id]: r.vetReply ?? "" }));
                        }}
                      >
                        Yanıtı düzenle
                      </Button>
                    </div>
                  ) : (
                    <div className="mt-2">
                      <Button
                        type="button"
                        size="md"
                        variant="primary"
                        onClick={() => {
                          setEditingId(r.id);
                          setDraft((d) => ({ ...d, [r.id]: "" }));
                        }}
                      >
                        Yanıt ver
                      </Button>
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      </div>

      <QuickComplaintModal
        open={Boolean(reportReviewId && reportReview)}
        onClose={() => setReportReviewId(null)}
        role="veteriner"
        category="yorum"
        targetKind="yorum"
        targetRef={reportReview?.id ?? ""}
        targetSummary={reportReview?.comment ?? ""}
      />
    </div>
  );
}
