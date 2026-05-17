-- Gelen sahip → veteriner bağlantı istekleri: veteriner kartında görünür sahip profili (profiles + role_profiles_owner).

CREATE OR REPLACE FUNCTION public.list_vet_incoming_connection_requests ()
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  vet_uid uuid := auth.uid ();
BEGIN
  IF vet_uid IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;
  RETURN coalesce((
    SELECT
      jsonb_agg(sub.row_json ORDER BY sub.created_at DESC)
    FROM (
      SELECT
        cr.created_at,
        jsonb_build_object(
          'id',
          cr.id::text,
          'createdAt',
          cr.created_at,
          'message',
          cr.message,
          'ownerUserId',
          cr.owner_user_id::text,
          'ownerAnimaBuddyId',
          op.anima_buddy_id,
          'ownerProfile',
          jsonb_build_object(
            'displayName',
            coalesce(
              nullif(trim(concat_ws(' ', ro.first_name, ro.last_name)), ''),
              nullif(trim(op.display_name), ''),
              op.anima_buddy_id),
            'firstName',
            coalesce(ro.first_name, ''),
            'lastName',
            coalesce(ro.last_name, ''),
            'email',
            coalesce(op.email, ''),
            'phone',
            coalesce(op.phone, ''),
            'city',
            coalesce(op.city, ''),
            'district',
            coalesce(op.district, ''),
            'about',
            coalesce(ro.about, ''),
            'avatarUrl',
            op.avatar_url)) AS row_json
      FROM
        public.connection_requests cr
        INNER JOIN public.profiles op ON op.id = cr.owner_user_id
        LEFT JOIN public.role_profiles_owner ro ON ro.user_id = op.id
      WHERE
        cr.vet_user_id = vet_uid
        AND cr.status = 'pending'::public.connection_request_status) sub), '[]'::jsonb);
END;

$$;

COMMENT ON FUNCTION public.list_vet_incoming_connection_requests () IS
  'Veterinere gelen bekleyen istekler; sahip profiles + role_profiles_owner özeti (kart UI).';
