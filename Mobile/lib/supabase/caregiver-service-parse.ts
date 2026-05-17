const STORAGE_KEY = "caregiverServiceOfferings";

const CAREGIVER_SERVICE_KINDS = [
  "home_care",
  "home_visit",
  "daily_care",
  "overnight",
  "dog_walking",
  "medication_tracking",
  "special_needs",
  "multi_pet",
  "emergency_ok",
] as const;

type CaregiverServiceKind = (typeof CAREGIVER_SERVICE_KINDS)[number];

const CAREGIVER_SERVICE_LABELS: Record<CaregiverServiceKind, string> = {
  home_care: "Evde bakım",
  home_visit: "Ev ziyareti",
  daily_care: "Günlük bakım",
  overnight: "Gece bakımı",
  dog_walking: "Köpek gezdirme",
  medication_tracking: "İlaç takibi",
  special_needs: "Özel ilgi gerektiren hayvan bakımı",
  multi_pet: "Birden fazla hayvan bakımı",
  emergency_ok: "Acil bakıma uygunluk",
};

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function bool(v: unknown): boolean {
  return v === true;
}

function parseDurationHours(o: Record<string, unknown>): number | null {
  const dh = o.durationHours ?? o.duration_hours;
  if (typeof dh === "number" && Number.isFinite(dh)) {
    const r = Math.round(dh);
    if (r >= 1 && r <= 72) return r;
    return null;
  }
  if (typeof dh === "string" && /^\d+$/.test(dh)) {
    const r = parseInt(dh, 10);
    if (r >= 1 && r <= 72) return r;
  }
  return null;
}

export type ParsedCaregiverOffering = {
  kind: CaregiverServiceKind;
  enabled: boolean;
  displayName: string;
  priceTry: string;
};

export function parseCaregiverServiceOfferings(premiumRaw: unknown): ParsedCaregiverOffering[] {
  const root = asRecord(premiumRaw);
  const map = asRecord(root?.[STORAGE_KEY]);
  return CAREGIVER_SERVICE_KINDS.map((kind) => {
    const o = asRecord(map?.[kind]) ?? {};
    return {
      kind,
      enabled: bool(o.enabled),
      displayName: str(o.displayName),
      priceTry: str(o.priceTry),
    };
  });
}

export function labelForCaregiverOffering(o: ParsedCaregiverOffering): string {
  return (o.displayName || "").trim() || CAREGIVER_SERVICE_LABELS[o.kind] || o.kind;
}

export function parseTryPrice(raw: string): number | null {
  const t = raw.replace(/\s/g, "").replace(/₺/g, "").replace(/try/gi, "");
  const n = Number.parseInt(t.replace(/\D/g, ""), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function buildCaregiverServiceSummary(premium: Record<string, unknown>): {
  labels: string[];
  priceFromLabel: string;
} {
  const offerings = parseCaregiverServiceOfferings(premium);
  const labels: string[] = [];
  const prices: number[] = [];
  for (const o of offerings) {
    if (!o.enabled) continue;
    const label = labelForCaregiverOffering(o);
    if (label) labels.push(label);
    const p = parseTryPrice(o.priceTry);
    if (p !== null) prices.push(p);
  }
  const priceFromLabel = prices.length ? `₺${Math.min(...prices)}’den` : "";
  return { labels, priceFromLabel };
}
