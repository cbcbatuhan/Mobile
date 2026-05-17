import type { Metadata } from "next";
import { CaregiverSettingsView } from "@/components/caregiver-panel/CaregiverSettingsView";

export const metadata: Metadata = {
  title: "Ayarlar — Bakıcı paneli",
  description: "Bildirimler ve hesap yönetimi.",
};

export default function BakiciAyarlarPage() {
  return <CaregiverSettingsView />;
}
