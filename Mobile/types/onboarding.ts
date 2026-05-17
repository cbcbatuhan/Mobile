export type UserRole = "veteriner" | "bakici" | "hayvan_sahibi";

export const ROLE_ORDER: UserRole[] = ["veteriner", "bakici", "hayvan_sahibi"];

export const ROLE_LABELS: Record<UserRole, { title: string; description: string }> = {
  veteriner: {
    title: "Veteriner",
    description: "Klinik ve mesleki bilgilerinizi paylaşarak güvenilir iletişim kurun.",
  },
  bakici: {
    title: "Bakıcı",
    description: "Bakım hizmetlerinizi düzenli ve anlaşılır şekilde sunun.",
  },
  hayvan_sahibi: {
    title: "Hayvan Sahibi",
    description: "Dostunuzun bakım yolculuğunu tek yerden takip edin.",
  },
};
