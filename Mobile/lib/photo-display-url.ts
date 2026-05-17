/** Veritabanına yazılacak temiz public URL (sorgu/hash yok). */
export function normalizeStoredPhotoUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const t = url.trim();
  if (!t || t.startsWith("file:") || t.startsWith("content:") || t.startsWith("blob:")) return null;
  return t.split("?")[0]?.split("#")[0] ?? t;
}

/** React Native Image önbelleği için görüntüleme URI. */
export function photoDisplayUri(url: string | null | undefined): string | null {
  const base = normalizeStoredPhotoUrl(url);
  if (!base) return null;
  if (base.startsWith("file:") || base.startsWith("content:")) return base;
  return `${base}?v=${encodeURIComponent(base.slice(-24))}`;
}
