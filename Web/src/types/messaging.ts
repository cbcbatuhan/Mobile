export type MessageThreadKind = "vet_owner" | "caregiver_owner";

export type PanelMessageThreadSummary = {
  /** Liste anahtarı: gerçek thread uuid veya `pending:kind:partnerId`. */
  id: string;
  /** `message_threads.id`; bağlantı var ama thread yoksa null (ilk yüklemede ensure_message_thread). */
  threadId: string | null;
  kind: MessageThreadKind;
  partnerUserId: string;
  partnerName: string;
  petId: string | null;
  petName: string;
  lastMessagePreview: string;
  lastMessageAt: string;
  unreadCount: number;
  hasAttachment?: boolean;
};

export type ChatMessageRow = {
  id: string;
  threadId: string;
  senderUserId: string;
  body: string;
  sentAt: string;
  attachmentStoragePath: string | null;
  attachmentMimeType: string | null;
  attachmentOriginalName: string | null;
};

export type CareProposalRow = {
  id: string;
  status: string;
  ownerUserId: string;
  caregiverUserId: string;
  petId: string;
  petName: string;
  ownerName: string;
  ownerCity: string;
  ownerDistrict: string;
  serviceKind: string;
  durationHours: number;
  priceTrySnapshot: string;
  proposedStartAt: string;
  detail: string;
  createdAt: string;
};
