-- Onaylı bakıcılar: hayvan sahibi rehberi (SECURITY DEFINER; role_profiles_caregiver RLS dışında).
CREATE OR REPLACE FUNCTION public.list_directory_caregivers ()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH
  rows AS (
    SELECT
      jsonb_build_object(
        'id',
        p.id,
        'name',
        coalesce(nullif(trim(p.display_name), ''), 'Bakıcı'),
        'headline',
        coalesce(nullif(trim(o.about), ''), 'Onaylı bakıcı'),
        'city',
        coalesce(p.city, ''),
        'district',
        coalesce(p.district, ''),
        'rating',
        0,
        'availability',
        'musait'
      ) AS row
    FROM
      public.role_profiles_caregiver c
      INNER JOIN public.profiles p ON p.id = c.user_id
      LEFT JOIN public.role_profiles_owner o ON o.user_id = c.user_id
    WHERE
      c.verification_admin_status = 'approved'
  )
SELECT
  coalesce(
    (
      SELECT
        jsonb_agg(r.row ORDER BY lower(r.row ->> 'name'))
      FROM
        rows r
    ),
    '[]'::jsonb
  );

$$;

COMMENT ON FUNCTION public.list_directory_caregivers () IS
  'Hayvan sahibi paneli: doğrulanmış bakıcıların kamuya açık özet listesi (jsonb dizi).';

REVOKE ALL ON FUNCTION public.list_directory_caregivers () FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.list_directory_caregivers () TO authenticated;
