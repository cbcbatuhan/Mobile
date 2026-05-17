"use client";

import type { ReactNode } from "react";
import { CaregiverLayoutClient } from "@/components/caregiver-panel/CaregiverLayoutClient";

export function CaregiverPanelLayout({ children }: { children: ReactNode }) {
  return <CaregiverLayoutClient>{children}</CaregiverLayoutClient>;
}
