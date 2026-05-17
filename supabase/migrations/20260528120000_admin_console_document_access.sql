-- =============================================================================
-- Admin console — veteriner / bakıcı belge görüntüleme akışı
--
-- Hedefler:
--   1) Platform admin'leri, ilgili belge bucket'larındaki dosyaları
--      `storage.objects` üzerinden okuyabilsin (signed URL üretebilmek için).
--   2) Tek bir `console_resolve_document(scope, id)` RPC'si ile sunucu
--      tarafında belge bucket + path bilgisi çözülsün ve audit log yazılsın.
--   3) Bakıcı kuyruğunda `premium_sections.certificate_storage_path`
--      sertifikası da admin'e listelensin (caregiver_verification_documents
--      tablosu boş olsa bile gerçek belge görünür kalsın).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) Storage RLS — vet-verification-docs / caregiver-profile-docs
--    Admin SELECT yetkisi: signed URL üretimi için zorunlu.
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "vet_ver_docs_select_admin" ON storage.objects;
DROP POLICY IF EXISTS "cg_profile_docs_select_admin" ON storage.objects;

CREATE POLICY "vet_ver_docs_select_admin"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'vet-verification-docs'
  AND public.is_platform_admin (auth.uid ())
);

CREATE POLICY "cg_profile_docs_select_admin"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'caregiver-profile-docs'
  AND public.is_platform_admin (auth.uid ())
);

-- -----------------------------------------------------------------------------
-- 2) console_resolve_document — admin için belge tanımlayıcısını döndürür ve
--    her çağrıda admin_audit_logs satırı yazar.
--
--    p_scope:
--      • 'vet_document'        → public.vet_verification_documents.id
--      • 'caregiver_document'  → public.caregiver_verification_documents.id
--      • 'caregiver_certificate' → public.role_profiles_caregiver.user_id
--
--    p_id: yukarıdaki scope'a göre belge id'si veya kullanıcı id'si (uuid metni).
--
--    Döner:
--      {
--        scope, documentId, userId,
--        bucket, path, docType, fileName, contentType,
--        status, createdAt, updatedAt
--      }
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

  ELSIF p_scope = 'caregiver_document' THEN
    BEGIN
      doc_uuid := p_id::uuid;
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'INVALID_DOCUMENT_ID';
    END;

    SELECT d.user_id, d.doc_type, d.status::text, d.storage_path, d.created_at, d.reviewed_at
      INTO user_uuid, v_doc_type, v_status, v_path, v_created, v_updated
      FROM public.caregiver_verification_documents d
      WHERE d.id = doc_uuid;

    IF user_uuid IS NULL THEN
      RAISE EXCEPTION 'DOCUMENT_NOT_FOUND';
    END IF;

    -- Bakıcı belgeleri şu an `caregiver-profile-docs` bucket'ında tutuluyor.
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
  END IF;

  -- Audit: belge erişimi (signed URL üretimi öncesi)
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

-- -----------------------------------------------------------------------------
-- 3) Bakıcı kuyruğuna premium_sections sertifikasını da ekle.
--    Mevcut `console_list_caregiver_applications` çıktısını koruyarak, sertifika
--    varsa documents dizisine sentetik bir satır olarak iliştirir.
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
      (
        SELECT coalesce(jsonb_agg(doc ORDER BY doc->>'createdAt' DESC), '[]'::jsonb)
        FROM (
          SELECT jsonb_build_object(
            'id', d.id::text,
            'scope', 'caregiver_document',
            'docType', d.doc_type,
            'storagePath', d.storage_path,
            'fileName', regexp_replace(d.storage_path, '^.*/', ''),
            'contentType', 'application/pdf',
            'status', d.status::text,
            'createdAt', d.created_at
          ) AS doc
          FROM public.caregiver_verification_documents d
          WHERE d.user_id = c.user_id
          UNION ALL
          SELECT jsonb_build_object(
            'id', 'cert:' || c.user_id::text,
            'scope', 'caregiver_certificate',
            'docType', 'caregiver_certificate',
            'storagePath', nullif(trim(c.premium_sections ->> 'certificate_storage_path'), ''),
            'fileName', coalesce(
              nullif(trim(c.premium_sections ->> 'certificate_display_name'), ''),
              nullif(trim(c.premium_sections ->> 'certificatePdfFileName'), ''),
              regexp_replace(coalesce(c.premium_sections ->> 'certificate_storage_path', ''), '^.*/', '')
            ),
            'contentType', 'application/pdf',
            'status', c.verification_admin_status::text,
            'createdAt', c.updated_at
          )
          WHERE nullif(trim(c.premium_sections ->> 'certificate_storage_path'), '') IS NOT NULL
        ) src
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

-- -----------------------------------------------------------------------------
-- 4) Vet kuyruğunda her belge için scope/fileName/contentType alanlarını ekle.
--    İçerik aynı; sadece admin tarafı `console_resolve_document` çağırırken
--    scope bilgisine ihtiyaç duyduğu için açıkça döndürülüyor.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.console_list_vet_applications (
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
          'id', d.id::text,
          'scope', 'vet_document',
          'docType', d.doc_type,
          'storagePath', d.storage_path,
          'fileName', regexp_replace(d.storage_path, '^.*/', ''),
          'contentType', 'application/pdf',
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
