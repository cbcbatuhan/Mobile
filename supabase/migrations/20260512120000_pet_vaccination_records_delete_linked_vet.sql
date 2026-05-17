-- Bağlı platform hayvanı (pet_id) aşı satırlarında DELETE yalnızca sahipti; veteriner INSERT/UPDATE
-- yapabildiği için replacePetVaccinationRecords akışında silme 0 satır kalıyor ve aynı id ile INSERT
-- pkey ihlali üretiyordu. DELETE USING, UPDATE ile aynı vet–sahip köprüsü koşulunu içerir.

DROP POLICY IF EXISTS pvr_delete_owner_or_vet_manual ON public.pet_vaccination_records;

CREATE POLICY pvr_delete_owner_or_vet_manual ON public.pet_vaccination_records FOR DELETE TO authenticated
  USING (
    (
      pet_id IS NOT NULL
      AND EXISTS (
        SELECT
          1
        FROM
          public.pets p
        WHERE
          p.id = pet_vaccination_records.pet_id
          AND (
            p.owner_user_id = auth.uid ()
            OR (
              public.is_approved_veterinarian (auth.uid ())
              AND public.has_active_vet_owner_link (auth.uid (), p.owner_user_id)))))
    OR (
      vet_manual_patient_id IS NOT NULL
      AND EXISTS (
        SELECT
          1
        FROM
          public.vet_manual_patients m
        WHERE
          m.id = pet_vaccination_records.vet_manual_patient_id
          AND m.vet_user_id = auth.uid ())));

COMMENT ON POLICY pvr_delete_owner_or_vet_manual ON public.pet_vaccination_records IS
  'Aşı satırı silme: pet kaydı için sahip veya aktif bağlantılı onaylı veteriner; manuel hasta için kayıt sahibi veteriner.';
