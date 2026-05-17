import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import {
  deleteOwnerPet,
  fetchOwnerPets,
  insertOwnerPet,
  petRowToPet,
  updateOwnerPet,
} from "@/lib/supabase/owner-pets";
import { uploadOwnerPetPhotoFromPicker } from "@/lib/supabase/pet-photo-storage";
import {
  fetchVaccinationRecordsForPets,
  replacePetVaccinationRecords,
} from "@/lib/supabase/pet-vaccination-records";
import { deriveNextVaccineSummary } from "@/lib/vaccination/summary";
import type { Pet, PetDraft } from "@/types/owner-panel";
import type { VaccinationCard } from "@/types/vaccination";

export function useOwnerPets() {
  const [pets, setPets] = useState<Pet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabase();
      const list = await fetchOwnerPets(supabase);
      setPets(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Hayvanlar yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const addPet = useCallback(
    async (draft: PetDraft, photoUri: string | null, mimeType?: string): Promise<string | null> => {
      try {
        const supabase = getSupabase();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return "Oturum bulunamadı. Lütfen tekrar giriş yapın.";
        let pet = await insertOwnerPet(supabase, user.id, draft, pets.length);
        if (photoUri) {
          const url = await uploadOwnerPetPhotoFromPicker(
            supabase,
            user.id,
            pet.id,
            photoUri,
            mimeType ?? "image/jpeg",
          );
          const row = await updateOwnerPet(supabase, pet.id, { photoUrl: url });
          const vaxMap = await fetchVaccinationRecordsForPets(supabase, [pet.id]);
          pet = petRowToPet(row, vaxMap.get(pet.id) ?? []);
        }
        setPets((prev) => [...prev, pet]);
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : "Hayvan eklenemedi.";
      }
    },
    [pets.length],
  );

  const updatePetProfile = useCallback(
    async (
      id: string,
      patch: Partial<PetDraft>,
      photoUri: string | null,
      mimeType?: string,
    ): Promise<string | null> => {
      try {
        const supabase = getSupabase();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return "Oturum bulunamadı. Lütfen tekrar giriş yapın.";
        let resolved = { ...patch };
        if (photoUri) {
          const url = await uploadOwnerPetPhotoFromPicker(
            supabase,
            user.id,
            id,
            photoUri,
            mimeType ?? "image/jpeg",
          );
          resolved = { ...resolved, photoUrl: url };
        }
        const row = await updateOwnerPet(supabase, id, resolved);
        const vaxMap = await fetchVaccinationRecordsForPets(supabase, [id]);
        const fresh = petRowToPet(row, vaxMap.get(id) ?? []);
        setPets((prev) => prev.map((p) => (p.id === id ? fresh : p)));
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : "Hayvan güncellenemedi.";
      }
    },
    [],
  );

  const removePet = useCallback(async (id: string): Promise<string | null> => {
    try {
      const supabase = getSupabase();
      await deleteOwnerPet(supabase, id);
      setPets((prev) => prev.filter((p) => p.id !== id));
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Hayvan silinemedi.";
    }
  }, []);

  const updatePetVaccinationCards = useCallback(
    async (petId: string, cards: VaccinationCard[]): Promise<string | null> => {
      try {
        const supabase = getSupabase();
        await replacePetVaccinationRecords(supabase, petId, cards);
        const vaxMap = await fetchVaccinationRecordsForPets(supabase, [petId]);
        const freshCards = vaxMap.get(petId) ?? [];
        const summary = deriveNextVaccineSummary(freshCards);
        setPets((prev) =>
          prev.map((p) =>
            p.id === petId
              ? {
                  ...p,
                  vaccinationCards: freshCards,
                  nextVaccineDate: summary.date,
                  nextVaccineLabel: summary.label,
                }
              : p,
          ),
        );
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : "Aşı kayıtları güncellenemedi.";
      }
    },
    [],
  );

  const setPetVaccinationRemindersEnabled = useCallback(
    async (petId: string, enabled: boolean): Promise<string | null> => {
      try {
        const supabase = getSupabase();
        const row = await updateOwnerPet(supabase, petId, { vaccinationRemindersEnabled: enabled });
        const vaxMap = await fetchVaccinationRecordsForPets(supabase, [petId]);
        const fresh = petRowToPet(row, vaxMap.get(petId) ?? []);
        setPets((prev) => prev.map((p) => (p.id === petId ? fresh : p)));
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : "Hatırlatma ayarı kaydedilemedi.";
      }
    },
    [],
  );

  return {
    pets,
    loading,
    error,
    reload,
    addPet,
    updatePetProfile,
    removePet,
    updatePetVaccinationCards,
    setPetVaccinationRemindersEnabled,
  };
}
