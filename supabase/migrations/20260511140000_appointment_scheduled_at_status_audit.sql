-- Randevu gerçek zamanı: slot silinse bile korunur (iptal/red sonrası created_at'e düşme hatası giderilir).
-- Durum değişikliği yalnızca status + audit zamanları; scheduled_* yalnızca boşsa slottan tamamlanır.

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS scheduled_start_at timestamptz,
  ADD COLUMN IF NOT EXISTS scheduled_end_at timestamptz,
  ADD COLUMN IF NOT EXISTS confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS rejected_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;

COMMENT ON COLUMN public.appointments.scheduled_start_at IS 'Randevunun gerçek başlangıcı (slot silinse bile panelde kullanılır).';
COMMENT ON COLUMN public.appointments.scheduled_end_at IS 'Randevunun gerçek bitişi.';

UPDATE
  public.appointments a
SET
  scheduled_start_at = s.start_at,
  scheduled_end_at = s.end_at
FROM
  public.vet_time_slots s
WHERE
  a.vet_time_slot_id = s.id
  AND (a.scheduled_start_at IS NULL
    OR a.scheduled_end_at IS NULL);

-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_owner_appointment_request (p_vet_user_id uuid, p_pet_id uuid, p_slot_start timestamptz, p_reason text, p_description text DEFAULT '')
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  owner_uid uuid := auth.uid ();
  slot_end timestamptz := p_slot_start + interval '30 minutes';
  slot_id uuid;
  appt_id uuid;
  ok_slot boolean;
BEGIN
  IF owner_uid IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_authenticated');
  END IF;
  IF NOT EXISTS (
      SELECT
        1
      FROM
        public.vet_owner_links l
      WHERE
        l.vet_user_id = p_vet_user_id
        AND l.owner_user_id = owner_uid
        AND l.status = 'active'::public.link_status
        AND l.ended_at IS NULL) THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_linked');
  END IF;
  IF NOT EXISTS (
      SELECT
        1
      FROM
        public.pets p
      WHERE
        p.id = p_pet_id
        AND p.owner_user_id = owner_uid) THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'pet_not_owned');
  END IF;
  IF coalesce(trim(p_reason), '') = '' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'reason_required');
  END IF;
  SELECT
    EXISTS (
      SELECT
        1
      FROM
        jsonb_array_elements(public.list_vet_free_slots_istanbul (p_vet_user_id, (p_slot_start AT TIME ZONE 'Europe/Istanbul')::date)) AS e (elem)
      WHERE abs(extract(epoch FROM (elem ->> 'start_at')::timestamptz - p_slot_start)) < 1
        AND (elem ->> 'available')::boolean) INTO ok_slot;
  IF NOT ok_slot THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'slot_unavailable');
  END IF;
  BEGIN
    INSERT INTO public.vet_time_slots (vet_user_id, start_at, end_at, state)
      VALUES (p_vet_user_id, p_slot_start, slot_end, 'booked'::public.vet_time_slot_state)
    RETURNING
      id INTO slot_id;
  EXCEPTION
    WHEN exclusion_violation THEN
      RETURN jsonb_build_object('ok', FALSE, 'error', 'slot_conflict');
    WHEN unique_violation THEN
      RETURN jsonb_build_object('ok', FALSE, 'error', 'slot_conflict');
  END;
  INSERT INTO public.appointments (vet_time_slot_id, vet_user_id, owner_user_id, pet_id, reason, description, status, is_emergency, scheduled_start_at, scheduled_end_at)
    VALUES (slot_id, p_vet_user_id, owner_uid, p_pet_id, trim(p_reason), coalesce(trim(p_description), ''), 'pending'::public.appointment_status, FALSE, p_slot_start, slot_end)
  RETURNING
    id INTO appt_id;
  RETURN jsonb_build_object('ok', TRUE, 'appointment_id', appt_id);
END;

$$;

-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.vet_set_appointment_status (p_appointment_id uuid, p_status public.appointment_status)
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  vet_uid uuid := auth.uid ();
  ap public.appointments%ROWTYPE;
  slot uuid;
  slot_start timestamptz;
  slot_end timestamptz;
BEGIN
  IF vet_uid IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_authenticated');
  END IF;
  SELECT
    * INTO ap
  FROM
    public.appointments a
  WHERE
    a.id = p_appointment_id
    AND a.vet_user_id = vet_uid;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_found');
  END IF;
  IF ap.status <> 'pending'::public.appointment_status THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'invalid_state');
  END IF;
  IF p_status NOT IN ('confirmed'::public.appointment_status, 'rejected'::public.appointment_status) THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'invalid_status');
  END IF;
  slot := ap.vet_time_slot_id;
  IF p_status = 'confirmed'::public.appointment_status THEN
    IF slot IS NOT NULL THEN
      SELECT
        s.start_at,
        s.end_at INTO slot_start,
        slot_end
      FROM
        public.vet_time_slots s
      WHERE
        s.id = slot;
    END IF;
    UPDATE
      public.appointments
    SET
      status = 'confirmed'::public.appointment_status,
      confirmed_at = now(),
      scheduled_start_at = coalesce(scheduled_start_at, slot_start),
      scheduled_end_at = coalesce(scheduled_end_at, slot_end)
    WHERE
      id = p_appointment_id;
    RETURN jsonb_build_object('ok', TRUE);
  END IF;
  IF slot IS NOT NULL THEN
    SELECT
      s.start_at,
      s.end_at INTO slot_start,
      slot_end
    FROM
      public.vet_time_slots s
    WHERE
      s.id = slot;
  END IF;
  UPDATE
    public.appointments
  SET
    status = 'rejected'::public.appointment_status,
    rejected_at = now(),
    scheduled_start_at = coalesce(scheduled_start_at, slot_start),
    scheduled_end_at = coalesce(scheduled_end_at, slot_end),
    vet_time_slot_id = NULL
  WHERE
    id = p_appointment_id;
  IF slot IS NOT NULL THEN
    DELETE FROM public.vet_time_slots
    WHERE id = slot;
  END IF;
  RETURN jsonb_build_object('ok', TRUE);
END;

$$;

-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.owner_cancel_appointment (p_appointment_id uuid)
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  owner_uid uuid := auth.uid ();
  ap public.appointments%ROWTYPE;
  slot uuid;
  slot_start timestamptz;
  slot_end timestamptz;
BEGIN
  IF owner_uid IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_authenticated');
  END IF;
  SELECT
    * INTO ap
  FROM
    public.appointments a
  WHERE
    a.id = p_appointment_id
    AND a.owner_user_id = owner_uid;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_found');
  END IF;
  IF ap.status NOT IN ('pending'::public.appointment_status, 'confirmed'::public.appointment_status) THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'invalid_state');
  END IF;
  slot := ap.vet_time_slot_id;
  IF slot IS NOT NULL THEN
    SELECT
      s.start_at,
      s.end_at INTO slot_start,
      slot_end
    FROM
      public.vet_time_slots s
    WHERE
      s.id = slot;
  END IF;
  UPDATE
    public.appointments
  SET
    status = 'cancelled'::public.appointment_status,
    cancelled_at = now(),
    scheduled_start_at = coalesce(scheduled_start_at, slot_start),
    scheduled_end_at = coalesce(scheduled_end_at, slot_end),
    vet_time_slot_id = NULL
  WHERE
    id = p_appointment_id;
  IF slot IS NOT NULL THEN
    DELETE FROM public.vet_time_slots
    WHERE id = slot;
  END IF;
  RETURN jsonb_build_object('ok', TRUE);
END;

$$;

-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.vet_cancel_appointment (p_appointment_id uuid)
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  vet_uid uuid := auth.uid ();
  ap public.appointments%ROWTYPE;
  slot uuid;
  slot_start timestamptz;
  slot_end timestamptz;
BEGIN
  IF vet_uid IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_authenticated');
  END IF;
  SELECT
    * INTO ap
  FROM
    public.appointments a
  WHERE
    a.id = p_appointment_id
    AND a.vet_user_id = vet_uid;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_found');
  END IF;
  IF ap.status NOT IN ('pending'::public.appointment_status, 'confirmed'::public.appointment_status) THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'invalid_state');
  END IF;
  slot := ap.vet_time_slot_id;
  IF slot IS NOT NULL THEN
    SELECT
      s.start_at,
      s.end_at INTO slot_start,
      slot_end
    FROM
      public.vet_time_slots s
    WHERE
      s.id = slot;
  END IF;
  UPDATE
    public.appointments
  SET
    status = 'cancelled'::public.appointment_status,
    cancelled_at = now(),
    scheduled_start_at = coalesce(scheduled_start_at, slot_start),
    scheduled_end_at = coalesce(scheduled_end_at, slot_end),
    vet_time_slot_id = NULL
  WHERE
    id = p_appointment_id;
  IF slot IS NOT NULL THEN
    DELETE FROM public.vet_time_slots
    WHERE id = slot;
  END IF;
  RETURN jsonb_build_object('ok', TRUE);
END;

$$;

-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_vet_appointments_for_panel ()
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
  SELECT
    coalesce((
      SELECT
        jsonb_agg(sub.j ORDER BY sub.ord DESC)
      FROM (
        SELECT
          a.created_at AS ord,
          jsonb_build_object(
            'id', a.id,
            'owner_user_id', a.owner_user_id,
            'pet_id', a.pet_id,
            'pet_name', pet.name,
            'reason', a.reason,
            'description', a.description,
            'status', a.status::text,
            'is_emergency', a.is_emergency,
            'created_at', a.created_at,
            'slot_start_at', coalesce(s.start_at, a.scheduled_start_at),
            'slot_end_at', coalesce(s.end_at, a.scheduled_end_at),
            'owner_display_name', coalesce(
              nullif(trim(concat_ws(' ', ro.first_name, ro.last_name)), ''),
              nullif(trim(op.display_name), ''),
              op.anima_buddy_id),
            'owner_phone', coalesce(op.phone, '')) AS j
        FROM
          public.appointments a
          INNER JOIN public.pets pet ON pet.id = a.pet_id
            AND pet.owner_user_id = a.owner_user_id
          INNER JOIN public.profiles op ON op.id = a.owner_user_id
          LEFT JOIN public.role_profiles_owner ro ON ro.user_id = op.id
          LEFT JOIN public.vet_time_slots s ON s.id = a.vet_time_slot_id
        WHERE
          a.vet_user_id = auth.uid()) sub), '[]'::jsonb);
$$;

-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_owner_appointments_for_panel ()
  RETURNS jsonb
  LANGUAGE sql
  SECURITY DEFINER
  SET search_path = public
  STABLE
  AS $$
  SELECT
    coalesce((
      SELECT
        jsonb_agg(sub.j ORDER BY sub.ord DESC)
      FROM (
        SELECT
          a.created_at AS ord,
          jsonb_build_object(
            'id', a.id,
            'vet_user_id', a.vet_user_id,
            'pet_id', a.pet_id,
            'pet_name', pet.name,
            'reason', a.reason,
            'description', a.description,
            'status', a.status::text,
            'created_at', a.created_at,
            'slot_start_at', coalesce(s.start_at, a.scheduled_start_at),
            'slot_end_at', coalesce(s.end_at, a.scheduled_end_at),
            'vet_display_name', coalesce(
              nullif(trim(vp.display_name), ''),
              split_part(vp.email, '@', 1),
              'Veteriner')
          ) AS j
        FROM
          public.appointments a
          INNER JOIN public.pets pet ON pet.id = a.pet_id
            AND pet.owner_user_id = a.owner_user_id
          LEFT JOIN public.vet_time_slots s ON s.id = a.vet_time_slot_id
          LEFT JOIN public.profiles vp ON vp.id = a.vet_user_id
        WHERE
          a.owner_user_id = auth.uid()) sub), '[]'::jsonb);
$$;

-- -----------------------------------------------------------------------------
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
          CASE WHEN coalesce(s.start_at, a.scheduled_start_at) IS NOT NULL THEN
            (timezone('Europe/Istanbul', coalesce(s.start_at, a.scheduled_start_at)))::date = today_istanbul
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
          coalesce(s.start_at, a.scheduled_start_at, a.created_at) AS sort_key,
          jsonb_build_object(
            'id', a.id::text,
            'status', a.status::text,
            'reason', a.reason,
            'description', a.description,
            'isEmergency', a.is_emergency,
            'slotStartAt', coalesce(to_jsonb(s.start_at), to_jsonb(a.scheduled_start_at), to_jsonb(a.created_at)),
            'slotEndAt', coalesce(to_jsonb(s.end_at), to_jsonb(a.scheduled_end_at)),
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
  'Veteriner özet: hasta sayıları, İstanbul takvim haftası aşı vadesi, randevular (scheduled + slot), mesajlar, admin duyuruları.';
