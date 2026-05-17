/** YYYY-MM-DD — yerel takvim (UTC kayması olmadan) */
export function toIsoDateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getTodayLocalIso(): string {
  return toIsoDateLocal(new Date());
}

/** 0 = bugün, 1 = yarın (yerel gün) — yuvarlama, müsaitlik penceresinde index için */
export function dayOffsetFromTodayLocal(iso: string): number {
  const t0 = new Date();
  t0.setHours(0, 0, 0, 0);
  const t1 = new Date(iso + "T12:00:00");
  t1.setHours(0, 0, 0, 0);
  return Math.round((t1.getTime() - t0.getTime()) / 86_400_000);
}

export function formatDateTr(iso: string) {
  try {
    return new Intl.DateTimeFormat("tr-TR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(
      new Date(
        /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T12:00:00` : iso,
      ),
    );
  } catch {
    return iso;
  }
}

export function formatDateTimeTr(iso: string) {
  try {
    return new Intl.DateTimeFormat("tr-TR", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
