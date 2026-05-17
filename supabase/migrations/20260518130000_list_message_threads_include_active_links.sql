-- =============================================================================
-- list_my_message_threads: aktif vet_owner / caregiver_owner bağlantıları
-- henüz message_threads satırı olmasa da listelenir (pending id + threadId null).
-- Eşleşme vet_owner_links / caregiver_owner_links üzerinden user id ile yapılır;
-- çoklu rolde yanlış taraf seçilmez.
-- =============================================================================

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
  ),
  thread_summary AS (
    SELECT
      b.id AS thread_id,
      b.kind,
      CASE WHEN b.user_low = (
          SELECT
            uid
          FROM
            me) THEN
        b.user_high
      ELSE
        b.user_low
      END AS partner_user_id,
      b.pet_id,
      coalesce(pet.name, '') AS pet_name,
      coalesce(nullif(trim(pr.display_name), ''), split_part(pr.email, '@', 1), 'Profesyonel') AS partner_name,
      left(trim(coalesce(lm.body, '')), 200) AS last_preview,
      coalesce(lm.sent_at, b.created_at) AS sort_ts,
      coalesce(lm.sent_at::text, b.created_at::text) AS last_at_text,
      coalesce(u.unread, 0) AS unread,
      (lm.attachment_storage_path IS NOT NULL) AS has_att
    FROM
      base b
      LEFT JOIN public.pets pet ON pet.id = b.pet_id
      LEFT JOIN public.profiles pr ON pr.id = (
        CASE WHEN b.user_low = (
            SELECT
              uid
            FROM
              me) THEN
          b.user_high
        ELSE
          b.user_low
        END)
      LEFT JOIN lastm lm ON lm.thread_id = b.id
      LEFT JOIN unr u ON u.thread_id = b.id
  ),
  link_vet AS (
    SELECT
      NULL::uuid AS thread_id,
      'vet_owner'::public.message_thread_kind AS kind,
      CASE WHEN me.uid = l.vet_user_id THEN
        l.owner_user_id
      ELSE
        l.vet_user_id
      END AS partner_user_id,
      NULL::uuid AS pet_id,
      ''::text AS pet_name,
      coalesce(nullif(trim(pr.display_name), ''), split_part(pr.email, '@', 1), 'Profesyonel') AS partner_name,
      'Henüz mesaj yok. Sohbeti buradan başlatabilirsiniz.'::text AS last_preview,
      l.created_at AS sort_ts,
      l.created_at::text AS last_at_text,
      0 AS unread,
      FALSE AS has_att
    FROM
      public.vet_owner_links l
      CROSS JOIN me
      INNER JOIN public.profiles pr ON pr.id = (
        CASE WHEN me.uid = l.vet_user_id THEN
          l.owner_user_id
        ELSE
          l.vet_user_id
        END)
    WHERE
      l.status = 'active'::public.link_status
      AND l.ended_at IS NULL
      AND (l.vet_user_id = me.uid
        OR l.owner_user_id = me.uid)
      AND NOT EXISTS (
        SELECT
          1
        FROM
          public.message_threads t
        WHERE
          t.archived_at IS NULL
          AND t.kind = 'vet_owner'::public.message_thread_kind
          AND t.user_low = least(l.vet_user_id, l.owner_user_id)
          AND t.user_high = greatest(l.vet_user_id, l.owner_user_id)
          AND t.pet_id IS NULL)
  ),
  link_cg AS (
    SELECT
      NULL::uuid AS thread_id,
      'caregiver_owner'::public.message_thread_kind AS kind,
      CASE WHEN me.uid = l.caregiver_user_id THEN
        l.owner_user_id
      ELSE
        l.caregiver_user_id
      END AS partner_user_id,
      NULL::uuid AS pet_id,
      ''::text AS pet_name,
      coalesce(nullif(trim(pr.display_name), ''), split_part(pr.email, '@', 1), 'Profesyonel') AS partner_name,
      'Henüz mesaj yok. Sohbeti buradan başlatabilirsiniz.'::text AS last_preview,
      l.created_at AS sort_ts,
      l.created_at::text AS last_at_text,
      0 AS unread,
      FALSE AS has_att
    FROM
      public.caregiver_owner_links l
      CROSS JOIN me
      INNER JOIN public.profiles pr ON pr.id = (
        CASE WHEN me.uid = l.caregiver_user_id THEN
          l.owner_user_id
        ELSE
          l.caregiver_user_id
        END)
    WHERE
      l.status = 'active'::public.link_status
      AND l.ended_at IS NULL
      AND (l.caregiver_user_id = me.uid
        OR l.owner_user_id = me.uid)
      AND NOT EXISTS (
        SELECT
          1
        FROM
          public.message_threads t
        WHERE
          t.archived_at IS NULL
          AND t.kind = 'caregiver_owner'::public.message_thread_kind
          AND t.user_low = least(l.caregiver_user_id, l.owner_user_id)
          AND t.user_high = greatest(l.caregiver_user_id, l.owner_user_id)
          AND t.pet_id IS NULL)
  ),
  unified AS (
    SELECT
      *
    FROM
      thread_summary
    UNION ALL
    SELECT
      *
    FROM
      link_vet
    UNION ALL
    SELECT
      *
    FROM
      link_cg
  )
SELECT
  coalesce(jsonb_agg(jsonb_build_object(
      'id',
      CASE WHEN u.thread_id IS NOT NULL THEN
        u.thread_id::text
      ELSE
        'pending:' || u.kind::text || ':' || u.partner_user_id::text || CASE WHEN u.pet_id IS NULL THEN
          ''
        ELSE
          ':' || u.pet_id::text
        END
      END,
      'threadId',
      CASE WHEN u.thread_id IS NOT NULL THEN
        u.thread_id::text
      ELSE
        NULL::text
      END,
      'kind',
      u.kind::text,
      'partnerUserId',
      u.partner_user_id::text,
      'petId',
      CASE WHEN u.pet_id IS NULL THEN
        NULL::text
      ELSE
        u.pet_id::text
      END,
      'petName',
      u.pet_name,
      'partnerName',
      u.partner_name,
      'lastMessagePreview',
      u.last_preview,
      'lastMessageAt',
      u.last_at_text,
      'unreadCount',
      u.unread,
      'hasAttachment',
      u.has_att)
    ORDER BY
      u.sort_ts DESC NULLS LAST), '[]'::jsonb)
FROM
  unified u;

$$;

COMMENT ON FUNCTION public.list_my_message_threads () IS
  'Thread özetleri + aktif bağlantıda olup henüz genel (pet_id NULL) thread açılmamış çiftler; threadId null ise istemci ensure_message_thread ile oluşturur.';

REVOKE ALL ON FUNCTION public.list_my_message_threads () FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.list_my_message_threads () TO authenticated;
