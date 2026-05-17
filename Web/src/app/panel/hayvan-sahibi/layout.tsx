import type { Metadata } from "next";
import { OwnerPanelLayout } from "@/components/owner-panel/OwnerPanelLayout";

export const metadata: Metadata = {
  title: "Hayvan sahibi paneli — AnimaBuddy",
  description: "Evcil hayvanlarınızı, mesajlarınızı ve hesap ayarlarınızı tek yerden yönetin.",
};

export default function HayvanSahibiPanelLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <OwnerPanelLayout>{children}</OwnerPanelLayout>;
}
