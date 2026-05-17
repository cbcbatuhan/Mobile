import { create } from "zustand";
import type { UserRole } from "@/types/onboarding";
import type { PlanType } from "@/types/plan";

export type VeterinarianAccessState = "pending" | "approved" | "rejected";
export type CaregiverAccessState = "pending" | "approved" | "rejected";

export type SessionSnapshot = {
  email: string;
  enrolledRoles: UserRole[];
  roleSetupComplete: Partial<Record<UserRole, boolean>>;
  veterinarianAccessStatus: VeterinarianAccessState | null;
  caregiverAccessStatus: CaregiverAccessState | null;
  planType: PlanType;
};

type SessionStore = SessionSnapshot & {
  isHydrated: boolean;
  isLoggedIn: boolean;
  activeRole: UserRole | null;
  setHydrated: (value: boolean) => void;
  setActiveRole: (role: UserRole) => void;
  applySnapshot: (snapshot: SessionSnapshot) => void;
  reset: () => void;
};

const initialState = {
  isHydrated: false,
  isLoggedIn: false,
  email: "",
  enrolledRoles: [] as UserRole[],
  activeRole: null as UserRole | null,
  roleSetupComplete: {} as Partial<Record<UserRole, boolean>>,
  veterinarianAccessStatus: null as VeterinarianAccessState | null,
  caregiverAccessStatus: null as CaregiverAccessState | null,
  planType: "free" as PlanType,
};

export const useSessionStore = create<SessionStore>((set, get) => ({
  ...initialState,
  setHydrated: (value) => set({ isHydrated: value }),
  setActiveRole: (role) => {
    const { enrolledRoles } = get();
    if (!enrolledRoles.includes(role)) return;
    set({ activeRole: role });
  },
  applySnapshot: (snapshot) => {
    const enrolledRoles = snapshot.enrolledRoles;
    set({
      ...snapshot,
      isLoggedIn: true,
      activeRole: enrolledRoles.length === 1 ? enrolledRoles[0] : get().activeRole,
    });
  },
  reset: () => set({ ...initialState, isHydrated: true }),
}));
