/** Takvim ve durum hesapları — yerel gün (yyyy-MM-dd), saat dilimi kayması olmaması için parse güvenli. */

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map((x) => Number(x));
  return new Date(y, (m || 1) - 1, d || 1);
}

export function toIsoDateInLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function todayIsoLocal(): string {
  return toIsoDateInLocal(new Date());
}

export function addMonthsIso(iso: string, months: number): string {
  const d = parseIsoDate(iso);
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  if (d.getDate() < day) {
    d.setDate(0);
  }
  return toIsoDateInLocal(d);
}

export function daysFromToIso(fromIso: string, toIso: string): number {
  const a = parseIsoDate(fromIso).setHours(0, 0, 0, 0);
  const b = parseIsoDate(toIso).setHours(0, 0, 0, 0);
  return Math.round((b - a) / 86400000);
}
