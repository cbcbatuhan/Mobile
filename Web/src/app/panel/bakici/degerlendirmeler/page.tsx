import type { Metadata } from "next";
import { CaregiverReviewsView } from "@/components/caregiver-panel/CaregiverReviewsView";

export const metadata: Metadata = {
  title: "Değerlendirmeler — Bakıcı paneli",
  description: "Yıldız puanı ve yorumlar.",
};

export default function BakiciDegerlendirmelerPage() {
  return <CaregiverReviewsView />;
}
