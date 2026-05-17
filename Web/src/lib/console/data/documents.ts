import type { ConsoleDocumentScope } from "@/types/console";

export type ConsoleDocumentMode = "view" | "download";

export type ConsoleDocumentResolveResponse = {
  url: string;
  fileName: string;
  contentType: string;
  docType: string;
  scope: ConsoleDocumentScope;
  documentId: string;
  status: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  expiresIn: number;
};

/**
 * Admin tarafından çağrılır: `/api/console/documents/signed-url` rotasını çağırarak
 * sunucuda admin yetkisi doğrulandıktan sonra kısa ömürlü Supabase Storage signed URL
 * döndürür. Sunucu tarafı her çağrıda `admin_audit_logs` satırı yazar.
 */
export async function requestConsoleDocumentUrl(
  scope: ConsoleDocumentScope,
  id: string,
  mode: ConsoleDocumentMode,
): Promise<ConsoleDocumentResolveResponse> {
  const res = await fetch("/api/console/documents/signed-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ scope, id, mode }),
    credentials: "same-origin",
    cache: "no-store",
  });

  if (!res.ok) {
    let message = `HTTP_${res.status}`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) message = body.error;
    } catch {
      // ignore json parse errors
    }
    throw new Error(message);
  }

  return (await res.json()) as ConsoleDocumentResolveResponse;
}

export function isImageContentType(contentType: string): boolean {
  return contentType.startsWith("image/");
}

export function isPdfContentType(contentType: string): boolean {
  return contentType === "application/pdf";
}
