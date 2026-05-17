-- =============================================================================
-- Bakıcı "Güven" sekmesi — iki ayrı doğrulama akışı + submission/history modeli
--
-- İki akış:
--   • 'safe'         → kimlik fotoğrafı + sabıka kaydı + selfie (toplu, "Güvenli Bakıcı")
--   • 'professional' → sertifika (PDF, "Profesyonel Bakıcı")
--
-- Tek başvuru = bir "submission" (caregiver_verification_submissions). Her
-- submission birden çok belgeden oluşur (caregiver_verification_documents).
-- Reddedilen submission archive olur; aynı akış için yeni submission "pending"
-- olarak işaretlenir. Aktif submission flag'i `is_active = true`.
--
-- Akışlar BİRBİRİNDEN BAĞIMSIZ:
--   • safe sonucu → role_profiles_caregiver.verification_admin_status
--   • professional sonucu → role_profiles_caregiver.professional_status (yeni)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) role_profiles_caregiver — professional_status sütunu + lock trigger güncellemesi
-- -----------------------------------------------------------------------------

ALTER TABLE public.role_profiles_caregiver
  ADD COLUMN IF NOT EXISTS professional_status public.caregiver_verification_status NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS professional_reject_reason text;

COMMENT ON COLUMN public.role_profiles_caregiver.professional_status IS
  'Sertifika doğrulama sonucu (Profesyonel Bakıcı rozeti). verification_admin_status''den bağımsızdır.';

-- Mevcut lock trigger sadece `verification_admin_status` için çalışıyordu; aynı
-- kuralı professional_status / reject_reason alanları için de uygula. Yalnız
-- service_role (postgres) veya platform admin değiştirebilir; bakıcının kendi
-- RLS UPDATE yetkisi varsa bile bu sütunları doğrudan yazamaz. Submit/onay/ret
-- akışlarının tamamı SECURITY DEFINER RPC üzerinden yürütülür (postgres yetkisi).
CREATE OR REPLACE FUNCTION public.role_profiles_caregiver_lock_verification_admin ()
  RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = public
  AS $$
BEGIN
  IF NEW.verification_admin_status IS DISTINCT FROM OLD.verification_admin_status
     OR NEW.professional_status IS DISTINCT FROM OLD.professional_status
     OR NEW.reject_reason IS DISTINCT FROM OLD.reject_reason
     OR NEW.professional_reject_reason IS DISTINCT FROM OLD.professional_reject_reason THEN
    IF current_user IN ('service_role', 'postgres')
      OR EXISTS (
        SELECT 1 FROM public.platform_admin_roles r WHERE r.user_id = auth.uid ()) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'CG_VERIFICATION_ADMIN: verification_admin_status / professional_status / reject_reason yalnız platform yöneticisi veya service_role tarafından değiştirilebilir';
  END IF;
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2) caregiver_verification_submissions — submission/bundle tablosu
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.caregiver_verification_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  flow text NOT NULL CHECK (flow IN ('safe', 'professional')),
  status public.document_review_status NOT NULL DEFAULT 'pending_review',
  reject_reason text,
  is_active boolean NOT NULL DEFAULT true,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS caregiver_verification_submissions_user_flow_idx
  ON public.caregiver_verification_submissions (user_id, flow);

CREATE UNIQUE INDEX IF NOT EXISTS caregiver_verification_submissions_active_unique_idx
  ON public.caregiver_verification_submissions (user_id, flow)
  WHERE is_active;

ALTER TABLE public.caregiver_verification_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cvs_select_owner ON public.caregiver_verification_submissions;
DROP POLICY IF EXISTS cvs_insert_owner ON public.caregiver_verification_submissions;
DROP POLICY IF EXISTS cvs_update_owner ON public.caregiver_verification_submissions;
DROP POLICY IF EXISTS cvs_select_admin ON public.caregiver_verification_submissions;
DROP POLICY IF EXISTS cvs_update_admin ON public.caregiver_verification_submissions;

-- Bakıcı yalnız kendi submission'larını görebilir; INSERT/UPDATE doğrudan engelli.
-- Yeni submission yalnız `submit_caregiver_verification` (SECURITY DEFINER) ile
-- üretilir. Admin görür ve günceller; onay/ret için SECURITY DEFINER RPC'ler
-- mevcut olduğundan policy yalnız okuma + güncellemeyi tarif eder.
CREATE POLICY cvs_select_owner ON public.caregiver_verification_submissions FOR SELECT TO authenticated
  USING (user_id = auth.uid ());

CREATE POLICY cvs_select_admin ON public.caregiver_verification_submissions FOR SELECT TO authenticated
  USING (public.is_platform_admin (auth.uid ()));

CREATE POLICY cvs_update_admin ON public.caregiver_verification_submissions FOR UPDATE TO authenticated
  USING (public.is_platform_admin (auth.uid ()))
  WITH CHECK (public.is_platform_admin (auth.uid ()));

CREATE OR REPLACE FUNCTION public.caregiver_verification_submissions_touch_updated ()
  RETURNS trigger
  LANGUAGE plpgsql
  AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS caregiver_verification_submissions_touch_updated
  ON public.caregiver_verification_submissions;
CREATE TRIGGER caregiver_verification_submissions_touch_updated
  BEFORE UPDATE ON public.caregiver_verification_submissions
  FOR EACH ROW EXECUTE PROCEDURE public.caregiver_verification_submissions_touch_updated ();

-- -----------------------------------------------------------------------------
-- 3) caregiver_verification_documents — submission_id + flow + mime + size + name
-- -----------------------------------------------------------------------------

ALTER TABLE public.caregiver_verification_documents
  ADD COLUMN IF NOT EXISTS submission_id uuid REFERENCES public.caregiver_verification_submissions (id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS flow text CHECK (flow IN ('safe', 'professional')),
  ADD COLUMN IF NOT EXISTS content_type text,
  ADD COLUMN IF NOT EXISTS size_bytes bigint,
  ADD COLUMN IF NOT EXISTS file_name text;

CREATE INDEX IF NOT EXISTS caregiver_verification_documents_submission_idx
  ON public.caregiver_verification_documents (submission_id);

CREATE INDEX IF NOT EXISTS caregiver_verification_documents_user_flow_idx
  ON public.caregiver_verification_documents (user_id, flow);

-- -----------------------------------------------------------------------------
-- 4) Storage bucket — caregiver-profile-docs için image MIME tiplerini de aç
-- -----------------------------------------------------------------------------

UPDATE storage.buckets
   SET allowed_mime_types = ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
       file_size_limit = 10485760
 WHERE id = 'caregiver-profile-docs';

-- -----------------------------------------------------------------------------
-- 5) RPC: caregiver — verification durumunu okuma
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_caregiver_verification_state ()
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  result jsonb;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;

  WITH submissions AS (
    SELECT
      s.id,
      s.flow,
      s.status::text AS status,
      s.reject_reason,
      s.is_active,
      s.submitted_at,
      s.reviewed_at,
      s.archived_at,
      s.created_at,
      s.updated_at,
      coalesce(
        (SELECT jsonb_agg(jsonb_build_object(
          'id', d.id::text,
          'docType', d.doc_type,
          'storagePath', d.storage_path,
          'fileName', coalesce(d.file_name, regexp_replace(d.storage_path, '^.*/', '')),
          'contentType', coalesce(d.content_type, 'application/octet-stream'),
          'sizeBytes', d.size_bytes,
          'createdAt', d.created_at
        ) ORDER BY d.created_at)
        FROM public.caregiver_verification_documents d
        WHERE d.submission_id = s.id),
        '[]'::jsonb
      ) AS documents
    FROM public.caregiver_verification_submissions s
    WHERE s.user_id = uid
  ),
  safe_active AS (
    SELECT * FROM submissions WHERE flow = 'safe' AND is_active LIMIT 1
  ),
  professional_active AS (
    SELECT * FROM submissions WHERE flow = 'professional' AND is_active LIMIT 1
  ),
  safe_history AS (
    SELECT * FROM submissions WHERE flow = 'safe' AND NOT is_active
    ORDER BY archived_at DESC NULLS LAST, created_at DESC
  ),
  professional_history AS (
    SELECT * FROM submissions WHERE flow = 'professional' AND NOT is_active
    ORDER BY archived_at DESC NULLS LAST, created_at DESC
  ),
  cg AS (
    SELECT verification_admin_status::text AS safe_role_status,
           professional_status::text AS professional_role_status,
           reject_reason AS safe_role_reject_reason,
           professional_reject_reason
    FROM public.role_profiles_caregiver
    WHERE user_id = uid
  )
  SELECT jsonb_build_object(
    'role', coalesce((SELECT jsonb_build_object(
      'safeStatus', safe_role_status,
      'safeRejectReason', safe_role_reject_reason,
      'professionalStatus', professional_role_status,
      'professionalRejectReason', professional_reject_reason
    ) FROM cg), jsonb_build_object(
      'safeStatus', 'none',
      'safeRejectReason', NULL,
      'professionalStatus', 'none',
      'professionalRejectReason', NULL
    )),
    'safe', jsonb_build_object(
      'active', (SELECT to_jsonb(sa.*) FROM safe_active sa),
      'history', coalesce((SELECT jsonb_agg(to_jsonb(sh.*)) FROM safe_history sh), '[]'::jsonb)
    ),
    'professional', jsonb_build_object(
      'active', (SELECT to_jsonb(pa.*) FROM professional_active pa),
      'history', coalesce((SELECT jsonb_agg(to_jsonb(ph.*)) FROM professional_history ph), '[]'::jsonb)
    )
  ) INTO result;

  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_caregiver_verification_state () FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_caregiver_verification_state () TO authenticated;

-- -----------------------------------------------------------------------------
-- 6) RPC: caregiver — yeni submission gönderme
--    p_documents: jsonb array; her eleman { docType, storagePath, fileName,
--                 contentType, sizeBytes }.
--    Eski aktif submission'ı archive eder (is_active=false, archived_at=now()),
--    yeni submission + belgeleri yazar, role_profiles_caregiver içindeki ilgili
--    flow durumunu 'pending_review' yapar (eğer öncekiler approved'sa bile
--    yeni inceleme süresince pending).
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.submit_caregiver_verification (
  p_flow text,
  p_documents jsonb
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  v_submission_id uuid;
  v_doc record;
  v_required_count int;
  v_provided_count int;
  v_safe_types text[] := ARRAY['identity', 'background_check', 'selfie'];
  v_professional_types text[] := ARRAY['certificate'];
  v_required text[];
  v_doc_types text[];
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;

  IF p_flow NOT IN ('safe', 'professional') THEN
    RAISE EXCEPTION 'INVALID_FLOW';
  END IF;

  IF p_documents IS NULL OR jsonb_typeof(p_documents) <> 'array'
     OR jsonb_array_length(p_documents) = 0 THEN
    RAISE EXCEPTION 'NO_DOCUMENTS';
  END IF;

  v_required := CASE p_flow WHEN 'safe' THEN v_safe_types ELSE v_professional_types END;

  -- Sunulan doc tiplerini topla
  SELECT array_agg(DISTINCT (d ->> 'docType'))
    INTO v_doc_types
  FROM jsonb_array_elements(p_documents) d;

  -- Gerekli tüm tipler dolu mu?
  IF NOT (v_doc_types @> v_required) THEN
    RAISE EXCEPTION 'MISSING_DOCUMENT_TYPES';
  END IF;

  -- Caregiver rol satırı garanti (yoksa oluştur)
  INSERT INTO public.role_profiles_caregiver (user_id, verification_admin_status, professional_status)
    VALUES (uid, 'none', 'none')
    ON CONFLICT (user_id) DO NOTHING;

  -- Aktif aynı flow submission'ını archive et
  UPDATE public.caregiver_verification_submissions
     SET is_active = false,
         archived_at = now()
   WHERE user_id = uid AND flow = p_flow AND is_active;

  INSERT INTO public.caregiver_verification_submissions (
    user_id, flow, status, is_active, submitted_at, created_at, updated_at
  )
  VALUES (uid, p_flow, 'pending_review', true, now(), now(), now())
  RETURNING id INTO v_submission_id;

  FOR v_doc IN
    SELECT
      (d ->> 'docType')           AS doc_type,
      (d ->> 'storagePath')       AS storage_path,
      (d ->> 'fileName')          AS file_name,
      (d ->> 'contentType')       AS content_type,
      (d ->> 'sizeBytes')::bigint AS size_bytes
    FROM jsonb_array_elements(p_documents) d
  LOOP
    IF v_doc.doc_type IS NULL OR length(trim(v_doc.doc_type)) = 0 THEN
      RAISE EXCEPTION 'INVALID_DOC_TYPE';
    END IF;
    IF v_doc.storage_path IS NULL OR length(trim(v_doc.storage_path)) = 0 THEN
      RAISE EXCEPTION 'INVALID_STORAGE_PATH';
    END IF;
    -- İstemci storage'a kullanıcının kendi klasörü altına yüklemiş olmalı (RLS zaten zorunlu kılar).
    IF position(uid::text || '/' in v_doc.storage_path) <> 1 THEN
      RAISE EXCEPTION 'STORAGE_PATH_FORBIDDEN';
    END IF;
    INSERT INTO public.caregiver_verification_documents (
      user_id, doc_type, storage_path, status, submission_id, flow,
      file_name, content_type, size_bytes, created_at
    )
    VALUES (
      uid, v_doc.doc_type, v_doc.storage_path, 'pending_review', v_submission_id, p_flow,
      v_doc.file_name, v_doc.content_type, v_doc.size_bytes, now()
    );
  END LOOP;

  -- Akışa göre role_profiles_caregiver durumunu pending_review yap.
  IF p_flow = 'safe' THEN
    UPDATE public.role_profiles_caregiver
       SET verification_admin_status = 'pending_review',
           reject_reason = NULL,
           updated_at = now()
     WHERE user_id = uid;
  ELSE
    UPDATE public.role_profiles_caregiver
       SET professional_status = 'pending_review',
           professional_reject_reason = NULL,
           updated_at = now()
     WHERE user_id = uid;
  END IF;

  RETURN jsonb_build_object('ok', true, 'submissionId', v_submission_id);
END;
$$;

REVOKE ALL ON FUNCTION public.submit_caregiver_verification (text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_caregiver_verification (text, jsonb) TO authenticated;

-- -----------------------------------------------------------------------------
-- 7) RPC: admin — submission bazlı onay/ret
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.console_approve_caregiver_submission (
  p_submission_id uuid
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  v_user uuid;
  v_flow text;
  v_email text;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;

  SELECT user_id, flow
    INTO v_user, v_flow
    FROM public.caregiver_verification_submissions
   WHERE id = p_submission_id;

  IF v_user IS NULL THEN
    RAISE EXCEPTION 'SUBMISSION_NOT_FOUND';
  END IF;

  UPDATE public.caregiver_verification_submissions
     SET status = 'approved',
         reject_reason = NULL,
         reviewed_by = uid,
         reviewed_at = now(),
         updated_at = now()
   WHERE id = p_submission_id;

  UPDATE public.caregiver_verification_documents
     SET status = 'approved', reviewed_by = uid, reviewed_at = now(), reject_reason = NULL
   WHERE submission_id = p_submission_id;

  IF v_flow = 'safe' THEN
    UPDATE public.role_profiles_caregiver
       SET verification_admin_status = 'approved',
           reject_reason = NULL,
           updated_at = now()
     WHERE user_id = v_user;
  ELSE
    UPDATE public.role_profiles_caregiver
       SET professional_status = 'approved',
           professional_reject_reason = NULL,
           updated_at = now()
     WHERE user_id = v_user;
  END IF;

  SELECT p.email INTO v_email FROM public.profiles p WHERE p.id = v_user;
  INSERT INTO public.admin_audit_logs (admin_user_id, action, target, meta)
    VALUES (
      uid,
      'caregiver.submission.approve',
      coalesce(v_email, v_user::text),
      jsonb_build_object('submissionId', p_submission_id, 'flow', v_flow, 'userId', v_user)
    );

  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.console_approve_caregiver_submission (uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_approve_caregiver_submission (uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.console_reject_caregiver_submission (
  p_submission_id uuid,
  p_reason text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid uuid := auth.uid ();
  v_user uuid;
  v_flow text;
  v_email text;
  reason text := nullif(trim(coalesce(p_reason, '')), '');
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;

  SELECT user_id, flow
    INTO v_user, v_flow
    FROM public.caregiver_verification_submissions
   WHERE id = p_submission_id;

  IF v_user IS NULL THEN
    RAISE EXCEPTION 'SUBMISSION_NOT_FOUND';
  END IF;

  UPDATE public.caregiver_verification_submissions
     SET status = 'rejected',
         reject_reason = reason,
         reviewed_by = uid,
         reviewed_at = now(),
         updated_at = now()
   WHERE id = p_submission_id;

  UPDATE public.caregiver_verification_documents
     SET status = 'rejected', reviewed_by = uid, reviewed_at = now(), reject_reason = reason
   WHERE submission_id = p_submission_id;

  IF v_flow = 'safe' THEN
    UPDATE public.role_profiles_caregiver
       SET verification_admin_status = 'rejected',
           reject_reason = reason,
           updated_at = now()
     WHERE user_id = v_user;
  ELSE
    UPDATE public.role_profiles_caregiver
       SET professional_status = 'rejected',
           professional_reject_reason = reason,
           updated_at = now()
     WHERE user_id = v_user;
  END IF;

  SELECT p.email INTO v_email FROM public.profiles p WHERE p.id = v_user;
  INSERT INTO public.admin_audit_logs (admin_user_id, action, target, meta)
    VALUES (
      uid,
      'caregiver.submission.reject',
      coalesce(v_email, v_user::text),
      jsonb_build_object('submissionId', p_submission_id, 'flow', v_flow, 'reason', reason, 'userId', v_user)
    );

  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.console_reject_caregiver_submission (uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_reject_caregiver_submission (uuid, text) TO authenticated;

-- -----------------------------------------------------------------------------
-- 8) RPC: admin — console_list_caregiver_applications yeniden yaz
--    Her başvuran için iki ayrı akışın (safe / professional) aktif submission'ı
--    ve geçmişi (history) tek satırda döner. Filtre `p_status` artık aktif
--    safe submission durumuna göre uygulanır (geri uyum) ama 'all' her şeyi
--    listeler.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.console_list_caregiver_applications (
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

  WITH submission_docs AS (
    SELECT
      s.id AS submission_id,
      coalesce(jsonb_agg(jsonb_build_object(
        'id', d.id::text,
        'scope', 'caregiver_submission_doc',
        'submissionId', s.id::text,
        'docType', d.doc_type,
        'storagePath', d.storage_path,
        'fileName', coalesce(d.file_name, regexp_replace(d.storage_path, '^.*/', '')),
        'contentType', coalesce(d.content_type, 'application/octet-stream'),
        'sizeBytes', d.size_bytes,
        'status', d.status::text,
        'createdAt', d.created_at
      ) ORDER BY d.created_at) FILTER (WHERE d.id IS NOT NULL), '[]'::jsonb) AS docs
    FROM public.caregiver_verification_submissions s
    LEFT JOIN public.caregiver_verification_documents d ON d.submission_id = s.id
    GROUP BY s.id
  ),
  submission_rows AS (
    SELECT
      s.user_id,
      s.flow,
      s.is_active,
      jsonb_build_object(
        'id', s.id::text,
        'flow', s.flow,
        'status', s.status::text,
        'rejectReason', s.reject_reason,
        'isActive', s.is_active,
        'submittedAt', s.submitted_at,
        'reviewedAt', s.reviewed_at,
        'archivedAt', s.archived_at,
        'updatedAt', s.updated_at,
        'documents', sd.docs
      ) AS submission_json
    FROM public.caregiver_verification_submissions s
    LEFT JOIN submission_docs sd ON sd.submission_id = s.id
  ),
  aggregated AS (
    SELECT
      c.user_id,
      c.verification_admin_status::text AS safe_status,
      c.reject_reason AS safe_reject_reason,
      c.professional_status::text AS professional_status,
      c.professional_reject_reason,
      c.updated_at,
      (SELECT submission_json FROM submission_rows WHERE user_id = c.user_id AND flow = 'safe' AND is_active LIMIT 1) AS safe_active,
      coalesce((
        SELECT jsonb_agg(submission_json ORDER BY submission_json ->> 'archivedAt' DESC NULLS LAST, submission_json ->> 'submittedAt' DESC)
        FROM submission_rows WHERE user_id = c.user_id AND flow = 'safe' AND NOT is_active
      ), '[]'::jsonb) AS safe_history,
      (SELECT submission_json FROM submission_rows WHERE user_id = c.user_id AND flow = 'professional' AND is_active LIMIT 1) AS professional_active,
      coalesce((
        SELECT jsonb_agg(submission_json ORDER BY submission_json ->> 'archivedAt' DESC NULLS LAST, submission_json ->> 'submittedAt' DESC)
        FROM submission_rows WHERE user_id = c.user_id AND flow = 'professional' AND NOT is_active
      ), '[]'::jsonb) AS professional_history
    FROM public.role_profiles_caregiver c
  ),
  with_profile AS (
    SELECT
      a.user_id,
      a.safe_status AS status,
      a.safe_reject_reason AS reject_reason,
      a.professional_status,
      a.professional_reject_reason,
      a.updated_at,
      p.anima_buddy_id,
      p.display_name,
      p.email,
      p.created_at AS registered_at,
      a.safe_active,
      a.safe_history,
      a.professional_active,
      a.professional_history,
      -- Geriye dönük uyum: eski "documents" alanı aktif safe submission'ın
      -- belgeleri + premium_sections sertifikası (eğer profesyonel aktif yoksa).
      coalesce((a.safe_active -> 'documents'), '[]'::jsonb) ||
      coalesce((a.professional_active -> 'documents'), '[]'::jsonb) AS documents
    FROM aggregated a
    JOIN public.profiles p ON p.id = a.user_id
  ),
  filtered AS (
    SELECT * FROM with_profile b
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

-- -----------------------------------------------------------------------------
-- 9) RPC: admin — submission belge çözücüye `caregiver_submission_doc` scope ekle
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.console_resolve_document (
  p_scope text,
  p_id text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  uid          uuid := auth.uid ();
  doc_uuid     uuid;
  user_uuid    uuid;
  v_bucket     text;
  v_path       text;
  v_doc_type   text;
  v_status     text;
  v_created    timestamptz;
  v_updated    timestamptz;
  v_filename   text;
  v_content    text := 'application/pdf';
  result       jsonb;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;

  IF p_id IS NULL OR length(trim(p_id)) = 0 THEN
    RAISE EXCEPTION 'INVALID_DOCUMENT_ID';
  END IF;

  IF p_scope = 'vet_document' THEN
    BEGIN
      doc_uuid := p_id::uuid;
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'INVALID_DOCUMENT_ID';
    END;

    SELECT d.user_id, d.doc_type, d.status::text, d.storage_path, d.created_at, d.reviewed_at
      INTO user_uuid, v_doc_type, v_status, v_path, v_created, v_updated
      FROM public.vet_verification_documents d
      WHERE d.id = doc_uuid;

    IF user_uuid IS NULL THEN
      RAISE EXCEPTION 'DOCUMENT_NOT_FOUND';
    END IF;

    v_bucket := 'vet-verification-docs';

  ELSIF p_scope = 'caregiver_document' OR p_scope = 'caregiver_submission_doc' THEN
    BEGIN
      doc_uuid := p_id::uuid;
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'INVALID_DOCUMENT_ID';
    END;

    SELECT d.user_id, d.doc_type, d.status::text, d.storage_path, d.created_at, d.reviewed_at,
           d.file_name, d.content_type
      INTO user_uuid, v_doc_type, v_status, v_path, v_created, v_updated,
           v_filename, v_content
      FROM public.caregiver_verification_documents d
      WHERE d.id = doc_uuid;

    IF user_uuid IS NULL THEN
      RAISE EXCEPTION 'DOCUMENT_NOT_FOUND';
    END IF;

    v_bucket := 'caregiver-profile-docs';

  ELSIF p_scope = 'caregiver_certificate' THEN
    BEGIN
      user_uuid := p_id::uuid;
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'INVALID_DOCUMENT_ID';
    END;

    SELECT
      nullif(trim(c.premium_sections ->> 'certificate_storage_path'), ''),
      nullif(trim(coalesce(
        c.premium_sections ->> 'certificate_display_name',
        c.premium_sections ->> 'certificatePdfFileName'
      )), ''),
      c.updated_at,
      c.created_at,
      c.verification_admin_status::text
      INTO v_path, v_filename, v_updated, v_created, v_status
      FROM public.role_profiles_caregiver c
      WHERE c.user_id = user_uuid;

    IF v_path IS NULL THEN
      RAISE EXCEPTION 'DOCUMENT_NOT_FOUND';
    END IF;

    v_bucket := 'caregiver-profile-docs';
    v_doc_type := 'caregiver_certificate';

  ELSE
    RAISE EXCEPTION 'INVALID_DOCUMENT_SCOPE';
  END IF;

  IF v_path IS NULL OR length(trim(v_path)) = 0 THEN
    RAISE EXCEPTION 'DOCUMENT_PATH_MISSING';
  END IF;

  IF v_filename IS NULL OR length(trim(v_filename)) = 0 THEN
    v_filename := regexp_replace(v_path, '^.*/', '');
  END IF;

  IF v_content IS NULL OR length(trim(v_content)) = 0 THEN
    IF position('.' in v_filename) > 0 THEN
      CASE lower(regexp_replace(v_filename, '^.*\.', ''))
        WHEN 'pdf' THEN v_content := 'application/pdf';
        WHEN 'jpg' THEN v_content := 'image/jpeg';
        WHEN 'jpeg' THEN v_content := 'image/jpeg';
        WHEN 'png' THEN v_content := 'image/png';
        WHEN 'webp' THEN v_content := 'image/webp';
        WHEN 'gif' THEN v_content := 'image/gif';
        WHEN 'heic' THEN v_content := 'image/heic';
        ELSE v_content := 'application/octet-stream';
      END CASE;
    ELSE
      v_content := 'application/octet-stream';
    END IF;
  END IF;

  INSERT INTO public.admin_audit_logs (admin_user_id, action, target, meta)
    VALUES (
      uid,
      'console.document.resolve',
      coalesce(doc_uuid::text, user_uuid::text),
      jsonb_build_object(
        'scope', p_scope,
        'userId', user_uuid,
        'bucket', v_bucket,
        'docType', v_doc_type,
        'fileName', v_filename
      )
    );

  result := jsonb_build_object(
    'scope', p_scope,
    'documentId', coalesce(doc_uuid::text, user_uuid::text),
    'userId', user_uuid,
    'bucket', v_bucket,
    'path', v_path,
    'docType', v_doc_type,
    'fileName', v_filename,
    'contentType', v_content,
    'status', v_status,
    'createdAt', v_created,
    'updatedAt', v_updated
  );

  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.console_resolve_document (text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_resolve_document (text, text) TO authenticated;
