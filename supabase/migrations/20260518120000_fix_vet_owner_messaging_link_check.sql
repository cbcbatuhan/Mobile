-- =============================================================================
-- Veteriner–sahip mesajlaşma: bağlantı izni yalnızca vet_owner_links (aktif)
-- üzerinden; is_approved_veterinarian ile rol tahmini kaldırıldı.
-- Aynı kullanıcıda hem onaylı veteriner hem sahip profili varken yanlış
-- negatif sonuç üretilmesini önler (vet_user_id / owner_user_id doğrudan).
-- =============================================================================

CREATE OR REPLACE FUNCTION public._can_use_vet_owner_thread (t public.message_threads)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
  SELECT
    t.kind = 'vet_owner'::public.message_thread_kind
    AND EXISTS (
      SELECT
        1
      FROM
        public.vet_owner_links l
      WHERE
        l.status = 'active'::public.link_status
        AND l.ended_at IS NULL
        AND (
          (
            l.vet_user_id = t.user_low
            AND l.owner_user_id = t.user_high)
          OR (
            l.vet_user_id = t.user_high
            AND l.owner_user_id = t.user_low)));

$$;

COMMENT ON FUNCTION public._can_use_vet_owner_thread (public.message_threads) IS
  'vet_owner thread: user_low/user_high çifti vet_owner_links içinde (vet_user_id, owner_user_id) olarak aktif ve ended_at NULL olmalı; rol tahmini yok.';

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
    IF NOT EXISTS (
      SELECT
        1
      FROM
        public.vet_owner_links l
      WHERE
        l.status = 'active'::public.link_status
        AND l.ended_at IS NULL
        AND (
          (
            l.vet_user_id = me
            AND l.owner_user_id = other)
          OR (
            l.vet_user_id = other
            AND l.owner_user_id = me))) THEN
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
