"use client";

import { ImageUploadField } from "@/components/form/ImageUploadField";

export type PetPhotoUploadFieldProps = {
  previewUrl: string | null;
  onPhotoChange: (file: File | null, previewUrl: string | null) => void;
  error?: string;
  /** Formdaki etiket; varsayılan “Hayvan fotoğrafı” */
  label?: string;
};

/**
 * Hayvan formu için `ImageUploadField` sarmalayıcısı — profil fotoğrafı ile aynı doğrulama (JPEG/PNG/WebP, 5MB).
 */
export function PetPhotoUploadField({
  previewUrl,
  onPhotoChange,
  error,
  label = "Hayvan fotoğrafı",
}: PetPhotoUploadFieldProps) {
  return (
    <ImageUploadField
      label={label}
      hint="JPG, PNG veya WebP (en fazla 5 MB). İsteğe bağlı; kartlarda ve listelerde tanınmayı kolaylaştırır."
      previewUrl={previewUrl}
      onFileChange={onPhotoChange}
      error={error}
    />
  );
}
