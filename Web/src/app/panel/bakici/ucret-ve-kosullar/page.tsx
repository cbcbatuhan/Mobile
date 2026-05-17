import type { Metadata } from "next";
import { CaregiverPricingView } from "@/components/caregiver-panel/CaregiverPricingView";

export const metadata: Metadata = {
  title: "Ücret ve koşullar — Bakıcı paneli",
  description: "Genel ücret notları, hayvan tercihleri ve hizmet alanı.",
};

export default function BakiciUcretVeKosullarPage() {
  return <CaregiverPricingView />;
}
