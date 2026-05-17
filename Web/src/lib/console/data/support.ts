import type {
  ConsoleComplaintRow,
  ConsolePagedResult,
  ConsoleSupportTicketRow,
} from "@/types/console";
import { asArray, asRecord, num, str, strOrNull, throwIfError, type SC } from "./shared";

function mapTicket(raw: unknown): ConsoleSupportTicketRow | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r, "id");
  if (!id) return null;
  const status = str(r, "status");
  const priority = str(r, "priority");
  return {
    id,
    subject: str(r, "subject"),
    body: str(r, "body"),
    status:
      status === "in_progress" || status === "resolved" || status === "closed" ? status : "open",
    priority: priority === "low" || priority === "high" ? priority : "normal",
    assignedAdminId: strOrNull(r, "assigned_admin_id"),
    assignedDisplayName: strOrNull(r, "assigned_display_name"),
    assignedEmail: strOrNull(r, "assigned_email"),
    createdAt: str(r, "created_at"),
    updatedAt: str(r, "updated_at"),
    requesterUserId: str(r, "requester_user_id"),
    requesterDisplayName: strOrNull(r, "requester_display_name"),
    requesterEmail: strOrNull(r, "requester_email"),
  };
}

function mapComplaint(raw: unknown): ConsoleComplaintRow | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r, "id");
  if (!id) return null;
  const ctx = str(r, "context");
  const status = str(r, "status");
  return {
    id,
    subject: str(r, "subject"),
    body: str(r, "body"),
    context:
      ctx === "message" || ctx === "caregiver" || ctx === "veterinarian" || ctx === "user" ? ctx : "other",
    status:
      status === "reviewing" || status === "resolved" || status === "dismissed" ? status : "pending",
    resolutionNote: strOrNull(r, "resolution_note"),
    relatedThreadId: strOrNull(r, "related_thread_id"),
    relatedMessageId: strOrNull(r, "related_message_id"),
    createdAt: str(r, "created_at"),
    updatedAt: str(r, "updated_at"),
    complainantUserId: str(r, "complainant_user_id"),
    complainantDisplayName: strOrNull(r, "complainant_display_name"),
    complainantEmail: strOrNull(r, "complainant_email"),
    accusedUserId: strOrNull(r, "accused_user_id"),
    accusedDisplayName: strOrNull(r, "accused_display_name"),
    accusedEmail: strOrNull(r, "accused_email"),
  };
}

export async function fetchConsoleSupportTickets(
  supabase: SC,
  filters: { status?: string; assignedTo?: string; limit?: number; offset?: number } = {},
): Promise<ConsolePagedResult<ConsoleSupportTicketRow>> {
  const res = await supabase.rpc("console_list_support_tickets", {
    p_status: filters.status && filters.status !== "all" ? filters.status : null,
    p_assigned_to: filters.assignedTo ?? null,
    p_limit: filters.limit ?? 50,
    p_offset: filters.offset ?? 0,
  });
  const data = throwIfError(res);
  const r = asRecord(data) ?? {};
  return {
    total: num(r, "total"),
    rows: asArray(r.rows).map(mapTicket).filter((x): x is ConsoleSupportTicketRow => x !== null),
  };
}

export async function consoleUpdateSupportTicket(
  supabase: SC,
  input: {
    ticketId: string;
    status?: ConsoleSupportTicketRow["status"];
    assignedAdminId?: string | null;
    priority?: ConsoleSupportTicketRow["priority"];
    note?: string;
  },
): Promise<void> {
  const { error } = await supabase.rpc("console_update_support_ticket", {
    p_ticket_id: input.ticketId,
    p_status: input.status ?? null,
    p_assigned_admin_id: input.assignedAdminId ?? null,
    p_priority: input.priority ?? null,
    p_note: input.note ?? null,
  });
  if (error) throw new Error(error.message);
}

export async function fetchConsoleComplaints(
  supabase: SC,
  filters: { status?: string; limit?: number; offset?: number } = {},
): Promise<ConsolePagedResult<ConsoleComplaintRow>> {
  const res = await supabase.rpc("console_list_complaints", {
    p_status: filters.status && filters.status !== "all" ? filters.status : null,
    p_limit: filters.limit ?? 50,
    p_offset: filters.offset ?? 0,
  });
  const data = throwIfError(res);
  const r = asRecord(data) ?? {};
  return {
    total: num(r, "total"),
    rows: asArray(r.rows).map(mapComplaint).filter((x): x is ConsoleComplaintRow => x !== null),
  };
}

export async function consoleUpdateComplaint(
  supabase: SC,
  input: {
    complaintId: string;
    status?: ConsoleComplaintRow["status"];
    resolutionNote?: string;
  },
): Promise<void> {
  const { error } = await supabase.rpc("console_update_complaint", {
    p_complaint_id: input.complaintId,
    p_status: input.status ?? null,
    p_resolution_note: input.resolutionNote ?? null,
  });
  if (error) throw new Error(error.message);
}
