-- =============================================================================
-- Admin paneli — bakıcı doğrulama listesini AKIŞ BAZINDA filtreleyebilir hale
-- getir. Sertifika (professional) ve sicil + selfie (safe) akışları artık
-- tamamen bağımsız kuyruklar: filtre `p_flow` ve `p_status` parametrelerine
-- göre o akışın role status değerine uygulanır.
-- =============================================================================

DROP FUNCTION IF EXISTS public.console_list_caregiver_applications(text, int, int);

CREATE OR REPLACE FUNCTION public.console_list_caregiver_applications (
  p_status text DEFAULT NULL,
  p_limit int DEFAULT 50,
  p_offset int DEFAULT 0,
  p_flow text DEFAULT 'safe'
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
  l_flow text := coalesce(nullif(trim(lower(coalesce(p_flow, ''))), ''), 'safe');
  total bigint;
  rows jsonb;
BEGIN
  IF uid IS NULL OR NOT public.is_platform_admin (uid) THEN
    RAISE EXCEPTION 'NOT_PLATFORM_ADMIN';
  END IF;
  IF l_flow NOT IN ('safe', 'professional') THEN
    l_flow := 'safe';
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
      (SELECT submission_json FROM submission_rows
        WHERE user_id = c.user_id AND flow = 'safe' AND is_active LIMIT 1) AS safe_active,
      coalesce((
        SELECT jsonb_agg(submission_json ORDER BY submission_json ->> 'archivedAt' DESC NULLS LAST,
                                                 submission_json ->> 'submittedAt' DESC)
        FROM submission_rows WHERE user_id = c.user_id AND flow = 'safe' AND NOT is_active
      ), '[]'::jsonb) AS safe_history,
      (SELECT submission_json FROM submission_rows
        WHERE user_id = c.user_id AND flow = 'professional' AND is_active LIMIT 1) AS professional_active,
      coalesce((
        SELECT jsonb_agg(submission_json ORDER BY submission_json ->> 'archivedAt' DESC NULLS LAST,
                                                 submission_json ->> 'submittedAt' DESC)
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
      coalesce((a.safe_active -> 'documents'), '[]'::jsonb) ||
      coalesce((a.professional_active -> 'documents'), '[]'::jsonb) AS documents,
      -- Akışa özgü efektif status (filtreleme bunu kullanır).
      CASE WHEN l_flow = 'professional' THEN a.professional_status ELSE a.safe_status END AS flow_status,
      CASE WHEN l_flow = 'professional' THEN a.professional_active ELSE a.safe_active END AS flow_active
    FROM aggregated a
    JOIN public.profiles p ON p.id = a.user_id
  ),
  filtered AS (
    SELECT * FROM with_profile b
    WHERE
      -- "İncelemede" / "Onaylı" / "Reddedildi" filtrelerinde yalnız o akışta
      -- gerçek bir submission'ı OLAN kayıtları getir; 'none'/'all' filtresi
      -- için (status filtresi yokken) submission gereksinimi aranmaz.
      (
        p_status IS NULL OR p_status = 'all' OR p_status = 'none'
        OR flow_active IS NOT NULL
      )
      AND (
        p_status IS NULL
        OR p_status = 'all'
        OR flow_status = p_status
      )
  )
  SELECT count(*), coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.updated_at DESC), '[]'::jsonb)
    INTO total, rows
  FROM (
    SELECT * FROM filtered ORDER BY updated_at DESC LIMIT l_limit OFFSET l_offset
  ) t;

  RETURN jsonb_build_object('total', total, 'rows', rows, 'flow', l_flow);
END;
$$;

REVOKE ALL ON FUNCTION public.console_list_caregiver_applications (text, int, int, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.console_list_caregiver_applications (text, int, int, text) TO authenticated;
