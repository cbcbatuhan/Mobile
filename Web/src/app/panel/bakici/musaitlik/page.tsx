import type { Metadata } from "next";
import { CaregiverAvailabilityView } from "@/components/caregiver-panel/CaregiverAvailabilityView";

export const metadata: Metadata = {
  title: "Müsaitlik — Bakıcı paneli",
  description: "Bakıcı müsaitlik takvimi.",
};

export default function BakiciMusaitlikPage() {
  return <CaregiverAvailabilityView />;
}
