import { createContext, useContext, type ReactNode } from "react";
import { useOwnerDiscover, type DiscoverSegment } from "@/hooks/useOwnerDiscover";
import type { Caregiver, OwnerProfile, Veterinarian } from "@/types/owner-panel";
import type {
  OwnerPendingOutgoingRequest,
  VetToOwnerConnectionInvite,
} from "@/types/vet-connections";

type OwnerDiscoverContextValue = {
  segment: DiscoverSegment;
  setSegment: (s: DiscoverSegment) => void;
  profile: OwnerProfile | null;
  veterinarians: Veterinarian[];
  caregivers: Caregiver[];
  linkedVets: Veterinarian[];
  linkedIds: Set<string>;
  pendingVetIds: Set<string>;
  pendingOutgoing: OwnerPendingOutgoingRequest[];
  vetInvites: VetToOwnerConnectionInvite[];
  favoriteVetIds: string[];
  favoriteCgIds: string[];
  favoriteVets: Veterinarian[];
  favoriteCaregivers: Caregiver[];
  favoriteVetPending: Record<string, boolean>;
  favoriteCgPending: Record<string, boolean>;
  actionBusy: string | null;
  actionError: string | null;
  setActionError: (msg: string | null) => void;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  getVet: (id: string) => Veterinarian | undefined;
  getCaregiver: (id: string) => Caregiver | undefined;
  isPremium: boolean;
  sendVetConnectionRequest: (vetUserId: string) => Promise<string | null>;
  sendVetConnectionByAnimaBuddyId: (rawAnimaBuddyId: string) => Promise<string | null>;
  cancelVetConnectionRequest: (vetUserId: string) => Promise<string | null>;
  removeLinkedVeterinarian: (vetUserId: string) => Promise<string | null>;
  acceptVetInvite: (inviteId: string) => Promise<string | null>;
  declineVetInvite: (inviteId: string) => Promise<string | null>;
  toggleFavoriteVeterinarian: (vetId: string) => Promise<string | null>;
  toggleFavoriteCaregiver: (caregiverId: string) => Promise<string | null>;
};

const OwnerDiscoverContext = createContext<OwnerDiscoverContextValue | null>(null);

export function OwnerDiscoverProvider({ children }: { children: ReactNode }) {
  const value = useOwnerDiscover();
  return <OwnerDiscoverContext.Provider value={value}>{children}</OwnerDiscoverContext.Provider>;
}

export function useOwnerDiscoverContext(): OwnerDiscoverContextValue {
  const ctx = useContext(OwnerDiscoverContext);
  if (!ctx) throw new Error("useOwnerDiscoverContext OwnerDiscoverProvider içinde kullanılmalı.");
  return ctx;
}
