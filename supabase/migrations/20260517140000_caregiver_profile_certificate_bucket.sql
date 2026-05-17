-- Bakıcı profil sertifikası (PDF) — `premium_sections.certificate_storage_path` ile eşleşir.
-- Yol: {auth.uid()}/caregiver-certificate.pdf — private bucket.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'caregiver-profile-docs',
  'caregiver-profile-docs',
  false,
  10485760,
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "cg_profile_docs_select_own" ON storage.objects;
DROP POLICY IF EXISTS "cg_profile_docs_insert_own" ON storage.objects;
DROP POLICY IF EXISTS "cg_profile_docs_update_own" ON storage.objects;
DROP POLICY IF EXISTS "cg_profile_docs_delete_own" ON storage.objects;

CREATE POLICY "cg_profile_docs_select_own"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'caregiver-profile-docs'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "cg_profile_docs_insert_own"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'caregiver-profile-docs'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "cg_profile_docs_update_own"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'caregiver-profile-docs'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "cg_profile_docs_delete_own"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'caregiver-profile-docs'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
