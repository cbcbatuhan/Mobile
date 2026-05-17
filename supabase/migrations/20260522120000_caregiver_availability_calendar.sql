-- =============================================================================
-- Bakıcı müsaitlik: haftalık şablon (vet modeli), kapalı günler, talep ile doluluk.
-- Yalnız onaylı (accepted + care_request pending/active) aralıklar yeni talebi engeller.
-- Tamamlandı / not_completed / cancelled geçmiş — doluluk hesabına girmez.
-- =============================================================================

CREATE TABLE public.caregiver_weekly_availability (
  caregiver_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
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
  PRIMARY KEY (caregiver_user_id, weekday_iso),
  CONSTRAINT caregiver_weekly_availability_day_off_chk CHECK (
    is_day_off OR morning_enabled OR afternoon_enabled
  ),
  CONSTRAINT caregiver_weekly_availability_morning_chk CHECK (
    NOT morning_enabled
    OR (morning_start IS NOT NULL
      AND morning_end IS NOT NULL
      AND morning_end > morning_start)
  ),
  CONSTRAINT caregiver_weekly_availability_afternoon_chk CHECK (
    NOT afternoon_enabled
    OR (afternoon_start IS NOT NULL
      AND afternoon_end IS NOT NULL
      AND afternoon_end > afternoon_start)
  )
);

CREATE INDEX caregiver_weekly_availability_cg_idx ON public.caregiver_weekly_availability (caregiver_user_id);

COMMENT ON TABLE public.caregiver_weekly_availability IS
  'Bakıcı haftalık şablon (ISO 1=Pzt..7=Paz); sabah/öğle sonrası blokları; 30 dk başlangıç ızgarası.';

CREATE TABLE public.caregiver_availability_closed_days (
  caregiver_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  closed_on date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (caregiver_user_id, closed_on)
);

COMMENT ON TABLE public.caregiver_availability_closed_days IS
  'Bakıcı: belirli takvim günü tamamen kapalı (İstanbul takvim günü).';

ALTER TABLE public.caregiver_weekly_availability ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.caregiver_availability_closed_days ENABLE ROW LEVEL SECURITY;

CREATE POLICY cg_weekly_rw ON public.caregiver_weekly_availability FOR ALL TO authenticated
  USING (caregiver_user_id = auth.uid ())
  WITH CHECK (caregiver_user_id = auth.uid ());

CREATE POLICY cg_closed_rw ON public.caregiver_availability_closed_days FOR ALL TO authenticated
  USING (caregiver_user_id = auth.uid ())
  WITH CHECK (caregiver_user_id = auth.uid ());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.caregiver_weekly_availability TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.caregiver_availability_closed_days TO authenticated;

GRANT ALL ON public.caregiver_weekly_availability TO service_role;

GRANT ALL ON public.caregiver_availability_closed_days TO service_role;

-- -----------------------------------------------------------------------------
-- Şablon: bakıcı rolü + atomik replace
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.replace_caregiver_weekly_availability (p_rows jsonb)
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  cg_uid uuid := auth.uid ();
  j jsonb;
BEGIN
  IF cg_uid IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_authenticated');
  END IF;
  IF NOT EXISTS (
    SELECT
      1
    FROM
      public.user_roles ur
    WHERE
      ur.user_id = cg_uid
      AND ur.role = 'bakici'::public.app_user_role) THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_caregiver');
  END IF;
  IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'invalid_payload');
  END IF;
  DELETE FROM public.caregiver_weekly_availability
  WHERE caregiver_user_id = cg_uid;
  FOR j IN
  SELECT
    jsonb_array_elements (p_rows)
    LOOP
      INSERT INTO public.caregiver_weekly_availability (
        caregiver_user_id,
        weekday_iso,
        is_day_off,
        morning_enabled,
        morning_start,
        morning_end,
        afternoon_enabled,
        afternoon_start,
        afternoon_end,
        slot_duration_minutes)
      VALUES (
        cg_uid,
        (j ->> 'weekday_iso')::smallint,
        coalesce((j ->> 'is_day_off')::boolean, FALSE),
        coalesce((j ->> 'morning_enabled')::boolean, FALSE),
        CASE WHEN (j ->> 'morning_start') IS NULL OR trim(
            both
            FROM
              j ->> 'morning_start') = '' THEN
          NULL
        ELSE
          (j ->> 'morning_start')::time
        END,
        CASE WHEN (j ->> 'morning_end') IS NULL OR trim(
            both
            FROM
              j ->> 'morning_end') = '' THEN
          NULL
        ELSE
          (j ->> 'morning_end')::time
        END,
        coalesce((j ->> 'afternoon_enabled')::boolean, FALSE),
        CASE WHEN (j ->> 'afternoon_start') IS NULL OR trim(
            both
            FROM
              j ->> 'afternoon_start') = '' THEN
          NULL
        ELSE
          (j ->> 'afternoon_start')::time
        END,
        CASE WHEN (j ->> 'afternoon_end') IS NULL OR trim(
            both
            FROM
              j ->> 'afternoon_end') = '' THEN
          NULL
        ELSE
          (j ->> 'afternoon_end')::time
        END,
        30);
    END LOOP;
  RETURN jsonb_build_object('ok', TRUE);
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', SQLERRM);
END;
$$;

REVOKE ALL ON FUNCTION public.replace_caregiver_weekly_availability (jsonb) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.replace_caregiver_weekly_availability (jsonb) TO authenticated;

-- -----------------------------------------------------------------------------
-- Kapalı gün
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_caregiver_closed_day (
  p_closed_on date,
  p_closed boolean
)
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  cg uuid := auth.uid ();
BEGIN
  IF cg IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_authenticated');
  END IF;
  IF NOT EXISTS (
    SELECT
      1
    FROM
      public.user_roles ur
    WHERE
      ur.user_id = cg
      AND ur.role = 'bakici'::public.app_user_role) THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_caregiver');
  END IF;
  IF p_closed THEN
    INSERT INTO public.caregiver_availability_closed_days (caregiver_user_id, closed_on)
      VALUES (cg, p_closed_on)
    ON CONFLICT (caregiver_user_id, closed_on)
      DO NOTHING;
  ELSE
    DELETE FROM public.caregiver_availability_closed_days
    WHERE caregiver_user_id = cg
      AND closed_on = p_closed_on;
  END IF;
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.set_caregiver_closed_day (date, boolean) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.set_caregiver_closed_day (date, boolean) TO authenticated;

-- -----------------------------------------------------------------------------
-- Doluluk: yalnız accepted + care_request pending/active
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._caregiver_proposed_slot_allowed (
  p_caregiver uuid,
  p_start timestamptz,
  p_duration_hours int
)
  RETURNS boolean
  LANGUAGE plpgsql
  STABLE
  SECURITY INVOKER
  SET search_path = public
  AS $$
DECLARE
  wa public.caregiver_weekly_availability%ROWTYPE;
  ist_date date;
  isodow int;
  ist_midnight timestamptz;
  seg_start timestamptz;
  seg_end timestamptz;
  p_end timestamptz;
  in_m boolean := FALSE;
  in_a boolean := FALSE;
BEGIN
  IF p_caregiver IS NULL OR p_start IS NULL OR p_duration_hours IS NULL OR p_duration_hours < 1 OR p_duration_hours > 72 THEN
    RETURN FALSE;
  END IF;
  p_end := p_start + make_interval(hours => p_duration_hours);
  ist_date := (p_start AT TIME ZONE 'Europe/Istanbul')::date;
  IF EXISTS (
    SELECT
      1
    FROM
      public.caregiver_availability_closed_days c
    WHERE
      c.caregiver_user_id = p_caregiver
      AND c.closed_on = ist_date) THEN
    RETURN FALSE;
  END IF;
  isodow := EXTRACT(ISODOW FROM ist_date)::int;
  SELECT
    * INTO wa
  FROM
    public.caregiver_weekly_availability w
  WHERE
    w.caregiver_user_id = p_caregiver
    AND w.weekday_iso = isodow;
  IF NOT FOUND OR wa.is_day_off THEN
    RETURN FALSE;
  END IF;
  ist_midnight :=(ist_date::timestamp AT TIME ZONE 'Europe/Istanbul');
  IF wa.morning_enabled THEN
    seg_start := ist_midnight + make_interval(mins => (
        EXTRACT(hour FROM wa.morning_start) * 60 + EXTRACT(minute FROM wa.morning_start))::int);
    seg_end := ist_midnight + make_interval(mins => (
        EXTRACT(hour FROM wa.morning_end) * 60 + EXTRACT(minute FROM wa.morning_end))::int);
    IF p_start >= seg_start AND p_end <= seg_end THEN
      in_m := TRUE;
    END IF;
  END IF;
  IF NOT in_m AND wa.afternoon_enabled THEN
    seg_start := ist_midnight + make_interval(mins => (
        EXTRACT(hour FROM wa.afternoon_start) * 60 + EXTRACT(minute FROM wa.afternoon_start))::int);
    seg_end := ist_midnight + make_interval(mins => (
        EXTRACT(hour FROM wa.afternoon_end) * 60 + EXTRACT(minute FROM wa.afternoon_end))::int);
    IF p_start >= seg_start AND p_end <= seg_end THEN
      in_a := TRUE;
    END IF;
  END IF;
  IF NOT (in_m OR in_a) THEN
    RETURN FALSE;
  END IF;
  IF EXISTS (
    SELECT
      1
    FROM
      public.care_service_proposals pr
      INNER JOIN public.care_requests cr ON cr.id = pr.care_request_id
    WHERE
      pr.caregiver_user_id = p_caregiver
      AND pr.status = 'accepted'::public.care_service_proposal_status
      AND cr.status IN ('pending'::public.care_request_status, 'active'::public.care_request_status)
      AND tstzrange (pr.proposed_start_at, pr.proposed_start_at + (pr.duration_hours || ' hours')::interval, '[)') && tstzrange (p_start, p_end, '[)')) THEN
    RETURN FALSE;
  END IF;
  RETURN TRUE;
END;
$$;

-- -----------------------------------------------------------------------------
-- Sahip / bakıcı: seçilen gün + süre için uygun başlangıç zamanları (30 dk grid)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_caregiver_bookable_start_times_istanbul (
  p_caregiver_user_id uuid,
  p_date date,
  p_duration_hours int
)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  viewer uuid := auth.uid ();
  wa public.caregiver_weekly_availability%ROWTYPE;
  isodow int;
  ist_midnight timestamptz;
  m_start timestamptz;
  m_end timestamptz;
  a_start timestamptz;
  a_end timestamptz;
  cur timestamptz;
  step interval := interval '30 minutes';
  past boolean;
  now_utc timestamptz := now();
  out jsonb := '[]'::jsonb;
  slot jsonb;
  ok boolean;
BEGIN
  IF viewer IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;
  IF NOT (viewer = p_caregiver_user_id OR EXISTS (
      SELECT
        1
      FROM
        public.caregiver_owner_links l
      WHERE
        l.caregiver_user_id = p_caregiver_user_id
        AND l.owner_user_id = viewer
        AND l.status = 'active'::public.link_status
        AND l.ended_at IS NULL)) THEN
    RETURN '[]'::jsonb;
  END IF;
  IF p_duration_hours IS NULL OR p_duration_hours < 1 OR p_duration_hours > 72 THEN
    RETURN '[]'::jsonb;
  END IF;
  isodow := EXTRACT(ISODOW FROM p_date)::int;
  SELECT
    * INTO wa
  FROM
    public.caregiver_weekly_availability w
  WHERE
    w.caregiver_user_id = p_caregiver_user_id
    AND w.weekday_iso = isodow;
  IF NOT FOUND OR wa.is_day_off THEN
    RETURN '[]'::jsonb;
  END IF;
  IF EXISTS (
    SELECT
      1
    FROM
      public.caregiver_availability_closed_days c
    WHERE
      c.caregiver_user_id = p_caregiver_user_id
      AND c.closed_on = p_date) THEN
    RETURN '[]'::jsonb;
  END IF;
  ist_midnight :=(p_date::timestamp AT TIME ZONE 'Europe/Istanbul');
  IF wa.morning_enabled THEN
    m_start := ist_midnight + make_interval(mins => (
        EXTRACT(hour FROM wa.morning_start) * 60 + EXTRACT(minute FROM wa.morning_start))::int);
    m_end := ist_midnight + make_interval(mins => (
        EXTRACT(hour FROM wa.morning_end) * 60 + EXTRACT(minute FROM wa.morning_end))::int);
    cur := m_start;
    WHILE cur + make_interval(hours => p_duration_hours) <= m_end LOOP
      past := cur < now_utc;
      ok := NOT past
        AND public._caregiver_proposed_slot_allowed (p_caregiver_user_id, cur, p_duration_hours);
      slot := jsonb_build_object(
        'start_at',
        cur::text,
        'end_at',
        (cur + make_interval(hours => p_duration_hours))::text,
        'available',
        ok);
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
    WHILE cur + make_interval(hours => p_duration_hours) <= a_end LOOP
      past := cur < now_utc;
      ok := NOT past
        AND public._caregiver_proposed_slot_allowed (p_caregiver_user_id, cur, p_duration_hours);
      slot := jsonb_build_object(
        'start_at',
        cur::text,
        'end_at',
        (cur + make_interval(hours => p_duration_hours))::text,
        'available',
        ok);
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

REVOKE ALL ON FUNCTION public.list_caregiver_bookable_start_times_istanbul (uuid, date, int) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.list_caregiver_bookable_start_times_istanbul (uuid, date, int) TO authenticated;

-- -----------------------------------------------------------------------------
-- Bakıcı paneli: 7 günlük özet (bekleyen / kesin dolu / geçmiş)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_caregiver_calendar_overlays (
  p_from_date date,
  p_days int
)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  cg uuid := auth.uid ();
  d date;
  i int;
  day_start timestamptz;
  day_end timestamptz;
  arr jsonb := '[]'::jsonb;
  one jsonb;
  pend jsonb;
  book jsonb;
  hist jsonb;
  is_closed boolean;
BEGIN
  IF cg IS NULL OR p_days IS NULL OR p_days < 1 OR p_days > 31 THEN
    RETURN '[]'::jsonb;
  END IF;
  IF NOT EXISTS (
    SELECT
      1
    FROM
      public.user_roles ur
    WHERE
      ur.user_id = cg
      AND ur.role = 'bakici'::public.app_user_role) THEN
    RETURN '[]'::jsonb;
  END IF;
  FOR i IN 0..(p_days - 1) LOOP
    d := p_from_date + i;
      day_start :=(d::timestamp AT TIME ZONE 'Europe/Istanbul');
      day_end := day_start + interval '1 day';
      SELECT
        EXISTS (
          SELECT
            1
          FROM
            public.caregiver_availability_closed_days c
          WHERE
            c.caregiver_user_id = cg
            AND c.closed_on = d) INTO is_closed;
      SELECT
        coalesce((
          SELECT
            jsonb_agg(jsonb_build_object(
                'startAt',
                pr.proposed_start_at::text,
                'endAt',
                (pr.proposed_start_at + (pr.duration_hours || ' hours')::interval)::text,
                'proposalId',
                pr.id::text,
                'petName',
                pet.name
              ) ORDER BY
                pr.proposed_start_at)
          FROM
            public.care_service_proposals pr
            INNER JOIN public.pets pet ON pet.id = pr.pet_id
          WHERE
            pr.caregiver_user_id = cg
            AND pr.status = 'pending'::public.care_service_proposal_status
            AND tstzrange (pr.proposed_start_at, pr.proposed_start_at + (pr.duration_hours || ' hours')::interval, '[)') && tstzrange (day_start, day_end, '[)')), '[]'::jsonb) INTO pend;
      SELECT
        coalesce((
          SELECT
            jsonb_agg(jsonb_build_object(
                'startAt',
                pr.proposed_start_at::text,
                'endAt',
                (pr.proposed_start_at + (pr.duration_hours || ' hours')::interval)::text,
                'careRequestId',
                cr.id::text,
                'petName',
                pet.name
              ) ORDER BY
                pr.proposed_start_at)
          FROM
            public.care_service_proposals pr
            INNER JOIN public.care_requests cr ON cr.id = pr.care_request_id
            INNER JOIN public.pets pet ON pet.id = pr.pet_id
          WHERE
            pr.caregiver_user_id = cg
            AND pr.status = 'accepted'::public.care_service_proposal_status
            AND cr.status IN ('pending'::public.care_request_status, 'active'::public.care_request_status)
            AND tstzrange (pr.proposed_start_at, pr.proposed_start_at + (pr.duration_hours || ' hours')::interval, '[)') && tstzrange (day_start, day_end, '[)')), '[]'::jsonb) INTO book;
      SELECT
        coalesce((
          SELECT
            jsonb_agg(jsonb_build_object(
                'startAt',
                pr.proposed_start_at::text,
                'endAt',
                (pr.proposed_start_at + (pr.duration_hours || ' hours')::interval)::text,
                'careRequestId',
                cr.id::text,
                'careRequestStatus',
                cr.status::text,
                'petName',
                pet.name
              ) ORDER BY
                pr.proposed_start_at)
          FROM
            public.care_service_proposals pr
            INNER JOIN public.care_requests cr ON cr.id = pr.care_request_id
            INNER JOIN public.pets pet ON pet.id = pr.pet_id
          WHERE
            pr.caregiver_user_id = cg
            AND pr.status = 'accepted'::public.care_service_proposal_status
            AND cr.status IN (
              'completed'::public.care_request_status,
              'not_completed'::public.care_request_status,
              'cancelled'::public.care_request_status)
            AND tstzrange (pr.proposed_start_at, pr.proposed_start_at + (pr.duration_hours || ' hours')::interval, '[)') && tstzrange (day_start, day_end, '[)')), '[]'::jsonb) INTO hist;
      one := jsonb_build_object(
        'date',
        d::text,
        'closed',
        is_closed,
        'pending',
        pend,
        'booked',
        book,
        'history',
        hist);
      arr := arr || jsonb_build_array(one);
    END LOOP;
  RETURN arr;
END;
$$;

REVOKE ALL ON FUNCTION public.get_caregiver_calendar_overlays (date, int) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_caregiver_calendar_overlays (date, int) TO authenticated;

-- -----------------------------------------------------------------------------
-- Talep oluşturma: şablon + doluluk doğrulaması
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
  IF NOT public._caregiver_proposed_slot_allowed (cg, p_proposed_start_at, p_duration_hours) THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'slot_unavailable');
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
    '[Sistem] Bakım talebiniz gönderildi. Bakım Talepleri sekmesinden durumu izleyebilirsiniz.',
    NULL,
    NULL,
    NULL);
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

COMMENT ON FUNCTION public.create_care_service_proposal (uuid, uuid, text, int, text, timestamptz, jsonb, text) IS
  'Sahip: müsaitlik şablonu + kesin doluluk doğrulaması; öneri + sistem mesajı + bildirim.';

-- -----------------------------------------------------------------------------
-- Bakıcı onayı: son doluluk kontrolü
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
  IF NOT public._caregiver_proposed_slot_allowed (pr.caregiver_user_id, pr.proposed_start_at, pr.duration_hours) THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'slot_unavailable');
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

COMMENT ON FUNCTION public.respond_care_service_proposal (uuid, boolean) IS
  'Bakıcı: reddet veya kabul (kabul öncesi doluluk tekrar doğrulanır).';
