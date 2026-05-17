import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { PlanType } from "@/types/plan";
import { normalizePlanEmail } from "@/lib/normalize-plan-email";

type State = {
  /** Küçük harf e-posta → admin veya kullanıcı tarafından son yazılan paket */
  overrides: Record<string, PlanType>;
  setOverride: (emailNormalized: string, plan: PlanType) => void;
};

export const useUserPlanRegistryStore = create<State>()(
  persist(
    (set) => ({
      overrides: {},
      setOverride: (emailNormalized, plan) =>
        set((s) => ({
          overrides: { ...s.overrides, [emailNormalized]: plan },
        })),
    }),
    {
      name: "animabuddy-user-plan-registry",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ overrides: s.overrides }),
    },
  ),
);

export function getEffectivePlanForConsoleUser(
  email: string,
  catalogPlanType: PlanType,
  overrides: Record<string, PlanType>,
): PlanType {
  const k = normalizePlanEmail(email);
  const o = overrides[k];
  return o ?? catalogPlanType;
}
