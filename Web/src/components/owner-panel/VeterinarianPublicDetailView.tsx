"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { fetchVeterinarianPublicProfileDetail } from "@/lib/supabase/vet-connections";
import type { VeterinarianDirectoryDetail } from "@/types/owner-reviews-and-directory";
import type { Veterinarian, VeterinarianReviewSnippet } from "@/types/owner-panel";
import {
  VeterinarianCardLogo,
  VeterinarianEmergencyBadge,
  VeterinarianRatingRow,
  VeterinarianRecentReviewsPanel,
  VeterinarianServiceBadges,
} from "@/components/owner-panel/veterinarian-owner-card-parts";

export function ownerVeterinarianDetailPath(vetUserId: string): string {
  return `/panel/hayvan-sahibi/veterinerler/${vetUserId}`;
}

type VeterinarianPublicDetailViewProps = {
  vetUserId: string;
  /** Free kullanıcıda true: içerik yerine yükseltme mesajı. */
  locked?: boolean;
};

export function VeterinarianPublicDetailView({ vetUserId, locked }: VeterinarianPublicDetailViewProps) {
  const [detail, setDetail] = useState<VeterinarianDirectoryDetail | null>(null);
  const [loading, setLoading] = useState(!locked);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (locked) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setErr(null);
      try {
        getSupabaseEnv();
        const supabase = createSupabaseBrowserClient();
        const d = await fetchVeterinarianPublicProfileDetail(supabase, vetUserId);
        if (cancelled) return;
        setDetail(d);
        if (!d) setErr("Profil bulunamadı veya bu veteriner rehberde değil.");
      } catch (e) {
        if (!cancelled) setErr(e instanceof Error ? e.message : "Profil yüklenemedi.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [vetUserId, locked]);

  if (locked) {
    return (
      <Card className="border-amber-200/90 bg-amber-50/50 p-6">
        <p className="font-meta text-lg font-bold text-slate-900">Tam veteriner profili Premium ile</p>
        <p className="mt-2 font-sans text-sm text-slate-700">
          Klinik adresi, çalışma saatleri, hizmetler ve yorumlar gibi ayrıntılar Premium üyelikte açılır.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" variant="accent" size="md" href="/panel/hayvan-sahibi/ayarlar#paket">
            Pakete bak
          </Button>
          <Button type="button" variant="outline" size="md" href="/panel/hayvan-sahibi/veterinerler">
            Veterinerlere dön
          </Button>
        </div>
      </Card>
    );
  }

  if (loading) {
    return (
      <Card className="border-primary/20 p-8">
        <p className="font-sans text-sm text-slate-600">Profil yükleniyor…</p>
      </Card>
    );
  }

  if (err || !detail) {
    return (
      <Card className="border-rose-200 bg-rose-50/60 p-6">
        <p className="font-sans text-sm text-rose-900">{err ?? "Profil bulunamadı."}</p>
        <Button type="button" className="mt-4" variant="outline" size="md" href="/panel/hayvan-sahibi/veterinerler">
          Veterinerlere dön
        </Button>
      </Card>
    );
  }

  const d = detail;
  const vetStub = {
    id: d.id,
    name: d.name,
    clinicName: d.clinicName,
    specialty: d.specialty,
    city: d.city,
    district: d.district,
    clinicLogoUrl: d.clinicLogoUrl ?? null,
  } as Veterinarian;

  const reviewSnippets: VeterinarianReviewSnippet[] = d.reviews.map((r) => ({
    author: r.author,
    text: r.text,
    date: r.date,
    stars: r.stars,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/panel/hayvan-sahibi/veterinerler"
          className="font-meta text-sm font-semibold text-primary underline-offset-2 hover:underline"
        >
          ← Veterinerlere dön
        </Link>
      </div>

      <Card className="overflow-hidden border-slate-200/90 p-5 shadow-lg sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <VeterinarianCardLogo vet={vetStub} size="lg" />
          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <p className="font-meta text-xs font-semibold uppercase text-primary">Veteriner & klinik</p>
              <h1 className="mt-1 font-meta text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{d.name}</h1>
              <p className="mt-0.5 text-base font-semibold text-slate-800">{d.clinicName}</p>
            </div>
            <VeterinarianRatingRow ratingAvg={d.rating} reviewCount={d.reviewCount} />
            <div className="flex flex-wrap items-center gap-2">
              <VeterinarianEmergencyBadge active={d.hasEmergency} />
            </div>
            <p className="font-sans text-sm text-slate-600">
              {[d.city, d.district].filter((x) => x.trim()).join(" · ") || "Konum bilgisi —"}
            </p>
            <p className="font-sans text-sm text-slate-700">
              <span className="font-meta font-semibold text-slate-800">Uzmanlık: </span>
              {d.specialty || "—"}
              {(d.experienceYears ?? "").trim() ? (
                <>
                  {" "}
                  <span className="font-meta font-semibold text-slate-800">· Deneyim: </span>
                  {d.experienceYears} yıl
                </>
              ) : null}
            </p>
            {(d.clinicAddress ?? "").trim() ? (
              <p className="font-sans text-sm leading-relaxed text-slate-700">
                <span className="font-meta font-semibold text-slate-800">Adres: </span>
                {d.clinicAddress}
              </p>
            ) : (
              <p className="font-sans text-sm text-slate-500">Klinik adresi profilde tanımlı değil.</p>
            )}
            <p className="font-sans text-sm leading-relaxed text-slate-700">{d.summary || "—"}</p>
            <p className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 font-sans text-sm text-slate-700">
              <span className="font-meta font-semibold text-slate-800">Çalışma saatleri: </span>
              {d.workingHours}
            </p>
            <div>
              <p className="font-meta text-xs font-bold text-slate-500">Hizmet türleri</p>
              <div className="mt-2">
                <VeterinarianServiceBadges labels={d.services} />
                {d.services.length === 0 ? (
                  <p className="font-sans text-xs text-slate-500">Tanımlı hizmet etiketi yok.</p>
                ) : null}
              </div>
            </div>
            <VeterinarianRecentReviewsPanel reviews={reviewSnippets} />
            <p className="text-xs text-slate-500">{d.trustNote}</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
