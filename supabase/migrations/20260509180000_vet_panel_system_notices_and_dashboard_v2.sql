-- Veteriner paneli: admin duyuruları + özet RPC güncellemesi (takvim haftası aşı sayımı, klinik metin özetleri kaldırıldı).

CREATE TABLE public.vet_panel_system_notices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  title text NOT NULL,
  body text NOT NULL,
  priority text NOT NULL DEFAULT 'info',
  published_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  CONSTRAINT vet_panel_system_notices_priority_chk CHECK (priority IN ('info', 'warning', 'urgent'))
);

CREATE INDEX vet_panel_system_notices_active_idx ON public.vet_panel_system_notices (published_at DESC)
WHERE
  is_active = TRUE;

COMMENT ON TABLE public.vet_panel_system_notices IS 'Veteriner özet paneli: yönetici duyuruları; aktif ve süresi dolmamış kayıtlar okunur.';

ALTER TABLE public.vet_panel_system_notices ENABLE ROW LEVEL SECURITY;

CREATE POLICY vet_panel_system_notices_select_active ON public.vet_panel_system_notices FOR SELECT TO authenticated USING (is_active
  AND (expires_at IS NULL
    OR expires_at > now()));

CREATE POLICY vet_panel_system_notices_insert_admin ON public.vet_panel_system_notices FOR INSERT TO authenticated WITH CHECK (public.is_platform_admin (auth.uid()));

CREATE POLICY vet_panel_system_notices_update_admin ON public.vet_panel_system_notices FOR UPDATE TO authenticated USING (public.is_platform_admin (auth.uid()))
WITH CHECK (public.is_platform_admin (auth.uid()));

CREATE POLICY vet_panel_system_notices_delete_admin ON public.vet_panel_system_notices FOR DELETE TO authenticated USING (public.is_platform_admin (auth.uid()));

COMMENT ON POLICY vet_panel_system_notices_select_active ON public.vet_panel_system_notices IS 'Tüm oturum açmış kullanıcılar aktif duyuruyu okuyabilir (panel RPC SECURITY DEFINER ile de okunur).';

CREATE OR REPLACE FUNCTION public.get_veterinarian_dashboard_summary ()
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  vet_uid uuid := auth.uid ();
  today_istanbul date;
  week_start_ist date;
  week_end_ist date;
BEGIN
  IF vet_uid IS NULL THEN
    RETURN '{}'::jsonb;
  END IF;

  today_istanbul := (timezone('Europe/Istanbul', now()))::date;
  week_start_ist := (date_trunc('week', timezone('Europe/Istanbul', now())))::date;
  week_end_ist := week_start_ist + 6;

  RETURN jsonb_build_object(
    'totalPatients', (
      SELECT
        COUNT(*)::int
      FROM
        public.vet_manual_patients v
      WHERE
        v.vet_user_id = vet_uid),
    'linkedPatientCount', (
      SELECT
        COUNT(*)::int
      FROM
        public.vet_manual_patients v
      WHERE
        v.vet_user_id = vet_uid
        AND v.linked_pet_id IS NOT NULL),
    'criticalPatientCount', (
      SELECT
        COUNT(*)::int
      FROM
        public.vet_manual_patients v
      WHERE
        v.vet_user_id = vet_uid
        AND v.is_critical = TRUE),
    'weekVaccinationDueCount', (
      SELECT
        COUNT(*)::int
      FROM
        public.pet_vaccination_records r
      WHERE
        r.next_due_date IS NOT NULL
        AND r.next_due_date >= week_start_ist
        AND r.next_due_date <= week_end_ist
        AND (
          (
            r.pet_id IS NOT NULL
            AND EXISTS (
              SELECT
                1
              FROM
                public.vet_manual_patients m
              WHERE
                m.vet_user_id = vet_uid
                AND m.linked_pet_id = r.pet_id))
          OR (
            r.vet_manual_patient_id IS NOT NULL
            AND EXISTS (
              SELECT
                1
              FROM
                public.vet_manual_patients m2
              WHERE
                m2.vet_user_id = vet_uid
                AND m2.id = r.vet_manual_patient_id)))),
    'todayAppointmentCount', (
      SELECT
        COUNT(*)::int
      FROM
        public.appointments a
        LEFT JOIN public.vet_time_slots s ON s.id = a.vet_time_slot_id
      WHERE
        a.vet_user_id = vet_uid
        AND a.status IN ('pending', 'confirmed')
        AND (
          CASE WHEN s.start_at IS NOT NULL THEN
            (timezone('Europe/Istanbul', s.start_at))::date = today_istanbul
          ELSE
            (timezone('Europe/Istanbul', a.created_at))::date = today_istanbul
          END)),
    'topSpecies', (
      SELECT
        coalesce(jsonb_agg(jsonb_build_object('label', sub.species_label, 'count', sub.cnt) ORDER BY sub.cnt DESC), '[]'::jsonb)
      FROM (
        SELECT
          coalesce(nullif(trim(case WHEN v.linked_pet_id IS NOT NULL THEN
                  p.species
                ELSE
                  v.species
                END), ''), 'Belirtilmedi') AS species_label,
          COUNT(*) AS cnt
        FROM
          public.vet_manual_patients v
          LEFT JOIN public.pets p ON p.id = v.linked_pet_id
        WHERE
          v.vet_user_id = vet_uid
        GROUP BY
          1
        ORDER BY
          cnt DESC
        LIMIT
          5) sub),
    'recentPatients', (
      SELECT
        coalesce(jsonb_agg(sub.row_json ORDER BY sub.created_at DESC), '[]'::jsonb)
      FROM (
        SELECT
          v.created_at,
          jsonb_build_object(
            'routePatientId', (coalesce(v.linked_pet_id, v.id))::text,
            'clinicRecordId', v.id::text,
            'linkedPetId', CASE WHEN v.linked_pet_id IS NOT NULL THEN
              v.linked_pet_id::text
            ELSE
              NULL
            END,
            'displayName', coalesce(nullif(trim(v.manual_pet_name), ''), nullif(trim(p.name), ''), 'Hasta'),
            'species', coalesce(nullif(trim(p.species), ''), nullif(trim(v.species), ''), ''),
            'ownerDisplayName', coalesce(nullif(trim(v.owner_display_name), ''), '—'),
            'createdAt', v.created_at,
            'isCritical', v.is_critical) AS row_json
        FROM
          public.vet_manual_patients v
          LEFT JOIN public.pets p ON p.id = v.linked_pet_id
        WHERE
          v.vet_user_id = vet_uid
        ORDER BY
          v.created_at DESC
        LIMIT
          8) sub),
    'systemNotices', (
      SELECT
        coalesce(jsonb_agg(sub.row_json ORDER BY sub.published_at DESC), '[]'::jsonb)
      FROM (
        SELECT
          n.published_at,
          jsonb_build_object(
            'id', n.id::text,
            'title', n.title,
            'body', n.body,
            'priority', n.priority,
            'publishedAt', n.published_at) AS row_json
        FROM
          public.vet_panel_system_notices n
        WHERE
          n.is_active
          AND (n.expires_at IS NULL
            OR n.expires_at > now())
        ORDER BY
          n.published_at DESC
        LIMIT
          15) sub),
    'upcomingAppointments', (
      SELECT
        coalesce(jsonb_agg(sub.row_json ORDER BY sub.sort_key ASC), '[]'::jsonb)
      FROM (
        SELECT
          coalesce(s.start_at, a.created_at) AS sort_key,
          jsonb_build_object(
            'id', a.id::text,
            'status', a.status::text,
            'reason', a.reason,
            'description', a.description,
            'isEmergency', a.is_emergency,
            'slotStartAt', coalesce(to_jsonb(s.start_at), to_jsonb(a.created_at)),
            'slotEndAt', to_jsonb(s.end_at),
            'createdAt', to_jsonb(a.created_at),
            'petId', a.pet_id::text,
            'petName', pet.name,
            'ownerUserId', a.owner_user_id::text,
            'ownerPhone', coalesce(op.phone, ''),
            'ownerDisplayName', coalesce(
              nullif(trim(concat_ws(' ', ro.first_name, ro.last_name)), ''),
              nullif(trim(op.display_name), ''),
              op.anima_buddy_id)) AS row_json
        FROM
          public.appointments a
          INNER JOIN public.pets pet ON pet.id = a.pet_id
            AND pet.owner_user_id = a.owner_user_id
          INNER JOIN public.profiles op ON op.id = a.owner_user_id
          LEFT JOIN public.role_profiles_owner ro ON ro.user_id = op.id
          LEFT JOIN public.vet_time_slots s ON s.id = a.vet_time_slot_id
        WHERE
          a.vet_user_id = vet_uid
          AND a.status IN ('pending', 'confirmed')
        ORDER BY
          sort_key ASC
        LIMIT
          25) sub),
    'recentIncomingMessages', (
      SELECT
        coalesce(jsonb_agg(sub.row_json ORDER BY sub.sent_at DESC), '[]'::jsonb)
      FROM (
        SELECT
          m.sent_at AS sent_at,
          jsonb_build_object(
            'threadId', m.thread_id::text,
            'senderName', coalesce(
              nullif(trim(concat_ws(' ', sro.first_name, sro.last_name)), ''),
              nullif(trim(sp.display_name), ''),
              sp.anima_buddy_id),
            'preview', left(trim(m.body), 200),
            'sentAt', m.sent_at,
            'petName', coalesce(pet.name, '')) AS row_json
        FROM
          public.messages m
          INNER JOIN public.message_threads t ON t.id = m.thread_id
          LEFT JOIN public.pets pet ON pet.id = t.pet_id
          INNER JOIN public.profiles sp ON sp.id = m.sender_user_id
          LEFT JOIN public.role_profiles_owner sro ON sro.user_id = sp.id
        WHERE
          t.kind = 'vet_owner'::public.message_thread_kind
          AND (t.user_low = vet_uid
            OR t.user_high = vet_uid)
          AND t.archived_at IS NULL
          AND m.sender_user_id <> vet_uid
        ORDER BY
          m.sent_at DESC
        LIMIT
          12) sub));
END;

$$;

COMMENT ON FUNCTION public.get_veterinarian_dashboard_summary () IS
  'Veteriner özet: hasta sayıları, İstanbul takvim haftası aşı vadesi, randevular, mesajlar, admin duyuruları.';
