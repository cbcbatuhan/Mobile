import { create } from "zustand";
import { ROLE_ORDER, type UserRole } from "@/types/onboarding";

type OnboardingFlowState = {
  selectedRoles: UserRole[];
  onboardingQueue: UserRole[];
  activeQueueIndex: number;
  toggleRole: (role: UserRole) => void;
  setSelectedRoles: (roles: UserRole[]) => void;
  resetFlow: () => void;
  /** Kayıt sonrası: yalnızca veteriner onboarding kuyruğuna alınır (web ile aynı). */
  beginOnboardingQueue: (enrolled: UserRole[]) => void;
  advanceQueue: () => UserRole | null;
  currentQueueRole: () => UserRole | null;
};

export const useOnboardingFlowStore = create<OnboardingFlowState>((set, get) => ({
  selectedRoles: [],
  onboardingQueue: [],
  activeQueueIndex: 0,

  toggleRole: (role) =>
    set((state) => {
      const has = state.selectedRoles.includes(role);
      if (has) {
        if (state.selectedRoles.length <= 1) return state;
        return { selectedRoles: state.selectedRoles.filter((r) => r !== role) };
      }
      if (state.selectedRoles.length >= 3) return state;
      return { selectedRoles: [...state.selectedRoles, role] };
    }),

  setSelectedRoles: (roles) => set({ selectedRoles: roles }),

  resetFlow: () =>
    set({
      selectedRoles: [],
      onboardingQueue: [],
      activeQueueIndex: 0,
    }),

  beginOnboardingQueue: (enrolled) => {
    const queue = ROLE_ORDER.filter((r) => enrolled.includes(r) && r === "veteriner");
    set({ onboardingQueue: queue, activeQueueIndex: 0, selectedRoles: enrolled });
  },

  advanceQueue: () => {
    const { onboardingQueue, activeQueueIndex } = get();
    const nextIndex = activeQueueIndex + 1;
    if (nextIndex < onboardingQueue.length) {
      set({ activeQueueIndex: nextIndex });
      return onboardingQueue[nextIndex];
    }
    set({ onboardingQueue: [], activeQueueIndex: 0 });
    return null;
  },

  currentQueueRole: () => {
    const { onboardingQueue, activeQueueIndex } = get();
    return onboardingQueue[activeQueueIndex] ?? null;
  },
}));
