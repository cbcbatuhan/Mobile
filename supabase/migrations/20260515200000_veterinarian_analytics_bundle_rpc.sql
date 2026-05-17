-- Veteriner analiz ekranı: tek RPC ile özet metrikler (SECURITY DEFINER; auth.uid() = veteriner).

CREATE OR REPLACE FUNCTION public.get_veterinarian_analytics_bundle ()
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  vet_uid uuid := auth.uid ();
  today_ist date;
  t7 date;
  t30 date;
  t180 timestamptz;
BEGIN
  IF vet_uid IS NULL THEN
    RETURN '{}'::jsonb;
  END IF;

  today_ist := (now() AT TIME ZONE 'Europe/Istanbul')::date;
  t7 := today_ist - 7;
  t30 := today_ist - 30;
  t180 := now() - interval '180 days';

  RETURN jsonb_build_object(
    'diseases7', (
      SELECT
        coalesce(jsonb_agg(jsonb_build_object('label', sub.dis_label, 'count', sub.cnt) ORDER BY sub.cnt DESC), '[]'::jsonb)
      FROM (
        SELECT
          g.dis_label,
          g.cnt
        FROM (
          SELECT
            left(lower(btrim(split_part(replace(replace(v.diagnosis, E'\r', ''), E'\n', ' '), ';', 1))), 120) AS dis_label,
            COUNT(*)::int AS cnt
          FROM
            public.vet_visit_reports v
          WHERE
            v.vet_user_id = vet_uid
            AND v.visit_date >= t7
            AND length(btrim(v.diagnosis)) > 2
          GROUP BY
            1) g
        WHERE
          length(btrim(g.dis_label)) > 2
        ORDER BY
          g.cnt DESC
        LIMIT
          15) sub),
    'diseases30', (
      SELECT
        coalesce(jsonb_agg(jsonb_build_object('label', sub.dis_label, 'count', sub.cnt) ORDER BY sub.cnt DESC), '[]'::jsonb)
      FROM (
        SELECT
          g.dis_label,
          g.cnt
        FROM (
          SELECT
            left(lower(btrim(split_part(replace(replace(v.diagnosis, E'\r', ''), E'\n', ' '), ';', 1))), 120) AS dis_label,
            COUNT(*)::int AS cnt
          FROM
            public.vet_visit_reports v
          WHERE
            v.vet_user_id = vet_uid
            AND v.visit_date >= t30
            AND length(btrim(v.diagnosis)) > 2
          GROUP BY
            1) g
        WHERE
          length(btrim(g.dis_label)) > 2
        ORDER BY
          g.cnt DESC
        LIMIT
          15) sub),
    'appointmentStatus', (
      SELECT
        jsonb_build_object(
          'total', coalesce(sum(st.cnt), 0)::int,
          'pending', coalesce(sum(st.cnt) FILTER (WHERE st.status = 'pending'::public.appointment_status), 0)::int,
          'confirmed', coalesce(sum(st.cnt) FILTER (WHERE st.status = 'confirmed'::public.appointment_status), 0)::int,
          'cancelled', coalesce(sum(st.cnt) FILTER (WHERE st.status = 'cancelled'::public.appointment_status), 0)::int,
          'rejected', coalesce(sum(st.cnt) FILTER (WHERE st.status = 'rejected'::public.appointment_status), 0)::int,
          'missedStaleConfirmed', coalesce(sum(st.missed_cnt), 0)::int)
      FROM (
        SELECT
          a.status,
          COUNT(*)::int AS cnt,
          COUNT(*) FILTER (WHERE a.status = 'confirmed'::public.appointment_status
            AND coalesce(s.start_at, a.scheduled_start_at, a.created_at) < (now() AT TIME ZONE 'Europe/Istanbul') - interval '24 hours')::int AS missed_cnt
        FROM
          public.appointments a
          LEFT JOIN public.vet_time_slots s ON s.id = a.vet_time_slot_id
        WHERE
          a.vet_user_id = vet_uid
          AND a.created_at >= t180
        GROUP BY
          a.status) st),
    'busyDayHour', (
      SELECT
        coalesce(jsonb_agg(jsonb_build_object('dow', sub.dow, 'hourStart', sub.hour_start, 'count', sub.cnt) ORDER BY sub.cnt DESC), '[]'::jsonb)
      FROM (
        SELECT
          EXTRACT(isodow FROM (coalesce(s.start_at, a.scheduled_start_at, a.created_at) AT TIME ZONE 'Europe/Istanbul'))::int AS dow,
          (floor(EXTRACT(hour FROM (coalesce(s.start_at, a.scheduled_start_at, a.created_at) AT TIME ZONE 'Europe/Istanbul'))::numeric / 2) * 2)::int AS hour_start,
          COUNT(*)::int AS cnt
        FROM
          public.appointments a
          LEFT JOIN public.vet_time_slots s ON s.id = a.vet_time_slot_id
        WHERE
          a.vet_user_id = vet_uid
          AND a.created_at >= now() - interval '120 days'
          AND coalesce(s.start_at, a.scheduled_start_at, a.created_at) IS NOT NULL
        GROUP BY
          1,
          2
        ORDER BY
          cnt DESC
        LIMIT
          12) sub),
    'repeatPatient', (
      WITH touch AS (
        SELECT
          a.pet_id::text AS pid
        FROM
          public.appointments a
        WHERE
          a.vet_user_id = vet_uid
        UNION ALL
        SELECT
          coalesce(r.pet_id::text, r.vet_manual_patient_id::text) AS pid
        FROM
          public.vet_visit_reports r
        WHERE
          r.vet_user_id = vet_uid
      ),
      c AS (
        SELECT
          pid,
          COUNT(*)::int AS n
        FROM
          touch
        WHERE
          pid IS NOT NULL
          AND btrim(pid) <> ''
        GROUP BY
          pid
      )
      SELECT
        jsonb_build_object(
          'totalPets', (SELECT COUNT(*)::int FROM c),
          'repeatPets', (SELECT COUNT(*)::int FROM c WHERE n >= 2),
          'ratePercent', CASE WHEN (SELECT COUNT(*) FROM c) = 0 THEN
            0::numeric
          ELSE
            round(100.0 * (SELECT COUNT(*) FROM c WHERE n >= 2) / (SELECT COUNT(*) FROM c), 1)
          END)
      ),
    'vaccinationCompletion', (
      SELECT
        jsonb_build_object(
          'openScheduled', coalesce(sum(vc.open_sched), 0)::int,
          'completed', coalesce(sum(vc.done_cnt), 0)::int,
          'ratePercent', CASE WHEN coalesce(sum(vc.open_sched + vc.done_cnt), 0) = 0 THEN
            0::numeric
          ELSE
            round(100.0 * sum(vc.done_cnt) / nullif(sum(vc.open_sched + vc.done_cnt), 0), 1)
          END)
      FROM (
        SELECT
          CASE WHEN r.record_kind = 'scheduled'::public.vaccination_record_kind
            AND coalesce(r.application_completed_by_user, FALSE) = FALSE THEN
            1
          ELSE
            0
          END AS open_sched,
          CASE WHEN r.record_kind = 'completed'::public.vaccination_record_kind
            OR (r.record_kind = 'scheduled'::public.vaccination_record_kind
              AND coalesce(r.application_completed_by_user, FALSE) = TRUE) THEN
            1
          ELSE
            0
          END AS done_cnt
        FROM
          public.pet_vaccination_records r
        WHERE (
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
                AND m2.id = r.vet_manual_patient_id)))) vc),
    'criticalPatients', (
      SELECT
        jsonb_build_object(
          'count', (
            SELECT
              COUNT(*)::int
            FROM
              public.vet_manual_patients v
            WHERE
              v.vet_user_id = vet_uid
              AND coalesce(v.is_critical, FALSE) = TRUE),
          'items', (
            SELECT
              coalesce(jsonb_agg(z.row_json ORDER BY z.last_at DESC NULLS LAST), '[]'::jsonb)
            FROM (
              SELECT
                jsonb_build_object(
                  'clinicRecordId', v.id::text,
                  'petName', coalesce(nullif(btrim(v.manual_pet_name), ''), nullif(btrim(p.name), ''), 'Hasta'),
                  'ownerName', coalesce(
                    nullif(btrim(concat_ws(' ', ro_o.first_name, ro_o.last_name)), ''),
                    nullif(btrim(pr_owner.display_name), ''),
                    pr_owner.anima_buddy_id,
                    nullif(btrim(v.owner_display_name), ''),
                    '—'::text),
                  'species', coalesce(nullif(btrim(p.species), ''), nullif(btrim(v.species), ''), ''),
                  'lastActionAt', lv.last_at,
                  'lastActionKind', lv.kind) AS row_json,
                lv.last_at AS last_at
              FROM
                public.vet_manual_patients v
                LEFT JOIN public.pets p ON p.id = v.linked_pet_id
                LEFT JOIN public.profiles pr_owner ON pr_owner.id = v.linked_owner_user_id
                LEFT JOIN public.role_profiles_owner ro_o ON ro_o.user_id = pr_owner.id
                LEFT JOIN LATERAL (
                  SELECT
                    GREATEST(ap.t, vr.t) AS last_at,
                    CASE WHEN ap.t IS NOT NULL
                      AND (vr.t IS NULL
                        OR ap.t >= vr.t) THEN
                      'randevu'
                    ELSE
                      'muayene'
                    END AS kind
                  FROM (
                    SELECT
                      max(coalesce(s2.start_at, a2.scheduled_start_at, a2.created_at)) AS t
                    FROM
                      public.appointments a2
                      LEFT JOIN public.vet_time_slots s2 ON s2.id = a2.vet_time_slot_id
                    WHERE
                      a2.vet_user_id = vet_uid
                      AND a2.pet_id = v.linked_pet_id) ap,
                    (
                      SELECT
                        max(r2.visit_date::timestamptz) AS t
                      FROM
                        public.vet_visit_reports r2
                      WHERE
                        r2.vet_user_id = vet_uid
                        AND (r2.pet_id = v.linked_pet_id
                          OR r2.vet_manual_patient_id = v.id)) vr) lv ON TRUE
              WHERE
                v.vet_user_id = vet_uid
                AND coalesce(v.is_critical, FALSE) = TRUE
              ORDER BY
                lv.last_at DESC NULLS LAST
              LIMIT
                12) z))),
    'ratingTrend', (
      SELECT
        coalesce(jsonb_agg(jsonb_build_object('periodStart', sub.pstart::text, 'avgRating', sub.avg_r, 'count', sub.cnt) ORDER BY sub.pstart ASC), '[]'::jsonb)
      FROM (
        SELECT
          (date_trunc('month', r.submitted_at AT TIME ZONE 'Europe/Istanbul'))::date AS pstart,
          round(avg(r.rating::numeric), 2) AS avg_r,
          COUNT(*)::int AS cnt
        FROM
          public.reviews r
        WHERE
          r.target_user_id = vet_uid
          AND r.moderation_status = 'published'::public.review_moderation_status
          AND r.submitted_at >= now() - interval '6 months'
        GROUP BY
          1
        ORDER BY
          1 ASC) sub),
    'newConnections', (
      SELECT
        jsonb_build_object(
          'thisWeek', (
            SELECT
              COUNT(*)::int
            FROM
              public.vet_owner_links l
            WHERE
              l.vet_user_id = vet_uid
              AND l.status = 'active'::public.link_status
              AND l.ended_at IS NULL
              AND l.created_at >= date_trunc('week', now() AT TIME ZONE 'Europe/Istanbul') AT TIME ZONE 'Europe/Istanbul'),
          'thisMonth', (
            SELECT
              COUNT(*)::int
            FROM
              public.vet_owner_links l
            WHERE
              l.vet_user_id = vet_uid
              AND l.status = 'active'::public.link_status
              AND l.ended_at IS NULL
              AND l.created_at >= date_trunc('month', now() AT TIME ZONE 'Europe/Istanbul') AT TIME ZONE 'Europe/Istanbul'),
          'weeklySeries', (
            SELECT
              coalesce(jsonb_agg(jsonb_build_object('weekStart', wk::text, 'count', c) ORDER BY wk ASC), '[]'::jsonb)
            FROM (
              SELECT
                (date_trunc('week', l.created_at AT TIME ZONE 'Europe/Istanbul'))::date AS wk,
                COUNT(*)::int AS c
              FROM
                public.vet_owner_links l
              WHERE
                l.vet_user_id = vet_uid
                AND l.status = 'active'::public.link_status
                AND l.ended_at IS NULL
                AND l.created_at >= now() - interval '8 weeks'
              GROUP BY
                1) s))),
    'activePatients30d', (
      SELECT
        COUNT(DISTINCT pid)::int
      FROM (
        SELECT
          a.pet_id::text AS pid
        FROM
          public.appointments a
        WHERE
          a.vet_user_id = vet_uid
          AND coalesce(a.scheduled_start_at, a.created_at) >= now() - interval '30 days'
        UNION
        SELECT
          coalesce(r.pet_id::text, r.vet_manual_patient_id::text) AS pid
        FROM
          public.vet_visit_reports r
        WHERE
          r.vet_user_id = vet_uid
          AND r.visit_date >= t30) u
      WHERE
        pid IS NOT NULL
        AND btrim(pid) <> ''),
    'congestionWarnings', (
      SELECT
        coalesce(jsonb_agg(jsonb_build_object('message', w.msg, 'slotDate', w.d::text, 'hourLabel', w.hl, 'count', w.cnt) ORDER BY w.d, w.hl), '[]'::jsonb)
      FROM (
        SELECT
          sub.d,
          sub.hl,
          sub.cnt,
          format('Yoğunluk: %s tarihinde saat %s için %s randevu', to_char(sub.d, 'DD.MM.YYYY'), sub.hl, sub.cnt::text) AS msg
        FROM (
          SELECT
            (coalesce(s.start_at, a.scheduled_start_at, a.created_at) AT TIME ZONE 'Europe/Istanbul')::date AS d,
            to_char(date_trunc('hour', (coalesce(s.start_at, a.scheduled_start_at, a.created_at) AT TIME ZONE 'Europe/Istanbul')), 'HH24:MI') AS hl,
            COUNT(*)::int AS cnt
          FROM
            public.appointments a
            LEFT JOIN public.vet_time_slots s ON s.id = a.vet_time_slot_id
          WHERE
            a.vet_user_id = vet_uid
            AND a.status IN ('pending'::public.appointment_status, 'confirmed'::public.appointment_status)
            AND coalesce(s.start_at, a.scheduled_start_at, a.created_at) >= (today_ist::timestamptz AT TIME ZONE 'Europe/Istanbul')
            AND coalesce(s.start_at, a.scheduled_start_at, a.created_at) < ((today_ist + 7)::timestamptz AT TIME ZONE 'Europe/Istanbul')
          GROUP BY
            1,
            2
          HAVING
            COUNT(*) >= 3
          ORDER BY
            1,
            2
          LIMIT
            20) sub) w),
    'dataWarnings', (
      SELECT
        coalesce(jsonb_agg(jsonb_build_object('kind', w.kind, 'detail', w.detail, 'patientLabel', w.plab) ORDER BY w.plab), '[]'::jsonb)
      FROM (
          SELECT
            'contact'::text AS kind,
            'Sahip telefonu eksik veya boş.'::text AS detail,
            coalesce(nullif(btrim(v.manual_pet_name), ''), 'Hasta') AS plab
          FROM
            public.vet_manual_patients v
          WHERE
            v.vet_user_id = vet_uid
            AND (v.owner_phone IS NULL
              OR btrim(v.owner_phone) = '')
          UNION ALL
          SELECT
            'contact',
            'Sahip e-postası eksik veya boş.',
            coalesce(nullif(btrim(v.manual_pet_name), ''), 'Hasta')
          FROM
            public.vet_manual_patients v
          WHERE
            v.vet_user_id = vet_uid
            AND (v.owner_email IS NULL
              OR btrim(v.owner_email) = '')
          UNION ALL
          SELECT
            'patient',
            'Tür / tür bilgisi eksik.',
            coalesce(nullif(btrim(v.manual_pet_name), ''), 'Hasta')
          FROM
            public.vet_manual_patients v
          WHERE
            v.vet_user_id = vet_uid
            AND coalesce(btrim(v.species), '') = ''
          UNION ALL
          SELECT
            'health',
            'Sağlık notu (klinik) boş.',
            coalesce(nullif(btrim(v.manual_pet_name), ''), 'Hasta')
          FROM
            public.vet_manual_patients v
          WHERE
            v.vet_user_id = vet_uid
            AND coalesce(btrim(v.health_notes), '') = ''
          UNION ALL
          SELECT
            'vaccine',
            'Planlanmış aşı için uygulama tarihi yaklaşıyor veya eksik.',
            coalesce(nullif(btrim(v.manual_pet_name), ''), 'Hasta')
          FROM
            public.vet_manual_patients v
            INNER JOIN public.pet_vaccination_records r ON r.vet_manual_patient_id = v.id
          WHERE
            v.vet_user_id = vet_uid
            AND r.record_kind = 'scheduled'::public.vaccination_record_kind
            AND coalesce(r.application_completed_by_user, FALSE) = FALSE
            AND r.application_date <= today_ist + 14
          UNION ALL
          SELECT
            'linked_pet',
            'Bağlı hayvanda sağlık notu boş.',
            coalesce(p.name, 'Hasta')
          FROM
            public.vet_manual_patients v
            INNER JOIN public.pets p ON p.id = v.linked_pet_id
          WHERE
            v.vet_user_id = vet_uid
            AND v.linked_pet_id IS NOT NULL
            AND coalesce(btrim(p.health_notes), '') = ''
        LIMIT
          25) w),
    'reviews', (
      SELECT
        coalesce(jsonb_agg(row_json ORDER BY sub.submitted_at DESC), '[]'::jsonb)
      FROM (
        SELECT
          r.submitted_at,
          jsonb_build_object(
            'id', r.id::text,
            'rating', r.rating,
            'comment', r.comment,
            'date', (r.submitted_at AT TIME ZONE 'Europe/Istanbul')::date::text,
            'ownerName', coalesce(nullif(btrim(concat_ws(' ', ro.first_name, ro.last_name)), ''), nullif(btrim(pr.display_name), ''), pr.anima_buddy_id),
            'petName', coalesce(pet.name, ''),
            'vetReply', (
              SELECT
                rr.body
              FROM
                public.review_replies rr
              WHERE
                rr.review_id = r.id
              ORDER BY
                rr.created_at DESC
              LIMIT
                1)) AS row_json
        FROM
          public.reviews r
          INNER JOIN public.profiles pr ON pr.id = r.reviewer_user_id
          LEFT JOIN public.role_profiles_owner ro ON ro.user_id = pr.id
          LEFT JOIN public.service_review_eligibility e ON e.id = r.eligibility_id
          LEFT JOIN public.pets pet ON pet.id = e.pet_id
        WHERE
          r.target_user_id = vet_uid
          AND r.moderation_status = 'published'::public.review_moderation_status
        ORDER BY
          r.submitted_at DESC
        LIMIT
          40) sub));
END;

$$;

COMMENT ON FUNCTION public.get_veterinarian_analytics_bundle () IS
  'Veteriner analiz: hastalık özeti, randevu durumları, yoğunluk, tekrar hasta, aşı tamamlama, kritik hastalar, puan trendi, bağlantılar, uyarılar, yorumlar.';

REVOKE ALL ON FUNCTION public.get_veterinarian_analytics_bundle ()
  FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_veterinarian_analytics_bundle ()
  TO authenticated;
