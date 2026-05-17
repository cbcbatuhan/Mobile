-- Veteriner özet paneli: tek RPC ile hasta sayıları, klinik özetleri, yaklaşan randevular, son gelen mesajlar (SECURITY DEFINER; yalnız auth.uid() klinik verisi).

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
BEGIN
  IF vet_uid IS NULL THEN
    RETURN '{}'::jsonb;
  END IF;

  today_istanbul := (timezone('Europe/Istanbul', now()))::date;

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
    'medicationsDocumentedCount', (
      SELECT
        COUNT(*)::int
      FROM
        public.vet_manual_patients v
        LEFT JOIN public.pets p ON p.id = v.linked_pet_id
      WHERE
        v.vet_user_id = vet_uid
        AND length(trim(coalesce(
              CASE WHEN v.linked_pet_id IS NOT NULL THEN
                p.medications
              ELSE
                v.medications
              END, ''::text))) > 0),
    'treatmentSharedDocumentedCount', (
      SELECT
        COUNT(*)::int
      FROM
        public.vet_manual_patients v
        LEFT JOIN public.pets p ON p.id = v.linked_pet_id
      WHERE
        v.vet_user_id = vet_uid
        AND length(trim(coalesce(
              CASE WHEN v.linked_pet_id IS NOT NULL THEN
                p.vet_treatment_shared
              ELSE
                v.vet_treatment_shared
              END, ''::text))) > 0),
    'proceduresSharedDocumentedCount', (
      SELECT
        COUNT(*)::int
      FROM
        public.vet_manual_patients v
        LEFT JOIN public.pets p ON p.id = v.linked_pet_id
      WHERE
        v.vet_user_id = vet_uid
        AND length(trim(coalesce(
              CASE WHEN v.linked_pet_id IS NOT NULL THEN
                p.vet_procedures_shared
              ELSE
                v.procedures_text
              END, ''::text))) > 0),
    'weekVaccinationDueCount', (
      SELECT
        COUNT(*)::int
      FROM
        public.pet_vaccination_records r
      WHERE
        r.next_due_date IS NOT NULL
        AND r.next_due_date >= today_istanbul
        AND r.next_due_date < today_istanbul + 7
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
    'clinicalHighlights', (
      SELECT
        coalesce(jsonb_agg(sub.row_json ORDER BY sub.ord DESC), '[]'::jsonb)
      FROM (
        SELECT
          coalesce(v.updated_at, v.created_at) AS ord,
          jsonb_build_object(
            'routePatientId', (coalesce(v.linked_pet_id, v.id))::text,
            'displayName', coalesce(nullif(trim(v.manual_pet_name), ''), nullif(trim(p.name), ''), 'Hasta'),
            'ownerDisplayName', coalesce(nullif(trim(v.owner_display_name), ''), '—'),
            'medicationsPreview', left(trim(coalesce(
                  CASE WHEN v.linked_pet_id IS NOT NULL THEN
                    p.medications
                  ELSE
                    v.medications
                  END, '')), 200),
            'treatmentPreview', left(trim(coalesce(
                  CASE WHEN v.linked_pet_id IS NOT NULL THEN
                    p.vet_treatment_shared
                  ELSE
                    v.vet_treatment_shared
                  END, '')), 200),
            'proceduresPreview', left(trim(coalesce(
                  CASE WHEN v.linked_pet_id IS NOT NULL THEN
                    p.vet_procedures_shared
                  ELSE
                    v.procedures_text
                  END, '')), 200)) AS row_json
        FROM
          public.vet_manual_patients v
          LEFT JOIN public.pets p ON p.id = v.linked_pet_id
        WHERE
          v.vet_user_id = vet_uid
          AND (
            length(trim(coalesce(
                CASE WHEN v.linked_pet_id IS NOT NULL THEN
                  p.medications
                ELSE
                  v.medications
                END, ''))) > 0
            OR length(trim(coalesce(
                CASE WHEN v.linked_pet_id IS NOT NULL THEN
                  p.vet_treatment_shared
                ELSE
                  v.vet_treatment_shared
                END, ''))) > 0
            OR length(trim(coalesce(
                CASE WHEN v.linked_pet_id IS NOT NULL THEN
                  p.vet_procedures_shared
                ELSE
                  v.procedures_text
                END, ''))) > 0)
        ORDER BY
          ord DESC
        LIMIT
          10) sub),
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
  'Veteriner panel özet: hasta/klinik sayıları, son hastalar, klinik metin özetleri, randevular, sahipten gelen son mesajlar.';

REVOKE ALL ON FUNCTION public.get_veterinarian_dashboard_summary ()
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_veterinarian_dashboard_summary ()
TO authenticated;
