import type { Metadata } from "next";
import { VeterinarianDashboardView } from "@/components/veterinarian-panel/VeterinarianDashboardView";

export const metadata: Metadata = {
  title: "Veteriner paneli — AnimaBuddy",
  description: "Günlük operasyon, randevu ve aşı yönetimi",
};

export default function VeterinerPanelPage() {
  return <VeterinarianDashboardView />;
}
