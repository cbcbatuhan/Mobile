/**
 * Aşı modülü domain tipleri — hayvan sahibi ve ileride veteriner paneli için ortak sözleşme.
 * API entegrasyonunda bu tipler doğrudan DTO eşlemesi için kullanılabilir.
 */

/** Panel bağlamı: izinler ve kopya metinleri için (ileride genişletilir). */
export type VaccinationPanelRole = "owner" | "veterinarian";

export type VaccinationStatus = "yapildi" | "yaklasiyor" | "gecikti" | "onay_bekleniyor" | "bugun";

/** Tamamlanmış aşı (geçmiş uygulama) / planlı sonraki doz — aynı formla eklenen sonraki tarih ayrı `scheduled` kayıtta tutulur. */
export type VaccinationRecordKind = "completed" | "scheduled";

export type VaccineReminderUnit = "days" | "hours";

/** Hatırlatma: basit tutulur; ileride hayvan bazlı varsayılanlar eklenebilir. */
export type VaccinationReminderPrefs = {
  enabled: boolean;
  /** Bildirimin tetikleneceği süre: birim `unit`, miktar `value`. */
  value: number;
  unit: VaccineReminderUnit;
};

export type VaccinationVeterinarianInfo = {
  name: string;
  clinicName: string;
  clinicPhone: string;
  clinicEmail: string;
  /** Klinik / hekim notu */
  vetNote: string;
};

/**
 * Tek bir aşı serisi / kart kaydı.
 * `status` türetilir; kalıcı saklamada isteğe bağlı önbellek için `statusOverride` kullanılabilir.
 */
export type VaccinationCard = {
  id: string;
  /**
   * Tamamlanmış uygulama vs. yalnız planlı (ileri/ geçmemiş) doz. Eski veride yok: migrasyon atar.
   */
  recordKind?: VaccinationRecordKind;
  /**
   * Aynı aşı hattı / aynı formla üretilen çifti ilişkilendirmek için (görüntüleme).
   */
  seriesId?: string | null;
  vaccineName: string;
  vaccineType: string;
  /**
   * `completed`: uygulandığı gün.
   * `scheduled`: planlandığı (veya planlandı) gün — ayrı kart, takvimde ayrı olay.
   * yyyy-MM-dd
   */
  applicationDate: string;
  /**
   * Uygulama tarihi bugün veya geçmişteyse: kullanıcı “Bu aşı yapıldı mı?” sorusuna verdiği cevap.
   * Gelecek tarihli planlı uygulamalarda anlamsızdır ve `null` olmalıdır.
   */
  applicationCompletedByUser: boolean | null;
  /** `applicationCompletedByUser === true` olduğunda set edilir; aksi halde `null`. */
  applicationCompletedAt: string | null;
  /** @deprecated Kalıcı yeni veride null; form bölme öncesi geçici. */
  nextDueDate: string | null;
  /**
   * `nextDueDate` bugün veya geçmişteyse: o tarihteki planlı aşı için “yapıldı mı?” cevabı.
   * Gelecekteki sonraki randevularda `null` olmalıdır.
   */
  nextDueCompletedByUser: boolean | null;
  /** `nextDueCompletedByUser === true` olduğunda set edilir; aksi halde `null`. */
  nextDueCompletedAt: string | null;
  /** true ise otomatik aralık önerisi uygulanmaz; kullanıcı/veteriner elle girdi. */
  nextDueManual: boolean;
  /** Otomatik sonraki tarih için ay cinsinden aralık; null = bilinmiyor */
  intervalMonths: number | null;
  doseInfo: string;
  veterinarian: VaccinationVeterinarianInfo;
  /** Aktif sahip–vet bağlantısından seçildiyse `profiles.id`; manuel kayıtta `null`/`undefined`. */
  linkedVetUserId?: string | null;
  /** Bu satırı ilk oluşturan taraf (`pet_vaccination_records.created_by_role`). */
  createdByRole: VaccinationPanelRole;
  /** Aşı sonrası gözlemler */
  healthObservations: string;
  /** Yan etkiler, dikkat notları */
  reactionsAndWarnings: string;
  reminder: VaccinationReminderPrefs;
  createdAt: string;
  updatedAt: string;
  lastUpdatedByRole: VaccinationPanelRole;
};

export type VaccinationCardDraft = Omit<VaccinationCard, "id" | "createdAt" | "updatedAt"> & {
  id?: string;
};
