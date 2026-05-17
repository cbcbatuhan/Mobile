import type { Metadata } from "next";
import { CaregiverDashboardView } from "@/components/caregiver-panel/CaregiverDashboardView";

export const metadata: Metadata = {
  title: "Bakıcı paneli — AnimaBuddy",
  description: "Bakıcı paneline genel bakış.",
};

export default function BakiciPanelPage() {
  return <CaregiverDashboardView />;
}
