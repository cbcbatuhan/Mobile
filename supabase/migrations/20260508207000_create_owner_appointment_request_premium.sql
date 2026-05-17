-- Randevu talebi: Free kullanıcılar RPC ile talep oluşturamaz (UI dışı koruma).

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
        public.subscriptions s
      WHERE
        s.user_id = owner_uid
        AND s.plan_type = 'premium'::public.plan_type) THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'premium_required');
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

COMMENT ON FUNCTION public.create_owner_appointment_request (uuid, uuid, timestamptz, text, text) IS 'Bağlı sahip: Premium plan + müsait slot için time_slot + pending appointment oluşturur.';
