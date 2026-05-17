-- Mesaj ekleri meta, gövde-esnek kısıt, thread son mesaj tetikleyicisi, mesaj ekleri bucket'ı,
-- bakıcı–sahip bakım talebi önerileri ve mesajlaşma yardımcı RPC'leri.

-- -----------------------------------------------------------------------------
-- messages: ek meta + gövde veya ek zorunluluğu
-- -----------------------------------------------------------------------------
ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS attachment_mime_type text,
  ADD COLUMN IF NOT EXISTS attachment_original_name text;

ALTER TABLE public.messages
  DROP CONSTRAINT IF EXISTS messages_body_nonempty;

ALTER TABLE public.messages
  ADD CONSTRAINT messages_body_or_attachment CHECK (
    length(trim(body)) > 0
    OR (
      attachment_storage_path IS NOT NULL
      AND length(trim(attachment_storage_path)) > 0
    )
  );

COMMENT ON COLUMN public.messages.attachment_mime_type IS
  'İsteğe bağlı MIME (image/jpeg, application/pdf, …).';

COMMENT ON COLUMN public.messages.attachment_original_name IS
  'Yükleme sırasındaki dosya adı (gösterim).';

-- -----------------------------------------------------------------------------
-- last_message_at güncelleme
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trg_messages_touch_thread_last ()
  RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = public
  AS $$
BEGIN
  UPDATE
    public.message_threads t
  SET
    last_message_at = NEW.sent_at
  WHERE
    t.id = NEW.thread_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_messages_touch_thread_last ON public.messages;

CREATE TRIGGER trg_messages_touch_thread_last
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE PROCEDURE public.trg_messages_touch_thread_last ();

-- -----------------------------------------------------------------------------
-- Bakım talebi önerisi (sahip oluşturur → bakıcı onayı → care_requests)
-- -----------------------------------------------------------------------------
CREATE TYPE public.care_service_proposal_status AS ENUM (
  'pending',
  'accepted',
  'rejected',
  'withdrawn'
);

CREATE TABLE public.care_service_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  thread_id uuid NOT NULL REFERENCES public.message_threads (id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  caregiver_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  pet_id uuid NOT NULL REFERENCES public.pets (id) ON DELETE CASCADE,
  service_kind text NOT NULL,
  duration_hours int NOT NULL CHECK (duration_hours >= 1 AND duration_hours <= 72),
  price_try_snapshot text NOT NULL DEFAULT '',
  proposed_start_at timestamptz NOT NULL,
  availability_preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  detail text NOT NULL DEFAULT '',
  status public.care_service_proposal_status NOT NULL DEFAULT 'pending'::public.care_service_proposal_status,
  care_request_id uuid REFERENCES public.care_requests (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT care_service_proposals_no_self CHECK (owner_user_id <> caregiver_user_id),
  CONSTRAINT care_service_proposals_pet_owner_fk FOREIGN KEY (owner_user_id, pet_id) REFERENCES public.pets (
    owner_user_id,
    id
  ) ON DELETE CASCADE
);

CREATE INDEX care_service_proposals_caregiver_status_idx ON public.care_service_proposals (
  caregiver_user_id,
  status
);

CREATE INDEX care_service_proposals_owner_status_idx ON public.care_service_proposals (owner_user_id, status);

CREATE INDEX care_service_proposals_thread_idx ON public.care_service_proposals (thread_id);

ALTER TABLE public.care_service_proposals ENABLE ROW LEVEL SECURITY;

CREATE POLICY care_prop_select_parties ON public.care_service_proposals FOR SELECT TO authenticated
  USING (owner_user_id = auth.uid () OR caregiver_user_id = auth.uid ());

CREATE POLICY care_prop_insert_owner ON public.care_service_proposals FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = auth.uid ());

CREATE POLICY care_prop_update_parties ON public.care_service_proposals FOR UPDATE TO authenticated
  USING (owner_user_id = auth.uid () OR caregiver_user_id = auth.uid ());

-- -----------------------------------------------------------------------------
-- message-attachments bucket (private)
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'message-attachments',
  'message-attachments',
  false,
  15728640,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "msg_attach_select_thread_member" ON storage.objects;
DROP POLICY IF EXISTS "msg_attach_insert_thread_member" ON storage.objects;
DROP POLICY IF EXISTS "msg_attach_update_thread_member" ON storage.objects;
DROP POLICY IF EXISTS "msg_attach_delete_thread_member" ON storage.objects;

CREATE POLICY "msg_attach_select_thread_member"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'message-attachments'
  AND EXISTS (
    SELECT
      1
    FROM
      public.message_threads t
    WHERE
      t.id::text = (storage.foldername (name))[1]
      AND (t.user_low = auth.uid ()
        OR t.user_high = auth.uid ())));

CREATE POLICY "msg_attach_insert_thread_member"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'message-attachments'
  AND EXISTS (
    SELECT
      1
    FROM
      public.message_threads t
    WHERE
      t.id::text = (storage.foldername (name))[1]
      AND (t.user_low = auth.uid ()
        OR t.user_high = auth.uid ())));

CREATE POLICY "msg_attach_update_thread_member"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'message-attachments'
  AND EXISTS (
    SELECT
      1
    FROM
      public.message_threads t
    WHERE
      t.id::text = (storage.foldername (name))[1]
      AND (t.user_low = auth.uid ()
        OR t.user_high = auth.uid ())));

CREATE POLICY "msg_attach_delete_thread_member"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'message-attachments'
  AND EXISTS (
    SELECT
      1
    FROM
      public.message_threads t
    WHERE
      t.id::text = (storage.foldername (name))[1]
      AND (t.user_low = auth.uid ()
        OR t.user_high = auth.uid ())));

-- -----------------------------------------------------------------------------
-- Yardımcı: thread katılımcısı ve aktif bağlantı
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._thread_partner_uid (t public.message_threads, me uuid)
  RETURNS uuid
  LANGUAGE sql
  STABLE
  SET search_path = public
  AS $$
  SELECT
    CASE WHEN t.user_low = me THEN
      t.user_high
    ELSE
      t.user_low
    END;

$$;

CREATE OR REPLACE FUNCTION public._can_use_vet_owner_thread (t public.message_threads)
  RETURNS boolean
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  u1 uuid := t.user_low;
  u2 uuid := t.user_high;
  vet uuid;
  own uuid;
BEGIN
  IF t.kind <> 'vet_owner'::public.message_thread_kind THEN
    RETURN FALSE;
  END IF;
  IF public.is_approved_veterinarian (u1) AND NOT public.is_approved_veterinarian (u2) THEN
    vet := u1;
    own := u2;
  ELSIF public.is_approved_veterinarian (u2) AND NOT public.is_approved_veterinarian (u1) THEN
    vet := u2;
    own := u1;
  ELSE
    RETURN FALSE;
  END IF;
  RETURN public.has_active_vet_owner_link (vet, own);
END;
$$;

CREATE OR REPLACE FUNCTION public._can_use_caregiver_owner_thread (t public.message_threads)
  RETURNS boolean
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  u1 uuid := t.user_low;
  u2 uuid := t.user_high;
  cg uuid;
  own uuid;
BEGIN
  IF t.kind <> 'caregiver_owner'::public.message_thread_kind THEN
    RETURN FALSE;
  END IF;
  IF EXISTS (
    SELECT
      1
    FROM
      public.role_profiles_caregiver c
    WHERE
      c.user_id = u1)
    AND EXISTS (
      SELECT
        1
      FROM
        public.role_profiles_owner o
      WHERE
        o.user_id = u2) THEN
    cg := u1;
    own := u2;
  ELSIF EXISTS (
    SELECT
      1
    FROM
      public.role_profiles_caregiver c
    WHERE
      c.user_id = u2)
    AND EXISTS (
      SELECT
        1
      FROM
        public.role_profiles_owner o
      WHERE
        o.user_id = u1) THEN
    cg := u2;
    own := u1;
  ELSE
    RETURN FALSE;
  END IF;
  RETURN public.has_active_caregiver_owner_link (cg, own);
END;
$$;

CREATE OR REPLACE FUNCTION public._assert_thread_messaging_allowed (p_thread_id uuid)
  RETURNS public.message_threads
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  me uuid := auth.uid ();
  t public.message_threads;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'MSG_AUTH';
  END IF;
  SELECT
    * INTO t
  FROM
    public.message_threads mt
  WHERE
    mt.id = p_thread_id
    AND mt.archived_at IS NULL
    AND (mt.user_low = me
      OR mt.user_high = me);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'MSG_THREAD';
  END IF;
  IF t.kind = 'vet_owner'::public.message_thread_kind THEN
    IF NOT public._can_use_vet_owner_thread (t) THEN
      RAISE EXCEPTION 'MSG_VET_LINK';
    END IF;
  ELSIF t.kind = 'caregiver_owner'::public.message_thread_kind THEN
    IF NOT public._can_use_caregiver_owner_thread (t) THEN
      RAISE EXCEPTION 'MSG_CG_LINK';
    END IF;
  END IF;
  RETURN t;
END;
$$;

-- -----------------------------------------------------------------------------
-- post_message
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.post_message (
  p_thread_id uuid,
  p_body text DEFAULT '',
  p_attachment_storage_path text DEFAULT NULL,
  p_attachment_mime text DEFAULT NULL,
  p_attachment_name text DEFAULT NULL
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
  b text := coalesce(p_body, '');
  att_path text := nullif(trim(coalesce(p_attachment_storage_path, '')), '');
  mid uuid;
BEGIN
  t := public._assert_thread_messaging_allowed (p_thread_id);
  IF length(trim(b)) = 0 AND att_path IS NULL THEN
    RAISE EXCEPTION 'MSG_EMPTY';
  END IF;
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
    CASE WHEN length(trim(b)) = 0 THEN
      '[Ek]'
    ELSE
      b
    END,
    att_path,
    nullif(trim(coalesce(p_attachment_mime, '')), ''),
    nullif(trim(coalesce(p_attachment_name, '')), ''))
RETURNING
  id INTO mid;
  RETURN jsonb_build_object('ok', TRUE, 'messageId', mid::text);
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', SQLERRM);
END;
$$;

REVOKE ALL ON FUNCTION public.post_message (uuid, text, text, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.post_message (uuid, text, text, text, text) TO authenticated;

COMMENT ON FUNCTION public.post_message (uuid, text, text, text, text) IS
  'Katılımcı mesaj gönderir; vet_owner / caregiver_owner için aktif bağlantı şart.';

-- -----------------------------------------------------------------------------
-- list_thread_messages
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_thread_messages (
  p_thread_id uuid,
  p_limit int DEFAULT 80
)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  me uuid := auth.uid ();
  lim int := least(greatest(coalesce(p_limit, 80), 1), 200);
BEGIN
  PERFORM
    public._assert_thread_messaging_allowed (p_thread_id);
  RETURN coalesce((
    SELECT
      jsonb_agg(s.j ORDER BY s.sent_at ASC)
    FROM (
      SELECT
        m.sent_at,
        jsonb_build_object(
          'id',
          m.id::text,
          'threadId',
          m.thread_id::text,
          'senderUserId',
          m.sender_user_id::text,
          'body',
          m.body,
          'sentAt',
          m.sent_at::text,
          'attachmentStoragePath',
          m.attachment_storage_path,
          'attachmentMimeType',
          m.attachment_mime_type,
          'attachmentOriginalName',
          m.attachment_original_name) AS j
      FROM
        public.messages m
      WHERE
        m.thread_id = p_thread_id
      ORDER BY
        m.sent_at DESC
      LIMIT lim) s), '[]'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.list_thread_messages (uuid, int) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.list_thread_messages (uuid, int) TO authenticated;

-- -----------------------------------------------------------------------------
-- mark_thread_read
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mark_thread_read (
  p_thread_id uuid,
  p_last_message_id uuid DEFAULT NULL
)
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  me uuid := auth.uid ();
  now_ts timestamptz := now();
BEGIN
  PERFORM
    public._assert_thread_messaging_allowed (p_thread_id);
  INSERT INTO public.thread_read_positions AS trp (
    user_id,
    thread_id,
    last_read_at,
    last_read_message_id)
  VALUES (
    me,
    p_thread_id,
    now_ts,
    p_last_message_id)
ON CONFLICT (
  user_id,
  thread_id)
  DO UPDATE SET
    last_read_at = excluded.last_read_at,
    last_read_message_id = coalesce(excluded.last_read_message_id, trp.last_read_message_id);
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.mark_thread_read (uuid, uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.mark_thread_read (uuid, uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- ensure_message_thread: bağlantı varsa thread oluştur veya döndür
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ensure_message_thread (
  p_kind public.message_thread_kind,
  p_partner_user_id uuid,
  p_pet_id uuid DEFAULT NULL
)
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  me uuid := auth.uid ();
  low uuid;
  high uuid;
  tid uuid;
  other uuid := p_partner_user_id;
BEGIN
  IF me IS NULL OR other IS NULL OR me = other THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'invalid_users');
  END IF;
  IF me < other THEN
    low := me;
    high := other;
  ELSE
    low := other;
    high := me;
  END IF;
  IF p_kind = 'vet_owner'::public.message_thread_kind THEN
    IF NOT (
      (
        public.is_approved_veterinarian (me)
        AND public.has_active_vet_owner_link (me, other))
      OR (
        public.is_approved_veterinarian (other)
        AND public.has_active_vet_owner_link (other, me))) THEN
      RETURN jsonb_build_object('ok', FALSE, 'error', 'no_vet_owner_link');
    END IF;
  ELSIF p_kind = 'caregiver_owner'::public.message_thread_kind THEN
    IF NOT (
      (
        EXISTS (
          SELECT
            1
          FROM
            public.role_profiles_caregiver c
          WHERE
            c.user_id = me)
        AND EXISTS (
          SELECT
            1
          FROM
            public.role_profiles_owner o
          WHERE
            o.user_id = other)
        AND public.has_active_caregiver_owner_link (me, other))
      OR (
        EXISTS (
          SELECT
            1
          FROM
            public.role_profiles_caregiver c
          WHERE
            c.user_id = other)
        AND EXISTS (
          SELECT
            1
          FROM
            public.role_profiles_owner o
          WHERE
            o.user_id = me)
        AND public.has_active_caregiver_owner_link (other, me))) THEN
      RETURN jsonb_build_object('ok', FALSE, 'error', 'no_caregiver_owner_link');
    END IF;
  END IF;
  IF p_pet_id IS NOT NULL THEN
    SELECT
      t.id INTO tid
    FROM
      public.message_threads t
    WHERE
      t.kind = p_kind
      AND t.user_low = low
      AND t.user_high = high
      AND t.pet_id = p_pet_id
      AND t.archived_at IS NULL;
  ELSE
    SELECT
      t.id INTO tid
    FROM
      public.message_threads t
    WHERE
      t.kind = p_kind
      AND t.user_low = low
      AND t.user_high = high
      AND t.pet_id IS NULL
      AND t.archived_at IS NULL;
  END IF;
  IF tid IS NOT NULL THEN
    RETURN jsonb_build_object('ok', TRUE, 'threadId', tid::text);
  END IF;
  INSERT INTO public.message_threads (
    kind,
    user_low,
    user_high,
    pet_id)
  VALUES (
    p_kind,
    low,
    high,
    p_pet_id)
RETURNING
  id INTO tid;
  RETURN jsonb_build_object('ok', TRUE, 'threadId', tid::text);
EXCEPTION
  WHEN unique_violation THEN
    -- yarış: tekrar oku
    IF p_pet_id IS NOT NULL THEN
      SELECT
        t.id INTO tid
      FROM
        public.message_threads t
      WHERE
        t.kind = p_kind
        AND t.user_low = low
        AND t.user_high = high
        AND t.pet_id = p_pet_id
        AND t.archived_at IS NULL;
    ELSE
      SELECT
        t.id INTO tid
      FROM
        public.message_threads t
      WHERE
        t.kind = p_kind
        AND t.user_low = low
        AND t.user_high = high
        AND t.pet_id IS NULL
        AND t.archived_at IS NULL;
    END IF;
    RETURN jsonb_build_object('ok', TRUE, 'threadId', tid::text);
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_message_thread (public.message_thread_kind, uuid, uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.ensure_message_thread (public.message_thread_kind, uuid, uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- Bakıcı hizmet kartları (sahip, aktif bağlantı ile)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_caregiver_service_offerings_for_owner (
  p_caregiver_user_id uuid
)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  me uuid := auth.uid ();
  raw jsonb;
BEGIN
  IF me IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_authenticated');
  END IF;
  IF NOT public.has_active_caregiver_owner_link (p_caregiver_user_id, me) THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'no_link');
  END IF;
  SELECT
    c.premium_sections -> 'caregiverServiceOfferings' INTO raw
  FROM
    public.role_profiles_caregiver c
  WHERE
    c.user_id = p_caregiver_user_id;
  RETURN jsonb_build_object('ok', TRUE, 'offerings', coalesce(raw, '{}'::jsonb));
END;
$$;

REVOKE ALL ON FUNCTION public.get_caregiver_service_offerings_for_owner (uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_caregiver_service_offerings_for_owner (uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- create_care_service_proposal
-- -----------------------------------------------------------------------------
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

REVOKE ALL ON FUNCTION public.create_care_service_proposal (uuid, uuid, text, int, text, timestamptz, jsonb, text)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_care_service_proposal (uuid, uuid, text, int, text, timestamptz, jsonb, text)
TO authenticated;

-- -----------------------------------------------------------------------------
-- respond_care_service_proposal
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.respond_care_service_proposal (
  p_proposal_id uuid,
  p_accept boolean
)
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  me uuid := auth.uid ();
  pr public.care_service_proposals;
  new_cr uuid;
  title text;
BEGIN
  IF me IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_authenticated');
  END IF;
  SELECT
    p.* INTO pr
  FROM
    public.care_service_proposals p
  WHERE
    p.id = p_proposal_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_found');
  END IF;
  IF pr.caregiver_user_id <> me THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_caregiver');
  END IF;
  IF pr.status <> 'pending'::public.care_service_proposal_status THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_pending');
  END IF;
  IF NOT p_accept THEN
    UPDATE
      public.care_service_proposals p
    SET
      status = 'rejected'::public.care_service_proposal_status,
      updated_at = now()
    WHERE
      p.id = p_proposal_id;
    RETURN jsonb_build_object('ok', TRUE, 'status', 'rejected');
  END IF;
  title := coalesce(nullif(trim(pr.service_kind), ''), 'Bakım talebi');
  INSERT INTO public.care_requests (
    owner_user_id,
    caregiver_user_id,
    pet_id,
    status,
    title,
    detail)
  VALUES (
    pr.owner_user_id,
    pr.caregiver_user_id,
    pr.pet_id,
    'pending'::public.care_request_status,
    title,
    concat_ws(E'\n', 'Önerilen başlangıç: ' || pr.proposed_start_at::text, 'Süre (saat): ' || pr.duration_hours::text, nullif(trim(pr.detail), '')))
RETURNING
  id INTO new_cr;
  UPDATE
    public.care_service_proposals p
  SET
    status = 'accepted'::public.care_service_proposal_status,
    care_request_id = new_cr,
    updated_at = now()
  WHERE
    p.id = p_proposal_id;
  INSERT INTO public.notifications (
    user_id,
    kind,
    title,
    body,
    payload)
  VALUES (
    pr.owner_user_id,
    'care_proposal_accepted',
    'Bakım talebiniz onaylandı',
    'Bakıcı önerinizi kabul etti; talepler listenize eklendi.',
    jsonb_build_object('careRequestId', new_cr::text, 'proposalId', pr.id::text));
  RETURN jsonb_build_object('ok', TRUE, 'status', 'accepted', 'careRequestId', new_cr::text);
END;
$$;

REVOKE ALL ON FUNCTION public.respond_care_service_proposal (uuid, boolean) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.respond_care_service_proposal (uuid, boolean) TO authenticated;

-- care_requests INSERT: mevcut politika yalnız sahip — bakıcı onayı service_role benzeri DEFINER ile bypass
-- RLS: careq_insert_owner — bakıcı INSERT edemez; bu fonksiyon SECURITY DEFINER olduğu için RLS bypass (postgres owner)

COMMENT ON FUNCTION public.respond_care_service_proposal (uuid, boolean) IS
  'Bakıcı öneriyi reddeder veya kabul ederek care_requests satırı oluşturur.';

-- -----------------------------------------------------------------------------
-- Konuşma listesi (vet / bakıcı / sahip paneli için ortak)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_my_message_threads ()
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
  base AS (
    SELECT
      t.*
    FROM
      public.message_threads t,
      me
    WHERE (t.user_low = me.uid
      OR t.user_high = me.uid)
    AND t.archived_at IS NULL
    AND (
      (
        t.kind = 'vet_owner'::public.message_thread_kind
        AND public._can_use_vet_owner_thread (t))
      OR (
        t.kind = 'caregiver_owner'::public.message_thread_kind
        AND public._can_use_caregiver_owner_thread (t)))
),
  lastm AS (
    SELECT DISTINCT ON (m.thread_id)
      m.thread_id,
      m.body,
      m.sent_at,
      m.attachment_storage_path
    FROM
      public.messages m
    WHERE
      m.thread_id IN (
        SELECT
          id
        FROM
          base)
    ORDER BY
      m.thread_id,
      m.sent_at DESC
  ),
  unr AS (
    SELECT
      m.thread_id,
      count(*)::int AS unread
    FROM
      public.messages m,
      me
    WHERE
      m.thread_id IN (
        SELECT
          id
        FROM
          base)
      AND m.sender_user_id <> me.uid
      AND m.sent_at > coalesce((
          SELECT
            trp.last_read_at
          FROM
            public.thread_read_positions trp
          WHERE
            trp.user_id = me.uid
            AND trp.thread_id = m.thread_id), '-infinity'::timestamptz)
    GROUP BY
      m.thread_id
  )
SELECT
  coalesce(jsonb_agg(jsonb_build_object(
      'id',
      b.id::text,
      'kind',
      b.kind::text,
      'partnerUserId',
      CASE WHEN b.user_low = (SELECT uid FROM me) THEN
        b.user_high::text
      ELSE
        b.user_low::text
      END,
      'petId',
      CASE WHEN b.pet_id IS NULL THEN
        NULL
      ELSE
        b.pet_id::text
      END,
      'petName',
      coalesce(pet.name, ''),
      'partnerName',
      coalesce(nullif(trim(pr.display_name), ''), split_part(pr.email, '@', 1), 'Profesyonel'),
      'lastMessagePreview',
      left(trim(coalesce(lm.body, '')), 200),
      'lastMessageAt',
      coalesce(lm.sent_at::text, b.created_at::text),
      'unreadCount',
      coalesce(u.unread, 0),
      'hasAttachment',
      lm.attachment_storage_path IS NOT NULL) ORDER BY coalesce(lm.sent_at, b.created_at) DESC NULLS LAST), '[]'::jsonb)
FROM
  base b
  LEFT JOIN public.pets pet ON pet.id = b.pet_id
  LEFT JOIN public.profiles pr ON pr.id = (
    CASE WHEN b.user_low = (SELECT uid FROM me) THEN
      b.user_high
    ELSE
      b.user_low
    END)
  LEFT JOIN lastm lm ON lm.thread_id = b.id
  LEFT JOIN unr u ON u.thread_id = b.id;

$$;

REVOKE ALL ON FUNCTION public.list_my_message_threads () FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.list_my_message_threads () TO authenticated;

COMMENT ON FUNCTION public.list_my_message_threads () IS
  'Oturum kullanıcısının vet_owner / caregiver_owner thread özeti (aktif bağlantı şart).';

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
      jsonb_agg(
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
          'serviceKind',
          p.service_kind,
          'durationHours',
          p.duration_hours,
          'priceTrySnapshot',
          p.price_try_snapshot,
          'proposedStartAt',
          p.proposed_start_at::text,
          'detail',
          p.detail,
          'createdAt',
          p.created_at::text)
        ORDER BY
          p.created_at DESC)
    FROM
      public.care_service_proposals p
    WHERE
      p.thread_id = p_thread_id
      AND p.status = 'pending'::public.care_service_proposal_status), '[]'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.list_care_proposals_for_thread (uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.list_care_proposals_for_thread (uuid) TO authenticated;
