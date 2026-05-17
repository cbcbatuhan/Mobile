import type { SupabaseClient } from "@supabase/supabase-js";
import type { SharedOwnerAppointment } from "@/types/appointment-bridge";
import type { VetAppointmentRequestStatus } from "@/types/veterinarian-panel";

type RpcRow = {
  id: string | number;
  vet_user_id: string;
  pet_id: string;
  pet_name: string;
  reason: string;
  description: string;
  status: string;
  created_at: string;
  slot_start_at: string | null;
  slot_end_at: string | null;
  /** RPC eski sürüm uyumu; yoksa `slot_*` zaten scheduled ile birleştirilmiş olabilir. */
  scheduled_start_at?: string | null;
  scheduled_end_at?: string | null;
  vet_display_name: string;
};

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

/** Yerel takvim günü YYYY-MM-DD (tarayıcı saat dilimi). */
function localDateLabel(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function localTimeHHmm(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function defaultEndFromStart(d: Date): string {
  const end = new Date(d.getTime() + 30 * 60 * 1000);
  return localTimeHHmm(end);
}

function mapStatus(s: string): VetAppointmentRequestStatus {
  if (s === "pending" || s === "confirmed" || s === "rejected" || s === "cancelled") return s;
  return "pending";
}

function rowToBridge(
  row: RpcRow,
  ownerAnimaBuddyId: string,
  ownerDisplayName: string,
  ownerPhone: string,
): SharedOwnerAppointment {
  const startIso =
    row.slot_start_at ?? row.scheduled_start_at ?? row.created_at;
  const endIso = row.slot_end_at ?? row.scheduled_end_at ?? null;
  const start = new Date(startIso);
  const date = localDateLabel(start);
  const timeLabel = localTimeHHmm(start);
  const endTimeLabel = endIso ? localTimeHHmm(new Date(endIso)) : defaultEndFromStart(start);

  return {
    id: String(row.id),
    vetId: row.vet_user_id,
    vetDisplayName: row.vet_display_name,
    ownerAnimaBuddyId,
    ownerDisplayName,
    ownerPhone,
    petId: row.pet_id,
    petName: row.pet_name,
    date,
    timeLabel,
    endTimeLabel,
    reason: row.reason ?? "",
    description: row.description ?? "",
    status: mapStatus(row.status),
    createdAt: row.created_at,
  };
}

/**
 * Supabase `appointments` (+ slot + vet adı) → hayvan sahibi paneli köprü tipi.
 * Oluşturma / iptal: `create_owner_appointment_request` ve `owner_cancel_appointment` RPC.
 */
export async function fetchOwnerAppointmentsForPanel(
  supabase: SupabaseClient,
  ownerContext: {
    animaBuddyId: string;
    displayName: string;
    phone: string;
  },
): Promise<SharedOwnerAppointment[]> {
  const { data, error } = await supabase.rpc("get_owner_appointments_for_panel");
  if (error) throw new Error(error.message);
  if (data == null) return [];
  const parsed: unknown =
    typeof data === "string"
      ? (JSON.parse(data) as unknown)
      : data;
  const arr = Array.isArray(parsed) ? parsed : [];
  return (arr as RpcRow[]).map((row) =>
    rowToBridge(row, ownerContext.animaBuddyId, ownerContext.displayName, ownerContext.phone),
  );
}
