import type { ReactNode } from "react";
import { CaregiverPanelLayout } from "@/components/caregiver-panel/CaregiverPanelLayout";

export default function BakiciPanelLayout({ children }: { children: ReactNode }) {
  return <CaregiverPanelLayout>{children}</CaregiverPanelLayout>;
}
