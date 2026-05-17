-- Haftalık müsaitlik şablonu + randevu oluşturma/onay/iptal RPC’leri (30 dk slot, İstanbul günü).

CREATE TABLE public.vet_weekly_availability (
  vet_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  weekday_iso smallint NOT NULL CHECK (weekday_iso >= 1 AND weekday_iso <= 7),
  is_day_off boolean NOT NULL DEFAULT FALSE,
  morning_enabled boolean NOT NULL DEFAULT FALSE,
  morning_start time,
  morning_end time,
  afternoon_enabled boolean NOT NULL DEFAULT FALSE,
  afternoon_start time,
  afternoon_end time,
  slot_duration_minutes smallint NOT NULL DEFAULT 30 CHECK (slot_duration_minutes = 30),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (vet_user_id, weekday_iso),
  CONSTRAINT vet_weekly_availability_day_off_chk CHECK (
    is_day_off OR morning_enabled OR afternoon_enabled
  ),
  CONSTRAINT vet_weekly_availability_morning_chk CHECK (
    NOT morning_enabled
    OR (morning_start IS NOT NULL
      AND morning_end IS NOT NULL
      AND morning_end > morning_start)
  ),
  CONSTRAINT vet_weekly_availability_afternoon_chk CHECK (
    NOT afternoon_enabled
    OR (afternoon_start IS NOT NULL
      AND afternoon_end IS NOT NULL
      AND afternoon_end > afternoon_start)
  )
);

CREATE INDEX vet_weekly_availability_vet_idx ON public.vet_weekly_availability (vet_user_id);

COMMENT ON TABLE public.vet_weekly_availability IS 'Veteriner haftalık şablon: ISO hafta günü 1=Pzt..7=Paz; sabah/öğle sonrası blokları; 30 dk slot üretimi.';

ALTER TABLE public.vet_weekly_availability ENABLE ROW LEVEL SECURITY;

CREATE POLICY vet_weekly_availability_vet_rw ON public.vet_weekly_availability FOR ALL TO authenticated USING (vet_user_id = auth.uid ())
WITH CHECK (vet_user_id = auth.uid ());

COMMENT ON POLICY vet_weekly_availability_vet_rw ON public.vet_weekly_availability IS 'Yalnız şablon sahibi veteriner CRUD.';

-- Randevu yazımı yalnız RPC (slot kilidi + doğrulama).
DROP POLICY IF EXISTS appt_insert_owner ON public.appointments;

DROP POLICY IF EXISTS appt_update_parties ON public.appointments;

REVOKE INSERT, UPDATE ON public.appointments
FROM
  authenticated;

-- -----------------------------------------------------------------------------
-- list_vet_free_slots_istanbul: şablondan 30 dk slotlar + dolu/boş bayrağı
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_vet_free_slots_istanbul (p_vet_user_id uuid, p_date date)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  viewer uuid := auth.uid ();
  isodow int;
  wa public.vet_weekly_availability%ROWTYPE;
  ist_midnight timestamptz;
  m_start timestamptz;
  m_end timestamptz;
  a_start timestamptz;
  a_end timestamptz;
  cur timestamptz;
  slot_end timestamptz;
  step interval := interval '30 minutes';
  busy boolean;
  past boolean;
  now_utc timestamptz := now();
  out jsonb := '[]'::jsonb;
  slot jsonb;
BEGIN
  IF viewer IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;
  IF NOT (viewer = p_vet_user_id OR EXISTS (
      SELECT
        1
      FROM
        public.vet_owner_links l
      WHERE
        l.vet_user_id = p_vet_user_id
        AND l.owner_user_id = viewer
        AND l.status = 'active'::public.link_status
        AND l.ended_at IS NULL)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  isodow := EXTRACT(ISODOW FROM p_date)::int;
  SELECT
    * INTO wa
  FROM
    public.vet_weekly_availability v
  WHERE
    v.vet_user_id = p_vet_user_id
    AND v.weekday_iso = isodow;
  IF NOT FOUND OR wa.is_day_off THEN
    RETURN '[]'::jsonb;
  END IF;
  ist_midnight := (p_date::timestamp AT TIME ZONE 'Europe/Istanbul');
  -- Slot üretimi: sabah / öğle sonrası blokları
  IF wa.morning_enabled THEN
    m_start := ist_midnight + make_interval(mins => (
        EXTRACT(hour FROM wa.morning_start) * 60 + EXTRACT(minute FROM wa.morning_start))::int);
    m_end := ist_midnight + make_interval(mins => (
        EXTRACT(hour FROM wa.morning_end) * 60 + EXTRACT(minute FROM wa.morning_end))::int);
    cur := m_start;
    WHILE cur + step <= m_end LOOP
      slot_end := cur + step;
      past := cur < now_utc;
      SELECT
        EXISTS (
          SELECT
            1
          FROM
            public.vet_time_slots s
          WHERE
            s.vet_user_id = p_vet_user_id
            AND s.state IN ('booked', 'blocked')
            AND tstzrange (s.start_at, s.end_at, '[)') && tstzrange (cur, slot_end, '[)')) INTO busy;
      slot := jsonb_build_object('start_at', cur, 'end_at', slot_end, 'available', NOT busy AND NOT past);
      out := out || jsonb_build_array(slot);
      cur := cur + step;
    END LOOP;
  END IF;
  IF wa.afternoon_enabled THEN
    a_start := ist_midnight + make_interval(mins => (
        EXTRACT(hour FROM wa.afternoon_start) * 60 + EXTRACT(minute FROM wa.afternoon_start))::int);
    a_end := ist_midnight + make_interval(mins => (
        EXTRACT(hour FROM wa.afternoon_end) * 60 + EXTRACT(minute FROM wa.afternoon_end))::int);
    cur := a_start;
    WHILE cur + step <= a_end LOOP
      slot_end := cur + step;
      past := cur < now_utc;
      SELECT
        EXISTS (
          SELECT
            1
          FROM
            public.vet_time_slots s
          WHERE
            s.vet_user_id = p_vet_user_id
            AND s.state IN ('booked', 'blocked')
            AND tstzrange (s.start_at, s.end_at, '[)') && tstzrange (cur, slot_end, '[)')) INTO busy;
      slot := jsonb_build_object('start_at', cur, 'end_at', slot_end, 'available', NOT busy AND NOT past);
      out := out || jsonb_build_array(slot);
      cur := cur + step;
    END LOOP;
  END IF;
  RETURN coalesce((
      SELECT
        jsonb_agg(x.e ORDER BY (x.e ->> 'start_at'))
      FROM (
        SELECT
          jsonb_array_elements(out) AS e) x), '[]'::jsonb);
END;

$$;

COMMENT ON FUNCTION public.list_vet_free_slots_istanbul (uuid, date) IS 'Bağlı sahip veya veteriner: seçilen gün için 30 dk slotlar (İstanbul); available=dolu veya geçmiş değil.';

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
  -- Slot şablonda ve boş mu (RPC ile aynı kurallar)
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
  INSERT INTO public.appointments (vet_time_slot_id, vet_user_id, owner_user_id, pet_id, reason, description, status, is_emergency)
    VALUES (slot_id, p_vet_user_id, owner_uid, p_pet_id, trim(p_reason), coalesce(trim(p_description), ''), 'pending'::public.appointment_status, FALSE)
  RETURNING
    id INTO appt_id;
  RETURN jsonb_build_object('ok', TRUE, 'appointment_id', appt_id);
END;

$$;

COMMENT ON FUNCTION public.create_owner_appointment_request (uuid, uuid, timestamptz, text, text) IS 'Bağlı sahip: müsait slot için time_slot + pending appointment oluşturur.';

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
    UPDATE
      public.appointments
    SET
      status = 'confirmed'::public.appointment_status
    WHERE
      id = p_appointment_id;
    RETURN jsonb_build_object('ok', TRUE);
  END IF;
  -- rejected: slot serbest bırak
  UPDATE
    public.appointments
  SET
    status = 'rejected'::public.appointment_status,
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

COMMENT ON FUNCTION public.vet_set_appointment_status (uuid, public.appointment_status) IS 'Veteriner: pending → confirmed veya rejected (slot silinir).';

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
  UPDATE
    public.appointments
  SET
    status = 'cancelled'::public.appointment_status,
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

COMMENT ON FUNCTION public.owner_cancel_appointment (uuid) IS 'Sahip: pending/confirmed randevuyu iptal eder, slotu siler.';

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
  UPDATE
    public.appointments
  SET
    status = 'cancelled'::public.appointment_status,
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

COMMENT ON FUNCTION public.vet_cancel_appointment (uuid) IS 'Veteriner: pending/confirmed randevuyu iptal eder, slotu siler.';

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
            'slot_start_at', s.start_at,
            'slot_end_at', s.end_at,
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

COMMENT ON FUNCTION public.get_vet_appointments_for_panel () IS 'Veteriner paneli: kendi tüm randevuları (slot + sahip görünen ad).';

-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.replace_vet_weekly_availability (p_rows jsonb)
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  vet_uid uuid := auth.uid ();
  j jsonb;
BEGIN
  IF vet_uid IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_authenticated');
  END IF;
  IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'invalid_payload');
  END IF;
  DELETE FROM public.vet_weekly_availability
  WHERE vet_user_id = vet_uid;
  FOR j IN
  SELECT
    jsonb_array_elements (p_rows)
    LOOP
      INSERT INTO public.vet_weekly_availability (vet_user_id, weekday_iso, is_day_off, morning_enabled, morning_start, morning_end, afternoon_enabled, afternoon_start, afternoon_end, slot_duration_minutes)
        VALUES (vet_uid, (j ->> 'weekday_iso')::smallint, coalesce((j ->> 'is_day_off')::boolean, FALSE), coalesce((j ->> 'morning_enabled')::boolean, FALSE), CASE WHEN (j ->> 'morning_start') IS NULL OR trim(both FROM j ->> 'morning_start') = '' THEN
          NULL
        ELSE (j ->> 'morning_start')::time
        END, CASE WHEN (j ->> 'morning_end') IS NULL OR trim(both FROM j ->> 'morning_end') = '' THEN
          NULL
        ELSE (j ->> 'morning_end')::time
        END, coalesce((j ->> 'afternoon_enabled')::boolean, FALSE), CASE WHEN (j ->> 'afternoon_start') IS NULL OR trim(both FROM j ->> 'afternoon_start') = '' THEN
          NULL
        ELSE (j ->> 'afternoon_start')::time
        END, CASE WHEN (j ->> 'afternoon_end') IS NULL OR trim(both FROM j ->> 'afternoon_end') = '' THEN
          NULL
        ELSE (j ->> 'afternoon_end')::time
        END, 30);
    END LOOP;
  RETURN jsonb_build_object('ok', TRUE);
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', SQLERRM);
END;

$$;

COMMENT ON FUNCTION public.replace_vet_weekly_availability (jsonb) IS 'Veteriner: haftalık şablonu atomik olarak değiştirir.';

REVOKE ALL ON FUNCTION public.list_vet_free_slots_istanbul (uuid, date)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.list_vet_free_slots_istanbul (uuid, date)
TO authenticated;

REVOKE ALL ON FUNCTION public.create_owner_appointment_request (uuid, uuid, timestamptz, text, text)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_owner_appointment_request (uuid, uuid, timestamptz, text, text)
TO authenticated;

REVOKE ALL ON FUNCTION public.vet_set_appointment_status (uuid, public.appointment_status)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.vet_set_appointment_status (uuid, public.appointment_status)
TO authenticated;

REVOKE ALL ON FUNCTION public.owner_cancel_appointment (uuid)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.owner_cancel_appointment (uuid)
TO authenticated;

REVOKE ALL ON FUNCTION public.vet_cancel_appointment (uuid)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.vet_cancel_appointment (uuid)
TO authenticated;

REVOKE ALL ON FUNCTION public.get_vet_appointments_for_panel ()
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_vet_appointments_for_panel ()
TO authenticated;

REVOKE ALL ON FUNCTION public.replace_vet_weekly_availability (jsonb)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.replace_vet_weekly_availability (jsonb)
TO authenticated;
