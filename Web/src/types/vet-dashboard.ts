/** Veteriner `get_veterinarian_dashboard_summary` RPC yanıtı — istemci DTO’ları. */

export type VetDashboardRecentPatient = {
  routePatientId: string;
  clinicRecordId: string;
  linkedPetId: string | null;
  displayName: string;
  species: string;
  ownerDisplayName: string;
  createdAt: string;
  isCritical: boolean;
};

export type VetDashboardSystemNotice = {
  id: string;
  title: string;
  body: string;
  priority: "info" | "warning" | "urgent";
  publishedAt: string;
};

export type VetDashboardIncomingMessage = {
  threadId: string;
  senderName: string;
  preview: string;
  sentAt: string;
  petName: string;
};
