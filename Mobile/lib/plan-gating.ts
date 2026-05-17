import type { PlanType } from "@/types/plan";

export function getEffectivePlanType(s: { planType?: PlanType | null }): PlanType {
  return s.planType === "premium" ? "premium" : "free";
}
