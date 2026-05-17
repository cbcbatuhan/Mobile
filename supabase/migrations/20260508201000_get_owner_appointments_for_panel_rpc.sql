-- Sahip randevu listesi: veteriner profiles RLS yüzünden istemci join’i yapamaz; tek güvenli okuma yüzeyi.
-- Sonraki sprint: INSERT randevu da RPC veya doğrudan appointments + slot kilidi ile taşınır.

CREATE OR REPLACE FUNCTION public.get_owner_appointments_for_panel ()
  RETURNS jsonb
  LANGUAGE sql
  SECURITY DEFINER
  SET search_path = public
  STABLE
  AS $$
  SELECT
    coalesce((
      SELECT
        jsonb_agg(sub.j ORDER BY sub.ord DESC)
      FROM (
        SELECT
          a.created_at AS ord,
          jsonb_build_object(
            'id', a.id,
            'vet_user_id', a.vet_user_id,
            'pet_id', a.pet_id,
            'pet_name', pet.name,
            'reason', a.reason,
            'description', a.description,
            'status', a.status::text,
            'created_at', a.created_at,
            'slot_start_at', s.start_at,
            'slot_end_at', s.end_at,
            'vet_display_name', coalesce(
              nullif(trim(vp.display_name), ''),
              split_part(vp.email, '@', 1),
              'Veteriner')
          ) AS j
        FROM
          public.appointments a
          INNER JOIN public.pets pet ON pet.id = a.pet_id
            AND pet.owner_user_id = a.owner_user_id
          LEFT JOIN public.vet_time_slots s ON s.id = a.vet_time_slot_id
          LEFT JOIN public.profiles vp ON vp.id = a.vet_user_id
        WHERE
          a.owner_user_id = auth.uid()) sub), '[]'::jsonb);
$$;

COMMENT ON FUNCTION public.get_owner_appointments_for_panel () IS
  'Hayvan sahibi paneli: kendi appointments + pet adı + vet görünen ad + slot zamanları (SECURITY DEFINER; yalnız auth.uid() sahibi satırları).';

REVOKE ALL ON FUNCTION public.get_owner_appointments_for_panel ()
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_owner_appointments_for_panel ()
TO authenticated;
