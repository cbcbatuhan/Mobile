/**
 * Mock panellerde kullanılan örnek AnimaBuddy kimlikleri.
 * Üretimde veritabanı: "AB-" + 8 büyük harf veya rakam (ör. AB-XK7QP9M2), benzersiz.
 */
export const MOCK_OWNER_ANIMABUDDY_ID = "AB-AYSYIL12";
export const MOCK_CAREGIVER_ANIMABUDDY_ID = "AB-ZEYNPK01";
export const MOCK_VET_ANIMABUDDY_ID = "AB-VETDMO01";

const CHARSET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

/** Mock demo için AB- + 8 rastgele büyük harf/rakam. */
export function createAnimaBuddyId(): string {
  let s = "";
  for (let i = 0; i < 8; i += 1) {
    s += CHARSET.charAt(Math.floor(Math.random() * CHARSET.length));
  }
  return `AB-${s}`;
}
