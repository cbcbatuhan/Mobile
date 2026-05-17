"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/owner-panel/EmptyState";
import { PetCard } from "@/components/owner-panel/PetCard";
import { PetFormModal } from "@/components/owner-panel/PetFormModal";
import { PremiumUpsellModal } from "@/components/plan/PremiumUpsellModal";
import { useOwnerPanelStore } from "@/stores/useOwnerPanelStore";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { getEffectivePlanType } from "@/lib/plan-gating";
import type { Pet, PetDraft } from "@/types/owner-panel";

export function PetsPageView() {
  const pets = useOwnerPanelStore((s) => s.pets);
  const addPet = useOwnerPanelStore((s) => s.addPet);
  const updatePet = useOwnerPanelStore((s) => s.updatePet);
  const removePet = useOwnerPanelStore((s) => s.removePet);
  const planType = useUserSessionStore((s) => s.planType);
  const isPremium = useMemo(() => getEffectivePlanType({ planType }) === "premium", [planType]);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [editingPet, setEditingPet] = useState<Pet | null>(null);
  const [upsellOpen, setUpsellOpen] = useState(false);

  function openAdd() {
    if (!isPremium && pets.length >= 1) {
      setUpsellOpen(true);
      return;
    }
    setModalMode("add");
    setEditingPet(null);
    setModalOpen(true);
  }

  function openEdit(pet: Pet) {
    setModalMode("edit");
    setEditingPet(pet);
    setModalOpen(true);
  }

  async function handleSubmit(draft: PetDraft, photoFile: File | null) {
    if (modalMode === "add") {
      if (!isPremium && pets.length >= 1) {
        setUpsellOpen(true);
        return "İkinci hayvan için Premium üyelik gerekir.";
      }
      return await addPet(draft, photoFile);
    }
    if (editingPet) {
      // Profil modalı açıldığında donmuş `vaccinationCards` taşınmamalı; aşılar yalnız aşı
      // çalışma alanında güncellenir. Aksi halde eski taslak sunucudaki güncel aşıları ezer veya
      // silinen kayıtları geri yazar.
      const { vaccinationCards: _staleVax, ...profileOnly } = draft;
      return await updatePet(editingPet.id, profileOnly, photoFile);
    }
    return "Kayıt bulunamadı.";
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-meta text-2xl font-bold text-slate-900">Hayvanlarım</h2>
          <p className="mt-1 font-sans text-sm text-slate-600">
            Her dost için ayrı aşı kartı ve takvim; kayıtlar özet ve hatırlatmalara yansır.
          </p>
        </div>
        <Button type="button" variant="accent" size="lg" onClick={openAdd}>
          {isPremium
            ? "Yeni hayvan ekle"
            : pets.length >= 1
              ? "Dostunu ekle (Premium)"
              : "İlk dostunu ekle"}
        </Button>
      </div>

      {!isPremium && pets.length >= 1 ? (
        <p className="rounded-xl border border-amber-200/80 bg-amber-50/60 px-4 py-3 font-sans text-sm text-amber-950">
          Free pakette yalnızca <strong>1 hayvan</strong> ekleyebilirsiniz. Daha fazla profil için Premium’a geçin.
        </p>
      ) : null}

      {pets.length === 0 ? (
        <EmptyState
          title="İlk dostunu ekle"
          description="Evcil hayvanınızın profilini oluşturarak aşı takvimini, sağlık notlarını ve bakım süreçlerini tek merkezden yönetmeye başlayın."
          action={
            <Button type="button" variant="accent" size="lg" onClick={openAdd}>
              {isPremium ? "Yeni hayvan ekle" : "İlk dostunu ekle"}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          {pets.map((pet) => (
            <PetCard
              key={pet.id}
              pet={pet}
              onEdit={() => openEdit(pet)}
              onDelete={() => {
                if (typeof window !== "undefined" && window.confirm(`${pet.name} kaydını silmek istiyor musunuz?`)) {
                  void (async () => {
                    const err = await removePet(pet.id);
                    if (err && typeof window !== "undefined") window.alert(err);
                  })();
                }
              }}
            />
          ))}
        </div>
      )}

      <PetFormModal
        open={modalOpen}
        mode={modalMode}
        pet={editingPet}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
      />

      <PremiumUpsellModal open={upsellOpen} onClose={() => setUpsellOpen(false)} feature="second_pet" />
    </div>
  );
}
