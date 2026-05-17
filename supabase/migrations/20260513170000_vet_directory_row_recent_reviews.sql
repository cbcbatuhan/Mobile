-- Veteriner rehber / kart JSON: son 3 yayınlanmış yorum (sahip paneli kartları).

CREATE OR REPLACE FUNCTION public._vet_directory_row (p_vet_user_id uuid)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
  SELECT
    jsonb_build_object(
      'id',
      p.id::text,
      'name',
      coalesce(
        nullif(trim(concat_ws(' ', r.clinic_profile ->> 'doctorFirstName', r.clinic_profile ->> 'doctorLastName')), ''),
        nullif(trim(r.clinic_profile ->> 'workplaceName'), ''),
        nullif(trim(p.display_name), ''),
        p.anima_buddy_id),
      'doctorFirstName',
      coalesce(nullif(trim(r.clinic_profile ->> 'doctorFirstName'), ''), ''),
      'doctorLastName',
      coalesce(nullif(trim(r.clinic_profile ->> 'doctorLastName'), ''), ''),
      'clinicName',
      coalesce(r.clinic_profile ->> 'workplaceName', ''),
      'specialty',
      coalesce(r.clinic_profile ->> 'specialty', ''),
      'experienceYears',
      coalesce(nullif(trim(r.clinic_profile ->> 'experienceYears'), ''), ''),
      'city',
      coalesce(p.city, ''),
      'district',
      coalesce(p.district, ''),
      'clinicAddress',
      coalesce(nullif(trim(r.clinic_profile ->> 'clinicAddress'), ''), ''),
      'summary',
      coalesce(nullif(trim(r.clinic_profile ->> 'aboutMe'), ''), ''),
      'animaBuddyId',
      p.anima_buddy_id,
      'clinicPhone',
      coalesce(
        nullif(trim(r.clinic_profile ->> 'clinicPhone'), ''),
        nullif(trim(r.clinic_profile ->> 'phone'), ''),
        nullif(trim(p.phone), ''),
        ''),
      'clinicEmail',
      coalesce(
        nullif(trim(r.clinic_profile ->> 'clinicEmail'), ''),
        nullif(trim(r.clinic_profile ->> 'email'), ''),
        nullif(trim(p.email), ''),
        ''),
      'clinicLogoUrl',
      nullif(trim(coalesce(r.clinic_profile ->> 'clinicLogoUrl', '')), ''),
      'workingHoursJson',
      r.working_hours,
      'serviceOfferJson',
      r.service_offer,
      'hasEmergency',
      coalesce((r.clinic_profile ->> 'hasEmergencyService')::boolean, false),
      'ratingAvg',
      coalesce((
        SELECT
          round(avg(rv.rating::numeric), 1)
        FROM
          public.reviews rv
        WHERE
          rv.target_user_id = p_vet_user_id
          AND rv.moderation_status = 'published'::public.review_moderation_status), 0),
      'reviewCount',
      coalesce((
        SELECT
          count(*)::int
        FROM
          public.reviews rv
        WHERE
          rv.target_user_id = p_vet_user_id
          AND rv.moderation_status = 'published'::public.review_moderation_status), 0),
      'recentReviews',
      coalesce((
        SELECT
          jsonb_agg(x.j ORDER BY x.sortkey DESC)
        FROM (
          SELECT
            jsonb_build_object(
              'author',
              coalesce(nullif(trim(rp.display_name), ''), 'Hayvan sahibi'),
              'text',
              left(btrim(rev.comment), 320),
              'date',
              rev.submitted_at::text,
              'stars',
              rev.rating) AS j,
            rev.submitted_at AS sortkey
          FROM
            public.reviews rev
            INNER JOIN public.profiles rp ON rp.id = rev.reviewer_user_id
          WHERE
            rev.target_user_id = p_vet_user_id
            AND rev.moderation_status = 'published'::public.review_moderation_status
          ORDER BY
            rev.submitted_at DESC
          LIMIT 3) x), '[]'::jsonb))
  FROM
    public.role_profiles_veterinarian r
    INNER JOIN public.profiles p ON p.id = r.user_id
    INNER JOIN public.user_roles ur ON ur.user_id = p.id
      AND ur.role = 'veteriner'::public.app_user_role
  WHERE
    r.user_id = p_vet_user_id
    AND r.access_status = 'approved'::public.vet_access_status;

$$;

COMMENT ON FUNCTION public._vet_directory_row (uuid) IS
  'Rehber / bağlantı kartları: klinik JSON, yorum özeti ve son 3 yayınlanmış yorum.';
