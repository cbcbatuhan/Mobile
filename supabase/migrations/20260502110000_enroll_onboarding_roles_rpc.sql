-- enroll_onboarding_roles: kayıt / panelden rol ekleme; RLS INSERT kapalı olduğu için RPC.
-- SECURITY DEFINER + auth.uid() doğrulaması; role_profiles satırları idempotent.

CREATE OR REPLACE FUNCTION public.enroll_onboarding_roles (p_roles public.app_user_role[])
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid;
  r public.app_user_role;
BEGIN
  uid := auth.uid();
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  IF p_roles IS NULL OR cardinality(p_roles) = 0 THEN
    RAISE EXCEPTION 'roles_required';
  END IF;
  IF cardinality(p_roles) > 3 THEN
    RAISE EXCEPTION 'too_many_roles';
  END IF;

  FOR r IN
  SELECT DISTINCT
    x
  FROM
    unnest(p_roles) AS t (x)
  LOOP
    INSERT INTO public.user_roles (user_id, role, setup_complete_at)
      VALUES (uid, r, CASE WHEN r IN ('hayvan_sahibi'::public.app_user_role, 'bakici'::public.app_user_role) THEN
        now()
      ELSE
        NULL
      END)
    ON CONFLICT (user_id, role)
      DO UPDATE SET
        setup_complete_at = COALESCE(public.user_roles.setup_complete_at, EXCLUDED.setup_complete_at);

    IF r = 'hayvan_sahibi'::public.app_user_role THEN
      INSERT INTO public.role_profiles_owner (user_id)
        VALUES (uid)
      ON CONFLICT (user_id)
        DO NOTHING;
    ELSIF r = 'veteriner'::public.app_user_role THEN
      INSERT INTO public.role_profiles_veterinarian (user_id)
        VALUES (uid)
      ON CONFLICT (user_id)
        DO NOTHING;
    ELSIF r = 'bakici'::public.app_user_role THEN
      INSERT INTO public.role_profiles_caregiver (user_id)
        VALUES (uid)
      ON CONFLICT (user_id)
        DO NOTHING;
    END IF;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.enroll_onboarding_roles (public.app_user_role[]) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.enroll_onboarding_roles (public.app_user_role[]) TO authenticated;

COMMENT ON FUNCTION public.enroll_onboarding_roles (public.app_user_role[]) IS
  'Onboarding veya panelden rol kaydı; hayvan_sahibi/bakici için setup_complete_at hemen set (UI ile uyumlu).';
