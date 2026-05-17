import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getConsoleSession } from "@/lib/console/session";

export const dynamic = "force-dynamic";

type ResolvedDocument = {
  scope: string;
  documentId: string;
  userId: string;
  bucket: string;
  path: string;
  docType: string;
  fileName: string;
  contentType: string;
  status: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

const ALLOWED_SCOPES = new Set([
  "vet_document",
  "caregiver_document",
  "caregiver_submission_doc",
  "caregiver_certificate",
]);
const SIGN_TTL_SECONDS = 300;

function asString(x: unknown): string {
  return typeof x === "string" ? x : "";
}

function pickResolved(raw: unknown): ResolvedDocument | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const scope = asString(r.scope);
  const path = asString(r.path);
  const bucket = asString(r.bucket);
  if (!scope || !path || !bucket) return null;
  return {
    scope,
    documentId: asString(r.documentId),
    userId: asString(r.userId),
    bucket,
    path,
    docType: asString(r.docType) || scope,
    fileName: asString(r.fileName) || path.split("/").pop() || "document",
    contentType: asString(r.contentType) || "application/octet-stream",
    status: asString(r.status) || null,
    createdAt: asString(r.createdAt) || null,
    updatedAt: asString(r.updatedAt) || null,
  };
}

export async function POST(req: Request) {
  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const body =
    payload && typeof payload === "object" && !Array.isArray(payload)
      ? (payload as Record<string, unknown>)
      : {};
  const scope = asString(body.scope).trim();
  const id = asString(body.id).trim();
  const modeRaw = asString(body.mode).trim().toLowerCase();
  const mode: "view" | "download" = modeRaw === "download" ? "download" : "view";

  if (!ALLOWED_SCOPES.has(scope)) {
    return NextResponse.json({ error: "INVALID_SCOPE" }, { status: 400 });
  }
  if (!id) {
    return NextResponse.json({ error: "INVALID_ID" }, { status: 400 });
  }

  const session = await getConsoleSession();
  if (!session) {
    return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();

  const { data: resolved, error: resolveError } = await supabase.rpc("console_resolve_document", {
    p_scope: scope,
    p_id: id,
  });

  if (resolveError) {
    const message = resolveError.message || "RESOLVE_FAILED";
    const status =
      message.includes("NOT_PLATFORM_ADMIN")
        ? 403
        : message.includes("DOCUMENT_NOT_FOUND") || message.includes("DOCUMENT_PATH_MISSING")
          ? 404
          : message.includes("INVALID_DOCUMENT_SCOPE") || message.includes("INVALID_DOCUMENT_ID")
            ? 400
            : 500;
    return NextResponse.json({ error: message }, { status });
  }

  const doc = pickResolved(resolved);
  if (!doc) {
    return NextResponse.json({ error: "RESOLVE_EMPTY" }, { status: 500 });
  }

  const { data: signed, error: signError } = await supabase.storage
    .from(doc.bucket)
    .createSignedUrl(doc.path, SIGN_TTL_SECONDS, mode === "download" ? { download: doc.fileName } : undefined);

  if (signError || !signed?.signedUrl) {
    return NextResponse.json(
      { error: signError?.message || "SIGNED_URL_FAILED" },
      { status: 500 },
    );
  }

  // Audit: signed URL üretimi sonrası ek satır (resolve RPC zaten genel kaydı düşmüştü;
  // burada hangi modda — görüntüleme/indirme — sunulduğunu da kayda alıyoruz).
  await supabase.rpc("console_log_action", {
    p_action: mode === "download" ? "console.document.download" : "console.document.view",
    p_target: doc.documentId,
    p_meta: {
      scope: doc.scope,
      userId: doc.userId,
      docType: doc.docType,
      fileName: doc.fileName,
      bucket: doc.bucket,
      ttlSeconds: SIGN_TTL_SECONDS,
    },
  });

  return NextResponse.json({
    url: signed.signedUrl,
    fileName: doc.fileName,
    contentType: doc.contentType,
    docType: doc.docType,
    scope: doc.scope,
    documentId: doc.documentId,
    status: doc.status,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    expiresIn: SIGN_TTL_SECONDS,
  });
}
