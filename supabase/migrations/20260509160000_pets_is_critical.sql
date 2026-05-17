-- Kritik hasta işareti: platform hayvanında sahip ile senkron (pets); veteriner paneli güncellemesi persistVetPatient ile yazar.

ALTER TABLE public.pets
ADD COLUMN IF NOT EXISTS is_critical boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.pets.is_critical IS 'Bağlı veterinerin işaretlediği kritik takip; sahip ve veteriner panelinde gösterilir.';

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
          pt.vet_treatment_shared,
          'isCritical',
          pt.is_critical) ORDER BY pt.sort_order, pt.name), '[]'::jsonb)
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
