-- Randevu eligibility INSERT yarışı / çift çağrı: service_review_eligibility_uq_open_appt ihlali.
-- INSERT ... ON CONFLICT DO NOTHING (list_owner_evaluations_dashboard + owner_submit_veterinarian_review_for_appointment).

CREATE OR REPLACE FUNCTION public.list_owner_evaluations_dashboard ()
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  me uuid := auth.uid ();
  j_care jsonb;
  j_vet jsonb;
  j_sub jsonb;
BEGIN
  IF me IS NULL THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error', 'not_authenticated',
      'pendingCare', '[]'::jsonb,
      'pendingVet', '[]'::jsonb,
      'submitted', '[]'::jsonb);
  END IF;
  INSERT INTO public.service_review_eligibility (
    reviewer_user_id,
    target_user_id,
    target_kind,
    service_context,
    pet_id,
    completed_at,
    related_appointment_id)
  SELECT
    a.owner_user_id,
    a.vet_user_id,
    'veteriner',
    coalesce(nullif(trim(a.reason), ''), 'Veteriner randevusu'),
    a.pet_id,
    coalesce(a.scheduled_end_at, a.scheduled_start_at + interval '30 minutes', a.confirmed_at, now()),
    a.id
  FROM
    public.appointments a
  WHERE
    a.owner_user_id = me
    AND a.status = 'confirmed'::public.appointment_status
    AND coalesce(a.scheduled_end_at, a.scheduled_start_at + interval '30 minutes', a.confirmed_at) < now()
    AND NOT EXISTS (
      SELECT
        1
      FROM
        public.service_review_eligibility e0
      WHERE
        e0.related_appointment_id = a.id
        AND e0.reviewer_user_id = me)
  ON CONFLICT (reviewer_user_id, target_user_id, related_appointment_id)
    WHERE (consumed_at IS NULL AND related_appointment_id IS NOT NULL)
  DO NOTHING;
  j_care := coalesce((
      SELECT
        jsonb_agg(
          jsonb_build_object(
            'careRequestId', q.care_request_id::text,
            'caregiverName', q.caregiver_name,
            'serviceKind', q.service_kind,
            'petName', q.pet_name,
            'completedAt', q.completed_at::text)
          ORDER BY
            q.completed_at DESC)
      FROM (
        SELECT
          cr.id AS care_request_id,
          coalesce(nullif(trim(cg.display_name), ''), nullif(split_part(cg.email, '@', 1), ''), 'Bakıcı') AS caregiver_name,
          coalesce(nullif(trim(sk.service_kind), ''), '') AS service_kind,
          p.name AS pet_name,
          coalesce(e.completed_at, cr.updated_at) AS completed_at
        FROM
          public.care_requests cr
          INNER JOIN public.service_review_eligibility e ON e.related_care_request_id = cr.id
            AND e.reviewer_user_id = me
            AND e.consumed_at IS NULL
          INNER JOIN public.profiles cg ON cg.id = cr.caregiver_user_id
          INNER JOIN public.pets p ON p.id = cr.pet_id
          LEFT JOIN LATERAL (
            SELECT
              pr.service_kind
            FROM
              public.care_service_proposals pr
            WHERE
              pr.care_request_id = cr.id
            ORDER BY
              CASE WHEN pr.status = 'accepted'::public.care_service_proposal_status THEN
                0
              ELSE
                1
              END,
              pr.updated_at DESC
            LIMIT 1) sk ON TRUE
        WHERE
          cr.owner_user_id = me
          AND cr.status = 'completed'::public.care_request_status
          AND NOT EXISTS (
            SELECT
              1
            FROM
              public.reviews r
            WHERE
              r.eligibility_id = e.id)) q),
    '[]'::jsonb);
  j_vet := coalesce((
      SELECT
        jsonb_agg(
          jsonb_build_object(
            'appointmentId', q.appointment_id::text,
            'vetName', q.vet_name,
            'serviceContext', q.service_context,
            'petName', q.pet_name,
            'completedAt', q.completed_at::text)
          ORDER BY
            q.completed_at DESC)
      FROM (
        SELECT
          a.id AS appointment_id,
          coalesce(nullif(trim(vt.display_name), ''), nullif(split_part(vt.email, '@', 1), ''), 'Veteriner') AS vet_name,
          coalesce(nullif(trim(e.service_context), ''), coalesce(nullif(trim(a.reason), ''), 'Randevu')) AS service_context,
          p.name AS pet_name,
          coalesce(e.completed_at, a.scheduled_end_at, a.scheduled_start_at) AS completed_at
        FROM
          public.appointments a
          INNER JOIN public.service_review_eligibility e ON e.related_appointment_id = a.id
            AND e.reviewer_user_id = me
            AND e.consumed_at IS NULL
          INNER JOIN public.profiles vt ON vt.id = a.vet_user_id
          INNER JOIN public.pets p ON p.id = a.pet_id
        WHERE
          a.owner_user_id = me
          AND a.status = 'confirmed'::public.appointment_status
          AND NOT EXISTS (
            SELECT
              1
            FROM
              public.reviews r
            WHERE
              r.eligibility_id = e.id)) q),
    '[]'::jsonb);
  j_sub := coalesce((
      SELECT
        jsonb_agg(
          jsonb_build_object(
            'reviewId', x.review_id::text,
            'targetKind', x.target_kind_out,
            'targetLabel', x.target_label,
            'serviceContext', x.service_context,
            'petName', x.pet_name,
            'rating', x.rating::int,
            'comment', x.comment,
            'feedbackShort', x.feedback_short,
            'submittedAt', x.submitted_at::text)
          ORDER BY
            x.submitted_at DESC)
      FROM (
        SELECT
          r.id AS review_id,
          CASE WHEN e.target_kind = 'veteriner' THEN
            'veterinarian'
          ELSE
            'caregiver'
          END AS target_kind_out,
          coalesce(nullif(trim(tgt.display_name), ''), nullif(split_part(tgt.email, '@', 1), ''), 'Profesyonel') AS target_label,
          coalesce(nullif(trim(e.service_context), ''), '') AS service_context,
          coalesce(nullif(trim(pt.name), ''), '') AS pet_name,
          r.rating,
          r.comment,
          coalesce(nullif(trim(r.feedback_short), ''), '') AS feedback_short,
          r.submitted_at
        FROM
          public.reviews r
          INNER JOIN public.service_review_eligibility e ON e.id = r.eligibility_id
          INNER JOIN public.profiles tgt ON tgt.id = r.target_user_id
          LEFT JOIN public.pets pt ON pt.id = e.pet_id
        WHERE
          r.reviewer_user_id = me) x),
    '[]'::jsonb);
  RETURN jsonb_build_object(
    'ok', TRUE,
    'pendingCare', j_care,
    'pendingVet', j_vet,
    'submitted', j_sub);
END;
$$;

COMMENT ON FUNCTION public.list_owner_evaluations_dashboard () IS
  'Sahip: değerlendirme bekleyen bakım talepleri + geçmiş veteriner randevuları + gönderilmiş hizmet yorumları.';

REVOKE ALL ON FUNCTION public.list_owner_evaluations_dashboard () FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.list_owner_evaluations_dashboard () TO authenticated;

CREATE OR REPLACE FUNCTION public.owner_submit_veterinarian_review_for_appointment (
  p_appointment_id uuid,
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
  ap public.appointments;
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
  INTO ap
  FROM
    public.appointments
  WHERE
    id = p_appointment_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_found');
  END IF;
  IF ap.owner_user_id <> me THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'owner_only');
  END IF;
  IF ap.status <> 'confirmed'::public.appointment_status THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'appointment_not_reviewable');
  END IF;
  IF coalesce(ap.scheduled_end_at, ap.scheduled_start_at + interval '30 minutes', ap.confirmed_at) >= now() THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'appointment_not_finished');
  END IF;
  SELECT
    *
  INTO v_elig
  FROM
    public.service_review_eligibility e
  WHERE
    e.related_appointment_id = ap.id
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
      related_appointment_id)
    SELECT
      ap.owner_user_id,
      ap.vet_user_id,
      'veteriner',
      coalesce(nullif(trim(ap.reason), ''), 'Veteriner randevusu'),
      ap.pet_id,
      coalesce(ap.scheduled_end_at, ap.scheduled_start_at + interval '30 minutes', ap.confirmed_at, now()),
      ap.id
    WHERE
      NOT EXISTS (
        SELECT
          1
        FROM
          public.service_review_eligibility e2
        WHERE
          e2.related_appointment_id = ap.id
          AND e2.reviewer_user_id = me)
    ON CONFLICT (reviewer_user_id, target_user_id, related_appointment_id)
      WHERE (consumed_at IS NULL AND related_appointment_id IS NOT NULL)
    DO NOTHING
    RETURNING
      * INTO v_elig;
    IF v_elig.id IS NULL THEN
      SELECT
        *
      INTO v_elig
      FROM
        public.service_review_eligibility e
      WHERE
        e.related_appointment_id = ap.id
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
    ap.vet_user_id,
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

COMMENT ON FUNCTION public.owner_submit_veterinarian_review_for_appointment (uuid, smallint, text, text) IS
  'Sahip: onaylanmış ve süresi geçmiş randevu için veterinere tek seferlik değerlendirme.';

REVOKE ALL ON FUNCTION public.owner_submit_veterinarian_review_for_appointment (uuid, smallint, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.owner_submit_veterinarian_review_for_appointment (uuid, smallint, text, text) TO authenticated;
