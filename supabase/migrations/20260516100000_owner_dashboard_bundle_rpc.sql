-- Hayvan sahibi özet sayfası: mesaj özeti (Premium), ziyaret raporları (RLS sahibe kapalı → DEFINER),
-- bakım talepleri, bildirimler ve bildirim tercihleri tek çağrıda.

CREATE OR REPLACE FUNCTION public.get_owner_dashboard_bundle ()
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  owner_uid uuid := auth.uid();
  is_premium boolean;
  unread int := 0;
  j_threads jsonb := '[]'::jsonb;
  j_visits jsonb;
  j_care jsonb;
  j_notifs jsonb;
  j_prefs jsonb;
BEGIN
  IF owner_uid IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_authenticated');
  END IF;
  SELECT
    EXISTS (
      SELECT
        1
      FROM
        public.subscriptions s
      WHERE
        s.user_id = owner_uid
        AND s.plan_type = 'premium'::public.plan_type) INTO is_premium;
  -- Son veteriner ziyaret raporları (sahibin hayvanları; RLS sahibe SELECT vermediği için burada okunur)
  SELECT
    coalesce(jsonb_agg(x.j ORDER BY x.visit_date DESC, x.created_at DESC), '[]'::jsonb) INTO j_visits
  FROM (
    SELECT
      vvr.visit_date,
      vvr.created_at,
      jsonb_build_object(
        'id',
        vvr.id::text,
        'petName',
        p.name,
        'clinicName',
        coalesce(
          nullif(trim((public._vet_directory_row (vvr.vet_user_id) ->> 'clinicName')), ''),
          nullif(trim(vp.display_name), ''),
          split_part(vp.email, '@', 1),
          'Klinik'),
        'date',
        vvr.visit_date::text) AS j
    FROM
      public.vet_visit_reports vvr
      INNER JOIN public.pets p ON p.id = vvr.pet_id
        AND p.owner_user_id = owner_uid
      LEFT JOIN public.profiles vp ON vp.id = vvr.vet_user_id
    WHERE
      vvr.pet_id IS NOT NULL
    ORDER BY
      vvr.visit_date DESC,
      vvr.created_at DESC
    LIMIT 5) x;
  -- Mesajlar: yalnız Premium (Free istemcide upsell; içerik sızdırılmaz)
  IF is_premium THEN
    SELECT
      count(*)::int INTO unread
    FROM
      public.messages m
      INNER JOIN public.message_threads t ON t.id = m.thread_id
    WHERE (t.user_low = owner_uid
      OR t.user_high = owner_uid)
    AND t.archived_at IS NULL
    AND m.sender_user_id <> owner_uid
    AND m.sent_at > coalesce((
        SELECT
          trp.last_read_at
        FROM
          public.thread_read_positions trp
        WHERE
          trp.user_id = owner_uid
          AND trp.thread_id = t.id), '-infinity'::timestamptz);
    SELECT
      coalesce(jsonb_agg(s.j ORDER BY s.ord DESC NULLS LAST), '[]'::jsonb) INTO j_threads
    FROM (
      SELECT
        coalesce(lm.sent_at, t.created_at) AS ord,
        jsonb_build_object(
          'id',
          t.id::text,
          'participantRole',
          CASE WHEN t.kind = 'vet_owner'::public.message_thread_kind THEN
            'veteriner'
          ELSE
            'bakici'
          END,
          'participantName',
          coalesce(nullif(trim(op.display_name), ''), split_part(op.email, '@', 1), 'Profesyonel'),
          'lastMessagePreview',
          left(coalesce(lm.body, ''), 160),
          'lastMessageAt',
          coalesce(lm.sent_at::text, t.created_at::text),
          'unreadCount', (
            SELECT
              count(*)::int
            FROM
              public.messages m2
            WHERE
              m2.thread_id = t.id
              AND m2.sender_user_id <> owner_uid
              AND m2.sent_at > coalesce((
                  SELECT
                    trp.last_read_at
                  FROM
                    public.thread_read_positions trp
                  WHERE
                    trp.user_id = owner_uid
                    AND trp.thread_id = t.id), '-infinity'::timestamptz))) AS j
      FROM
        public.message_threads t
        INNER JOIN public.profiles op ON op.id = (
          CASE WHEN t.user_low = owner_uid THEN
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
      WHERE (t.user_low = owner_uid
        OR t.user_high = owner_uid)
      AND t.archived_at IS NULL
    ORDER BY
      coalesce(lm.sent_at, t.created_at) DESC NULLS LAST
    LIMIT 12) s;
  END IF;
  -- Aktif bakım talepleri
  SELECT
    coalesce(jsonb_agg(y.j ORDER BY y.created_at DESC), '[]'::jsonb) INTO j_care
  FROM (
    SELECT
      cr.created_at,
      jsonb_build_object(
        'id',
        cr.id::text,
        'title',
        coalesce(nullif(trim(cr.title), ''), 'Bakım talebi'),
        'petName',
        p.name,
        'status',
        cr.status::text,
        'detail',
        coalesce(cr.detail, ''),
        'createdAt',
        cr.created_at::text) AS j
    FROM
      public.care_requests cr
      INNER JOIN public.pets p ON p.id = cr.pet_id
        AND p.owner_user_id = owner_uid
    WHERE
      cr.owner_user_id = owner_uid
      AND cr.status IN ('pending'::public.care_request_status, 'active'::public.care_request_status)
    ORDER BY
      cr.created_at DESC
    LIMIT 15) y;
  -- Sistem bildirimleri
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
      n.user_id = owner_uid
    ORDER BY
      n.created_at DESC
    LIMIT 20) z;
  -- Bildirim tercihleri
  SELECT
    coalesce((
      SELECT
        jsonb_build_object('email', np.email, 'inApp', np.in_app, 'marketing', np.marketing)
      FROM
        public.notification_prefs np
      WHERE
        np.user_id = owner_uid), jsonb_build_object('email', TRUE, 'inApp', TRUE, 'marketing', FALSE)) INTO j_prefs;
  RETURN jsonb_build_object(
    'ok',
    TRUE,
    'isPremium',
    is_premium,
    'unreadMessageCount',
    unread,
    'messageThreads',
    j_threads,
    'lastVetVisits',
    j_visits,
    'careRequests',
    j_care,
    'notifications',
    j_notifs,
    'notificationPrefs',
    j_prefs);
END;

$$;

COMMENT ON FUNCTION public.get_owner_dashboard_bundle () IS
  'Hayvan sahibi özet: Premium ise mesaj sayısı ve thread listesi; her zaman ziyaret raporu özeti, bakım talepleri, bildirimler (yalnız auth.uid()).';

REVOKE ALL ON FUNCTION public.get_owner_dashboard_bundle ()
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_owner_dashboard_bundle ()
TO authenticated;
