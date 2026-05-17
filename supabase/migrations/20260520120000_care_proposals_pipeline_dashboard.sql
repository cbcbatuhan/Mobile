-- =============================================================================
-- Bakım talebi (care_service_proposals) + care_requests birleşik listeler,
-- thread’de tüm öneri durumları, talep sonrası sistem mesajı,
-- bakıcı/sahip özet RPC’lerinde pipeline satırları.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.list_care_proposals_for_thread (p_thread_id uuid)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
BEGIN
  PERFORM
    public._assert_thread_messaging_allowed (p_thread_id);
  RETURN coalesce((
    SELECT
      jsonb_agg(x.j ORDER BY x.created_at DESC)
    FROM (
      SELECT
        p.created_at,
        jsonb_build_object(
          'id',
          p.id::text,
          'status',
          p.status::text,
          'ownerUserId',
          p.owner_user_id::text,
          'caregiverUserId',
          p.caregiver_user_id::text,
          'petId',
          p.pet_id::text,
          'petName',
          coalesce(pet.name, ''),
          'ownerName',
          coalesce(nullif(trim(op.display_name), ''), split_part(op.email, '@', 1), 'Hayvan sahibi'),
          'ownerCity',
          coalesce(nullif(trim(op.city), ''), ''),
          'ownerDistrict',
          coalesce(nullif(trim(op.district), ''), ''),
          'serviceKind',
          p.service_kind,
          'durationHours',
          p.duration_hours,
          'priceTrySnapshot',
          p.price_try_snapshot,
          'proposedStartAt',
          p.proposed_start_at::text,
          'detail',
          coalesce(p.detail, ''),
          'createdAt',
          p.created_at::text) AS j
      FROM
        public.care_service_proposals p
        INNER JOIN public.pets pet ON pet.id = p.pet_id
        INNER JOIN public.profiles op ON op.id = p.owner_user_id
      WHERE
        p.thread_id = p_thread_id) x), '[]'::jsonb);
END;
$$;

COMMENT ON FUNCTION public.list_care_proposals_for_thread (uuid) IS
  'Thread’deki tüm bakım önerileri (tüm durumlar), hayvan sahibi ve pet bilgisi ile.';

CREATE OR REPLACE FUNCTION public.create_care_service_proposal (
  p_thread_id uuid,
  p_pet_id uuid,
  p_service_kind text,
  p_duration_hours int,
  p_price_try_snapshot text,
  p_proposed_start_at timestamptz,
  p_availability_preferences jsonb DEFAULT '{}'::jsonb,
  p_detail text DEFAULT ''
)
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  me uuid := auth.uid ();
  t public.message_threads;
  cg uuid;
  own uuid;
  pet uuid;
  new_proposal_id uuid;
BEGIN
  IF me IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_authenticated');
  END IF;
  t := public._assert_thread_messaging_allowed (p_thread_id);
  IF t.kind <> 'caregiver_owner'::public.message_thread_kind THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'wrong_thread_kind');
  END IF;
  IF EXISTS (
    SELECT
      1
    FROM
      public.role_profiles_caregiver c
    WHERE
      c.user_id = t.user_low)
    AND EXISTS (
      SELECT
        1
      FROM
        public.role_profiles_owner o
      WHERE
        o.user_id = t.user_high) THEN
    cg := t.user_low;
    own := t.user_high;
  ELSIF EXISTS (
    SELECT
      1
    FROM
      public.role_profiles_caregiver c
    WHERE
      c.user_id = t.user_high)
    AND EXISTS (
      SELECT
      1
      FROM
        public.role_profiles_owner o
      WHERE
        o.user_id = t.user_low) THEN
    cg := t.user_high;
    own := t.user_low;
  ELSE
    RETURN jsonb_build_object('ok', FALSE, 'error', 'wrong_thread_kind');
  END IF;
  IF me <> own THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'owner_only');
  END IF;
  IF coalesce(trim(p_service_kind), '') = '' OR p_duration_hours IS NULL OR p_duration_hours < 1 OR p_duration_hours > 72 THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'invalid_service');
  END IF;
  IF p_proposed_start_at IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'invalid_start');
  END IF;
  SELECT
    p.id INTO pet
  FROM
    public.pets p
  WHERE
    p.id = p_pet_id
    AND p.owner_user_id = me;
  IF pet IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'invalid_pet');
  END IF;
  INSERT INTO public.care_service_proposals (
    thread_id,
    owner_user_id,
    caregiver_user_id,
    pet_id,
    service_kind,
    duration_hours,
    price_try_snapshot,
    proposed_start_at,
    availability_preferences,
    detail)
  VALUES (
    p_thread_id,
    me,
    cg,
    pet,
    trim(p_service_kind),
    p_duration_hours,
    coalesce(trim(p_price_try_snapshot), ''),
    p_proposed_start_at,
    coalesce(p_availability_preferences, '{}'::jsonb),
    coalesce(trim(p_detail), ''))
RETURNING
  id INTO new_proposal_id;
  INSERT INTO public.messages (
    thread_id,
    sender_user_id,
    body,
    attachment_storage_path,
    attachment_mime_type,
    attachment_original_name)
  VALUES (
    p_thread_id,
    me,
    '[Sistem] Bakım talebiniz gönderildi. Bakım Talepleri sekmesinden durumu izleyebilirsiniz.',
    NULL,
    NULL,
    NULL);
  INSERT INTO public.notifications (
    user_id,
    kind,
    title,
    body,
    payload)
  VALUES (
    cg,
    'care_proposal',
    'Yeni bakım talebi önerisi',
    'Bir hayvan sahibi bakım talebi oluşturdu. Mesajlar sekmesinden inceleyebilirsiniz.',
    jsonb_build_object('proposalId', new_proposal_id::text));
  RETURN jsonb_build_object('ok', TRUE, 'proposalId', new_proposal_id::text);
END;
$$;

COMMENT ON FUNCTION public.create_care_service_proposal (uuid, uuid, text, int, text, timestamptz, jsonb, text) IS
  'Sahip: öneri + sohbette sistem mesajı + bakıcı bildirimi.';

-- -----------------------------------------------------------------------------
-- Bakıcı: öneriler + bağlantısız care_requests (tek liste; Bakım Talepleri sekmesi)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_care_pipeline_for_caregiver ()
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
WITH
  me AS (
    SELECT
      auth.uid () AS uid
  ),
  chk AS (
    SELECT
      EXISTS (
        SELECT
          1
        FROM
          public.user_roles ur,
          me
        WHERE
          ur.user_id = me.uid
          AND ur.role = 'bakici'::public.app_user_role) AS ok
    FROM
      me
  )
SELECT
  CASE WHEN (SELECT ok FROM chk) THEN
    coalesce((
      SELECT
        jsonb_agg(u.j ORDER BY u.ord DESC NULLS LAST)
      FROM (
        SELECT
          greatest(p.updated_at, p.created_at) AS ord,
          jsonb_build_object(
            'rowKind', 'proposal',
            'id', p.id::text,
            'proposalId', p.id::text,
            'careRequestId', CASE WHEN p.care_request_id IS NULL THEN NULL ELSE p.care_request_id::text END,
            'ownerName', coalesce(nullif(trim(op.display_name), ''), split_part(op.email, '@', 1), 'Hayvan sahibi'),
            'petName', pet.name,
            'district', coalesce(nullif(trim(op.district), ''), ''),
            'serviceKind', p.service_kind,
            'durationHours', p.duration_hours,
            'priceTrySnapshot', p.price_try_snapshot,
            'proposedStartAt', p.proposed_start_at::text,
            'proposalStatus', p.status::text,
            'careRequestStatus', CASE WHEN cr.id IS NULL THEN NULL ELSE cr.status::text END,
            'threadId', p.thread_id::text,
            'title', coalesce(nullif(trim(p.service_kind), ''), 'Bakım talebi'),
            'detail', coalesce(p.detail, ''),
            'createdAt', p.created_at::text,
            'updatedAt', p.updated_at::text,
            'pipelineStatus',
            CASE WHEN p.status = 'pending'::public.care_service_proposal_status THEN
              'pending_proposal'
            WHEN p.status = 'rejected'::public.care_service_proposal_status THEN
              'rejected_proposal'
            WHEN p.status = 'withdrawn'::public.care_service_proposal_status THEN
              'withdrawn_proposal'
            WHEN p.status = 'accepted'::public.care_service_proposal_status
              AND cr.id IS NOT NULL THEN
              cr.status::text
            ELSE
              'pending_proposal'
            END) AS j
        FROM
          public.care_service_proposals p
          INNER JOIN public.pets pet ON pet.id = p.pet_id
          INNER JOIN public.profiles op ON op.id = p.owner_user_id
          LEFT JOIN public.care_requests cr ON cr.id = p.care_request_id,
          me
        WHERE
          p.caregiver_user_id = me.uid
        UNION ALL
        SELECT
          cr.updated_at AS ord,
          jsonb_build_object(
            'rowKind', 'care_request',
            'id', cr.id::text,
            'proposalId', NULL,
            'careRequestId', cr.id::text,
            'ownerName', coalesce(nullif(trim(op2.display_name), ''), split_part(op2.email, '@', 1), 'Hayvan sahibi'),
            'petName', pet2.name,
            'district', coalesce(nullif(trim(op2.district), ''), ''),
            'serviceKind', NULL,
            'durationHours', NULL,
            'priceTrySnapshot', NULL,
            'proposedStartAt', NULL,
            'proposalStatus', NULL,
            'careRequestStatus', cr.status::text,
            'threadId', NULL,
            'title', coalesce(nullif(trim(cr.title), ''), 'Bakım talebi'),
            'detail', coalesce(cr.detail, ''),
            'createdAt', cr.created_at::text,
            'updatedAt', cr.updated_at::text,
            'pipelineStatus', cr.status::text) AS j
        FROM
          public.care_requests cr
          INNER JOIN public.pets pet2 ON pet2.id = cr.pet_id
          INNER JOIN public.profiles op2 ON op2.id = cr.owner_user_id,
          me
        WHERE
          cr.caregiver_user_id = me.uid
          AND NOT EXISTS (
            SELECT
              1
            FROM
              public.care_service_proposals p2
            WHERE
              p2.care_request_id = cr.id)) u
      LIMIT 120), '[]'::jsonb)
  ELSE
    '[]'::jsonb
  END;

$$;

REVOKE ALL ON FUNCTION public.list_care_pipeline_for_caregiver () FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.list_care_pipeline_for_caregiver () TO authenticated;

COMMENT ON FUNCTION public.list_care_pipeline_for_caregiver () IS
  'Bakıcı: mesajdan gelen öneriler + bağlantısız care_requests; Bakım Talepleri sekmesi.';

-- -----------------------------------------------------------------------------
-- Hayvan sahibi: aynı pipeline (bakıcı adı dahil)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_care_pipeline_for_owner ()
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
WITH
  me AS (
    SELECT
      auth.uid () AS uid
  )
SELECT
  coalesce((
    SELECT
      jsonb_agg(u.j ORDER BY u.ord DESC NULLS LAST)
    FROM (
      SELECT
        greatest(p.updated_at, p.created_at) AS ord,
        jsonb_build_object(
          'rowKind', 'proposal',
          'id', p.id::text,
          'proposalId', p.id::text,
          'careRequestId', CASE WHEN p.care_request_id IS NULL THEN NULL ELSE p.care_request_id::text END,
          'caregiverName', coalesce(nullif(trim(cgp.display_name), ''), split_part(cgp.email, '@', 1), 'Bakıcı'),
          'ownerName', coalesce(nullif(trim(op.display_name), ''), split_part(op.email, '@', 1), 'Hayvan sahibi'),
          'petName', pet.name,
          'district', coalesce(nullif(trim(op.district), ''), ''),
          'serviceKind', p.service_kind,
          'durationHours', p.duration_hours,
          'priceTrySnapshot', p.price_try_snapshot,
          'proposedStartAt', p.proposed_start_at::text,
          'proposalStatus', p.status::text,
          'careRequestStatus', CASE WHEN cr.id IS NULL THEN NULL ELSE cr.status::text END,
          'threadId', p.thread_id::text,
          'title', coalesce(nullif(trim(p.service_kind), ''), 'Bakım talebi'),
          'detail', coalesce(p.detail, ''),
          'createdAt', p.created_at::text,
          'updatedAt', p.updated_at::text,
          'pipelineStatus',
          CASE WHEN p.status = 'pending'::public.care_service_proposal_status THEN
            'pending_proposal'
          WHEN p.status = 'rejected'::public.care_service_proposal_status THEN
            'rejected_proposal'
          WHEN p.status = 'withdrawn'::public.care_service_proposal_status THEN
            'withdrawn_proposal'
          WHEN p.status = 'accepted'::public.care_service_proposal_status
            AND cr.id IS NOT NULL THEN
            cr.status::text
          ELSE
            'pending_proposal'
          END) AS j
      FROM
        public.care_service_proposals p
        INNER JOIN public.pets pet ON pet.id = p.pet_id
        INNER JOIN public.profiles op ON op.id = p.owner_user_id
        INNER JOIN public.profiles cgp ON cgp.id = p.caregiver_user_id
        LEFT JOIN public.care_requests cr ON cr.id = p.care_request_id,
        me
      WHERE
        p.owner_user_id = me.uid
      UNION ALL
      SELECT
        cr.updated_at AS ord,
        jsonb_build_object(
          'rowKind', 'care_request',
          'id', cr.id::text,
          'proposalId', NULL,
          'careRequestId', cr.id::text,
          'caregiverName', coalesce(nullif(trim(cg2.display_name), ''), split_part(cg2.email, '@', 1), 'Bakıcı'),
          'ownerName', coalesce(nullif(trim(op2.display_name), ''), split_part(op2.email, '@', 1), 'Hayvan sahibi'),
          'petName', pet2.name,
          'district', coalesce(nullif(trim(op2.district), ''), ''),
          'serviceKind', NULL,
          'durationHours', NULL,
          'priceTrySnapshot', NULL,
          'proposedStartAt', NULL,
          'proposalStatus', NULL,
          'careRequestStatus', cr.status::text,
          'threadId', NULL,
          'title', coalesce(nullif(trim(cr.title), ''), 'Bakım talebi'),
          'detail', coalesce(cr.detail, ''),
          'createdAt', cr.created_at::text,
          'updatedAt', cr.updated_at::text,
          'pipelineStatus', cr.status::text) AS j
      FROM
        public.care_requests cr
        INNER JOIN public.pets pet2 ON pet2.id = cr.pet_id
        INNER JOIN public.profiles op2 ON op2.id = cr.owner_user_id
        INNER JOIN public.profiles cg2 ON cg2.id = cr.caregiver_user_id,
        me
      WHERE
        cr.owner_user_id = me.uid
        AND NOT EXISTS (
          SELECT
            1
          FROM
            public.care_service_proposals p2
          WHERE
            p2.care_request_id = cr.id)) u
    LIMIT 120), '[]'::jsonb)
FROM
  me;

$$;

REVOKE ALL ON FUNCTION public.list_care_pipeline_for_owner () FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.list_care_pipeline_for_owner () TO authenticated;

COMMENT ON FUNCTION public.list_care_pipeline_for_owner () IS
  'Hayvan sahibi: öneriler + bağlantısız care_requests; Bakım Talepleri sekmesi.';
