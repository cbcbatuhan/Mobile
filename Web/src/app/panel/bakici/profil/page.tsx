import type { Metadata } from "next";
import { CaregiverProfileView } from "@/components/caregiver-panel/CaregiverProfileView";

export const metadata: Metadata = {
  title: "Profil — Bakıcı paneli",
  description: "Bakıcı profil bilgileri ve güven alanları.",
};

export default function BakiciProfilPage() {
  return <CaregiverProfileView />;
}
