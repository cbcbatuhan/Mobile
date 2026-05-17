import { addMonthsIso } from "@/lib/vaccination-dates";

/** Aşı türü metnine göre tipik yenileme aralığı (ay); bilinmiyorsa 12 ay. */
export function suggestIntervalMonths(vaccineType: string): number {
  const t = vaccineType.toLowerCase();
  if (t.includes("kuduz")) return 12;
  if (t.includes("karma") || t.includes("dhppi") || t.includes("fvrcp")) return 12;
  if (t.includes("felv") || t.includes("lösemi")) return 12;
  if (t.includes("bordetella")) return 12;
  if (t.includes("parazit")) return 3;
  if (t.includes("mikroçip")) return 0;
  return 12;
}

export function suggestNextDueDate(
  applicationDate: string,
  vaccineType: string,
  explicitIntervalMonths: number | null,
): string | null {
  const months = explicitIntervalMonths ?? suggestIntervalMonths(vaccineType);
  if (months <= 0) return null;
  return addMonthsIso(applicationDate, months);
}
