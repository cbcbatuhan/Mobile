export type VetAppointmentRequestStatus = "pending" | "confirmed" | "rejected" | "cancelled";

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
