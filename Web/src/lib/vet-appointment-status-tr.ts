import type { VetAppointmentRequestStatus } from "@/types/veterinarian-panel";

const LABELS: Record<VetAppointmentRequestStatus, string> = {
  confirmed: "Onaylandı",
  cancelled: "İptal edildi",
  pending: "Bekliyor",
  rejected: "Reddedildi",
};

/** Randevu talep durumunu kullanıcı arayüzünde Türkçe gösterir. */
export function vetAppointmentStatusLabelTr(status: VetAppointmentRequestStatus): string {
  return LABELS[status] ?? status;
}
