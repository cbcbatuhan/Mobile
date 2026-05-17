import { create } from "zustand";
import { pathForRole } from "@/lib/onboarding-routes";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { ROLE_ORDER, type UserRole } from "@/types/onboarding";

type OnboardingFlowState = {
  selectedRoles: UserRole[];
  onboardingQueue: UserRole[];
  activeQueueIndex: number;
  toggleRole: (role: UserRole) => void;
  resetFlow: () => void;
  beginOnboardingQueue: () => void;
  advanceAfterRoleOnboarding: () => { nextPath: string } | null;
};

export const ONBOARDING_COMPLETE_PATH = "/onboarding/tamamlandi";

export function getFirstOnboardingPath(selected: UserRole[]): string | null {
  const queue = ROLE_ORDER.filter((r) => selected.includes(r) && r === "veteriner");
  if (queue.length === 0) return null;
  return pathForRole(queue[0]);
}

export const useOnboardingFlowStore = create<OnboardingFlowState>((set, get) => ({
  selectedRoles: [],
  onboardingQueue: [],
  activeQueueIndex: 0,

  toggleRole: (role) =>
    set((state) => {
      const has = state.selectedRoles.includes(role);
      if (has) {
        if (state.selectedRoles.length <= 1) return state;
        return {
          selectedRoles: state.selectedRoles.filter((r) => r !== role),
        };
      }
      if (state.selectedRoles.length >= 3) return state;
      return { selectedRoles: [...state.selectedRoles, role] };
    }),

  resetFlow: () =>
    set({
      selectedRoles: [],
      onboardingQueue: [],
      activeQueueIndex: 0,
    }),

  beginOnboardingQueue: () => {
    const selected = get().selectedRoles;
    const session = useUserSessionStore.getState();
    for (const role of selected) {
      if (role === "hayvan_sahibi" || role === "bakici") {
        session.markRoleSetupComplete(role);
      }
    }
    const queue = ROLE_ORDER.filter((r) => selected.includes(r) && r === "veteriner");
    set({ onboardingQueue: queue, activeQueueIndex: 0 });
  },

  advanceAfterRoleOnboarding: () => {
    const { onboardingQueue, activeQueueIndex } = get();
    const completed = onboardingQueue[activeQueueIndex];
    if (completed) {
      useUserSessionStore.getState().markRoleSetupComplete(completed);
    }
    const nextIndex = activeQueueIndex + 1;
    if (nextIndex < onboardingQueue.length) {
      set({ activeQueueIndex: nextIndex });
      return { nextPath: pathForRole(onboardingQueue[nextIndex]) };
    }
    useUserSessionStore.getState().finishRegistrationSession();
    set({ activeQueueIndex: 0, onboardingQueue: [], selectedRoles: [] });
    return { nextPath: ONBOARDING_COMPLETE_PATH };
  },
}));

export function peekCurrentQueuePath(): string | null {
  const { onboardingQueue, activeQueueIndex } = useOnboardingFlowStore.getState();
  const role = onboardingQueue[activeQueueIndex];
  if (!role) return null;
  return pathForRole(role);
}
