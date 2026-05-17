import type { Metadata } from "next";
import { CaregiverTrustView } from "@/components/caregiver-panel/CaregiverTrustView";

export const metadata: Metadata = {
  title: "Güven — Bakıcı paneli",
  description: "Doğrulama belgeleri ve güven rozetleri.",
};

export default function BakiciGuvenPage() {
  return <CaregiverTrustView />;
}
