import type { VetAppointmentRequestStatus } from "@/types/veterinarian-panel";

/** Hayvan sahibi ↔ veteriner paneli arasında senkron randevu kaydı (mock kalıcı) */
export type SharedOwnerAppointment = {
  id: string;
  vetId: string;
  vetDisplayName: string;
  ownerAnimaBuddyId: string;
  ownerDisplayName: string;
  ownerPhone: string;
  petId: string;
  petName: string;
  date: string;
  timeLabel: string;
  endTimeLabel: string;
  reason: string;
  description: string;
  status: VetAppointmentRequestStatus;
  createdAt: string;
};
