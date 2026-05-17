-- Hayvan fotoğrafları — Storage bucket + RLS (authenticated kullanıcı yalnızca kendi klasörüne yükler).
-- İstemci yolu: {auth.uid()}/{pet_id}.{ext}

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'pet-photos',
  'pet-photos',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Herkes okuyabilir (public bucket; URL ile görüntüleme)
CREATE POLICY "pet_photos_select_public"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'pet-photos');

-- Oturumlu kullanıcı yalnızca {uid}/... altına yazabilir
CREATE POLICY "pet_photos_insert_own_folder"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'pet-photos'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "pet_photos_update_own_folder"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'pet-photos'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "pet_photos_delete_own_folder"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'pet-photos'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
