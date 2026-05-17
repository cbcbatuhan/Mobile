import type { Metadata } from "next";
import { CaregiverServicesView } from "@/components/caregiver-panel/CaregiverServicesView";

export const metadata: Metadata = {
  title: "Hizmetler — Bakıcı paneli",
  description: "Sunulan bakım hizmetleri ve fiyatlandırma.",
};

export default function BakiciHizmetlerPage() {
  return <CaregiverServicesView />;
}
