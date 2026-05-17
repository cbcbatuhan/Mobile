import type { PlanType } from "@/types/plan";

export type { PlanType };

/** Persist / eski oturumlarda `planType` yoksa Free kabul edilir. */
export function getEffectivePlanType(s: { planType?: PlanType | null }): PlanType {
  return s.planType === "premium" ? "premium" : "free";
}

/**
 * `subscriptions.plan_type` (Supabase) ile ayarlar/demo için `useUserPlanRegistryStore` override’ı.
 * Abonelik Premium ise yerelde kalmış `free` override yok sayılır; çoklu hayvan vb. kısıtlar doğru açılır.
 */
export function mergeSubscriptionPlanWithLocalOverride(
  dbPlan: PlanType,
  localOverride: PlanType | undefined,
): PlanType {
  if (dbPlan === "premium") return "premium";
  return localOverride ?? "free";
}

/**
 * Oturumdaki kullanıcının etkin paketi (Free/Premium).
 * Üst seviye `useUserSessionStore` import’u döngüye yol açmaması için lazy `require` kullanılır.
 */
export function getLoggedInUserEffectivePlanType(): PlanType {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { useUserSessionStore } = require("@/stores/useUserSessionStore") as typeof import("@/stores/useUserSessionStore");
  return getEffectivePlanType({ planType: useUserSessionStore.getState().planType });
}

export type OwnerUpsellFeature =
  | "second_pet"
  | "messages"
  | "owner_appointments"
  | "owner_care_requests"
  | "vet_connection"
  | "directory_detail"
  | "advanced_search"
  | "appointments_cap"
  | "vaccination_secondary_pet"
  | "owner_panel_premium"
  | "generic";

const COPY: Record<
  OwnerUpsellFeature,
  { title: string; description: string }
> = {
  second_pet: {
    title: "İkinci hayvan için Premium",
    description:
      "Free pakette yalnızca 1 hayvan profili oluşturabilirsiniz. Tüm dostlarınızı tek hesapta yönetmek için Premium’a yükseltin.",
  },
  messages: {
    title: "Mesajlaşma Premium’da",
    description:
      "Free pakette mesajlaşma kapalıdır. Bakıcı ve veterinerlerle güvenli mesajlaşma ve sınırsız konuşma için Premium’a geçin.",
  },
  owner_appointments: {
    title: "Randevular Premium’da",
    description:
      "Free pakette veteriner randevusu oluşturamaz ve randevu listesini yönetemezsiniz. Bağlı kliniklerle talep ve takvim için Premium’a yükseltin.",
  },
  owner_care_requests: {
    title: "Bakım talepleri Premium’da",
    description:
      "Free pakette bakıcı bakım taleplerini görüntüleyemez ve yönetemezsiniz. Evde bakım hattını açmak için Premium’a geçin.",
  },
  vet_connection: {
    title: "Veteriner bağlantısı Premium’da",
    description:
      "Free pakette veteriner ile uygulama içi bağlantı kuramazsınız. Ortak aşı takibi ve klinik hattı için Premium’a yükseltin.",
  },
  directory_detail: {
    title: "Detaylı profiller Premium’da",
    description:
      "Free pakette rehber listesi ve yakınlık sıralaması görünür; tam profil, yorumlar, rozetler ve gelişmiş bilgiler Premium ile açılır.",
  },
  advanced_search: {
    title: "Gelişmiş arama Premium’da",
    description:
      "Metin araması, gelişmiş filtreler ve detaylı eşleştirme Premium üyelerine özeldir.",
  },
  appointments_cap: {
    title: "Randevu limiti",
    description:
      "Free pakette aynı anda yalnızca sınırlı sayıda aktif randevu talebi oluşturabilirsiniz. Sınırsız randevu için Premium’a geçin.",
  },
  vaccination_secondary_pet: {
    title: "Bu hayvanın aşı yönetimi Premium’da",
    description:
      "Free pakette aşı takvimi ve kart yönetimi yalnızca ilk hayvanınız için açıktır. Tüm hayvanlar için Premium’a yükseltin.",
  },
  owner_panel_premium: {
    title: "Premium’a geçin",
    description:
      "Free pakette 1 hayvan profili, temel takip ve sınırlı randevu vardır; mesajlaşma, veteriner bağlantısı ve gelişmiş özellikler Premium ile açılır. Aşağıdaki listeden farkları görebilir, paketi panelden yükseltebilirsiniz.",
  },
  generic: {
    title: "Bu özellik Premium’da",
    description: "AnimaBuddy Premium ile tüm özelliklere sınırsız erişin; reklamsız deneyim ve öncelikli destek dahildir.",
  },
};

export function getOwnerUpsellCopy(feature: OwnerUpsellFeature) {
  return COPY[feature] ?? COPY.generic;
}

/** Free: eşzamanlı aktif randevu (bekleyen + gelecekte onaylı) üst sınırı */
export const FREE_OWNER_ACTIVE_APPOINTMENT_MAX = 1;
