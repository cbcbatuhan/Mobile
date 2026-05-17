-- Bakıcı paneli özet: talepler, mesaj özeti, değerlendirmeler, bildirimler, doğrulama durumu (yalnız auth.uid()).

CREATE OR REPLACE FUNCTION public.get_caregiver_dashboard_bundle ()
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  cg_uid uuid := auth.uid();
  has_role boolean;
  v_first text;
  v_last text;
  v_display text;
  v_email text;
  v_ab_id text;
  v_ver public.caregiver_verification_status;
  j_care jsonb;
  j_threads jsonb;
  j_reviews jsonb;
  j_notifs jsonb;
  unread_msg int := 0;
  rating_avg numeric := 0;
  rating_cnt int := 0;
  reviews_30d int := 0;
  notif_unread int := 0;
  n_care_pending int := 0;
  n_care_active int := 0;
  n_care_completed int := 0;
  n_care_cancelled int := 0;
  n_owner_links_active int := 0;
BEGIN
  IF cg_uid IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_authenticated');
  END IF;
  SELECT
    EXISTS (
      SELECT
        1
      FROM
        public.user_roles ur
      WHERE
        ur.user_id = cg_uid
        AND ur.role = 'bakici'::public.app_user_role) INTO has_role;
  IF NOT has_role THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_caregiver');
  END IF;
  SELECT
    p.display_name,
    p.email,
    p.anima_buddy_id,
    coalesce(rpc.verification_admin_status, 'none'::public.caregiver_verification_status) INTO v_display,
    v_email,
    v_ab_id,
    v_ver
  FROM
    public.profiles p
    LEFT JOIN public.role_profiles_caregiver rpc ON rpc.user_id = p.id
  WHERE
    p.id = cg_uid;
  v_display := coalesce(nullif(trim(v_display), ''), '');
  IF v_display <> '' THEN
    v_first := split_part(v_display, ' ', 1);
    v_last := nullif(trim(substring(v_display FROM length(v_first) + 2)), '');
  ELSE
    v_first := coalesce(nullif(split_part(v_email, '@', 1), ''), 'Bakıcı');
    v_last := '';
  END IF;
  SELECT
    count(*) FILTER (WHERE cr.status = 'pending'::public.care_request_status),
    count(*) FILTER (WHERE cr.status = 'active'::public.care_request_status),
    count(*) FILTER (WHERE cr.status = 'completed'::public.care_request_status),
    count(*) FILTER (WHERE cr.status = 'cancelled'::public.care_request_status) INTO n_care_pending,
    n_care_active,
    n_care_completed,
    n_care_cancelled
  FROM
    public.care_requests cr
  WHERE
    cr.caregiver_user_id = cg_uid;
  SELECT
    count(*)::int INTO n_owner_links_active
  FROM
    public.caregiver_owner_links l
  WHERE
    l.caregiver_user_id = cg_uid
    AND l.status = 'active'::public.link_status
    AND l.ended_at IS NULL;
  SELECT
    count(*)::int INTO unread_msg
  FROM
    public.messages m
    INNER JOIN public.message_threads t ON t.id = m.thread_id
  WHERE
    t.kind = 'caregiver_owner'::public.message_thread_kind
    AND (t.user_low = cg_uid
      OR t.user_high = cg_uid)
    AND t.archived_at IS NULL
    AND m.sender_user_id <> cg_uid
    AND m.sent_at > coalesce((
        SELECT
          trp.last_read_at
        FROM
          public.thread_read_positions trp
        WHERE
          trp.user_id = cg_uid
          AND trp.thread_id = t.id), '-infinity'::timestamptz);
  SELECT
    coalesce(avg(r.rating::numeric), 0),
    count(*)::int,
    count(*) FILTER (WHERE r.submitted_at >= now() - interval '30 days')::int INTO rating_avg,
    rating_cnt,
    reviews_30d
  FROM
    public.reviews r
  WHERE
    r.target_user_id = cg_uid
    AND r.moderation_status = 'published'::public.review_moderation_status;
  SELECT
    count(*)::int INTO notif_unread
  FROM
    public.notifications n
  WHERE
    n.user_id = cg_uid
    AND n.read_at IS NULL;
  SELECT
    coalesce(jsonb_agg(y.j ORDER BY y.ord DESC NULLS LAST), '[]'::jsonb) INTO j_care
  FROM (
    SELECT
      cr.updated_at AS ord,
      jsonb_build_object(
        'id',
        cr.id::text,
        'ownerName',
        coalesce(nullif(trim(op.display_name), ''), split_part(op.email, '@', 1), 'Hayvan sahibi'),
        'petName',
        p.name,
        'district',
        coalesce(nullif(trim(op.district), ''), ''),
        'status',
        cr.status::text,
        'title',
        coalesce(nullif(trim(cr.title), ''), 'Bakım talebi'),
        'detail',
        coalesce(cr.detail, ''),
        'createdAt',
        cr.created_at::text,
        'updatedAt',
        cr.updated_at::text) AS j
    FROM
      public.care_requests cr
      INNER JOIN public.pets p ON p.id = cr.pet_id
      INNER JOIN public.profiles op ON op.id = cr.owner_user_id
    WHERE
      cr.caregiver_user_id = cg_uid
    ORDER BY
      cr.updated_at DESC,
      cr.created_at DESC
    LIMIT 80) y;
  SELECT
    coalesce(jsonb_agg(s.j ORDER BY s.ord DESC NULLS LAST), '[]'::jsonb) INTO j_threads
  FROM (
    SELECT
      coalesce(lm.sent_at, t.created_at) AS ord,
      jsonb_build_object(
        'id',
        t.id::text,
        'ownerName',
        coalesce(nullif(trim(op.display_name), ''), split_part(op.email, '@', 1), 'Hayvan sahibi'),
        'lastPreview',
        left(coalesce(lm.body, ''), 160),
        'lastAt',
        coalesce(lm.sent_at::text, t.created_at::text),
        'unread',
        (
          SELECT
            count(*)::int
          FROM
            public.messages m2
          WHERE
            m2.thread_id = t.id
            AND m2.sender_user_id <> cg_uid
            AND m2.sent_at > coalesce((
                SELECT
                  trp.last_read_at
                FROM
                  public.thread_read_positions trp
                WHERE
                  trp.user_id = cg_uid
                  AND trp.thread_id = t.id), '-infinity'::timestamptz))) AS j
      FROM
        public.message_threads t
        INNER JOIN public.profiles op ON op.id = (
          CASE WHEN t.user_low = cg_uid THEN
            t.user_high
          ELSE
            t.user_low
          END)
        LEFT JOIN LATERAL (
          SELECT
            m.body,
            m.sent_at
          FROM
            public.messages m
          WHERE
            m.thread_id = t.id
          ORDER BY
            m.sent_at DESC
          LIMIT 1) lm ON TRUE
      WHERE
        t.kind = 'caregiver_owner'::public.message_thread_kind
        AND (t.user_low = cg_uid
          OR t.user_high = cg_uid)
        AND t.archived_at IS NULL
      ORDER BY
        coalesce(lm.sent_at, t.created_at) DESC NULLS LAST
      LIMIT 20) s;
  SELECT
    coalesce(jsonb_agg(rv.j ORDER BY rv.submitted_at DESC NULLS LAST), '[]'::jsonb) INTO j_reviews
  FROM (
    SELECT
      r.submitted_at,
      jsonb_build_object(
        'id',
        r.id::text,
        'authorName',
        coalesce(nullif(trim(rp.display_name), ''), split_part(rp.email, '@', 1), 'Değerlendiren'),
        'rating',
        r.rating::int,
        'date',
        r.submitted_at::text,
        'comment',
        r.comment,
        'caregiverReply',
        (
          SELECT
            rr.body
          FROM
            public.review_replies rr
          WHERE
            rr.review_id = r.id
            AND rr.author_user_id = cg_uid
          ORDER BY
            rr.created_at DESC
          LIMIT 1)) AS j
    FROM
      public.reviews r
      INNER JOIN public.profiles rp ON rp.id = r.reviewer_user_id
    WHERE
      r.target_user_id = cg_uid
      AND r.moderation_status = 'published'::public.review_moderation_status
    ORDER BY
      r.submitted_at DESC
    LIMIT 40) rv;
  SELECT
    coalesce(jsonb_agg(z.j ORDER BY z.created_at DESC), '[]'::jsonb) INTO j_notifs
  FROM (
    SELECT
      n.created_at,
      jsonb_build_object(
        'id',
        n.id::text,
        'kind',
        n.kind,
        'title',
        n.title,
        'body',
        n.body,
        'readAt',
        CASE WHEN n.read_at IS NULL THEN
          NULL
        ELSE
          n.read_at::text
        END,
        'createdAt',
        n.created_at::text) AS j
    FROM
      public.notifications n
    WHERE
      n.user_id = cg_uid
    ORDER BY
      n.created_at DESC
    LIMIT 15) z;
  RETURN jsonb_build_object(
    'ok',
    TRUE,
    'profileFirstName',
    v_first,
    'profileLastName',
    coalesce(v_last, ''),
    'animaBuddyId',
    v_ab_id,
    'verificationAdminStatus',
    v_ver::text,
    'counts',
    jsonb_build_object(
      'carePending',
      n_care_pending,
      'careActive',
      n_care_active,
      'careCompleted',
      n_care_completed,
      'careCancelled',
      n_care_cancelled,
      'careOpenPipeline',
      n_care_pending + n_care_active,
      'activeOwnerLinks',
      n_owner_links_active,
      'unreadMessages',
      unread_msg,
      'reviewsPublished',
      rating_cnt,
      'reviewsLast30Days',
      reviews_30d,
      'unreadNotifications',
      notif_unread),
    'ratingAvg',
    round(rating_avg, 2),
    'careRequests',
    j_care,
    'messageThreads',
    j_threads,
    'reviews',
    j_reviews,
    'notifications',
    j_notifs);
END;

$$;

COMMENT ON FUNCTION public.get_caregiver_dashboard_bundle () IS
  'Bakıcı özet: talep/mesaj/yorum/bildirim özeti; yalnız bakıcı rolü + auth.uid() kapsamı.';

REVOKE ALL ON FUNCTION public.get_caregiver_dashboard_bundle ()
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_caregiver_dashboard_bundle ()
TO authenticated;
