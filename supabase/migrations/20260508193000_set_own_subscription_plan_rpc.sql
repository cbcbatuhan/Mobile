-- İstemci RLS ile subscriptions yazamadığı için; tetikleyici (enforce_pet_free_limit) yalnız DB plan_type okur.
-- Ödeme (Stripe) üretimde aynı tabloyu service_role veya güvenilir job ile günceller; bu RPC geliştirme ve manuel test içindir.
-- Üretimde ihtiyaç yoksa: REVOKE EXECUTE ON FUNCTION public.set_own_subscription_plan(public.plan_type) FROM authenticated;

CREATE OR REPLACE FUNCTION public.set_own_subscription_plan (p_plan public.plan_type)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
BEGIN
  IF auth.uid () IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;

  INSERT INTO public.subscriptions (user_id, plan_type, source, updated_at)
    VALUES (auth.uid (), p_plan, 'signup'::public.subscription_source, now())
  ON CONFLICT (user_id)
    DO UPDATE SET
      plan_type = EXCLUDED.plan_type,
      updated_at = now();
END;
$$;

COMMENT ON FUNCTION public.set_own_subscription_plan (public.plan_type) IS
  'Oturumdaki kullanıcı kendi subscriptions.plan_type değerini yazar (RLS bypass). Hayvan limiti tetikleyicisi ile uyumlu.';

REVOKE ALL ON FUNCTION public.set_own_subscription_plan (public.plan_type)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.set_own_subscription_plan (public.plan_type)
TO authenticated;
