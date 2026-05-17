-- =============================================================================
-- Bakıcı rehberi: yalnızca admin reddi (rejected) dışındaki kayıtlı bakıcılar.
-- Önceden yalnızca verification_admin_status = 'approved' dönüyordu;
-- aktif / incelemede / henüz sonuçlanmamış (none, pending_review) profiller
-- rehberde görünmezdi. Liste + detay + bağlantı RPC aynı görünürlük kuralına çekilir.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.list_directory_caregivers ()
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
WITH
  cg AS (
    SELECT
      c.user_id,
      coalesce(c.premium_sections, '{}'::jsonb) AS premium_sections
    FROM
      public.role_profiles_caregiver c
    WHERE
      EXISTS (
        SELECT
          1
        FROM
          public.user_roles ur
        WHERE
          ur.user_id = c.user_id
          AND ur.role = 'bakici'::public.app_user_role)
      AND c.verification_admin_status <> 'rejected'::public.caregiver_verification_status
  ),
  rev AS (
    SELECT
      r.target_user_id,
      round(avg(r.rating::numeric), 2) AS rating_avg,
      count(*)::int AS rating_cnt
    FROM
      public.reviews r
    WHERE
      r.moderation_status = 'published'::public.review_moderation_status
    GROUP BY
      r.target_user_id
  ),
  rows AS (
    SELECT
      jsonb_build_object(
        'id',
        p.id::text,
        'name',
        coalesce(nullif(trim(p.display_name), ''), 'Bakıcı'),
        'avatarUrl',
        p.avatar_url,
        'city',
        coalesce(p.city, ''),
        'district',
        coalesce(p.district, ''),
        'headline',
        coalesce(
          nullif(trim(cg.premium_sections ->> 'bioShort'), ''),
          left(nullif(trim(cg.premium_sections ->> 'about'), ''), 160),
          'Bakıcı profili'),
        'bio',
        coalesce(nullif(trim(cg.premium_sections ->> 'about'), ''), ''),
        'experienceYears',
        greatest(0, least(60, coalesce((cg.premium_sections ->> 'experienceYears')::int, 0))),
        'serviceAreas',
        coalesce(nullif(trim(cg.premium_sections ->> 'serviceAreas'), ''), ''),
        'premiumSections',
        cg.premium_sections,
        'rating',
        coalesce(rev.rating_avg, 0),
        'reviewCount',
        coalesce(rev.rating_cnt, 0),
        'availability',
        CASE WHEN (cg.premium_sections ->> 'availabilityStatus') IN ('sinirli', 'musait_degil') THEN
          cg.premium_sections ->> 'availabilityStatus'
        ELSE
          'musait'
        END,
        'availabilityNote',
        coalesce(nullif(trim(cg.premium_sections ->> 'availabilitySummary'), ''), '')) AS row
    FROM
      cg
      INNER JOIN public.profiles p ON p.id = cg.user_id
    LEFT JOIN rev ON rev.target_user_id = p.id
  )
SELECT
  coalesce((
    SELECT
      jsonb_agg(r.row ORDER BY lower(r.row ->> 'name'))
    FROM
      rows r), '[]'::jsonb);

$$;

COMMENT ON FUNCTION public.list_directory_caregivers () IS
  'Kayıtlı bakıcı (user_roles.bakici) rehberi; verification_admin_status rejected değil.';

CREATE OR REPLACE FUNCTION public.get_caregiver_directory_detail (p_caregiver_user_id uuid)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  pr public.profiles%ROWTYPE;
  prem jsonb;
  cg_ok boolean;
  rating_avg numeric;
  rating_cnt int;
  revs jsonb;
BEGIN
  SELECT
    EXISTS (
      SELECT
        1
      FROM
        public.role_profiles_caregiver c
      WHERE
        c.user_id = p_caregiver_user_id
        AND EXISTS (
          SELECT
            1
          FROM
            public.user_roles ur
          WHERE
            ur.user_id = c.user_id
            AND ur.role = 'bakici'::public.app_user_role)
        AND c.verification_admin_status <> 'rejected'::public.caregiver_verification_status) INTO cg_ok;
  IF NOT cg_ok THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_found');
  END IF;
  SELECT
    * INTO pr
  FROM
    public.profiles p
  WHERE
    p.id = p_caregiver_user_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_found');
  END IF;
  SELECT
    c.premium_sections INTO prem
  FROM
    public.role_profiles_caregiver c
  WHERE
    c.user_id = p_caregiver_user_id;
  prem := coalesce(prem, '{}'::jsonb);
  SELECT
    coalesce(round(avg(r.rating::numeric), 2), 0),
    count(*)::int INTO rating_avg,
    rating_cnt
  FROM
    public.reviews r
  WHERE
    r.target_user_id = p_caregiver_user_id
    AND r.moderation_status = 'published'::public.review_moderation_status;
  SELECT
    coalesce(jsonb_agg(s.j ORDER BY s.submitted_at DESC), '[]'::jsonb) INTO revs
  FROM (
    SELECT
      r.submitted_at,
      jsonb_build_object(
        'author',
        coalesce(nullif(trim(rp.display_name), ''), 'Hayvan sahibi'),
        'text',
        r.comment,
        'date',
        r.submitted_at::date::text,
        'stars',
        r.rating::int) AS j
    FROM
      public.reviews r
      INNER JOIN public.profiles rp ON rp.id = r.reviewer_user_id
    WHERE
      r.target_user_id = p_caregiver_user_id
      AND r.moderation_status = 'published'::public.review_moderation_status
    ORDER BY
      r.submitted_at DESC
    LIMIT 20) s;
  RETURN jsonb_build_object(
    'ok',
    TRUE,
    'detail',
    jsonb_build_object(
      'id',
      pr.id::text,
      'name',
      coalesce(nullif(trim(pr.display_name), ''), 'Bakıcı'),
      'city',
      coalesce(pr.city, ''),
      'district',
      coalesce(pr.district, ''),
      'availabilityLabel',
      coalesce(nullif(trim(prem ->> 'availabilitySummary'), ''), CASE WHEN (prem ->> 'availabilityStatus') = 'sinirli' THEN
        'Sınırlı müsaitlik'
      WHEN (prem ->> 'availabilityStatus') = 'musait_degil' THEN
        'Şu an müsait değil'
      ELSE
        'Müsait'
      END),
      'rating',
      rating_avg,
      'reviewCount',
      rating_cnt,
      'headline',
      coalesce(nullif(trim(prem ->> 'bioShort'), ''), left(nullif(trim(prem ->> 'about'), ''), 200)),
      'bio',
      coalesce(nullif(trim(prem ->> 'about'), ''), ''),
      'serviceAreas',
      (
        SELECT
          coalesce(jsonb_agg(trim(u.t) ORDER BY u.ord), '[]'::jsonb)
        FROM
          unnest(string_to_array(coalesce(nullif(trim(prem ->> 'serviceAreas'), ''), ''), ',')) WITH ORDINALITY AS u(t, ord)
        WHERE
          length(trim(u.t)) > 0),
      'badges',
      '[{"id":"verified","label":"Doğrulanmış","description":"Platform bakıcı doğrulaması"}]'::jsonb,
      'reviews',
      revs,
      'workSchedule',
      coalesce(nullif(trim(prem ->> 'workSchedule'), ''), 'Profil üzerinden iletişime geçebilirsiniz.'),
      'certificates',
      CASE WHEN coalesce(nullif(trim(prem ->> 'certificate_display_name'), ''), nullif(trim(prem ->> 'certificatePdfFileName'), '')) IS NOT NULL THEN
        jsonb_build_array(jsonb_build_object(
            'title',
            coalesce(nullif(trim(prem ->> 'certificate_display_name'), ''), 'Sertifika'),
            'description',
            '',
            'documentFileName',
            coalesce(nullif(trim(prem ->> 'certificatePdfFileName'), ''))))
      ELSE
        '[]'::jsonb
      END,
      'premiumSections',
      prem));
END;
$$;

COMMENT ON FUNCTION public.get_caregiver_directory_detail (uuid) IS
  'Hayvan sahibi: rehberde görünen bakıcı (rejected değil, bakici rolü) kamu detayı.';

CREATE OR REPLACE FUNCTION public.ensure_caregiver_owner_link_from_owner (p_caregiver_user_id uuid)
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  me uuid := auth.uid ();
  cg_ok boolean;
  own_ok boolean;
BEGIN
  IF me IS NULL OR p_caregiver_user_id IS NULL OR me = p_caregiver_user_id THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'invalid');
  END IF;
  SELECT
    EXISTS (
      SELECT
        1
      FROM
        public.role_profiles_owner o
      WHERE
        o.user_id = me) INTO own_ok;
  IF NOT own_ok THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_owner');
  END IF;
  SELECT
    EXISTS (
      SELECT
        1
      FROM
        public.role_profiles_caregiver c
      WHERE
        c.user_id = p_caregiver_user_id
        AND EXISTS (
          SELECT
            1
          FROM
            public.user_roles ur
          WHERE
            ur.user_id = c.user_id
            AND ur.role = 'bakici'::public.app_user_role)
        AND c.verification_admin_status <> 'rejected'::public.caregiver_verification_status) INTO cg_ok;
  IF NOT cg_ok THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'caregiver_not_available');
  END IF;
  IF EXISTS (
    SELECT
      1
    FROM
      public.caregiver_owner_links l
    WHERE
      l.caregiver_user_id = p_caregiver_user_id
      AND l.owner_user_id = me
      AND l.status = 'active'::public.link_status
      AND l.ended_at IS NULL) THEN
    RETURN jsonb_build_object('ok', TRUE, 'created', FALSE);
  END IF;
  INSERT INTO public.caregiver_owner_links (
    caregiver_user_id,
    owner_user_id,
    status,
    ended_at)
  VALUES (
    p_caregiver_user_id,
    me,
    'active'::public.link_status,
    NULL);
  RETURN jsonb_build_object('ok', TRUE, 'created', TRUE);
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('ok', TRUE, 'created', FALSE);
END;
$$;

COMMENT ON FUNCTION public.ensure_caregiver_owner_link_from_owner (uuid) IS
  'Hayvan sahibi: rehberde görünen (rejected olmayan) bakıcıyla aktif caregiver_owner_links satırı yoksa ekler.';

REVOKE ALL ON FUNCTION public.list_directory_caregivers () FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_directory_caregivers () TO authenticated;

REVOKE ALL ON FUNCTION public.get_caregiver_directory_detail (uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_caregiver_directory_detail (uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.ensure_caregiver_owner_link_from_owner (uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ensure_caregiver_owner_link_from_owner (uuid) TO authenticated;
