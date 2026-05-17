import type { ReactNode } from "react";
import { VeterinarianLayoutClient } from "@/components/veterinarian-panel/VeterinarianLayoutClient";

export default function VeterinerPanelLayout({ children }: { children: ReactNode }) {
  return <VeterinarianLayoutClient>{children}</VeterinarianLayoutClient>;
}
