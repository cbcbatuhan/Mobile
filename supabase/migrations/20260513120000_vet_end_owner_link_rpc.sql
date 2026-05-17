-- Veteriner: aktif sahip bağlantısını sonlandırır; isteğe bağlı olarak o sahibe ait bağlı hasta (vet_manual_patients) satırlarını siler.

CREATE OR REPLACE FUNCTION public.vet_end_owner_link (
  p_owner_user_id uuid,
  p_remove_linked_patient_records boolean DEFAULT FALSE
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  v_vet uuid := auth.uid ();
BEGIN
  IF v_vet IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;

  IF NOT EXISTS (
    SELECT
      1
    FROM
      public.user_roles ur
    WHERE
      ur.user_id = v_vet
      AND ur.role = 'veteriner'::public.app_user_role) THEN
    RAISE EXCEPTION 'not_vet' USING ERRCODE = '42501';
  END IF;

  IF NOT public.has_active_vet_owner_link (v_vet, p_owner_user_id) THEN
    RAISE EXCEPTION 'no_active_link' USING ERRCODE = 'P0002';
  END IF;

  UPDATE
    public.vet_owner_links l
  SET
    status = 'ended'::public.link_status,
    ended_at = now()
  WHERE
    l.vet_user_id = v_vet
    AND l.owner_user_id = p_owner_user_id
    AND l.status = 'active'::public.link_status
    AND l.ended_at IS NULL;

  IF p_remove_linked_patient_records THEN
    DELETE FROM public.vet_manual_patients m
    WHERE m.vet_user_id = v_vet
      AND m.linked_owner_user_id = p_owner_user_id;
  END IF;
END;

$$;

REVOKE ALL ON FUNCTION public.vet_end_owner_link (uuid, boolean)
  FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.vet_end_owner_link (uuid, boolean)
  TO authenticated;

COMMENT ON FUNCTION public.vet_end_owner_link (uuid, boolean) IS
  'Veteriner aktif vet_owner_links kaydını ended yapar; p_remove_linked_patient_records true ise bu sahip için linked_owner_user_id eşleşen vet_manual_patients satırlarını siler.';
