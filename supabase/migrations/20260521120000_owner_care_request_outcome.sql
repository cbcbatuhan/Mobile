-- Hayvan sahibi: onaylı bakım talebine (care_requests) Tamamlandı / Tamamlanmadı işler.
-- Yalnız care_requests.owner_user_id = auth.uid(); yalnız pending veya active.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT
      1
    FROM
      pg_catalog.pg_enum e
      INNER JOIN pg_catalog.pg_type t ON t.oid = e.enumtypid
      INNER JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
    WHERE
      n.nspname = 'public'
      AND t.typname = 'care_request_status'
      AND e.enumlabel = 'not_completed') THEN
  ALTER TYPE public.care_request_status
    ADD VALUE 'not_completed';
END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.owner_set_care_request_outcome (
  p_care_request_id uuid,
  p_completed boolean
)
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  me uuid := auth.uid ();
  cr public.care_requests;
  new_st public.care_request_status;
BEGIN
  IF me IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_authenticated');
  END IF;
  SELECT
    *
  INTO cr
  FROM
    public.care_requests
  WHERE
    id = p_care_request_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'not_found');
  END IF;
  IF cr.owner_user_id <> me THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'owner_only');
  END IF;
  IF cr.status NOT IN ('pending'::public.care_request_status, 'active'::public.care_request_status) THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'invalid_status');
  END IF;
  new_st := CASE WHEN p_completed THEN
    'completed'::public.care_request_status
  ELSE
    'not_completed'::public.care_request_status
  END;
  UPDATE
    public.care_requests
  SET
    status = new_st,
    updated_at = now()
  WHERE
    id = p_care_request_id;
  RETURN jsonb_build_object('ok', TRUE, 'status', new_st::text);
END;
$$;

REVOKE ALL ON FUNCTION public.owner_set_care_request_outcome (uuid, boolean) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.owner_set_care_request_outcome (uuid, boolean) TO authenticated;

COMMENT ON FUNCTION public.owner_set_care_request_outcome (uuid, boolean) IS
  'Sahip: care_requests satırını completed veya not_completed yapar (önce pending/active).';
