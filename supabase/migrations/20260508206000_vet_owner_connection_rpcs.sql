-- Hayvan sahibi ↔ veteriner bağlantıları: tekil bekleyen istekler, rehber RPC’leri,
-- RLS ile görünmeyen profil alanları için SECURITY DEFINER okumaları,
-- vet_owner_links INSERT (yalnızca vet RLS) senaryoları için atomik kabul/teklif RPC’leri.

-- -----------------------------------------------------------------------------
-- Tekil bekleyen kayıtlar
-- -----------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS connection_requests_one_pending_per_pair ON public.connection_requests (
  owner_user_id,
  vet_user_id
)
WHERE
  status = 'pending'::public.connection_request_status;

CREATE UNIQUE INDEX IF NOT EXISTS vet_owner_invites_one_pending_per_vet_target_ab ON public.vet_owner_invites (
  vet_user_id,
  target_owner_anima_buddy_id
)
WHERE
  status = 'pending'::public.vet_invite_status
  AND target_owner_anima_buddy_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- vet_owner_invites: hedef sahip satırı henüz çözülmeden sahibin SELECT/UPDATE
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS voi_select_parties ON public.vet_owner_invites;

CREATE POLICY voi_select_parties ON public.vet_owner_invites FOR SELECT TO authenticated USING (
  vet_user_id = auth.uid ()
  OR resolved_owner_user_id = auth.uid ()
  OR (
    target_owner_anima_buddy_id IS NOT NULL
    AND EXISTS (
      SELECT
        1
      FROM
        public.profiles p
      WHERE
        p.id = auth.uid ()
        AND upper(trim(p.anima_buddy_id)) = upper(trim(vet_owner_invites.target_owner_anima_buddy_id))
    )
  )
);

DROP POLICY IF EXISTS voi_update_parties ON public.vet_owner_invites;

CREATE POLICY voi_update_parties ON public.vet_owner_invites FOR UPDATE TO authenticated USING (
  vet_user_id = auth.uid ()
  OR resolved_owner_user_id = auth.uid ()
  OR (
    target_owner_anima_buddy_id IS NOT NULL
    AND EXISTS (
      SELECT
        1
      FROM
        public.profiles p
      WHERE
        p.id = auth.uid ()
        AND upper(trim(p.anima_buddy_id)) = upper(trim(vet_owner_invites.target_owner_anima_buddy_id))
    )
  )
)
WITH CHECK (
  vet_user_id = auth.uid ()
  OR resolved_owner_user_id = auth.uid ()
  OR (
    target_owner_anima_buddy_id IS NOT NULL
    AND EXISTS (
      SELECT
        1
      FROM
        public.profiles p
      WHERE
        p.id = auth.uid ()
        AND upper(trim(p.anima_buddy_id)) = upper(trim(vet_owner_invites.target_owner_anima_buddy_id))
    )
  )
);

-- -----------------------------------------------------------------------------
-- Yardımcı: onaylı veteriner + profil birleşimi (search_path sabit)
-- -----------------------------------------------------------------------------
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
      coalesce(nullif(trim(p.display_name), ''), p.anima_buddy_id),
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

COMMENT ON FUNCTION public._vet_directory_row (uuid) IS
  'İç yardımcı: tek veteriner için rehber/kart alanları (SECURITY DEFINER).';

REVOKE ALL ON FUNCTION public._vet_directory_row (uuid)
FROM
  PUBLIC;

-- -----------------------------------------------------------------------------
-- list_directory_veterinarians — tüm onaylı veterinerler (genel rehber)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_directory_veterinarians ()
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
  SELECT
    CASE WHEN auth.uid () IS NULL THEN
      '[]'::jsonb
    ELSE
      coalesce((
        SELECT
          jsonb_agg(public._vet_directory_row(r.user_id) ORDER BY coalesce(p.display_name, p.anima_buddy_id))
        FROM
          public.role_profiles_veterinarian r
          INNER JOIN public.profiles p ON p.id = r.user_id
          INNER JOIN public.user_roles ur ON ur.user_id = p.id
            AND ur.role = 'veteriner'::public.app_user_role
        WHERE
          r.access_status = 'approved'::public.vet_access_status), '[]'::jsonb)
    END;

$$;

REVOKE ALL ON FUNCTION public.list_directory_veterinarians ()
FROM
  PUBLIC;

GRANT EXECUTE ON FUNCTION public.list_directory_veterinarians () TO authenticated;

COMMENT ON FUNCTION public.list_directory_veterinarians () IS
  'Onaylı veteriner rehberi; profiles RLS bypass (yalnız genel alanlar).';

-- -----------------------------------------------------------------------------
-- get_veterinarian_public_profile — tek kayıt (detay modal)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_veterinarian_public_profile (p_vet_user_id uuid)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  j jsonb;
BEGIN
  IF auth.uid () IS NULL THEN
    RETURN NULL;
  END IF;
  j := public._vet_directory_row(p_vet_user_id);
  IF j IS NULL THEN
    RETURN NULL;
  END IF;
  RETURN j;
END;

$$;

REVOKE ALL ON FUNCTION public.get_veterinarian_public_profile (uuid)
FROM
  PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_veterinarian_public_profile (uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- list_owner_vet_connection_state — bağlı veterinerler, giden bekleyen istekler, gelen vet teklifleri
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_owner_vet_connection_state ()
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
BEGIN
  IF uid IS NULL THEN
    RETURN jsonb_build_object('linked', '[]'::jsonb, 'pendingOutgoing', '[]'::jsonb, 'vetInvites', '[]'::jsonb);
  END IF;
  IF NOT EXISTS (
    SELECT
      1
    FROM
      public.user_roles ur
    WHERE
      ur.user_id = uid
      AND ur.role = 'hayvan_sahibi'::public.app_user_role) THEN
  RETURN jsonb_build_object('linked', '[]'::jsonb, 'pendingOutgoing', '[]'::jsonb, 'vetInvites', '[]'::jsonb);
END IF;
  RETURN jsonb_build_object(
    'linked',
    coalesce((
      SELECT
        jsonb_agg(public._vet_directory_row(l.vet_user_id) ORDER BY l.created_at DESC)
      FROM
        public.vet_owner_links l
      WHERE
        l.owner_user_id = uid
        AND l.status = 'active'::public.link_status
        AND l.ended_at IS NULL), '[]'::jsonb), 'pendingOutgoing', coalesce((
        SELECT
          jsonb_agg(
            jsonb_build_object(
              'requestId',
              cr.id::text,
              'vetUserId',
              cr.vet_user_id::text,
              'createdAt',
              cr.created_at,
              'message',
              cr.message,
              'vet',
              public._vet_directory_row(cr.vet_user_id)) ORDER BY cr.created_at DESC)
          FROM
            public.connection_requests cr
          WHERE
            cr.owner_user_id = uid
            AND cr.status = 'pending'::public.connection_request_status), '[]'::jsonb), 'vetInvites', coalesce((
            SELECT
              jsonb_agg(
                jsonb_build_object(
                  'id',
                  i.id::text,
                  'vetUserId',
                  i.vet_user_id::text,
                  'vetName',
                  coalesce(nullif(trim(pv.display_name), ''), pv.anima_buddy_id),
                  'clinicName',
                  coalesce(rv.clinic_profile ->> 'workplaceName', ''),
                  'createdAt',
                  i.created_at) ORDER BY i.created_at DESC)
              FROM
                public.vet_owner_invites i
                INNER JOIN public.profiles pv ON pv.id = i.vet_user_id
                INNER JOIN public.role_profiles_veterinarian rv ON rv.user_id = pv.id
              WHERE
                i.status = 'pending'::public.vet_invite_status
                AND i.target_owner_anima_buddy_id IS NOT NULL
                AND upper(trim(i.target_owner_anima_buddy_id)) = (
                  SELECT
                    upper(trim(p0.anima_buddy_id))
                  FROM
                    public.profiles p0
                  WHERE
                    p0.id = uid)), '[]'::jsonb));
END;

$$;

REVOKE ALL ON FUNCTION public.list_owner_vet_connection_state ()
FROM
  PUBLIC;

GRANT EXECUTE ON FUNCTION public.list_owner_vet_connection_state () TO authenticated;

-- -----------------------------------------------------------------------------
-- owner_send_vet_connection_request
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.owner_send_vet_connection_request (p_vet_user_id uuid, p_message text)
  RETURNS uuid
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  new_id uuid;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  IF NOT public.owner_has_premium_subscription (uid) THEN
    RAISE EXCEPTION 'owner_not_premium';
  END IF;
  IF NOT EXISTS (
    SELECT
      1
    FROM
      public.user_roles ur
    WHERE
      ur.user_id = uid
      AND ur.role = 'hayvan_sahibi'::public.app_user_role) THEN
  RAISE EXCEPTION 'not_owner';
END IF;
  IF uid = p_vet_user_id THEN
    RAISE EXCEPTION 'invalid_target';
  END IF;
  IF public._vet_directory_row (p_vet_user_id) IS NULL THEN
    RAISE EXCEPTION 'vet_not_listed';
  END IF;
  IF EXISTS (
    SELECT
      1
    FROM
      public.vet_owner_links l
    WHERE
      l.owner_user_id = uid
      AND l.vet_user_id = p_vet_user_id
      AND l.status = 'active'::public.link_status
      AND l.ended_at IS NULL) THEN
  RAISE EXCEPTION 'already_linked';
END IF;
  IF EXISTS (
    SELECT
      1
    FROM
      public.connection_requests cr
    WHERE
      cr.owner_user_id = uid
      AND cr.vet_user_id = p_vet_user_id
      AND cr.status = 'pending'::public.connection_request_status) THEN
  RAISE EXCEPTION 'duplicate_pending';
END IF;
  INSERT INTO public.connection_requests (owner_user_id, vet_user_id, status, message)
    VALUES (uid, p_vet_user_id, 'pending'::public.connection_request_status, nullif(trim(p_message), ''))
  RETURNING
    id INTO new_id;
  RETURN new_id;
END;

$$;

REVOKE ALL ON FUNCTION public.owner_send_vet_connection_request (uuid, text)
FROM
  PUBLIC;

GRANT EXECUTE ON FUNCTION public.owner_send_vet_connection_request (uuid, text) TO authenticated;

-- -----------------------------------------------------------------------------
-- accept_connection_request (vet kabul: istek + link atomik)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.accept_connection_request (p_request_id uuid)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  r public.connection_requests%ROWTYPE;
  vet_uid uuid := auth.uid ();
BEGIN
  IF vet_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  SELECT
    * INTO r
  FROM
    public.connection_requests
  WHERE
    id = p_request_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_found';
  END IF;
  IF r.vet_user_id <> vet_uid THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF r.status <> 'pending'::public.connection_request_status THEN
    RAISE EXCEPTION 'invalid_status';
  END IF;
  IF NOT public.owner_has_premium_subscription (r.owner_user_id) THEN
    RAISE EXCEPTION 'owner_not_premium';
  END IF;
  IF NOT EXISTS (
    SELECT
      1
    FROM
      public.user_roles ur
    WHERE
      ur.user_id = vet_uid
      AND ur.role = 'veteriner'::public.app_user_role) THEN
  RAISE EXCEPTION 'not_vet';
END IF;
  UPDATE
    public.connection_requests
  SET
    status = 'accepted'::public.connection_request_status
  WHERE
    id = p_request_id;
  IF NOT EXISTS (
    SELECT
      1
    FROM
      public.vet_owner_links l
    WHERE
      l.vet_user_id = r.vet_user_id
      AND l.owner_user_id = r.owner_user_id
      AND l.status = 'active'::public.link_status
      AND l.ended_at IS NULL) THEN
  INSERT INTO public.vet_owner_links (vet_user_id, owner_user_id, status, ended_at)
    VALUES (r.vet_user_id, r.owner_user_id, 'active'::public.link_status, NULL);
END IF;
END;

$$;

REVOKE ALL ON FUNCTION public.accept_connection_request (uuid)
FROM
  PUBLIC;

GRANT EXECUTE ON FUNCTION public.accept_connection_request (uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- list_vet_incoming_connection_requests — bekleyen isteklerde yalnızca AB-ID + mesaj
-- -----------------------------------------------------------------------------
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
      jsonb_agg(
        jsonb_build_object(
          'id',
          cr.id::text,
          'createdAt',
          cr.created_at,
          'message',
          cr.message,
          'ownerAnimaBuddyId',
          op.anima_buddy_id) ORDER BY cr.created_at DESC)
    FROM
      public.connection_requests cr
      INNER JOIN public.profiles op ON op.id = cr.owner_user_id
    WHERE
      cr.vet_user_id = vet_uid
      AND cr.status = 'pending'::public.connection_request_status), '[]'::jsonb);
END;

$$;

REVOKE ALL ON FUNCTION public.list_vet_incoming_connection_requests ()
FROM
  PUBLIC;

GRANT EXECUTE ON FUNCTION public.list_vet_incoming_connection_requests () TO authenticated;

-- -----------------------------------------------------------------------------
-- list_vet_linked_owner_cards — bağlı sahipler (özet kart)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_vet_linked_owner_cards ()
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
      jsonb_agg(row_json ORDER BY row_json ->> 'ownerAnimaBuddyId')
    FROM (
      SELECT
        jsonb_build_object(
          'ownerUserId',
          po.id::text,
          'ownerAnimaBuddyId',
          po.anima_buddy_id,
          'displayLabel',
          coalesce(
            nullif(trim(po.display_name), ''),
            nullif(trim(concat_ws(' ', ro.first_name, ro.last_name)), ''),
            po.anima_buddy_id),
          'petNames',
          coalesce((
            SELECT
              jsonb_agg(pt.name ORDER BY pt.sort_order, pt.name)
            FROM
              public.pets pt
            WHERE
              pt.owner_user_id = po.id), '[]'::jsonb)) AS row_json
      FROM
        public.vet_owner_links l
        INNER JOIN public.profiles po ON po.id = l.owner_user_id
        LEFT JOIN public.role_profiles_owner ro ON ro.user_id = po.id
      WHERE
        l.vet_user_id = vet_uid
        AND l.status = 'active'::public.link_status
        AND l.ended_at IS NULL) s), '[]'::jsonb);
END;

$$;

REVOKE ALL ON FUNCTION public.list_vet_linked_owner_cards ()
FROM
  PUBLIC;

GRANT EXECUTE ON FUNCTION public.list_vet_linked_owner_cards () TO authenticated;

-- -----------------------------------------------------------------------------
-- get_linked_owner_detail_for_vet — tam profil + petler (yalnız aktif bağda)
-- -----------------------------------------------------------------------------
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
          pt.medications) ORDER BY pt.sort_order, pt.name), '[]'::jsonb)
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

REVOKE ALL ON FUNCTION public.get_linked_owner_detail_for_vet (uuid)
FROM
  PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_linked_owner_detail_for_vet (uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- vet_propose_owner_invite
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.vet_propose_owner_invite (p_target_owner_anima_buddy_id text)
  RETURNS uuid
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  vet_uid uuid := auth.uid ();
  ab text := upper(trim(p_target_owner_anima_buddy_id));
  owner_id uuid;
  new_id uuid;
BEGIN
  IF vet_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  IF ab IS NULL OR ab = '' THEN
    RAISE EXCEPTION 'empty_target';
  END IF;
  IF NOT EXISTS (
    SELECT
      1
    FROM
      public.user_roles ur
    WHERE
      ur.user_id = vet_uid
      AND ur.role = 'veteriner'::public.app_user_role) THEN
  RAISE EXCEPTION 'not_vet';
END IF;
  IF public._vet_directory_row (vet_uid) IS NULL THEN
    RAISE EXCEPTION 'vet_not_approved';
  END IF;
  SELECT
    p.id INTO owner_id
  FROM
    public.profiles p
    INNER JOIN public.user_roles ur ON ur.user_id = p.id
      AND ur.role = 'hayvan_sahibi'::public.app_user_role
  WHERE
    upper(trim(p.anima_buddy_id)) = ab;
  IF owner_id IS NULL THEN
    RAISE EXCEPTION 'owner_not_found';
  END IF;
  IF owner_id = vet_uid THEN
    RAISE EXCEPTION 'invalid_target';
  END IF;
  IF NOT public.owner_has_premium_subscription (owner_id) THEN
    RAISE EXCEPTION 'owner_not_premium';
  END IF;
  IF EXISTS (
    SELECT
      1
    FROM
      public.vet_owner_links l
    WHERE
      l.vet_user_id = vet_uid
      AND l.owner_user_id = owner_id
      AND l.status = 'active'::public.link_status
      AND l.ended_at IS NULL) THEN
  RAISE EXCEPTION 'already_linked';
END IF;
  IF EXISTS (
    SELECT
      1
    FROM
      public.connection_requests cr
    WHERE
      cr.owner_user_id = owner_id
      AND cr.vet_user_id = vet_uid
      AND cr.status = 'pending'::public.connection_request_status) THEN
  RAISE EXCEPTION 'owner_pending_request_exists';
END IF;
  IF EXISTS (
    SELECT
      1
    FROM
      public.vet_owner_invites i
    WHERE
      i.vet_user_id = vet_uid
      AND upper(trim(i.target_owner_anima_buddy_id)) = ab
      AND i.status = 'pending'::public.vet_invite_status) THEN
  RAISE EXCEPTION 'duplicate_pending_invite';
END IF;
  INSERT INTO public.vet_owner_invites (vet_user_id, target_owner_anima_buddy_id, resolved_owner_user_id, status)
    VALUES (vet_uid, ab, NULL, 'pending'::public.vet_invite_status)
  RETURNING
    id INTO new_id;
  RETURN new_id;
END;

$$;

REVOKE ALL ON FUNCTION public.vet_propose_owner_invite (text)
FROM
  PUBLIC;

GRANT EXECUTE ON FUNCTION public.vet_propose_owner_invite (text) TO authenticated;

-- -----------------------------------------------------------------------------
-- owner_respond_vet_invite
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.owner_respond_vet_invite (p_invite_id uuid, p_accept boolean)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  inv public.vet_owner_invites%ROWTYPE;
  my_ab text;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  SELECT
    anima_buddy_id INTO my_ab
  FROM
    public.profiles
  WHERE
    id = uid;
  SELECT
    * INTO inv
  FROM
    public.vet_owner_invites
  WHERE
    id = p_invite_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_found';
  END IF;
  IF inv.status <> 'pending'::public.vet_invite_status THEN
    RAISE EXCEPTION 'invalid_status';
  END IF;
  IF inv.target_owner_anima_buddy_id IS NULL OR upper(trim(inv.target_owner_anima_buddy_id)) <> upper(trim(my_ab)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF NOT public.owner_has_premium_subscription (uid) THEN
    RAISE EXCEPTION 'owner_not_premium';
  END IF;
  IF p_accept THEN
    UPDATE
      public.vet_owner_invites
    SET
      status = 'accepted'::public.vet_invite_status,
      resolved_owner_user_id = uid
    WHERE
      id = p_invite_id;
    IF NOT EXISTS (
      SELECT
        1
      FROM
        public.vet_owner_links l
      WHERE
        l.vet_user_id = inv.vet_user_id
        AND l.owner_user_id = uid
        AND l.status = 'active'::public.link_status
        AND l.ended_at IS NULL) THEN
      INSERT INTO public.vet_owner_links (vet_user_id, owner_user_id, status, ended_at)
        VALUES (inv.vet_user_id, uid, 'active'::public.link_status, NULL);
    END IF;
  ELSE
    UPDATE
      public.vet_owner_invites
    SET
      status = 'declined'::public.vet_invite_status,
      resolved_owner_user_id = uid
    WHERE
      id = p_invite_id;
  END IF;
END;

$$;

REVOKE ALL ON FUNCTION public.owner_respond_vet_invite (uuid, boolean)
FROM
  PUBLIC;

GRANT EXECUTE ON FUNCTION public.owner_respond_vet_invite (uuid, boolean) TO authenticated;
