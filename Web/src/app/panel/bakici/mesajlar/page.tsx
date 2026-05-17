import type { Metadata } from "next";
import { CaregiverMessagesView } from "@/components/caregiver-panel/CaregiverMessagesView";

export const metadata: Metadata = {
  title: "Mesajlar — Bakıcı paneli",
  description: "Sahiplerle mesajlaşma özeti.",
};

export default function BakiciMesajlarPage() {
  return <CaregiverMessagesView />;
}
