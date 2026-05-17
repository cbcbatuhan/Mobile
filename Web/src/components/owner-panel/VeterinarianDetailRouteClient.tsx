"use client";

import { useMemo } from "react";
import { VeterinarianPublicDetailView } from "@/components/owner-panel/VeterinarianPublicDetailView";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { getEffectivePlanType } from "@/lib/plan-gating";

export function VeterinarianDetailRouteClient({ vetId }: { vetId: string }) {
  const planType = useUserSessionStore((s) => s.planType);
  const locked = useMemo(() => getEffectivePlanType({ planType }) !== "premium", [planType]);
  return <VeterinarianPublicDetailView vetUserId={vetId} locked={locked} />;
}
