import type { VeterinarianWorkingHours } from "@/types/onboarding";

/** 30 dakikalık aralıklarla 00:00 … 23:30 */
export const TIME_SLOT_OPTIONS: { value: string; label: string }[] = (() => {
  const out: { value: string; label: string }[] = [];
  for (let h = 0; h < 24; h += 1) {
    for (const m of [0, 30]) {
      const hh = String(h).padStart(2, "0");
      const mm = String(m).padStart(2, "0");
      const v = `${hh}:${mm}`;
      out.push({ value: v, label: v });
    }
  }
  return out;
})();

const slotSet = new Set(TIME_SLOT_OPTIONS.map((o) => o.value));

export function isValidTimeSlot(value: string): boolean {
  return slotSet.has(value);
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return NaN;
  return h * 60 + m;
}

/** Çalışma saatleri doğrulaması; hata yoksa `null` */
export function validateVeterinarianWorkingHours(
  w: VeterinarianWorkingHours,
): string | null {
  if (!isValidTimeSlot(w.weekday.start) || !isValidTimeSlot(w.weekday.end)) {
    return "Hafta içi için geçerli başlangıç ve bitiş saati seçin.";
  }
  if (toMinutes(w.weekday.end) <= toMinutes(w.weekday.start)) {
    return "Hafta içi bitiş saati, başlangıç saatinden sonra olmalıdır.";
  }
  if (w.weekend.closed) {
    return null;
  }
  if (!isValidTimeSlot(w.weekend.start) || !isValidTimeSlot(w.weekend.end)) {
    return "Hafta sonu açıkken geçerli başlangıç ve bitiş saati seçin.";
  }
  if (toMinutes(w.weekend.end) <= toMinutes(w.weekend.start)) {
    return "Hafta sonu bitiş saati, başlangıç saatinden sonra olmalıdır.";
  }
  return null;
}

export function defaultVeterinarianWorkingHours(): VeterinarianWorkingHours {
  return {
    weekday: { start: "09:00", end: "18:00" },
    weekend: { closed: true, start: "10:00", end: "14:00" },
  };
}

/** Mock / özet metin üretimi */
export function summarizeWorkingHours(w: VeterinarianWorkingHours): string {
  const wd = `Hafta içi ${w.weekday.start}–${w.weekday.end}`;
  if (w.weekend.closed) {
    return `${wd}; hafta sonu kapalı`;
  }
  return `${wd}; hafta sonu ${w.weekend.start}–${w.weekend.end}`;
}

/** Veteriner paneli: kısa, okunaklı tek satır özet */
export function formatVetPanelWorkingHours(w: VeterinarianWorkingHours): string {
  const wd = `Hafta içi: ${w.weekday.start} - ${w.weekday.end}`;
  if (w.weekend.closed) {
    return `${wd} / Hafta sonu: kapalı`;
  }
  return `${wd} / Hafta sonu: ${w.weekend.start} - ${w.weekend.end}`;
}
