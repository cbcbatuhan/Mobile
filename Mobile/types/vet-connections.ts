import type { Veterinarian } from "@/types/owner-panel";

export type VetToOwnerConnectionInvite = {
  id: string;
  vetUserId: string;
  vetName: string;
  clinicName: string;
  createdAt: string;
};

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
