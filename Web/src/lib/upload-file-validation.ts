/**
 * Ortak dosya yükleme doğrulaması (MIME + boyut).
 * Sunucu ve istemci tarafında güvenle içe aktarılabilir.
 */

export type UploadFileConstraints = {
  allowedMimeTypes: readonly string[];
  maxBytes: number;
  messages: {
    format: string;
    oversize: string;
  };
};

/** Profil / görsel alanları: JPEG, PNG, WebP, en fazla 5 MB */
export const IMAGE_UPLOAD_CONSTRAINTS: UploadFileConstraints = {
  allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  maxBytes: 5 * 1024 * 1024,
  messages: {
    format: "Sadece JPG, PNG veya WebP formatı yükleyebilirsiniz.",
    oversize: "Dosya boyutu maksimum 5 MB olmalıdır.",
  },
};

/** PDF alanları: yalnızca PDF, en fazla 10 MB */
export const PDF_UPLOAD_CONSTRAINTS: UploadFileConstraints = {
  allowedMimeTypes: ["application/pdf"],
  maxBytes: 10 * 1024 * 1024,
  messages: {
    format: "Sadece PDF formatı yükleyebilirsiniz.",
    oversize: "Dosya boyutu maksimum 10 MB olmalıdır.",
  },
};

export type ValidateUploadFileResult =
  | { ok: true; file: File }
  | { ok: false; message: string };

/**
 * Seçilen dosyayı verilen kısıtlara göre doğrular.
 * Başarısızlıkta yalnızca mesaj döner; çağıran taraf state’e yazmamalıdır.
 */
export function validateUploadFile(
  file: File,
  constraints: UploadFileConstraints,
): ValidateUploadFileResult {
  if (!constraints.allowedMimeTypes.includes(file.type)) {
    return { ok: false, message: constraints.messages.format };
  }
  if (file.size > constraints.maxBytes) {
    return { ok: false, message: constraints.messages.oversize };
  }
  return { ok: true, file };
}
