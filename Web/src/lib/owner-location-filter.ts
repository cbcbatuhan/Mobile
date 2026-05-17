import type { Caregiver, Veterinarian } from "@/types/owner-panel";

function locationScore(
  city: string,
  district: string,
  ownerCity: string,
  ownerDistrict: string,
): number {
  const oc = ownerCity.trim().toLocaleLowerCase("tr-TR");
  const od = ownerDistrict.trim().toLocaleLowerCase("tr-TR");
  const c = city.trim().toLocaleLowerCase("tr-TR");
  const d = district.trim().toLocaleLowerCase("tr-TR");
  let s = 0;
  if (c === oc) s += 10;
  if (d === od) s += 5;
  return s;
}

/** Aynı il / ilçe profiline yakın kayıtlar önce gelir */
export function sortVeterinariansByOwnerLocation(
  vets: Veterinarian[],
  ownerCity: string,
  ownerDistrict: string,
): Veterinarian[] {
  return [...vets].sort((a, b) => {
    const diff =
      locationScore(b.city, b.district, ownerCity, ownerDistrict) -
      locationScore(a.city, a.district, ownerCity, ownerDistrict);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name, "tr");
  });
}

export function sortCaregiversByOwnerLocation(
  caregivers: Caregiver[],
  ownerCity: string,
  ownerDistrict: string,
): Caregiver[] {
  return [...caregivers].sort((a, b) => {
    const diff =
      locationScore(b.city, b.district, ownerCity, ownerDistrict) -
      locationScore(a.city, a.district, ownerCity, ownerDistrict);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name, "tr");
  });
}
