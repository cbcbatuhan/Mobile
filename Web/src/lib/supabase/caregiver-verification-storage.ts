import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CaregiverVerificationDocType,
  CaregiverVerificationFlow,
} from "@/types/caregiver-panel";
import {
  IMAGE_UPLOAD_CONSTRAINTS,
  PDF_UPLOAD_CONSTRAINTS,
  validateUploadFile,
  type UploadFileConstraints,
} from "@/lib/upload-file-validation";

export const CAREGIVER_VERIFICATION_BUCKET = "caregiver-profile-docs";

export const CAREGIVER_VERIFICATION_DOC_TYPES: Record<CaregiverVerificationFlow, CaregiverVerificationDocType[]> = {
  safe: ["identity", "background_check", "selfie"],
  professional: ["certificate"],
};

export const CAREGIVER_VERIFICATION_DOC_CONSTRAINTS: Record<
  CaregiverVerificationDocType,
  UploadFileConstraints
> = {
  identity: IMAGE_UPLOAD_CONSTRAINTS,
  selfie: IMAGE_UPLOAD_CONSTRAINTS,
  background_check: PDF_UPLOAD_CONSTRAINTS,
  certificate: PDF_UPLOAD_CONSTRAINTS,
};

export const CAREGIVER_VERIFICATION_DOC_LABELS: Record<CaregiverVerificationDocType, string> = {
  identity: "Kimlik fotoğrafı",
  background_check: "Adli sicil kaydı",
  selfie: "Selfie doğrulama",
  certificate: "Sertifika belgesi",
};

function extensionFor(file: File, docType: CaregiverVerificationDocType): string {
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext && /^[a-z0-9]{1,5}$/.test(ext)) return ext;
  if (file.type === "application/pdf") return "pdf";
  if (file.type === "image/jpeg") return "jpg";
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  return docType === "background_check" || docType === "certificate" ? "pdf" : "bin";
}

export type CaregiverVerificationUploadDescriptor = {
  docType: CaregiverVerificationDocType;
  storagePath: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
};

function newClientUuid(): string {
  if (typeof globalThis.crypto !== "undefined" && "randomUUID" in globalThis.crypto) {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Bir submission için verilen dosyayı `{userId}/{flow}/{docType}-{uuid}.{ext}`
 * yoluna upload eder ve descriptor döndürür. Çağıran taraf descriptor'ı
 * `submit_caregiver_verification` RPC'sine gönderir; gerçek submission id'sini
 * DB üretir, dosya yolu bundan bağımsızdır.
 */
export async function uploadCaregiverVerificationFile(
  supabase: SupabaseClient,
  params: {
    userId: string;
    flow: CaregiverVerificationFlow;
    docType: CaregiverVerificationDocType;
    file: File;
  },
  hooks?: {
    onProgress?: (progress: number) => void;
  },
): Promise<CaregiverVerificationUploadDescriptor> {
  const { userId, flow, docType, file } = params;
  const constraints = CAREGIVER_VERIFICATION_DOC_CONSTRAINTS[docType];
  const check = validateUploadFile(file, constraints);
  if (!check.ok) {
    throw new Error(check.message);
  }

  const uuid = newClientUuid();
  const ext = extensionFor(file, docType);
  const path = `${userId}/${flow}/${docType}-${uuid}.${ext}`;

  // Supabase JS Storage henüz progress hook'u native sağlamıyor; yine de
  // upload öncesi/sonrası %0 ve %100 yayınlayarak basit bir progress yansıtıyoruz.
  hooks?.onProgress?.(0);
  const { error } = await supabase.storage
    .from(CAREGIVER_VERIFICATION_BUCKET)
    .upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type || constraints.allowedMimeTypes[0],
    });
  if (error) throw new Error(error.message);
  hooks?.onProgress?.(100);

  return {
    docType,
    storagePath: path,
    fileName: file.name,
    contentType: file.type || constraints.allowedMimeTypes[0] || "application/octet-stream",
    sizeBytes: file.size,
  };
}

/**
 * Submission gönderiminden vazgeçilir/başarısız olursa bu yardımcı yarım yüklenmiş
 * dosyaları storage'dan siler. Caregiver kendi klasörü altındaki dosyaları
 * silebilir (RLS izinli).
 */
export async function removeCaregiverVerificationFiles(
  supabase: SupabaseClient,
  storagePaths: string[],
): Promise<void> {
  if (storagePaths.length === 0) return;
  await supabase.storage.from(CAREGIVER_VERIFICATION_BUCKET).remove(storagePaths);
}
