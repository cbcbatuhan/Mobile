import type { SupabaseClient } from "@supabase/supabase-js";
import { defaultVeterinarianWorkingHours, formatVetPanelWorkingHours } from "@/lib/working-hours";
import type { Veterinarian, VeterinarianReviewSnippet } from "@/types/owner-panel";
import type { VeterinarianDirectoryDetail } from "@/types/owner-reviews-and-directory";
import type {
  LinkedOwnerListCard,
  LinkedOwnerPetSnapshot,
  LinkedOwnerSnapshot,
  OwnerConnectionRequestOwnerProfile,
  OwnerToVetConnectionRequest,
  VetToOwnerConnectionInvite,
} from "@/types/vet-connections";
import type { VeterinarianServiceOffer, VeterinarianWorkingHours } from "@/types/onboarding";
import { fetchVaccinationRecordsForPets } from "@/lib/supabase/pet-vaccination-records";
import { formatDateTr } from "@/lib/format-tr";
import type { VaccinationCard } from "@/types/vaccination";

export type OwnerPendingOutgoingRequest = {
  requestId: string;
  vetUserId: string;
  createdAt: string;
  message: string | null;
  vet: Veterinarian;
};

export type OwnerVetConnectionState = {
  linked: Veterinarian[];
  pendingOutgoing: OwnerPendingOutgoingRequest[];
  vetInvites: VetToOwnerConnectionInvite[];
};

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
}

function strFromRecord(o: Record<string, unknown>, ...keys: string[]): string {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

function numFromJson(v: unknown): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim()) {
    const n = Number.parseFloat(v.replace(",", "."));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function intFromJson(v: unknown): number {
  if (typeof v === "number" && Number.isFinite(v)) return Math.max(0, Math.floor(v));
  if (typeof v === "string" && v.trim()) {
    const n = Number.parseInt(v, 10);
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  }
  return 0;
}

function parseRecentReviews(raw: unknown): VeterinarianReviewSnippet[] {
  if (!Array.isArray(raw)) return [];
  const out: VeterinarianReviewSnippet[] = [];
  for (const item of raw) {
    const o = asRecord(item);
    if (!o) continue;
    const stars = Math.min(5, Math.max(1, intFromJson(o.stars) || 1));
    out.push({
      author: typeof o.author === "string" && o.author.trim() ? o.author.trim() : "Hayvan sahibi",
      text: typeof o.text === "string" ? o.text.trim() : "",
      date: typeof o.date === "string" ? o.date : "",
      stars,
    });
  }
  return out;
}

export function mapDirectoryJsonToVeterinarian(row: unknown): Veterinarian | null {
  const o = asRecord(row);
  if (!o || typeof o.id !== "string") return null;
  const wh = parseWorkingHoursFromRow(o.workingHoursJson);
  const offer = parseServiceOffer(o.serviceOfferJson);
  const logoStr = strFromRecord(o, "clinicLogoUrl", "clinic_logo_url");
  const clinicLogoUrl = logoStr || null;
  const ratingAvg = numFromJson(o.ratingAvg ?? o.rating_avg);
  const reviewCount = intFromJson(o.reviewCount ?? o.review_count);
  return {
    id: o.id,
    name: strFromRecord(o, "name", "displayName", "display_name", "vetName", "fullName", "full_name"),
    clinicName: strFromRecord(o, "clinicName", "clinic_name"),
    specialty: strFromRecord(o, "specialty"),
    city: strFromRecord(o, "city"),
    district: strFromRecord(o, "district"),
    summary: typeof o.summary === "string" && o.summary.trim() ? o.summary.trim() : undefined,
    clinicPhone: strFromRecord(o, "clinicPhone", "clinic_phone", "phone"),
    clinicEmail: strFromRecord(o, "clinicEmail", "clinic_email", "email"),
    doctorFirstName: strFromRecord(o, "doctorFirstName", "doctor_first_name"),
    doctorLastName: strFromRecord(o, "doctorLastName", "doctor_last_name"),
    clinicAddress: strFromRecord(o, "clinicAddress", "clinic_address"),
    clinicLogoUrl,
    experienceYears: strFromRecord(o, "experienceYears", "experience_years"),
    ratingAvg,
    reviewCount,
    workingHoursLabel: formatVetPanelWorkingHours(wh),
    serviceLabels: servicesFromOffer(offer),
    hasEmergency: Boolean(o.hasEmergency ?? o.has_emergency ?? o.hasEmergencyService),
    recentReviews: parseRecentReviews(o.recentReviews ?? o.recent_reviews),
  };
}

function parseServiceOffer(raw: unknown): VeterinarianServiceOffer {
  const base: VeterinarianServiceOffer = {
    vaccination: false,
    surgery: false,
    general: false,
    emergency: false,
    homeVisit: false,
  };
  if (!raw || typeof raw !== "object") return base;
  const o = raw as Record<string, unknown>;
  (Object.keys(base) as (keyof VeterinarianServiceOffer)[]).forEach((k) => {
    if (typeof o[k] === "boolean") base[k] = o[k];
  });
  return base;
}

const SERVICE_LABELS: { key: keyof VeterinarianServiceOffer; label: string }[] = [
  { key: "vaccination", label: "Aşı / koruyucu hekimlik" },
  { key: "surgery", label: "Cerrahi" },
  { key: "general", label: "Genel muayene" },
  { key: "emergency", label: "Acil hizmet" },
  { key: "homeVisit", label: "Ev ziyareti" },
];

function servicesFromOffer(offer: VeterinarianServiceOffer): string[] {
  return SERVICE_LABELS.filter((s) => offer[s.key]).map((s) => s.label);
}

function parseWorkingHoursFromRow(raw: unknown): VeterinarianWorkingHours {
  if (!raw || typeof raw !== "object") return defaultVeterinarianWorkingHours();
  const o = raw as Record<string, unknown>;
  const wd = o.weekday;
  const we = o.weekend;
  if (!wd || typeof wd !== "object" || !we || typeof we !== "object") return defaultVeterinarianWorkingHours();
  const wdo = wd as Record<string, unknown>;
  const weo = we as Record<string, unknown>;
  return {
    weekday: {
      start: typeof wdo.start === "string" ? wdo.start : "09:00",
      end: typeof wdo.end === "string" ? wdo.end : "18:00",
    },
    weekend: {
      closed: Boolean(weo.closed),
      start: typeof weo.start === "string" ? weo.start : "10:00",
      end: typeof weo.end === "string" ? weo.end : "14:00",
    },
  };
}

export async function fetchDirectoryVeterinarians(supabase: SupabaseClient): Promise<Veterinarian[]> {
  const { data, error } = await supabase.rpc("list_directory_veterinarians");
  if (error) throw error;
  let parsed: unknown = data;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      return [];
    }
  }
  const arr = Array.isArray(parsed) ? parsed : [];
  return arr.map(mapDirectoryJsonToVeterinarian).filter((x): x is Veterinarian => x !== null);
}

export async function fetchVeterinarianPublicProfileDetail(
  supabase: SupabaseClient,
  vetUserId: string,
): Promise<VeterinarianDirectoryDetail | null> {
  const { data, error } = await supabase.rpc("get_veterinarian_public_profile", {
    p_vet_user_id: vetUserId,
  });
  if (error) throw error;
  let raw: unknown = data;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw) as unknown;
    } catch {
      return null;
    }
  }
  const v = mapDirectoryJsonToVeterinarian(raw);
  if (!v) return null;
  return {
    id: v.id,
    name: v.name,
    clinicName: v.clinicName,
    specialty: v.specialty,
    city: v.city,
    district: v.district,
    summary: v.summary ?? "",
    rating: v.ratingAvg ?? 0,
    reviewCount: v.reviewCount ?? 0,
    services: v.serviceLabels ?? [],
    reviews: (v.recentReviews ?? []).map((r) => ({
      author: r.author,
      text: r.text,
      date: r.date.slice(0, 10),
      stars: r.stars,
    })),
    workingHours: (v.workingHoursLabel ?? "").trim() || "—",
    hasEmergency: Boolean(v.hasEmergency),
    trustNote: "Klinik erişimi, platform doğrulama durumuna tabidir.",
    clinicAddress: v.clinicAddress,
    experienceYears: v.experienceYears,
    clinicLogoUrl: v.clinicLogoUrl,
  };
}

export async function fetchOwnerVetConnectionState(supabase: SupabaseClient): Promise<OwnerVetConnectionState> {
  const { data, error } = await supabase.rpc("list_owner_vet_connection_state");
  if (error) throw error;
  let parsed: unknown = data;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      return { linked: [], pendingOutgoing: [], vetInvites: [] };
    }
  }
  const root = asRecord(parsed) ?? {};
  const linkedRaw = root.linked;
  const pendingRaw = root.pendingOutgoing;
  const invitesRaw = root.vetInvites;
  const linked = Array.isArray(linkedRaw)
    ? linkedRaw.map(mapDirectoryJsonToVeterinarian).filter((x): x is Veterinarian => x !== null)
    : [];
  const pendingOutgoing: OwnerPendingOutgoingRequest[] = [];
  if (Array.isArray(pendingRaw)) {
    for (const row of pendingRaw) {
      const p = asRecord(row);
      if (!p || typeof p.requestId !== "string" || typeof p.vetUserId !== "string") continue;
      const vet = mapDirectoryJsonToVeterinarian(p.vet);
      if (!vet) continue;
      pendingOutgoing.push({
        requestId: p.requestId,
        vetUserId: p.vetUserId,
        createdAt: typeof p.createdAt === "string" ? p.createdAt : new Date().toISOString(),
        message: typeof p.message === "string" ? p.message : null,
        vet,
      });
    }
  }
  const vetInvites: VetToOwnerConnectionInvite[] = [];
  if (Array.isArray(invitesRaw)) {
    for (const row of invitesRaw) {
      const p = asRecord(row);
      if (!p || typeof p.id !== "string" || typeof p.vetUserId !== "string") continue;
      vetInvites.push({
        id: p.id,
        vetUserId: p.vetUserId,
        vetName: typeof p.vetName === "string" ? p.vetName : "",
        clinicName: typeof p.clinicName === "string" ? p.clinicName : "",
        createdAt: typeof p.createdAt === "string" ? p.createdAt : new Date().toISOString(),
      });
    }
  }
  return { linked, pendingOutgoing, vetInvites };
}

export function mapOwnerRpcErrorMessage(raw: string): string {
  if (raw.includes("owner_not_premium")) return "Bu işlem için Premium üyelik gereklidir.";
  if (raw.includes("duplicate_pending") || raw.includes("23505")) return "Bu veteriner için zaten bekleyen bir isteğiniz var.";
  if (raw.includes("already_linked")) return "Bu veteriner ile zaten bağlısınız.";
  if (raw.includes("vet_not_listed")) return "Bu veteriner şu an rehberde listelenmiyor veya onaylı değil.";
  if (raw.includes("not_owner")) return "Bu işlem yalnızca hayvan sahibi hesapları için geçerlidir.";
  if (raw.includes("duplicate_pending_invite")) return "Bu sahip için zaten bekleyen bir teklifiniz var.";
  if (raw.includes("owner_not_found")) return "AnimaBuddy ID ile eşleşen hayvan sahibi bulunamadı.";
  if (raw.includes("owner_pending_request_exists")) return "Bu sahip size zaten bağlantı isteği göndermiş; önce gelen kutudan yanıtlayın.";
  if (raw.includes("vet_not_approved")) return "Klinik profiliniz onaylı değilken teklif gönderilemez.";
  if (raw.includes("empty_target")) return "AnimaBuddy ID girin.";
  if (raw.includes("invalid_status")) return "Bu kayıt artık yanıtlanamaz.";
  if (raw.includes("forbidden")) return "Bu işlemi yapma yetkiniz yok.";
  if (raw.includes("not_found")) return "Kayıt bulunamadı.";
  if (raw.includes("not_vet")) return "Bu işlem yalnızca veteriner hesapları için geçerlidir.";
  return raw;
}

export async function sendOwnerVetConnectionRequest(
  supabase: SupabaseClient,
  vetUserId: string,
  message?: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const { error } = await supabase.rpc("owner_send_vet_connection_request", {
      p_vet_user_id: vetUserId,
      p_message: message ?? "",
    });
    if (error) return { ok: false, message: mapOwnerRpcErrorMessage(error.message) };
    return { ok: true };
  } catch (e) {
    return { ok: false, message: mapOwnerRpcErrorMessage(e instanceof Error ? e.message : "İstek gönderilemedi.") };
  }
}

export async function cancelOwnerConnectionRequest(
  supabase: SupabaseClient,
  requestId: string,
): Promise<string | null> {
  const { error } = await supabase
    .from("connection_requests")
    .update({ status: "cancelled" })
    .eq("id", requestId)
    .eq("status", "pending");
  return error ? error.message : null;
}

export async function rejectConnectionRequestAsVet(
  supabase: SupabaseClient,
  requestId: string,
): Promise<string | null> {
  const { error } = await supabase
    .from("connection_requests")
    .update({ status: "declined" })
    .eq("id", requestId)
    .eq("status", "pending");
  return error ? error.message : null;
}

export async function acceptConnectionRequestAsVet(
  supabase: SupabaseClient,
  requestId: string,
): Promise<string | null> {
  const { error } = await supabase.rpc("accept_connection_request", { p_request_id: requestId });
  if (!error) return null;
  return mapOwnerRpcErrorMessage(error.message);
}

/** Sahip: bağlı olduğu veterinerle aktif köprüyü sonlandırır. */
export async function endVetOwnerLinkAsOwner(
  supabase: SupabaseClient,
  vetUserId: string,
): Promise<string | null> {
  const { data: userRes } = await supabase.auth.getUser();
  const uid = userRes.user?.id;
  if (!uid) return "Oturum bulunamadı.";
  const { error } = await supabase
    .from("vet_owner_links")
    .update({ status: "ended", ended_at: new Date().toISOString() })
    .eq("vet_user_id", vetUserId)
    .eq("owner_user_id", uid)
    .eq("status", "active")
    .is("ended_at", null);
  return error ? error.message : null;
}

export function mapVetEndOwnerLinkErrorMessage(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes("not_authenticated")) return "Oturum bulunamadı.";
  if (m.includes("not_vet")) return "Bu işlem yalnızca veteriner hesapları içindir.";
  if (m.includes("no_active_link") || m.includes("p0002")) return "Bu hayvan sahibiyle aktif bir bağlantınız yok.";
  return mapOwnerRpcErrorMessage(raw);
}

/**
 * Veteriner: belirtilen sahiple aktif `vet_owner_links` köprüsünü sonlandırır (SECURITY DEFINER RPC).
 * `removeLinkedPatientRecords` true ise bu sahip için `linked_owner_user_id` eşleşen `vet_manual_patients` satırları silinir.
 */
export async function vetEndOwnerLink(
  supabase: SupabaseClient,
  ownerUserId: string,
  removeLinkedPatientRecords: boolean,
): Promise<string | null> {
  const { error } = await supabase.rpc("vet_end_owner_link", {
    p_owner_user_id: ownerUserId,
    p_remove_linked_patient_records: removeLinkedPatientRecords,
  });
  if (!error) return null;
  return mapVetEndOwnerLinkErrorMessage(error.message);
}

export async function ownerRespondVetInvite(
  supabase: SupabaseClient,
  inviteId: string,
  accept: boolean,
): Promise<string | null> {
  const { error } = await supabase.rpc("owner_respond_vet_invite", {
    p_invite_id: inviteId,
    p_accept: accept,
  });
  if (!error) return null;
  return mapOwnerRpcErrorMessage(error.message);
}

export async function vetProposeOwnerInvite(
  supabase: SupabaseClient,
  rawAnimaBuddyId: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const { error } = await supabase.rpc("vet_propose_owner_invite", {
    p_target_owner_anima_buddy_id: rawAnimaBuddyId.trim(),
  });
  if (!error) return { ok: true };
  const msg = mapOwnerRpcErrorMessage(error.message);
  if (msg.includes("bulunamadı")) return { ok: false, reason: "not_found" };
  if (msg.includes("zaten bekleyen")) return { ok: false, reason: "pending" };
  if (msg.includes("zaten bağlı")) return { ok: false, reason: "already_linked" };
  if (msg.includes("isteği göndermiş")) return { ok: false, reason: "has_pending_to_vet" };
  if (msg.includes("Premium") || msg.includes("uygun değil")) return { ok: false, reason: "owner_free_plan" };
  if (msg.includes("onaylı değil")) return { ok: false, reason: "vet_not_approved" };
  if (msg.includes("AnimaBuddy ID girin")) return { ok: false, reason: "empty" };
  return { ok: false, reason: "unknown" };
}

function emptyOwnerRequestProfile(fallbackDisplay: string): OwnerConnectionRequestOwnerProfile {
  return {
    displayName: fallbackDisplay,
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    city: "",
    district: "",
    about: "",
    avatarUrl: null,
  };
}

function mapOwnerConnectionRequestProfile(
  raw: unknown,
  fallbackAnimaBuddyId: string,
): OwnerConnectionRequestOwnerProfile {
  const o = asRecord(raw);
  if (!o) return emptyOwnerRequestProfile(fallbackAnimaBuddyId || "Hayvan sahibi");
  const displayName =
    typeof o.displayName === "string" && o.displayName.trim()
      ? o.displayName
      : fallbackAnimaBuddyId || "İsim belirtilmemiş";
  return {
    displayName,
    firstName: typeof o.firstName === "string" ? o.firstName : "",
    lastName: typeof o.lastName === "string" ? o.lastName : "",
    email: typeof o.email === "string" ? o.email : "",
    phone: typeof o.phone === "string" ? o.phone : "",
    city: typeof o.city === "string" ? o.city : "",
    district: typeof o.district === "string" ? o.district : "",
    about: typeof o.about === "string" ? o.about : "",
    avatarUrl: typeof o.avatarUrl === "string" && o.avatarUrl.trim() ? o.avatarUrl : null,
  };
}

export async function fetchVetIncomingConnectionRequests(
  supabase: SupabaseClient,
): Promise<OwnerToVetConnectionRequest[]> {
  const { data, error } = await supabase.rpc("list_vet_incoming_connection_requests");
  if (error) throw error;
  let parsed: unknown = data;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      return [];
    }
  }
  const arr = Array.isArray(parsed) ? parsed : [];
  return arr.map((row: unknown) => {
    const p = asRecord(row);
    const ownerAnimaBuddyId = typeof p?.ownerAnimaBuddyId === "string" ? p.ownerAnimaBuddyId : "";
    const ownerProfile = mapOwnerConnectionRequestProfile(p?.ownerProfile, ownerAnimaBuddyId);
    return {
      id: String(p?.id ?? ""),
      ownerUserId: typeof p?.ownerUserId === "string" ? p.ownerUserId : "",
      createdAt: typeof p?.createdAt === "string" ? p.createdAt : "",
      message: typeof p?.message === "string" ? p.message : null,
      ownerAnimaBuddyId,
      ownerProfile,
    };
  });
}

export async function fetchVetLinkedOwnerCards(supabase: SupabaseClient): Promise<LinkedOwnerListCard[]> {
  const { data, error } = await supabase.rpc("list_vet_linked_owner_cards");
  if (error) throw error;
  let parsed: unknown = data;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      return [];
    }
  }
  const arr = Array.isArray(parsed) ? parsed : [];
  return arr.map((row: unknown) => {
    const p = asRecord(row);
    const petNames = Array.isArray(p?.petNames) ? (p!.petNames as unknown[]).map(String) : [];
    return {
      ownerUserId: String(p?.ownerUserId ?? ""),
      ownerAnimaBuddyId: String(p?.ownerAnimaBuddyId ?? ""),
      displayLabel: String(p?.displayLabel ?? ""),
      petNames,
    };
  });
}

function vaccinationHistoryLines(cards: VaccinationCard[]): string[] {
  if (!cards.length) return ["Kayıtlı aşı geçmişi yok."];
  return cards.map((c) => {
    const applied = c.applicationDate ? formatDateTr(c.applicationDate) : "—";
    const next = c.nextDueDate ? ` · sonraki: ${formatDateTr(c.nextDueDate)}` : "";
    return `${c.vaccineName} — uygulama: ${applied}${next}`;
  });
}

function petJsonToLinkedSnapshot(petId: string, p: Record<string, unknown>, cards: VaccinationCard[]): LinkedOwnerPetSnapshot {
  const w = p.weightKg;
  const weightKg = typeof w === "number" ? w : typeof w === "string" ? Number.parseFloat(w) || 0 : 0;
  return {
    id: petId,
    name: String(p.name ?? ""),
    species: String(p.species ?? ""),
    breed: String(p.breed ?? ""),
    ageYears: 0,
    birthDate: typeof p.birthDate === "string" ? p.birthDate : "",
    weightKg,
    gender: (p.gender as LinkedOwnerPetSnapshot["gender"]) ?? "unknown",
    healthNotes: String(p.healthNotes ?? ""),
    pastIllnesses: String(p.pastIllnesses ?? ""),
    currentIllnesses: String(p.currentIllnesses ?? ""),
    allergies: String(p.allergies ?? ""),
    medications: String(p.medications ?? ""),
    vetProceduresShared: String(p.vetProceduresShared ?? ""),
    vetTreatmentShared: String(p.vetTreatmentShared ?? ""),
    isCritical: Boolean(p.isCritical),
    vaccinationHistoryLines: vaccinationHistoryLines(cards),
  };
}

export async function fetchLinkedOwnerDetailForVet(
  supabase: SupabaseClient,
  ownerUserId: string,
): Promise<LinkedOwnerSnapshot | null> {
  const { data, error } = await supabase.rpc("get_linked_owner_detail_for_vet", {
    p_owner_user_id: ownerUserId,
  });
  if (error) throw error;
  let raw: unknown = data;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw) as unknown;
    } catch {
      return null;
    }
  }
  const root = asRecord(raw);
  if (!root) return null;
  const petsRaw = root.pets;
  const petList = Array.isArray(petsRaw) ? petsRaw : [];
  const petIds = petList
    .map((x) => {
      const pr = asRecord(x);
      return typeof pr?.id === "string" ? pr.id : null;
    })
    .filter((x): x is string => Boolean(x));
  const vaccByPet = await fetchVaccinationRecordsForPets(supabase, petIds);
  const pets: LinkedOwnerPetSnapshot[] = petList.map((row) => {
    const pr = asRecord(row) ?? {};
    const id = String(pr.id ?? "");
    const cards = vaccByPet[id] ?? [];
    return petJsonToLinkedSnapshot(id, pr, cards);
  });
  return {
    ownerUserId: String(root.ownerUserId ?? ownerUserId),
    ownerName: String(root.ownerName ?? ""),
    ownerAnimaBuddyId: String(root.ownerAnimaBuddyId ?? ""),
    petNames: pets.map((x) => x.name),
    email: String(root.email ?? ""),
    phone: String(root.phone ?? ""),
    city: String(root.city ?? ""),
    district: String(root.district ?? ""),
    about: String(root.about ?? ""),
    pets,
  };
}

export async function fetchVetOutgoingInvitesFromDb(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("vet_owner_invites")
    .select("id, target_owner_anima_buddy_id, status, created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as {
    id: string;
    target_owner_anima_buddy_id: string | null;
    status: string;
    created_at: string;
  }[];
}
