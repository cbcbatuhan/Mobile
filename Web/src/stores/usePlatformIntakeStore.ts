import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { PlatformComplaint, SupportTicket } from "@/types/platform-intake";
function newId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

type PlatformIntakeState = {
  supportTickets: SupportTicket[];
  complaints: PlatformComplaint[];
  addSupportTicket: (input: Omit<SupportTicket, "id" | "createdAt" | "status">) => void;
  addComplaint: (input: Omit<PlatformComplaint, "id" | "createdAt">) => void;
};

export const usePlatformIntakeStore = create<PlatformIntakeState>()(
  persist(
    (set) => ({
      supportTickets: [],
      complaints: [],

      addSupportTicket: (input) =>
        set((s) => ({
          supportTickets: [
            {
              ...input,
              id: newId("dst"),
              createdAt: new Date().toISOString(),
              status: "acik",
            },
            ...s.supportTickets,
          ],
        })),

      addComplaint: (input) =>
        set((s) => ({
          complaints: [
            {
              ...input,
              id: newId("skp"),
              createdAt: new Date().toISOString(),
            },
            ...s.complaints,
          ],
        })),
    }),
    {
      name: "animabuddy-platform-intake",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ supportTickets: s.supportTickets, complaints: s.complaints }),
    },
  ),
);

export function filterComplaintsForModeration(c: PlatformComplaint): boolean {
  return c.category === "yorum" || c.category === "mesaj" || c.targetKind === "yorum" || c.targetKind === "mesaj";
}
