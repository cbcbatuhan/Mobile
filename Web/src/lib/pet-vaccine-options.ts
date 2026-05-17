/** Ön tanımlı aşı adları — liste kutusunda kaydırarak seçim için kullanılır. */
export const PET_VACCINE_PRESET_LABELS = [
  "Karma (FVRCP — kedi)",
  "Karma (DHPPi — köpek)",
  "Kuduz",
  "Lösemi (FeLV)",
  "Bordetella / KC",
  "Bronşin",
  "İç / dış parazit (profilaksi)",
  "Mikroçip / kayıt",
] as const;

export const PET_VACCINE_OTHER_VALUE = "__diger__";

export function isPresetVaccineLabel(label: string): boolean {
  return (PET_VACCINE_PRESET_LABELS as readonly string[]).includes(label);
}
