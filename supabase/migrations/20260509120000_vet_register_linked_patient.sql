-- Veteriner: aktif vet–sahip bağlantısı ve pet sahipliği doğrulanarak platform hayvanını
-- vet_manual_patients üzerinden kalıcı “hasta” kaydı. Aynı (vet, linked_pet) tekrarı engellenir.

ALTER TABLE public.vet_manual_patients
ADD COLUMN IF NOT EXISTS manual_pet_name text;

COMMENT ON COLUMN public.vet_manual_patients.manual_pet_name IS
  'linked_pet_id yokken klinikte görünen hayvan adı; platform pet satırı yok.';

CREATE UNIQUE INDEX IF NOT EXISTS vet_manual_patients_vet_linked_pet_unique ON public.vet_manual_patients (
  vet_user_id,
  linked_pet_id
)
WHERE
  linked_pet_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.vet_register_linked_owner_pet_as_patient (p_owner_user_id uuid, p_pet_id uuid)
  RETURNS uuid
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  v_vet uuid := auth.uid ();
  r_pet public.pets%ROWTYPE;
  r_profile public.profiles%ROWTYPE;
  v_new_id uuid;
BEGIN
  IF v_vet IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.is_approved_veterinarian (v_vet) THEN
    RAISE EXCEPTION 'vet_not_approved' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_active_vet_owner_link (v_vet, p_owner_user_id) THEN
    RAISE EXCEPTION 'no_active_vet_owner_link' USING ERRCODE = '42501';
  END IF;
  SELECT
    * INTO r_pet
  FROM
    public.pets
  WHERE
    id = p_pet_id
    AND owner_user_id = p_owner_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'pet_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF EXISTS (
    SELECT
      1
    FROM
      public.vet_manual_patients m
    WHERE
      m.vet_user_id = v_vet
      AND m.linked_pet_id = p_pet_id) THEN
    RAISE EXCEPTION 'duplicate_vet_patient_for_pet' USING ERRCODE = '23505';
  END IF;
  SELECT
    * INTO r_profile
  FROM
    public.profiles
  WHERE
    id = p_owner_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'owner_profile_not_found' USING ERRCODE = 'P0002';
  END IF;
  INSERT INTO public.vet_manual_patients (
  vet_user_id,
  owner_display_name,
  owner_phone,
  owner_email,
  city,
  district,
  species,
  breed,
  birth_date,
  weight_kg,
  gender,
  health_notes,
  allergies,
  medications,
  linked_owner_user_id,
  linked_pet_id)
VALUES (
  v_vet,
  coalesce(nullif(trim(r_profile.display_name), ''), r_profile.anima_buddy_id),
  coalesce(r_profile.phone, ''),
  coalesce(r_profile.email, ''),
  coalesce(r_profile.city, ''),
  coalesce(r_profile.district, ''),
  coalesce(r_pet.species, ''),
  coalesce(r_pet.breed, ''),
  r_pet.birth_date,
  r_pet.weight_kg,
  r_pet.gender,
  coalesce(r_pet.health_notes, ''),
  coalesce(r_pet.allergies, ''),
  coalesce(r_pet.medications, ''),
  p_owner_user_id,
  p_pet_id)
RETURNING
  id INTO v_new_id;
  RETURN v_new_id;
END;

$$;

COMMENT ON FUNCTION public.vet_register_linked_owner_pet_as_patient (uuid, uuid) IS
  'Onaylı veteriner + aktif vet_owner_links: sahibin platform pet’ini vet_manual_patients’e ekler (tekrar yok).';

REVOKE ALL ON FUNCTION public.vet_register_linked_owner_pet_as_patient (uuid, uuid)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.vet_register_linked_owner_pet_as_patient (uuid, uuid) TO authenticated;
