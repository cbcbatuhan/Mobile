import provincesJson from "@/data/turkey-provinces-districts.json";

export type TurkeyDistrict = { name: string; slug: string };
export type TurkeyProvince = {
  name: string;
  slug: string;
  plate_code: number;
  districts: TurkeyDistrict[];
};

const provinces = provincesJson as TurkeyProvince[];

const trCollator = new Intl.Collator("tr", { sensitivity: "base" });

/** Şehir (il) seçenekleri — alfabetik */
export function getTurkeyCitySelectOptions(): { value: string; label: string }[] {
  return [...provinces]
    .sort((a, b) => trCollator.compare(a.name, b.name))
    .map((p) => ({ value: p.name, label: p.name }));
}

/** Seçilen ile ait ilçe seçenekleri — alfabetik */
export function getTurkeyDistrictSelectOptions(cityName: string): { value: string; label: string }[] {
  if (!cityName.trim()) return [];
  const p = provinces.find((x) => x.name === cityName);
  if (!p) return [];
  return [...p.districts]
    .sort((a, b) => trCollator.compare(a.name, b.name))
    .map((d) => ({ value: d.name, label: d.name }));
}

/** Eski serbest metin kayıtları listede yoksa seçeneklere ekler. */
export function withLegacyLocationOption(
  options: { value: string; label: string }[],
  current: string,
): { value: string; label: string }[] {
  const trimmed = current.trim();
  if (!trimmed) return options;
  if (options.some((o) => o.value === trimmed)) return options;
  return [{ value: trimmed, label: `${trimmed} (kayıtlı)` }, ...options];
}

/** Serbest yazılmış il adını listedeki ile eşleştirir (büyük/küçük harf duyarsız). */
export function matchTurkeyCityName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const hit = provinces.find((p) => trCollator.compare(p.name, trimmed) === 0);
  return hit?.name ?? trimmed;
}
