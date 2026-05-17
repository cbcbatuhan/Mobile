import * as FileSystem from "expo-file-system/legacy";

/** Supabase bucket izinleri: jpeg, png, webp. */
export function normalizeImageMimeType(mime: string | undefined | null): string {
  const raw = (mime ?? "").toLowerCase().split(";")[0]?.trim() ?? "";
  if (raw === "image/jpg" || raw === "image/pjpeg") return "image/jpeg";
  if (raw === "image/heic" || raw === "image/heif") return "image/jpeg";
  if (raw === "image/png" || raw === "image/webp" || raw === "image/jpeg") return raw;
  return "image/jpeg";
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

/** Expo image picker `file://` / `content://` URI → yükleme gövdesi. */
export async function readLocalImageArrayBuffer(localUri: string): Promise<ArrayBuffer> {
  const uri = localUri.trim();
  if (!uri) throw new Error("Geçersiz görsel yolu.");

  if (uri.startsWith("http://") || uri.startsWith("https://")) {
    const res = await fetch(uri);
    if (!res.ok) throw new Error(`Görsel indirilemedi (${res.status}).`);
    return res.arrayBuffer();
  }

  try {
    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    if (!base64) throw new Error("Dosya boş.");
    return base64ToArrayBuffer(base64);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Görsel okunamadı.";
    throw new Error(
      uri.startsWith("file:") || uri.startsWith("content:")
        ? `${msg} Galeriden tekrar seçmeyi deneyin.`
        : msg,
    );
  }
}
