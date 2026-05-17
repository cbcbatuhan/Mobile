import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ConsoleAuditEntry = {
  id: string;
  at: string;
  adminEmail: string;
  action: string;
  target?: string;
  meta?: string;
};

type State = {
  entries: ConsoleAuditEntry[];
  append: (entry: Omit<ConsoleAuditEntry, "id" | "at"> & { id?: string; at?: string }) => void;
  clear: () => void;
};

function randomId() {
  return `aud_${Math.random().toString(36).slice(2, 10)}`;
}

export const useConsoleAuditStore = create<State>()(
  persist(
    (set, get) => ({
      entries: [],
      append: (entry) => {
        const row: ConsoleAuditEntry = {
          id: entry.id ?? randomId(),
          at: entry.at ?? new Date().toISOString(),
          adminEmail: entry.adminEmail,
          action: entry.action,
          target: entry.target,
          meta: entry.meta,
        };
        set({ entries: [row, ...get().entries].slice(0, 500) });
      },
      clear: () => set({ entries: [] }),
    }),
    { name: "animabuddy-console-audit" },
  ),
);
