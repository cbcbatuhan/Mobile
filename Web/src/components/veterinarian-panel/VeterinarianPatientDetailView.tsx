"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import {
  VeterinarianPatientDetailEditorModals,
  type VetPatientDetailEditMode,
} from "@/components/veterinarian-panel/VeterinarianPatientDetailEditorModals";
import { useVeterinarianPanelStore } from "@/stores/useVeterinarianPanelStore";
import { formatDateTr } from "@/lib/format-tr";
import { isVetLinkedPlatformPatient } from "@/lib/supabase/vet-patients";

type Props = { petId: string };

function SectionCard({
  title,
  hint,
  onEdit,
  children,
}: {
  title: string;
  hint?: string;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  return (
    <Card className="border-slate-200 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-meta text-sm font-bold text-slate-900">{title}</p>
          {hint ? <p className="mt-0.5 font-sans text-xs text-slate-500">{hint}</p> : null}
        </div>
        <Button type="button" variant="outline" size="md" className="shrink-0" onClick={onEdit}>
          Düzenle
        </Button>
      </div>
      <div className="mt-3 font-sans text-sm text-slate-700">{children}</div>
    </Card>
  );
}

function ClinicalText({ value }: { value: string }) {
  return <p className="whitespace-pre-wrap leading-relaxed">{value.trim() ? value : "—"}</p>;
}

export function VeterinarianPatientDetailView({ petId }: Props) {
  const router = useRouter();
  const patients = useVeterinarianPanelStore((s) => s.patients);
  const loadPatients = useVeterinarianPanelStore((s) => s.loadPatientsFromSupabase);
  const removeVetPatient = useVeterinarianPanelStore((s) => s.removeVetPatient);
  const p = patients.find((x) => x.id === petId) ?? null;
  const [hydrating, setHydrating] = useState(true);
  const [hydrateErr, setHydrateErr] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeErr, setRemoveErr] = useState<string | null>(null);
  const [editMode, setEditMode] = useState<VetPatientDetailEditMode>(null);

  useEffect(() => {
    let cancelled = false;
    setHydrating(true);
    setHydrateErr(null);
    void (async () => {
      if (useVeterinarianPanelStore.getState().patients.some((x) => x.id === petId)) {
        if (!cancelled) setHydrating(false);
        return;
      }
      const err = await loadPatients();
      if (cancelled) return;
      setHydrating(false);
      if (err) setHydrateErr(err);
    })();
    return () => {
      cancelled = true;
    };
  }, [petId, loadPatients]);

  async function handleRemove() {
    if (
      !window.confirm(
        "Bu hastayı klinik listenizden kaldırmak istediğinize emin misiniz? Platform hayvanı silinmez; yalnızca sizin hasta kaydınız kapanır.",
      )
    ) {
      return;
    }
    setRemoveErr(null);
    setRemoving(true);
    const err = await removeVetPatient(petId);
    setRemoving(false);
    if (err) {
      setRemoveErr(err);
      return;
    }
    router.push("/panel/veteriner/hastalar");
  }

  if (hydrating) {
    return (
      <Card className="p-8 text-center font-sans text-slate-600">
        Hasta bilgileri yükleniyor…
      </Card>
    );
  }

  if (hydrateErr) {
    return (
      <Card className="border-rose-200 p-8 text-center font-sans text-sm text-rose-900">
        {hydrateErr}{" "}
        <Link href="/panel/veteriner/hastalar" className="font-semibold text-primary underline">
          Listeye dön
        </Link>
      </Card>
    );
  }

  if (!p) {
    return (
      <Card className="p-8 text-center text-slate-600">
        Kayıt yok. <Link href="/panel/veteriner/hastalar" className="font-semibold text-primary">Listeye dön</Link>
      </Card>
    );
  }

  const canManage = Boolean(p.vetClinicRecordId);
  const linked = isVetLinkedPlatformPatient(p);

  return (
    <div className="space-y-6">
      {canManage && editMode ? <VeterinarianPatientDetailEditorModals patient={p} mode={editMode} onClose={() => setEditMode(null)} /> : null}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-meta text-2xl font-bold text-slate-900">{p.name}</h1>
          <p className="mt-1 font-sans text-slate-600">
            {p.species} — {p.breed} — {p.ageYears} yaş · {formatDateTr(p.birthDate)} doğum
            {linked ? (
              <span className="ml-2 font-sans text-xs text-primary">· Bağlı platform hayvanı</span>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button href={`/panel/veteriner/hastalar/${p.id}/asi`} variant="accent" size="md">
            Aşı kartı
          </Button>
          {canManage ? (
            <Button type="button" variant="outline" size="md" disabled={removing} onClick={() => void handleRemove()}>
              {removing ? "Kaldırılıyor…" : "Hastayı kaldır"}
            </Button>
          ) : null}
        </div>
      </div>
      {removeErr ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-900" role="alert">
          {removeErr}
        </p>
      ) : null}

      {canManage ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="border-primary/20 p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="font-meta text-sm font-bold text-slate-900">Sahip</p>
            </div>
            <ul className="mt-2 space-y-1 font-sans text-sm text-slate-700">
              <li>{p.ownerName}</li>
              <li>{p.ownerPhone}</li>
              <li>{p.ownerEmail}</li>
              <li>
                Platform sahip hesabı:{" "}
                {p.animaBuddyOwnerUserId ? (
                  <span className="font-mono text-xs">{p.animaBuddyOwnerUserId}</span>
                ) : (
                  <span className="text-slate-500">Eşleştirilmemiş (klinik kayıt)</span>
                )}
              </li>
            </ul>
          </Card>

          <SectionCard title="Kimlik (ad, tür, ırk)" onEdit={() => setEditMode("identity")}>
            <p>
              <span className="font-semibold text-slate-900">{p.name}</span> · {p.species} · {p.breed}
            </p>
          </SectionCard>

          <SectionCard title="Yaş / kilo / cinsiyet" hint="Doğum tarihi, kilo ve cinsiyet" onEdit={() => setEditMode("vitals")}>
            <p>
              Doğum: {formatDateTr(p.birthDate)} · Kilo: {p.weightKg} kg · Cinsiyet:{" "}
              {p.gender === "female" ? "Dişi" : p.gender === "male" ? "Erkek" : "Belirtilmedi"}
            </p>
          </SectionCard>

          <SectionCard title="Sağlık notları" hint="Genel sağlık notları ve kritik takip işareti" onEdit={() => setEditMode("healthNotes")}>
            {p.isCritical ? (
              <div className="mb-3 flex flex-col gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center rounded-full bg-rose-600 px-2.5 py-0.5 font-meta text-xs font-bold uppercase tracking-wide text-white">
                    Kritik takip
                  </span>
                  <span className="font-sans text-xs font-semibold text-rose-900">Sıkı klinik takip önerilir</span>
                </div>
                <p className="font-sans text-xs text-rose-800 sm:max-w-[55%] sm:text-right">
                  Bağlı platform hayvanında bu işaret sahip panelinde de görünür.
                </p>
              </div>
            ) : (
              <p className="mb-2 font-sans text-xs text-slate-500">Kritik takip işareti kapalı.</p>
            )}
            <ClinicalText value={p.healthNotes} />
          </SectionCard>

          <SectionCard title="Geçmiş hastalıklar" onEdit={() => setEditMode("pastIllnesses")}>
            <ClinicalText value={p.pastIllnesses} />
          </SectionCard>

          <SectionCard title="Güncel hastalıklar" onEdit={() => setEditMode("currentIllnesses")}>
            <ClinicalText value={p.currentIllnesses} />
          </SectionCard>

          <SectionCard title="Alerjiler" onEdit={() => setEditMode("allergies")}>
            <ClinicalText value={p.allergies} />
          </SectionCard>

          <SectionCard title="İlaçlar ve tedavi" onEdit={() => setEditMode("medications")}>
            <ClinicalText value={p.medications} />
          </SectionCard>

          <SectionCard
            title="Yapılan işlemler (sahip görünür)"
            hint={linked ? "Bağlı hayvanda sahip panelinde gösterilir." : "Yalnızca klinik kaydınızda tutulur."}
            onEdit={() => setEditMode("vetProceduresShared")}
          >
            <ClinicalText value={p.vetProceduresShared} />
          </SectionCard>

          <SectionCard
            title="Tedavi özeti (sahip görünür)"
            hint={linked ? "Bağlı hayvanda sahip panelinde gösterilir." : undefined}
            onEdit={() => setEditMode("vetTreatmentShared")}
          >
            <ClinicalText value={p.vetTreatmentShared} />
          </SectionCard>

          <SectionCard title="Veteriner özel notları" hint="Sahip panelinde gösterilmez." onEdit={() => setEditMode("vetPrivateNotes")}>
            <ClinicalText value={p.vetPrivateNotes} />
          </SectionCard>
        </div>
      ) : (
        <Card className="border-primary/20 p-5 text-sm text-slate-600">
          Bu kayıt için klinik düzenleme kullanılamıyor (yerel demo kimliği). Hastalar listesinden gerçek kayıtları
          kullanın.
        </Card>
      )}
    </div>
  );
}
