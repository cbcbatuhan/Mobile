-- Geçmiş / güncel hastalık ayrımı; veterinerin sahiple paylaştığı işlem ve tedavi özeti.

ALTER TABLE public.pets
ADD COLUMN IF NOT EXISTS past_illnesses text NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS current_illnesses text NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS vet_procedures_shared text NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS vet_treatment_shared text NOT NULL DEFAULT '';

COMMENT ON COLUMN public.pets.past_illnesses IS 'Geçmiş önemli hastalıklar / operasyonlar.';
COMMENT ON COLUMN public.pets.current_illnesses IS 'Takip edilen güncel hastalıklar veya tanılar.';
COMMENT ON COLUMN public.pets.vet_procedures_shared IS 'Bağlı veterinerin sahip için paylaştığı yapılan işlemler özeti.';
COMMENT ON COLUMN public.pets.vet_treatment_shared IS 'Bağlı veterinerin sahip için paylaştığı tedavi / öneri özeti.';

ALTER TABLE public.vet_manual_patients
ADD COLUMN IF NOT EXISTS current_illnesses text NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS vet_treatment_shared text NOT NULL DEFAULT '';

COMMENT ON COLUMN public.vet_manual_patients.current_illnesses IS 'Manuel veya denormal klinik: güncel hastalıklar.';
COMMENT ON COLUMN public.vet_manual_patients.vet_treatment_shared IS 'Klinik satırında tedavi özeti (manuel hastada sahip görünmez).';

CREATE OR REPLACE FUNCTION public.get_linked_owner_detail_for_vet (p_owner_user_id uuid)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  vet_uid uuid := auth.uid ();
  linked boolean;
  po public.profiles%ROWTYPE;
  pets jsonb;
  v_fn text;
  v_ln text;
  v_about text;
BEGIN
  IF vet_uid IS NULL THEN
    RETURN NULL;
  END IF;
  SELECT
    EXISTS (
      SELECT
        1
      FROM
        public.vet_owner_links l
      WHERE
        l.vet_user_id = vet_uid
        AND l.owner_user_id = p_owner_user_id
        AND l.status = 'active'::public.link_status
        AND l.ended_at IS NULL)
  INTO linked;
  IF NOT linked THEN
    RETURN NULL;
  END IF;
  SELECT
    * INTO po
  FROM
    public.profiles
  WHERE
    id = p_owner_user_id;
  SELECT
    ro.first_name,
    ro.last_name,
    ro.about INTO v_fn,
    v_ln,
    v_about
  FROM
    public.role_profiles_owner ro
  WHERE
    ro.user_id = p_owner_user_id;
  SELECT
    coalesce(jsonb_agg(
        jsonb_build_object(
          'id',
          pt.id::text,
          'name',
          pt.name,
          'species',
          pt.species,
          'breed',
          pt.breed,
          'birthDate',
          pt.birth_date,
          'weightKg',
          pt.weight_kg,
          'gender',
          pt.gender::text,
          'healthNotes',
          pt.health_notes,
          'allergies',
          pt.allergies,
          'medications',
          pt.medications,
          'pastIllnesses',
          pt.past_illnesses,
          'currentIllnesses',
          pt.current_illnesses,
          'vetProceduresShared',
          pt.vet_procedures_shared,
          'vetTreatmentShared',
          pt.vet_treatment_shared) ORDER BY pt.sort_order, pt.name), '[]'::jsonb)
  INTO pets
  FROM
    public.pets pt
  WHERE
    pt.owner_user_id = p_owner_user_id;
  RETURN jsonb_build_object(
    'ownerUserId',
    po.id::text,
    'ownerAnimaBuddyId',
    po.anima_buddy_id,
    'ownerName',
    coalesce(
      nullif(trim(concat_ws(' ', v_fn, v_ln)), ''),
      nullif(trim(po.display_name), ''),
      po.anima_buddy_id),
    'email',
    coalesce(po.email, ''),
    'phone',
    coalesce(po.phone, ''),
    'city',
    coalesce(po.city, ''),
    'district',
    coalesce(po.district, ''),
    'about',
    coalesce(v_about, ''),
    'pets',
    pets);
END;

$$;
