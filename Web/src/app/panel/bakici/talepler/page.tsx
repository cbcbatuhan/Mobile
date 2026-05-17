import type { Metadata } from "next";
import { CaregiverRequestsView } from "@/components/caregiver-panel/CaregiverRequestsView";

export const metadata: Metadata = {
  title: "Talepler — Bakıcı paneli",
  description: "Bakım talepleri listesi.",
};

export default function BakiciTaleplerPage() {
  return <CaregiverRequestsView />;
}
