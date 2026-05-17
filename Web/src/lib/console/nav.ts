import type { ConsoleNavItem } from "@/types/console";

export const CONSOLE_NAV: ConsoleNavItem[] = [
  { href: "/console", label: "Özet", feature: "dashboard", icon: "home" },
  { href: "/console/kullanicilar", label: "Kullanıcı yönetimi", feature: "users", icon: "users" },
  { href: "/console/hayvanlar", label: "Hayvan yönetimi", feature: "animals", icon: "paw" },
  { href: "/console/asilar", label: "Aşı kayıtları", feature: "vaccinations", icon: "stethoscope" },
  { href: "/console/veteriner-basvurulari", label: "Veteriner doğrulama", feature: "vet_verification", icon: "stethoscope" },
  { href: "/console/bakici-basvurulari", label: "Bakıcı denetimi", feature: "caregiver_verification", icon: "shield" },
  { href: "/console/yorumlar", label: "Yorum moderasyonu", feature: "reviews", icon: "flag" },
  { href: "/console/mesajlar", label: "Mesaj denetimi", feature: "messages_moderation", icon: "chat" },
  { href: "/console/raporlar", label: "Raporlama ve analiz", feature: "reports", icon: "chart" },
  { href: "/console/bildirimler", label: "Bildirim yönetimi", feature: "notifications", icon: "bell" },
  { href: "/console/destek", label: "Destek talepleri", feature: "support_tickets", icon: "lifebuoy" },
  { href: "/console/sikayetler", label: "Şikayet yönetimi", feature: "complaints", icon: "flag" },
  { href: "/console/baglanti-istekleri", label: "Bağlantı istekleri", feature: "connection_requests", icon: "link" },
  { href: "/console/rozetler", label: "Rozet yönetimi", feature: "badges", icon: "award" },
  { href: "/console/icerik", label: "İçerik / SSS", feature: "content_faq", icon: "book" },
  { href: "/console/veri-aktarma", label: "Veri dışa aktarma", feature: "data_export", icon: "download" },
  { href: "/console/ayarlar", label: "Sistem ve güvenlik", feature: "settings", icon: "cog" },
];
