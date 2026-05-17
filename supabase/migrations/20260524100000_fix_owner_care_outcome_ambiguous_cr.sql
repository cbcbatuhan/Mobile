-- `owner_set_care_request_outcome` / `owner_submit_caregiver_review_for_care_request` içinde
-- DECLARE cr care_requests ile INSERT ... SELECT FROM care_requests cr çakışıyordu;
-- SQL tarafında tablo takma adı `req` yapıldı (column reference "cr.owner_user_id" is ambiguous).

CREATE OR REPLACE FUNCTION public.owner_set_care_request_outcome (
  p_care_request_id uuid,
  p_completed boolean
)
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  me uuid := auth.uid ();
  cr public.care_requests;
  new_st public.care_request_status;
BEGIN
  IF me IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_authenticated');
  END IF;
  SELECT
    *
  INTO cr
  FROM
    public.care_requests
  WHERE
    id = p_care_request_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_found');
  END IF;
  IF cr.owner_user_id <> me THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'owner_only');
  END IF;
  IF cr.status NOT IN ('pending'::public.care_request_status, 'active'::public.care_request_status) THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'invalid_status');
  END IF;
  new_st := CASE WHEN p_completed THEN
    'completed'::public.care_request_status
  ELSE
    'not_completed'::public.care_request_status
  END;
  UPDATE
    public.care_requests
  SET
    status = new_st,
    updated_at = now()
  WHERE
    id = p_care_request_id;
  IF new_st = 'completed'::public.care_request_status THEN
    IF NOT EXISTS (
      SELECT
        1
      FROM
        public.service_review_eligibility e
      WHERE
        e.related_care_request_id = p_care_request_id
        AND e.reviewer_user_id = me) THEN
      INSERT INTO public.service_review_eligibility (
        reviewer_user_id,
        target_user_id,
        target_kind,
        service_context,
        pet_id,
        completed_at,
        related_care_request_id)
      SELECT
        req.owner_user_id,
        req.caregiver_user_id,
        'bakici',
        coalesce((
          SELECT
            nullif(trim(pr.service_kind), '')
          FROM
            public.care_service_proposals pr
          WHERE
            pr.care_request_id = req.id
            AND pr.status = 'accepted'::public.care_service_proposal_status
          ORDER BY
            pr.updated_at DESC
          LIMIT 1),
          nullif(trim(req.title), ''),
          'Bakım hizmeti'),
        req.pet_id,
        now(),
        req.id
      FROM
        public.care_requests req
      WHERE
        req.id = p_care_request_id;
    END IF;
  END IF;
  RETURN jsonb_build_object('ok', TRUE, 'status', new_st::text);
END;
$$;

COMMENT ON FUNCTION public.owner_set_care_request_outcome (uuid, boolean) IS
  'Sahip: care_requests satırını completed veya not_completed yapar; completed ise değerlendirme hakkı (eligibility) oluşturur.';

CREATE OR REPLACE FUNCTION public.owner_submit_caregiver_review_for_care_request (
  p_care_request_id uuid,
  p_rating smallint,
  p_comment text,
  p_feedback_short text DEFAULT ''
)
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  me uuid := auth.uid ();
  cr public.care_requests;
  v_elig public.service_review_eligibility;
  v_comment text := trim(coalesce(p_comment, ''));
  v_short text := trim(coalesce(p_feedback_short, ''));
BEGIN
  IF me IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_authenticated');
  END IF;
  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'invalid_rating');
  END IF;
  IF length(v_comment) = 0 THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'invalid_comment');
  END IF;
  IF char_length(v_short) > 500 THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'feedback_too_long');
  END IF;
  SELECT
    *
  INTO cr
  FROM
    public.care_requests
  WHERE
    id = p_care_request_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_found');
  END IF;
  IF cr.owner_user_id <> me THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'owner_only');
  END IF;
  IF cr.status <> 'completed'::public.care_request_status THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'care_request_not_completed');
  END IF;
  SELECT
    *
  INTO v_elig
  FROM
    public.service_review_eligibility e
  WHERE
    e.related_care_request_id = cr.id
    AND e.reviewer_user_id = me
  ORDER BY
    e.created_at DESC
  LIMIT 1;
  IF NOT FOUND THEN
    INSERT INTO public.service_review_eligibility (
      reviewer_user_id,
      target_user_id,
      target_kind,
      service_context,
      pet_id,
      completed_at,
      related_care_request_id)
    SELECT
      req.owner_user_id,
      req.caregiver_user_id,
      'bakici',
      coalesce((
        SELECT
          nullif(trim(pr.service_kind), '')
        FROM
          public.care_service_proposals pr
        WHERE
          pr.care_request_id = req.id
          AND pr.status = 'accepted'::public.care_service_proposal_status
        ORDER BY
          pr.updated_at DESC
        LIMIT 1),
        nullif(trim(req.title), ''),
        'Bakım hizmeti'),
      req.pet_id,
      coalesce(req.updated_at, now()),
      req.id
    FROM
      public.care_requests req
    WHERE
      req.id = p_care_request_id
      AND NOT EXISTS (
        SELECT
          1
        FROM
          public.service_review_eligibility e2
        WHERE
          e2.related_care_request_id = req.id
          AND e2.reviewer_user_id = me)
    RETURNING
      * INTO v_elig;
    IF v_elig.id IS NULL THEN
      SELECT
        *
      INTO v_elig
      FROM
        public.service_review_eligibility e
      WHERE
        e.related_care_request_id = cr.id
        AND e.reviewer_user_id = me
      ORDER BY
        e.created_at DESC
      LIMIT 1;
    END IF;
  END IF;
  IF v_elig.id IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'eligibility_missing');
  END IF;
  IF v_elig.consumed_at IS NOT NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'already_reviewed');
  END IF;
  IF EXISTS (
    SELECT
      1
    FROM
      public.reviews r
    WHERE
      r.eligibility_id = v_elig.id) THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'already_reviewed');
  END IF;
  INSERT INTO public.reviews (
    eligibility_id,
    reviewer_user_id,
    target_user_id,
    rating,
    comment,
    feedback_short,
    moderation_status)
  VALUES (
    v_elig.id,
    me,
    cr.caregiver_user_id,
    p_rating,
    v_comment,
    v_short,
    'published'::public.review_moderation_status);
  UPDATE
    public.service_review_eligibility
  SET
    consumed_at = now()
  WHERE
    id = v_elig.id;
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

COMMENT ON FUNCTION public.owner_submit_caregiver_review_for_care_request (uuid, smallint, text, text) IS
  'Sahip: yalnızca tamamlanmış care_request için bakıcıya tek seferlik değerlendirme (yıldız, yorum, isteğe bağlı kısa metin).';

REVOKE ALL ON FUNCTION public.owner_submit_caregiver_review_for_care_request (uuid, smallint, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.owner_submit_caregiver_review_for_care_request (uuid, smallint, text, text) TO authenticated;
