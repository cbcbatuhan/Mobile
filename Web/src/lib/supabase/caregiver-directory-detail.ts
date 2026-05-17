import type { SupabaseClient } from "@supabase/supabase-js";
import type { CaregiverCertificate, CaregiverDirectoryDetail } from "@/types/owner-reviews-and-directory";

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function parseRpcJson(data: unknown): unknown {
  let parsed: unknown = data;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      return null;
    }
  }
  return parsed;
}

function parseCertificates(raw: unknown): CaregiverCertificate[] {
  if (!Array.isArray(raw)) return [];
  const out: CaregiverCertificate[] = [];
  for (const x of raw) {
    const o = asRecord(x);
    if (!o) continue;
    const title = typeof o.title === "string" ? o.title.trim() : "";
    if (!title) continue;
    out.push({
      title,
      description: typeof o.description === "string" ? o.description : undefined,
      documentFileName: typeof o.documentFileName === "string" ? o.documentFileName : undefined,
    });
  }
  return out;
}

function parseReviews(raw: unknown): CaregiverDirectoryDetail["reviews"] {
  if (!Array.isArray(raw)) return [];
  const out: CaregiverDirectoryDetail["reviews"] = [];
  for (const x of raw) {
    const o = asRecord(x);
    if (!o) continue;
    const text = typeof o.text === "string" ? o.text : "";
    if (!text) continue;
    out.push({
      author: typeof o.author === "string" ? o.author : "Değerlendiren",
      text,
      date: typeof o.date === "string" ? o.date : "",
      stars: typeof o.stars === "number" ? Math.min(5, Math.max(1, Math.round(o.stars))) : 1,
    });
  }
  return out;
}

function parseBadges(raw: unknown): CaregiverDirectoryDetail["badges"] {
  if (!Array.isArray(raw)) return [];
  const out: CaregiverDirectoryDetail["badges"] = [];
  for (const x of raw) {
    const o = asRecord(x);
    if (!o) continue;
    const id = typeof o.id === "string" ? o.id : "";
    const label = typeof o.label === "string" ? o.label : "";
    if (!id || !label) continue;
    out.push({
      id,
      label,
      description: typeof o.description === "string" ? o.description : "",
    });
  }
  return out;
}

function parseServiceAreas(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((x) => (typeof x === "string" ? x.trim() : String(x))).filter(Boolean);
  }
  if (typeof raw === "string" && raw.trim()) {
    return raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export async function fetchCaregiverDirectoryDetail(
  supabase: SupabaseClient,
  caregiverUserId: string,
): Promise<CaregiverDirectoryDetail | null> {
  const { data, error } = await supabase.rpc("get_caregiver_directory_detail", {
    p_caregiver_user_id: caregiverUserId,
  });
  if (error) throw new Error(error.message);
  const root = asRecord(parseRpcJson(data));
  if (!root || root.ok !== true) return null;
  const d = asRecord(root.detail);
  if (!d) return null;
  const id = typeof d.id === "string" ? d.id : null;
  if (!id) return null;
  return {
    id,
    name: typeof d.name === "string" ? d.name : "Bakıcı",
    city: typeof d.city === "string" ? d.city : "",
    district: typeof d.district === "string" ? d.district : "",
    availabilityLabel: typeof d.availabilityLabel === "string" ? d.availabilityLabel : "",
    rating: typeof d.rating === "number" ? d.rating : Number(d.rating) || 0,
    reviewCount: typeof d.reviewCount === "number" ? d.reviewCount : Number(d.reviewCount) || 0,
    headline: typeof d.headline === "string" ? d.headline : "",
    bio: typeof d.bio === "string" ? d.bio : "",
    serviceAreas: parseServiceAreas(d.serviceAreas),
    badges: parseBadges(d.badges),
    certificates: parseCertificates(d.certificates),
    reviews: parseReviews(d.reviews),
    workSchedule: typeof d.workSchedule === "string" ? d.workSchedule : "",
  };
}
