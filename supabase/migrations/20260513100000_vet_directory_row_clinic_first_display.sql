-- Sahip tarafı veteriner kartları: isim ve iletişim önce klinik profili (clinic_profile), yoksa hesap (profiles).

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
      'clinicName',
      coalesce(r.clinic_profile ->> 'workplaceName', ''),
      'specialty',
      coalesce(r.clinic_profile ->> 'specialty', ''),
      'city',
      coalesce(p.city, ''),
      'district',
      coalesce(p.district, ''),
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
      'workingHoursJson',
      r.working_hours,
      'serviceOfferJson',
      r.service_offer,
      'hasEmergency',
      coalesce((r.clinic_profile ->> 'hasEmergencyService')::boolean, false)
    )
  FROM
    public.role_profiles_veterinarian r
    INNER JOIN public.profiles p ON p.id = r.user_id
    INNER JOIN public.user_roles ur ON ur.user_id = p.id
      AND ur.role = 'veteriner'::public.app_user_role
  WHERE
    r.user_id = p_vet_user_id
    AND r.access_status = 'approved'::public.vet_access_status;

$$;
