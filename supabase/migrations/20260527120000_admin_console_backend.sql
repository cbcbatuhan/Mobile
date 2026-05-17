-- =============================================================================
-- Admin Console — backend gerçek veri entegrasyonu (mock'tan Supabase'e geçiş)
-- Kaynak plan: docs/plans/admin_console_supabase_integration
-- İçerik:
--   1) profiles: suspend / soft-delete kolonları
--   2) verification belgeleri + role_profiles_*: reject_reason
--   3) reviews: hidden_by / hidden_at / hidden_reason audit alanları
--   4) Admin RLS politikaları (UPDATE/DELETE eksikleri)
--   5) console_* RPC seti (hepsi SECURITY DEFINER + is_platform_admin koruması)
-- Tüm RPC'ler authenticated rolüne EXECUTE verilir; içte rol kontrolü zorunludur.
-- admin_audit_logs zaten var (20260502100000_animabuddy_schema.sql), yeni RPC'ler
-- her başarılı mutasyonda bu tabloya satır yazar.
-- =============================================================================
SET LOCAL search_path = public;

-- -----------------------------------------------------------------------------
-- 1) profiles — suspend / soft-delete kolonları
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_suspended boolean NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS suspended_at timestamptz,
  ADD COLUMN IF NOT EXISTS suspended_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS suspended_reason text,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL;

COMMENT ON COLUMN public.profiles.is_suspended IS
  'Konsol yöneticisi tarafından askıya alınmış hesap; uygulama erişimi RPC/orta katmanda kısıtlanabilir.';
COMMENT ON COLUMN public.profiles.deleted_at IS
  'Konsol soft-delete; auth.users satırı korunsa bile uygulama içinde gizli sayılır.';

CREATE INDEX IF NOT EXISTS profiles_is_suspended_idx ON public.profiles (is_suspended)
  WHERE is_suspended = TRUE;

CREATE INDEX IF NOT EXISTS profiles_deleted_idx ON public.profiles (deleted_at)
  WHERE deleted_at IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 2) verification belgeleri + role profile'lar — reject_reason
-- -----------------------------------------------------------------------------
ALTER TABLE public.vet_verification_documents
  ADD COLUMN IF NOT EXISTS reject_reason text;

ALTER TABLE public.caregiver_verification_documents
  ADD COLUMN IF NOT EXISTS reject_reason text;

ALTER TABLE public.role_profiles_veterinarian
  ADD COLUMN IF NOT EXISTS reject_reason text;

ALTER TABLE public.role_profiles_caregiver
  ADD COLUMN IF NOT EXISTS reject_reason text;

-- -----------------------------------------------------------------------------
-- 3) reviews — admin gizleme audit alanları
-- -----------------------------------------------------------------------------
ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS hidden_by_admin_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS hidden_at timestamptz,
  ADD COLUMN IF NOT EXISTS hidden_reason text;

-- -----------------------------------------------------------------------------
-- 4) Admin RLS politikaları — UPDATE/DELETE eksikleri (SELECT'ler zaten var)
--    Tüm yazma yolları için: public.is_platform_admin(auth.uid()).
-- -----------------------------------------------------------------------------
-- profiles: admin tam UPDATE (kullanıcının kendi UPDATE'i zaten var)
DROP POLICY IF EXISTS profiles_admin_update ON public.profiles;

CREATE POLICY profiles_admin_update ON public.profiles FOR UPDATE TO authenticated
  USING (public.is_platform_admin (auth.uid ()))
  WITH CHECK (public.is_platform_admin (auth.uid ()));

-- reviews
DROP POLICY IF EXISTS rev_update_admin ON public.reviews;

CREATE POLICY rev_update_admin ON public.reviews FOR UPDATE TO authenticated
  USING (public.is_platform_admin (auth.uid ()))
  WITH CHECK (public.is_platform_admin (auth.uid ()));

DROP POLICY IF EXISTS rev_delete_admin ON public.reviews;

CREATE POLICY rev_delete_admin ON public.reviews FOR DELETE TO authenticated
  USING (public.is_platform_admin (auth.uid ()));

-- support_tickets
DROP POLICY IF EXISTS st_update_admin ON public.support_tickets;

CREATE POLICY st_update_admin ON public.support_tickets FOR UPDATE TO authenticated
  USING (public.is_platform_admin (auth.uid ()))
  WITH CHECK (public.is_platform_admin (auth.uid ()));

DROP POLICY IF EXISTS st_delete_admin ON public.support_tickets;

CREATE POLICY st_delete_admin ON public.support_tickets FOR DELETE TO authenticated
  USING (public.is_platform_admin (auth.uid ()));

-- user_complaints
DROP POLICY IF EXISTS uc_update_admin ON public.user_complaints;

CREATE POLICY uc_update_admin ON public.user_complaints FOR UPDATE TO authenticated
  USING (public.is_platform_admin (auth.uid ()))
  WITH CHECK (public.is_platform_admin (auth.uid ()));

DROP POLICY IF EXISTS uc_delete_admin ON public.user_complaints;

CREATE POLICY uc_delete_admin ON public.user_complaints FOR DELETE TO authenticated
  USING (public.is_platform_admin (auth.uid ()));

-- vet_verification_documents
DROP POLICY IF EXISTS vvd_update_admin ON public.vet_verification_documents;

CREATE POLICY vvd_update_admin ON public.vet_verification_documents FOR UPDATE TO authenticated
  USING (public.is_platform_admin (auth.uid ()))
  WITH CHECK (public.is_platform_admin (auth.uid ()));

-- caregiver_verification_documents
DROP POLICY IF EXISTS cvd_update_admin ON public.caregiver_verification_documents;

CREATE POLICY cvd_update_admin ON public.caregiver_verification_documents FOR UPDATE TO authenticated
  USING (public.is_platform_admin (auth.uid ()))
  WITH CHECK (public.is_platform_admin (auth.uid ()));

-- role_profiles_veterinarian / role_profiles_caregiver
DROP POLICY IF EXISTS rpv_update_admin ON public.role_profiles_veterinarian;

CREATE POLICY rpv_update_admin ON public.role_profiles_veterinarian FOR UPDATE TO authenticated
  USING (public.is_platform_admin (auth.uid ()))
  WITH CHECK (public.is_platform_admin (auth.uid ()));

DROP POLICY IF EXISTS rpc_update_admin ON public.role_profiles_caregiver;

CREATE POLICY rpc_update_admin ON public.role_profiles_caregiver FOR UPDATE TO authenticated
  USING (public.is_platform_admin (auth.uid ()))
  WITH CHECK (public.is_platform_admin (auth.uid ()));

-- subscriptions: admin UPDATE / INSERT (premium atama)
DROP POLICY IF EXISTS subs_select_admin ON public.subscriptions;

CREATE POLICY subs_select_admin ON public.subscriptions FOR SELECT TO authenticated
  USING (user_id = auth.uid () OR public.is_platform_admin (auth.uid ()));

DROP POLICY IF EXISTS subs_insert_admin ON public.subscriptions;

CREATE POLICY subs_insert_admin ON public.subscriptions FOR INSERT TO authenticated
  WITH CHECK (public.is_platform_admin (auth.uid ()));

DROP POLICY IF EXISTS subs_update_admin ON public.subscriptions;

CREATE POLICY subs_update_admin ON public.subscriptions FOR UPDATE TO authenticated
  USING (public.is_platform_admin (auth.uid ()))
  WITH CHECK (public.is_platform_admin (auth.uid ()));

-- pets / pet_vaccination_records: admin SELECT (mevcut owner/vet politikalarını bozmadan ekleme)
DROP POLICY IF EXISTS pets_select_admin ON public.pets;

CREATE POLICY pets_select_admin ON public.pets FOR SELECT TO authenticated
  USING (public.is_platform_admin (auth.uid ()));

DROP POLICY IF EXISTS pvr_select_admin ON public.pet_vaccination_records;

CREATE POLICY pvr_select_admin ON public.pet_vaccination_records FOR SELECT TO authenticated
  USING (public.is_platform_admin (auth.uid ()));

DROP POLICY IF EXISTS pvr_update_admin ON public.pet_vaccination_records;

CREATE POLICY pvr_update_admin ON public.pet_vaccination_records FOR UPDATE TO authenticated
  USING (public.is_platform_admin (auth.uid ()))
  WITH CHECK (public.is_platform_admin (auth.uid ()));

-- platform_admin_roles: admin INSERT (super_admin yeni admin ekleyebilsin)
DROP POLICY IF EXISTS par_insert_admin ON public.platform_admin_roles;

CREATE POLICY par_insert_admin ON public.platform_admin_roles FOR INSERT TO authenticated
  WITH CHECK (public.is_platform_admin (auth.uid ()));

-- =============================================================================
-- 5) console_* RPC seti — hepsi SECURITY DEFINER + içte is_platform_admin
-- =============================================================================

-- Yardımcı: action audit yazıcı (RPC içinden çağrılır)
CREATE OR REPLACE FUNCTION public.console_log_action (
  p_action text,
  p_target text DEFAULT NULL,
  p_meta jsonb DEFAULT NULL
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  INSERT INTO public.admin_audit_logs (admin_user_id, action, target, meta)
    VALUES (uid, p_action, p_target, p_meta);
END;
$$;

REVOKE ALL ON FUNCTION public.console_log_action (text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_log_action (text, text, jsonb) TO authenticated;

-- -----------------------------------------------------------------------------
-- Dashboard summary
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.console_dashboard_summary ()
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  out jsonb;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  SELECT
    jsonb_build_object(
      'usersTotal', (SELECT count(*) FROM public.profiles WHERE deleted_at IS NULL),
      'ownersTotal', (SELECT count(*) FROM public.user_roles WHERE role = 'hayvan_sahibi'),
      'vetsTotal', (SELECT count(*) FROM public.user_roles WHERE role = 'veteriner'),
      'caregiversTotal', (SELECT count(*) FROM public.user_roles WHERE role = 'bakici'),
      'suspendedTotal', (SELECT count(*) FROM public.profiles WHERE is_suspended = TRUE),
      'deletedTotal', (SELECT count(*) FROM public.profiles WHERE deleted_at IS NOT NULL),
      'premiumTotal', (SELECT count(*) FROM public.subscriptions WHERE plan_type = 'premium'),
      'petsTotal', (SELECT count(*) FROM public.pets),
      'vaccinationsToday', (
        SELECT count(*) FROM public.pet_vaccination_records
        WHERE application_date = (now() AT TIME ZONE 'Europe/Istanbul')::date
      ),
      'vaccinationsOverdue', (
        SELECT count(*) FROM public.pet_vaccination_records
        WHERE record_kind = 'scheduled' AND application_date < (now() AT TIME ZONE 'Europe/Istanbul')::date
      ),
      'openTicketsTotal', (SELECT count(*) FROM public.support_tickets WHERE status IN ('open', 'in_progress')),
      'pendingVetApps', (SELECT count(*) FROM public.role_profiles_veterinarian WHERE access_status = 'pending'),
      'pendingCaregiverApps', (SELECT count(*) FROM public.role_profiles_caregiver WHERE verification_admin_status = 'pending_review'),
      'flaggedReviewsTotal', (
        SELECT count(DISTINCT r.id) FROM public.reviews r
        WHERE r.moderation_status = 'pending_review'
           OR EXISTS (
             SELECT 1 FROM public.user_complaints uc
             WHERE uc.accused_user_id = r.target_user_id
               AND uc.status IN ('pending', 'reviewing')
           )
      ),
      'openComplaintsTotal', (SELECT count(*) FROM public.user_complaints WHERE status IN ('pending', 'reviewing'))
    ) INTO out;
  RETURN out;
END;
$$;

REVOKE ALL ON FUNCTION public.console_dashboard_summary () FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_dashboard_summary () TO authenticated;
COMMENT ON FUNCTION public.console_dashboard_summary () IS
  'Konsol özet kart sayıları; yalnız platform yöneticisi.';

-- -----------------------------------------------------------------------------
-- Users — list / detail / mutations
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.console_list_users (
  p_role text DEFAULT NULL,           -- 'hayvan_sahibi' | 'veteriner' | 'bakici' | 'admin' | 'multi' | NULL
  p_plan text DEFAULT NULL,           -- 'free' | 'premium' | NULL
  p_state text DEFAULT NULL,          -- 'active' | 'suspended' | 'deleted' | NULL
  p_search text DEFAULT NULL,
  p_limit int DEFAULT 50,
  p_offset int DEFAULT 0
)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  needle text := lower(coalesce(trim(p_search), ''));
  l_limit int := greatest(1, least(coalesce(p_limit, 50), 200));
  l_offset int := greatest(0, coalesce(p_offset, 0));
  rows jsonb;
  total bigint;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  WITH base AS (
    SELECT
      p.id,
      p.anima_buddy_id,
      p.display_name,
      p.email,
      p.created_at,
      p.is_suspended,
      p.deleted_at,
      p.account_frozen,
      p.account_deletion_requested_at,
      coalesce(s.plan_type::text, 'free') AS plan_type,
      coalesce(
        (SELECT array_agg(ur.role::text ORDER BY ur.role) FROM public.user_roles ur WHERE ur.user_id = p.id),
        ARRAY[]::text[]
      ) AS roles,
      EXISTS (SELECT 1 FROM public.platform_admin_roles pa WHERE pa.user_id = p.id) AS is_platform_admin,
      (SELECT v.access_status::text FROM public.role_profiles_veterinarian v WHERE v.user_id = p.id) AS vet_status,
      (SELECT c.verification_admin_status::text FROM public.role_profiles_caregiver c WHERE c.user_id = p.id) AS caregiver_status
    FROM public.profiles p
    LEFT JOIN public.subscriptions s ON s.user_id = p.id
  ),
  filtered AS (
    SELECT *
    FROM base b
    WHERE
      (p_role IS NULL OR p_role = 'all'
       OR (p_role = 'admin' AND b.is_platform_admin)
       OR (p_role = 'multi' AND array_length(b.roles, 1) > 1)
       OR (p_role IN ('hayvan_sahibi', 'veteriner', 'bakici') AND p_role = ANY(b.roles)))
      AND (p_plan IS NULL OR p_plan = 'all' OR b.plan_type = p_plan)
      AND (
        p_state IS NULL OR p_state = 'all'
        OR (p_state = 'active' AND b.is_suspended = FALSE AND b.deleted_at IS NULL)
        OR (p_state = 'suspended' AND b.is_suspended = TRUE)
        OR (p_state = 'deleted' AND (b.deleted_at IS NOT NULL OR b.account_deletion_requested_at IS NOT NULL))
      )
      AND (
        needle = '' OR
        lower(coalesce(b.anima_buddy_id, '')) LIKE '%' || needle || '%' OR
        lower(coalesce(b.display_name, '')) LIKE '%' || needle || '%' OR
        lower(coalesce(b.email, '')) LIKE '%' || needle || '%'
      )
  )
  SELECT count(*), coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.created_at DESC), '[]'::jsonb)
    INTO total, rows
  FROM (
    SELECT * FROM filtered ORDER BY created_at DESC LIMIT l_limit OFFSET l_offset
  ) t;
  RETURN jsonb_build_object('total', total, 'rows', rows);
END;
$$;

REVOKE ALL ON FUNCTION public.console_list_users (text, text, text, text, int, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_list_users (text, text, text, text, int, int) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_get_user_detail (p_user_id uuid)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  out jsonb;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  SELECT
    jsonb_build_object(
      'profile', to_jsonb(p),
      'roles', coalesce(
        (SELECT array_agg(ur.role::text ORDER BY ur.role) FROM public.user_roles ur WHERE ur.user_id = p.id),
        ARRAY[]::text[]
      ),
      'isPlatformAdmin', EXISTS (SELECT 1 FROM public.platform_admin_roles pa WHERE pa.user_id = p.id),
      'subscription', (SELECT to_jsonb(s) FROM public.subscriptions s WHERE s.user_id = p.id),
      'vetProfile', (SELECT to_jsonb(v) FROM public.role_profiles_veterinarian v WHERE v.user_id = p.id),
      'caregiverProfile', (SELECT to_jsonb(c) FROM public.role_profiles_caregiver c WHERE c.user_id = p.id),
      'ownerProfile', (SELECT to_jsonb(o) FROM public.role_profiles_owner o WHERE o.user_id = p.id),
      'petsCount', (SELECT count(*) FROM public.pets WHERE owner_user_id = p.id),
      'pets', coalesce(
        (SELECT jsonb_agg(jsonb_build_object(
          'id', pt.id,
          'name', pt.name,
          'species', pt.species,
          'breed', pt.breed,
          'photoUrl', pt.photo_url,
          'createdAt', pt.created_at
        ) ORDER BY pt.created_at DESC) FROM public.pets pt WHERE pt.owner_user_id = p.id),
        '[]'::jsonb
      ),
      'vetDocsCount', (SELECT count(*) FROM public.vet_verification_documents WHERE user_id = p.id),
      'caregiverDocsCount', (SELECT count(*) FROM public.caregiver_verification_documents WHERE user_id = p.id),
      'recentAudit', coalesce(
        (SELECT jsonb_agg(jsonb_build_object(
          'id', al.id, 'action', al.action, 'target', al.target, 'meta', al.meta, 'at', al.created_at
        ) ORDER BY al.created_at DESC) FROM (
          SELECT * FROM public.admin_audit_logs WHERE target = p.email OR target = p.id::text
          ORDER BY created_at DESC LIMIT 25
        ) al),
        '[]'::jsonb
      )
    ) INTO out
  FROM public.profiles p
  WHERE p.id = p_user_id;
  IF out IS NULL THEN
    RAISE EXCEPTION 'USER_NOT_FOUND';
  END IF;
  RETURN out;
END;
$$;

REVOKE ALL ON FUNCTION public.console_get_user_detail (uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_get_user_detail (uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_set_user_suspension (
  p_user_id uuid,
  p_suspended boolean,
  p_reason text DEFAULT NULL
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  email text;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'USER_ID_REQUIRED';
  END IF;
  IF p_user_id = uid THEN
    RAISE EXCEPTION 'CANNOT_SUSPEND_SELF';
  END IF;
  UPDATE public.profiles
    SET is_suspended = p_suspended,
        suspended_at = CASE WHEN p_suspended THEN now() ELSE NULL END,
        suspended_by = CASE WHEN p_suspended THEN uid ELSE NULL END,
        suspended_reason = CASE WHEN p_suspended THEN nullif(trim(coalesce(p_reason, '')), '') ELSE NULL END,
        updated_at = now()
    WHERE id = p_user_id
    RETURNING email INTO email;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'USER_NOT_FOUND';
  END IF;
  INSERT INTO public.admin_audit_logs (admin_user_id, action, target, meta)
    VALUES (
      uid,
      CASE WHEN p_suspended THEN 'user.suspend' ELSE 'user.unsuspend' END,
      coalesce(email, p_user_id::text),
      jsonb_build_object('user_id', p_user_id, 'reason', p_reason)
    );
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.console_set_user_suspension (uuid, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_set_user_suspension (uuid, boolean, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_soft_delete_user (p_user_id uuid)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  email text;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  IF p_user_id IS NULL OR p_user_id = uid THEN
    RAISE EXCEPTION 'INVALID_TARGET';
  END IF;
  UPDATE public.profiles
    SET deleted_at = now(),
        deleted_by = uid,
        is_suspended = TRUE,
        suspended_at = now(),
        suspended_by = uid,
        suspended_reason = coalesce(suspended_reason, 'soft_delete'),
        updated_at = now()
    WHERE id = p_user_id
    RETURNING email INTO email;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'USER_NOT_FOUND';
  END IF;
  INSERT INTO public.admin_audit_logs (admin_user_id, action, target, meta)
    VALUES (uid, 'user.soft_delete', coalesce(email, p_user_id::text), jsonb_build_object('user_id', p_user_id));
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.console_soft_delete_user (uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_soft_delete_user (uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_restore_user (p_user_id uuid)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  email text;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  UPDATE public.profiles
    SET deleted_at = NULL,
        deleted_by = NULL,
        is_suspended = FALSE,
        suspended_at = NULL,
        suspended_by = NULL,
        suspended_reason = NULL,
        updated_at = now()
    WHERE id = p_user_id
    RETURNING email INTO email;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'USER_NOT_FOUND';
  END IF;
  INSERT INTO public.admin_audit_logs (admin_user_id, action, target, meta)
    VALUES (uid, 'user.restore', coalesce(email, p_user_id::text), jsonb_build_object('user_id', p_user_id));
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.console_restore_user (uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_restore_user (uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_set_user_plan (
  p_user_id uuid,
  p_plan text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  email text;
  l_plan public.plan_type;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  IF p_plan NOT IN ('free', 'premium') THEN
    RAISE EXCEPTION 'INVALID_PLAN';
  END IF;
  l_plan := p_plan::public.plan_type;
  SELECT p.email INTO email FROM public.profiles p WHERE p.id = p_user_id;
  IF email IS NULL AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'USER_NOT_FOUND';
  END IF;
  INSERT INTO public.subscriptions (user_id, plan_type, source, updated_at)
    VALUES (p_user_id, l_plan, 'manual', now())
    ON CONFLICT (user_id) DO UPDATE
      SET plan_type = EXCLUDED.plan_type,
          source = 'manual',
          updated_at = now();
  INSERT INTO public.admin_audit_logs (admin_user_id, action, target, meta)
    VALUES (
      uid,
      CASE WHEN l_plan = 'premium' THEN 'user.plan.grant_premium' ELSE 'user.plan.revoke_premium' END,
      coalesce(email, p_user_id::text),
      jsonb_build_object('user_id', p_user_id, 'plan', p_plan)
    );
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.console_set_user_plan (uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_set_user_plan (uuid, text) TO authenticated;

-- -----------------------------------------------------------------------------
-- Pets / Vaccinations
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.console_list_pets (
  p_search text DEFAULT NULL,
  p_owner_id uuid DEFAULT NULL,
  p_limit int DEFAULT 50,
  p_offset int DEFAULT 0
)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  needle text := lower(coalesce(trim(p_search), ''));
  l_limit int := greatest(1, least(coalesce(p_limit, 50), 200));
  l_offset int := greatest(0, coalesce(p_offset, 0));
  total bigint;
  rows jsonb;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  WITH base AS (
    SELECT
      pt.id,
      pt.name,
      pt.species,
      pt.breed,
      pt.photo_url,
      pt.birth_date,
      pt.gender::text AS gender,
      pt.created_at,
      pt.owner_user_id,
      pr.anima_buddy_id AS owner_anima_buddy_id,
      pr.display_name AS owner_display_name,
      pr.email AS owner_email,
      (SELECT max(vr.application_date) FROM public.pet_vaccination_records vr WHERE vr.pet_id = pt.id) AS last_vaccination_date,
      (SELECT count(*) FROM public.pet_vaccination_records vr WHERE vr.pet_id = pt.id) AS vaccination_count
    FROM public.pets pt
    JOIN public.profiles pr ON pr.id = pt.owner_user_id
  ),
  filtered AS (
    SELECT * FROM base b
    WHERE (p_owner_id IS NULL OR b.owner_user_id = p_owner_id)
      AND (
        needle = '' OR
        lower(coalesce(b.name, '')) LIKE '%' || needle || '%' OR
        lower(coalesce(b.species, '')) LIKE '%' || needle || '%' OR
        lower(coalesce(b.breed, '')) LIKE '%' || needle || '%' OR
        lower(coalesce(b.owner_display_name, '')) LIKE '%' || needle || '%' OR
        lower(coalesce(b.owner_email, '')) LIKE '%' || needle || '%'
      )
  )
  SELECT count(*), coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.created_at DESC), '[]'::jsonb)
    INTO total, rows
  FROM (SELECT * FROM filtered ORDER BY created_at DESC LIMIT l_limit OFFSET l_offset) t;
  RETURN jsonb_build_object('total', total, 'rows', rows);
END;
$$;

REVOKE ALL ON FUNCTION public.console_list_pets (text, uuid, int, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_list_pets (text, uuid, int, int) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_list_pet_vaccinations (p_pet_id uuid)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(vr) ORDER BY vr.application_date DESC) FROM public.pet_vaccination_records vr
    WHERE vr.pet_id = p_pet_id
  ), '[]'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.console_list_pet_vaccinations (uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_list_pet_vaccinations (uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_list_vaccinations (
  p_kind text DEFAULT NULL,           -- 'completed' | 'scheduled' | 'overdue' | NULL
  p_search text DEFAULT NULL,
  p_from date DEFAULT NULL,
  p_to date DEFAULT NULL,
  p_limit int DEFAULT 50,
  p_offset int DEFAULT 0
)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  needle text := lower(coalesce(trim(p_search), ''));
  l_limit int := greatest(1, least(coalesce(p_limit, 50), 200));
  l_offset int := greatest(0, coalesce(p_offset, 0));
  today_ist date := (now() AT TIME ZONE 'Europe/Istanbul')::date;
  total bigint;
  rows jsonb;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  WITH base AS (
    SELECT
      vr.id,
      vr.pet_id,
      vr.vet_manual_patient_id,
      vr.record_kind::text AS record_kind,
      vr.vaccine_name,
      vr.vaccine_type,
      vr.application_date,
      vr.next_due_date,
      vr.dose_info,
      vr.created_at,
      pt.name AS pet_name,
      pr.id AS owner_user_id,
      pr.display_name AS owner_display_name,
      pr.email AS owner_email,
      CASE
        WHEN vr.record_kind = 'scheduled' AND vr.application_date < today_ist THEN 'overdue'
        ELSE vr.record_kind::text
      END AS effective_status
    FROM public.pet_vaccination_records vr
    LEFT JOIN public.pets pt ON pt.id = vr.pet_id
    LEFT JOIN public.profiles pr ON pr.id = pt.owner_user_id
  ),
  filtered AS (
    SELECT * FROM base b
    WHERE (p_kind IS NULL OR p_kind = 'all' OR b.effective_status = p_kind)
      AND (p_from IS NULL OR b.application_date >= p_from)
      AND (p_to IS NULL OR b.application_date <= p_to)
      AND (
        needle = '' OR
        lower(coalesce(b.vaccine_name, '')) LIKE '%' || needle || '%' OR
        lower(coalesce(b.pet_name, '')) LIKE '%' || needle || '%' OR
        lower(coalesce(b.owner_display_name, '')) LIKE '%' || needle || '%' OR
        lower(coalesce(b.owner_email, '')) LIKE '%' || needle || '%'
      )
  )
  SELECT count(*), coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.application_date DESC), '[]'::jsonb)
    INTO total, rows
  FROM (SELECT * FROM filtered ORDER BY application_date DESC LIMIT l_limit OFFSET l_offset) t;
  RETURN jsonb_build_object('total', total, 'rows', rows);
END;
$$;

REVOKE ALL ON FUNCTION public.console_list_vaccinations (text, text, date, date, int, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_list_vaccinations (text, text, date, date, int, int) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_set_vaccination_status (
  p_record_id uuid,
  p_kind text,
  p_note text DEFAULT NULL
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  l_kind public.vaccination_record_kind;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  IF p_kind NOT IN ('completed', 'scheduled') THEN
    RAISE EXCEPTION 'INVALID_KIND';
  END IF;
  l_kind := p_kind::public.vaccination_record_kind;
  UPDATE public.pet_vaccination_records
    SET record_kind = l_kind,
        application_completed_at = CASE WHEN l_kind = 'completed' THEN coalesce(application_completed_at, now()) ELSE application_completed_at END,
        updated_at = now()
    WHERE id = p_record_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'RECORD_NOT_FOUND';
  END IF;
  INSERT INTO public.admin_audit_logs (admin_user_id, action, target, meta)
    VALUES (uid, 'vaccination.set_status', p_record_id::text, jsonb_build_object('kind', p_kind, 'note', p_note));
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.console_set_vaccination_status (uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_set_vaccination_status (uuid, text, text) TO authenticated;

-- -----------------------------------------------------------------------------
-- Vet / Caregiver applications
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.console_list_vet_applications (
  p_status text DEFAULT NULL,         -- 'pending' | 'approved' | 'rejected' | 'all' | NULL
  p_limit int DEFAULT 50,
  p_offset int DEFAULT 0
)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  l_limit int := greatest(1, least(coalesce(p_limit, 50), 200));
  l_offset int := greatest(0, coalesce(p_offset, 0));
  total bigint;
  rows jsonb;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  WITH base AS (
    SELECT
      v.user_id,
      v.access_status::text AS status,
      v.reject_reason,
      v.updated_at,
      p.anima_buddy_id,
      p.display_name,
      p.email,
      p.created_at AS registered_at,
      coalesce(
        (SELECT jsonb_agg(jsonb_build_object(
          'id', d.id,
          'docType', d.doc_type,
          'storagePath', d.storage_path,
          'status', d.status::text,
          'createdAt', d.created_at
        ) ORDER BY d.created_at DESC) FROM public.vet_verification_documents d WHERE d.user_id = v.user_id),
        '[]'::jsonb
      ) AS documents
    FROM public.role_profiles_veterinarian v
    JOIN public.profiles p ON p.id = v.user_id
  ),
  filtered AS (
    SELECT * FROM base b
    WHERE (p_status IS NULL OR p_status = 'all' OR b.status = p_status)
  )
  SELECT count(*), coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.updated_at DESC), '[]'::jsonb)
    INTO total, rows
  FROM (SELECT * FROM filtered ORDER BY updated_at DESC LIMIT l_limit OFFSET l_offset) t;
  RETURN jsonb_build_object('total', total, 'rows', rows);
END;
$$;

REVOKE ALL ON FUNCTION public.console_list_vet_applications (text, int, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_list_vet_applications (text, int, int) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_list_caregiver_applications (
  p_status text DEFAULT NULL,         -- 'pending_review' | 'approved' | 'rejected' | 'none' | NULL
  p_limit int DEFAULT 50,
  p_offset int DEFAULT 0
)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  l_limit int := greatest(1, least(coalesce(p_limit, 50), 200));
  l_offset int := greatest(0, coalesce(p_offset, 0));
  total bigint;
  rows jsonb;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  WITH base AS (
    SELECT
      c.user_id,
      c.verification_admin_status::text AS status,
      c.reject_reason,
      c.updated_at,
      p.anima_buddy_id,
      p.display_name,
      p.email,
      p.created_at AS registered_at,
      coalesce(
        (SELECT jsonb_agg(jsonb_build_object(
          'id', d.id,
          'docType', d.doc_type,
          'storagePath', d.storage_path,
          'status', d.status::text,
          'createdAt', d.created_at
        ) ORDER BY d.created_at DESC) FROM public.caregiver_verification_documents d WHERE d.user_id = c.user_id),
        '[]'::jsonb
      ) AS documents
    FROM public.role_profiles_caregiver c
    JOIN public.profiles p ON p.id = c.user_id
  ),
  filtered AS (
    SELECT * FROM base b
    WHERE (p_status IS NULL OR p_status = 'all' OR b.status = p_status)
  )
  SELECT count(*), coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.updated_at DESC), '[]'::jsonb)
    INTO total, rows
  FROM (SELECT * FROM filtered ORDER BY updated_at DESC LIMIT l_limit OFFSET l_offset) t;
  RETURN jsonb_build_object('total', total, 'rows', rows);
END;
$$;

REVOKE ALL ON FUNCTION public.console_list_caregiver_applications (text, int, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_list_caregiver_applications (text, int, int) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_approve_vet (p_user_id uuid)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  email text;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  UPDATE public.role_profiles_veterinarian
    SET access_status = 'approved', reject_reason = NULL, updated_at = now()
    WHERE user_id = p_user_id;
  IF NOT FOUND THEN
    INSERT INTO public.role_profiles_veterinarian (user_id, access_status, updated_at)
      VALUES (p_user_id, 'approved', now());
  END IF;
  UPDATE public.vet_verification_documents
    SET status = 'approved', reviewed_by = uid, reviewed_at = now(), reject_reason = NULL
    WHERE user_id = p_user_id AND status IN ('pending_review', 'rejected');
  SELECT p.email INTO email FROM public.profiles p WHERE p.id = p_user_id;
  INSERT INTO public.admin_audit_logs (admin_user_id, action, target, meta)
    VALUES (uid, 'vet.approve', coalesce(email, p_user_id::text), jsonb_build_object('user_id', p_user_id));
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.console_approve_vet (uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_approve_vet (uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_reject_vet (p_user_id uuid, p_reason text)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  email text;
  reason text := nullif(trim(coalesce(p_reason, '')), '');
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  UPDATE public.role_profiles_veterinarian
    SET access_status = 'rejected', reject_reason = reason, updated_at = now()
    WHERE user_id = p_user_id;
  IF NOT FOUND THEN
    INSERT INTO public.role_profiles_veterinarian (user_id, access_status, reject_reason, updated_at)
      VALUES (p_user_id, 'rejected', reason, now());
  END IF;
  UPDATE public.vet_verification_documents
    SET status = 'rejected', reviewed_by = uid, reviewed_at = now(), reject_reason = reason
    WHERE user_id = p_user_id AND status = 'pending_review';
  SELECT p.email INTO email FROM public.profiles p WHERE p.id = p_user_id;
  INSERT INTO public.admin_audit_logs (admin_user_id, action, target, meta)
    VALUES (uid, 'vet.reject', coalesce(email, p_user_id::text), jsonb_build_object('user_id', p_user_id, 'reason', reason));
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.console_reject_vet (uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_reject_vet (uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_approve_caregiver (p_user_id uuid)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  email text;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  UPDATE public.role_profiles_caregiver
    SET verification_admin_status = 'approved', reject_reason = NULL, updated_at = now()
    WHERE user_id = p_user_id;
  IF NOT FOUND THEN
    INSERT INTO public.role_profiles_caregiver (user_id, verification_admin_status, updated_at)
      VALUES (p_user_id, 'approved', now());
  END IF;
  UPDATE public.caregiver_verification_documents
    SET status = 'approved', reviewed_by = uid, reviewed_at = now(), reject_reason = NULL
    WHERE user_id = p_user_id AND status IN ('pending_review', 'rejected');
  SELECT p.email INTO email FROM public.profiles p WHERE p.id = p_user_id;
  INSERT INTO public.admin_audit_logs (admin_user_id, action, target, meta)
    VALUES (uid, 'caregiver.approve', coalesce(email, p_user_id::text), jsonb_build_object('user_id', p_user_id));
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.console_approve_caregiver (uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_approve_caregiver (uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_reject_caregiver (p_user_id uuid, p_reason text)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  email text;
  reason text := nullif(trim(coalesce(p_reason, '')), '');
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  UPDATE public.role_profiles_caregiver
    SET verification_admin_status = 'rejected', reject_reason = reason, updated_at = now()
    WHERE user_id = p_user_id;
  IF NOT FOUND THEN
    INSERT INTO public.role_profiles_caregiver (user_id, verification_admin_status, reject_reason, updated_at)
      VALUES (p_user_id, 'rejected', reason, now());
  END IF;
  UPDATE public.caregiver_verification_documents
    SET status = 'rejected', reviewed_by = uid, reviewed_at = now(), reject_reason = reason
    WHERE user_id = p_user_id AND status = 'pending_review';
  SELECT p.email INTO email FROM public.profiles p WHERE p.id = p_user_id;
  INSERT INTO public.admin_audit_logs (admin_user_id, action, target, meta)
    VALUES (uid, 'caregiver.reject', coalesce(email, p_user_id::text), jsonb_build_object('user_id', p_user_id, 'reason', reason));
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.console_reject_caregiver (uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_reject_caregiver (uuid, text) TO authenticated;

-- -----------------------------------------------------------------------------
-- Reviews moderation
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.console_list_flagged_reviews (
  p_status text DEFAULT NULL,         -- 'published' | 'pending_review' | 'hidden' | 'flagged' | NULL
  p_limit int DEFAULT 50,
  p_offset int DEFAULT 0
)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  l_limit int := greatest(1, least(coalesce(p_limit, 50), 200));
  l_offset int := greatest(0, coalesce(p_offset, 0));
  total bigint;
  rows jsonb;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  WITH base AS (
    SELECT
      r.id,
      r.rating,
      r.comment,
      r.moderation_status::text AS moderation_status,
      r.submitted_at,
      r.hidden_at,
      r.hidden_reason,
      reviewer.id AS reviewer_user_id,
      reviewer.display_name AS reviewer_display_name,
      reviewer.email AS reviewer_email,
      target.id AS target_user_id,
      target.display_name AS target_display_name,
      target.email AS target_email,
      (
        SELECT count(*) FROM public.user_complaints uc
        WHERE uc.accused_user_id = target.id
          AND uc.status IN ('pending', 'reviewing')
      ) AS open_complaints
    FROM public.reviews r
    JOIN public.profiles reviewer ON reviewer.id = r.reviewer_user_id
    JOIN public.profiles target ON target.id = r.target_user_id
  ),
  filtered AS (
    SELECT * FROM base b
    WHERE (
      p_status IS NULL OR p_status = 'all'
      OR (p_status = 'flagged' AND (b.moderation_status = 'pending_review' OR b.open_complaints > 0))
      OR b.moderation_status = p_status
    )
  )
  SELECT count(*), coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.submitted_at DESC), '[]'::jsonb)
    INTO total, rows
  FROM (SELECT * FROM filtered ORDER BY submitted_at DESC LIMIT l_limit OFFSET l_offset) t;
  RETURN jsonb_build_object('total', total, 'rows', rows);
END;
$$;

REVOKE ALL ON FUNCTION public.console_list_flagged_reviews (text, int, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_list_flagged_reviews (text, int, int) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_set_review_visibility (
  p_review_id uuid,
  p_status text,           -- 'published' | 'pending_review' | 'hidden'
  p_reason text DEFAULT NULL
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  l_status public.review_moderation_status;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  IF p_status NOT IN ('published', 'pending_review', 'hidden') THEN
    RAISE EXCEPTION 'INVALID_STATUS';
  END IF;
  l_status := p_status::public.review_moderation_status;
  UPDATE public.reviews
    SET moderation_status = l_status,
        hidden_by_admin_id = CASE WHEN l_status = 'hidden' THEN uid ELSE NULL END,
        hidden_at = CASE WHEN l_status = 'hidden' THEN now() ELSE NULL END,
        hidden_reason = CASE WHEN l_status = 'hidden' THEN nullif(trim(coalesce(p_reason, '')), '') ELSE NULL END
    WHERE id = p_review_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'REVIEW_NOT_FOUND';
  END IF;
  INSERT INTO public.admin_audit_logs (admin_user_id, action, target, meta)
    VALUES (uid, 'review.set_visibility', p_review_id::text, jsonb_build_object('status', p_status, 'reason', p_reason));
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.console_set_review_visibility (uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_set_review_visibility (uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_delete_review (p_review_id uuid)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  DELETE FROM public.reviews WHERE id = p_review_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'REVIEW_NOT_FOUND';
  END IF;
  INSERT INTO public.admin_audit_logs (admin_user_id, action, target, meta)
    VALUES (uid, 'review.delete', p_review_id::text, NULL);
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.console_delete_review (uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_delete_review (uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- Support tickets / complaints
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.console_list_support_tickets (
  p_status text DEFAULT NULL,         -- 'open' | 'in_progress' | 'resolved' | 'closed' | 'all' | NULL
  p_assigned_to uuid DEFAULT NULL,
  p_limit int DEFAULT 50,
  p_offset int DEFAULT 0
)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  l_limit int := greatest(1, least(coalesce(p_limit, 50), 200));
  l_offset int := greatest(0, coalesce(p_offset, 0));
  total bigint;
  rows jsonb;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  WITH base AS (
    SELECT
      t.id,
      t.subject,
      t.body,
      t.status::text AS status,
      t.priority::text AS priority,
      t.assigned_admin_id,
      t.created_at,
      t.updated_at,
      req.id AS requester_user_id,
      req.display_name AS requester_display_name,
      req.email AS requester_email,
      adm.display_name AS assigned_display_name,
      adm.email AS assigned_email
    FROM public.support_tickets t
    JOIN public.profiles req ON req.id = t.requester_user_id
    LEFT JOIN public.profiles adm ON adm.id = t.assigned_admin_id
  ),
  filtered AS (
    SELECT * FROM base b
    WHERE (p_status IS NULL OR p_status = 'all' OR b.status = p_status)
      AND (p_assigned_to IS NULL OR b.assigned_admin_id = p_assigned_to)
  )
  SELECT count(*), coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.created_at DESC), '[]'::jsonb)
    INTO total, rows
  FROM (SELECT * FROM filtered ORDER BY created_at DESC LIMIT l_limit OFFSET l_offset) t;
  RETURN jsonb_build_object('total', total, 'rows', rows);
END;
$$;

REVOKE ALL ON FUNCTION public.console_list_support_tickets (text, uuid, int, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_list_support_tickets (text, uuid, int, int) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_update_support_ticket (
  p_ticket_id uuid,
  p_status text DEFAULT NULL,
  p_assigned_admin_id uuid DEFAULT NULL,
  p_priority text DEFAULT NULL,
  p_note text DEFAULT NULL
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  l_status public.support_ticket_status;
  l_priority public.support_priority;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  IF p_status IS NOT NULL AND p_status NOT IN ('open', 'in_progress', 'resolved', 'closed') THEN
    RAISE EXCEPTION 'INVALID_STATUS';
  END IF;
  IF p_priority IS NOT NULL AND p_priority NOT IN ('low', 'normal', 'high') THEN
    RAISE EXCEPTION 'INVALID_PRIORITY';
  END IF;
  l_status := nullif(p_status, '')::public.support_ticket_status;
  l_priority := nullif(p_priority, '')::public.support_priority;
  UPDATE public.support_tickets
    SET status = coalesce(l_status, status),
        priority = coalesce(l_priority, priority),
        assigned_admin_id = coalesce(p_assigned_admin_id, assigned_admin_id),
        updated_at = now()
    WHERE id = p_ticket_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TICKET_NOT_FOUND';
  END IF;
  INSERT INTO public.admin_audit_logs (admin_user_id, action, target, meta)
    VALUES (
      uid, 'support_ticket.update', p_ticket_id::text,
      jsonb_build_object('status', p_status, 'priority', p_priority, 'assigned', p_assigned_admin_id, 'note', p_note)
    );
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.console_update_support_ticket (uuid, text, uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_update_support_ticket (uuid, text, uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_list_complaints (
  p_status text DEFAULT NULL,
  p_limit int DEFAULT 50,
  p_offset int DEFAULT 0
)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  l_limit int := greatest(1, least(coalesce(p_limit, 50), 200));
  l_offset int := greatest(0, coalesce(p_offset, 0));
  total bigint;
  rows jsonb;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  WITH base AS (
    SELECT
      uc.id,
      uc.subject,
      uc.body,
      uc.context::text AS context,
      uc.status::text AS status,
      uc.resolution_note,
      uc.related_thread_id,
      uc.related_message_id,
      uc.created_at,
      uc.updated_at,
      comp.id AS complainant_user_id,
      comp.display_name AS complainant_display_name,
      comp.email AS complainant_email,
      acc.id AS accused_user_id,
      acc.display_name AS accused_display_name,
      acc.email AS accused_email
    FROM public.user_complaints uc
    JOIN public.profiles comp ON comp.id = uc.complainant_user_id
    LEFT JOIN public.profiles acc ON acc.id = uc.accused_user_id
  ),
  filtered AS (
    SELECT * FROM base b
    WHERE (p_status IS NULL OR p_status = 'all' OR b.status = p_status)
  )
  SELECT count(*), coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.created_at DESC), '[]'::jsonb)
    INTO total, rows
  FROM (SELECT * FROM filtered ORDER BY created_at DESC LIMIT l_limit OFFSET l_offset) t;
  RETURN jsonb_build_object('total', total, 'rows', rows);
END;
$$;

REVOKE ALL ON FUNCTION public.console_list_complaints (text, int, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_list_complaints (text, int, int) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_update_complaint (
  p_complaint_id uuid,
  p_status text DEFAULT NULL,
  p_resolution_note text DEFAULT NULL
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  l_status public.complaint_status;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  IF p_status IS NOT NULL AND p_status NOT IN ('pending', 'reviewing', 'resolved', 'dismissed') THEN
    RAISE EXCEPTION 'INVALID_STATUS';
  END IF;
  l_status := nullif(p_status, '')::public.complaint_status;
  UPDATE public.user_complaints
    SET status = coalesce(l_status, status),
        resolution_note = coalesce(nullif(trim(coalesce(p_resolution_note, '')), ''), resolution_note),
        resolved_by_admin_id = CASE WHEN l_status IN ('resolved', 'dismissed') THEN uid ELSE resolved_by_admin_id END,
        updated_at = now()
    WHERE id = p_complaint_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'COMPLAINT_NOT_FOUND';
  END IF;
  INSERT INTO public.admin_audit_logs (admin_user_id, action, target, meta)
    VALUES (uid, 'complaint.update', p_complaint_id::text, jsonb_build_object('status', p_status, 'note', p_resolution_note));
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.console_update_complaint (uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_update_complaint (uuid, text, text) TO authenticated;

-- -----------------------------------------------------------------------------
-- Audit / activity log readers
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.console_recent_audit (p_limit int DEFAULT 50)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  l_limit int := greatest(1, least(coalesce(p_limit, 50), 200));
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  RETURN coalesce(
    (
      SELECT jsonb_agg(jsonb_build_object(
        'id', al.id,
        'adminUserId', al.admin_user_id,
        'adminEmail', adm.email,
        'action', al.action,
        'target', al.target,
        'meta', al.meta,
        'at', al.created_at
      ) ORDER BY al.created_at DESC)
      FROM (
        SELECT * FROM public.admin_audit_logs ORDER BY created_at DESC LIMIT l_limit
      ) al
      LEFT JOIN public.profiles adm ON adm.id = al.admin_user_id
    ),
    '[]'::jsonb
  );
END;
$$;

REVOKE ALL ON FUNCTION public.console_recent_audit (int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_recent_audit (int) TO authenticated;

-- -----------------------------------------------------------------------------
-- Seed örneği (yorum satırı): üretimde en az bir admin gerekir.
-- INSERT INTO public.platform_admin_roles (user_id, role)
--   SELECT id, 'super_admin'::public.console_admin_role FROM public.profiles WHERE email = 'admin@animabuddy.local';
-- -----------------------------------------------------------------------------
