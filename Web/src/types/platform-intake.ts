import type { UserRole } from "@/types/onboarding";
import type { PlanType } from "@/types/plan";

export type SupportTicketPriority = "dusuk" | "normal" | "yuksek" | "acil";

export type SupportContactPreference = "email" | "telefon" | "uygulama_ici";

export type SupportTicketStatus = "acik" | "inceleniyor" | "kapandi";

export type SupportTicket = {
  id: string;
  createdAt: string;
  reporterRole: UserRole;
  reporterLabel: string;
  subject: string;
  description: string;
  priority: SupportTicketPriority;
  contactPreference: SupportContactPreference;
  status: SupportTicketStatus;
  /** Talep oluşturulduğunda kullanıcının paketi (öncelikli destek için). */
  subscriberPlan?: PlanType;
};

export type ComplaintCategory =
  | "uygunsuz_profil"
  | "yorum"
  | "mesaj"
  | "hizmet_deneyimi"
  | "diger";

export type ComplaintTargetKind = "kullanici" | "yorum" | "mesaj" | "hizmet" | "diger";

export type PlatformComplaint = {
  id: string;
  createdAt: string;
  reporterRole: UserRole;
  reporterLabel: string;
  category: ComplaintCategory;
  description: string;
  targetKind: ComplaintTargetKind;
  /** İlgili kayıt kimliği veya bağlantı metni */
  targetRef: string;
  targetSummary?: string;
  /** Yalnızca mesaj şikayetlerinde admin incelemesine giden metin */
  reportedMessageExcerpt?: string | null;
  relatedUserLabel?: string;
  attachmentDataUrl?: string | null;
  attachmentFileName?: string | null;
};
