-- mark_role_setup_complete: onboarding bittiğinde user_roles.setup_complete_at (RLS UPDATE yok → RPC).

CREATE OR REPLACE FUNCTION public.mark_role_setup_complete (p_role public.app_user_role)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid;
BEGIN
  uid := auth.uid();
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  IF NOT EXISTS (
    SELECT
      1
    FROM
      public.user_roles ur
    WHERE
      ur.user_id = uid
      AND ur.role = p_role) THEN
    RAISE EXCEPTION 'role_not_enrolled';
  END IF;
  UPDATE
    public.user_roles
  SET
    setup_complete_at = now()
  WHERE
    user_id = uid
    AND role = p_role;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_role_setup_complete (public.app_user_role) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.mark_role_setup_complete (public.app_user_role) TO authenticated;

COMMENT ON FUNCTION public.mark_role_setup_complete (public.app_user_role) IS
  'Onboarding tamamlandığında ilgili user_roles satırında setup_complete_at set eder.';
