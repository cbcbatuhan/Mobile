-- Veteriner doğrulama PDF’leri (vet_verification_documents.storage_path ile eşleşir).
-- Yol: {auth.uid()}/{doc_type}-{uuid}.pdf — private bucket; indirme signed URL / servis ile.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'vet-verification-docs',
  'vet-verification-docs',
  false,
  10485760,
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "vet_ver_docs_select_own" ON storage.objects;
DROP POLICY IF EXISTS "vet_ver_docs_insert_own" ON storage.objects;
DROP POLICY IF EXISTS "vet_ver_docs_update_own" ON storage.objects;
DROP POLICY IF EXISTS "vet_ver_docs_delete_own" ON storage.objects;

CREATE POLICY "vet_ver_docs_select_own"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'vet-verification-docs'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "vet_ver_docs_insert_own"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'vet-verification-docs'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "vet_ver_docs_update_own"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'vet-verification-docs'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "vet_ver_docs_delete_own"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'vet-verification-docs'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
