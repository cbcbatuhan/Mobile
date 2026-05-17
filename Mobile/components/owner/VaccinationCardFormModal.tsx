import { useEffect, useMemo, useRef, useState } from "react";
import {
  buildVaccinationIntervalOptions,
  parseIntervalMonthsValue,
} from "@/lib/vaccination/interval-options";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { VaccinationReminderEditor } from "@/components/owner/VaccinationReminderEditor";
import { Button } from "@/components/ui/Button";
import { IsoDateField } from "@/components/ui/IsoDateField";
import { OptionPicker } from "@/components/ui/OptionPicker";
import {
  PET_VACCINE_OTHER_VALUE,
  PET_VACCINE_PRESET_LABELS,
  isPresetVaccineLabel,
} from "@/lib/pet-vaccine-options";
import { isUuid } from "@/lib/supabase/pet-vaccination-records";
import { todayIsoLocal } from "@/lib/vaccination/dates";
import {
  emptyVeterinarianBlock,
  veterinarianToVaccinationBlock,
} from "@/lib/vaccination/defaults";
import { buildVaccinationCardsOnSave, newVaccinationCardId } from "@/lib/vaccination/form-split";
import { suggestIntervalMonths, suggestNextDueDate } from "@/lib/vaccination/intervals";
import {
  getVaccinationRecordKind,
  vaccinationApplicationNeedsUserCompletion,
  vaccinationNextDueNeedsUserCompletion,
} from "@/lib/vaccination/status";
import { brand, radius, spacing } from "@/constants/theme";
import type { Veterinarian } from "@/types/owner-panel";
import type { VaccinationCard } from "@/types/vaccination";

const TYPE_OPTIONS = [
  ...PET_VACCINE_PRESET_LABELS.map((label) => ({ value: label, label })),
  { value: PET_VACCINE_OTHER_VALUE, label: "Diğer (elle yazın)" },
];

function vetBlockMatchesLinked(v: Veterinarian, b: VaccinationCard["veterinarian"]): boolean {
  return (
    (v.name ?? "").trim() === b.name.trim() &&
    (v.clinicName ?? "").trim() === b.clinicName.trim() &&
    (v.clinicPhone ?? "").trim() === b.clinicPhone.trim() &&
    (v.clinicEmail ?? "").trim() === b.clinicEmail.trim()
  );
}

function emptyCard(defaultVet: VaccinationCard["veterinarian"]): VaccinationCard {
  const now = new Date().toISOString();
  return {
    id: newVaccinationCardId(),
    recordKind: "completed",
    seriesId: null,
    vaccineName: "",
    vaccineType: PET_VACCINE_PRESET_LABELS[0],
    applicationDate: "",
    applicationCompletedByUser: null,
    applicationCompletedAt: null,
    nextDueDate: null,
    nextDueCompletedByUser: null,
    nextDueCompletedAt: null,
    nextDueManual: false,
    intervalMonths: 12,
    doseInfo: "",
    veterinarian: { ...defaultVet },
    healthObservations: "",
    reactionsAndWarnings: "",
    reminder: { enabled: true, value: 7, unit: "days" },
    createdAt: now,
    updatedAt: now,
    lastUpdatedByRole: "owner",
    createdByRole: "owner",
  };
}

type Props = {
  visible: boolean;
  mode: "add" | "edit";
  initial: VaccinationCard | null;
  linkedVeterinarians?: Veterinarian[];
  onClose: () => void;
  onSave: (cards: VaccinationCard[]) => Promise<string | null>;
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function YesNoField({
  legend,
  hint,
  value,
  error,
  onChange,
}: {
  legend: string;
  hint?: string;
  value: boolean | null;
  error?: string;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.yesNoBox}>
      <Text style={styles.yesNoLegend}>{legend}</Text>
      {hint ? <Text style={styles.yesNoHint}>{hint}</Text> : null}
      <View style={styles.rowChips}>
        <Pressable
          style={[styles.chip, value === true && styles.chipOn]}
          onPress={() => onChange(true)}
        >
          <Text style={[styles.chipText, value === true && styles.chipTextOn]}>Evet, yapıldı</Text>
        </Pressable>
        <Pressable
          style={[styles.chip, value === false && styles.chipOn]}
          onPress={() => onChange(false)}
        >
          <Text style={[styles.chipText, value === false && styles.chipTextOn]}>
            Hayır, henüz yapılmadı
          </Text>
        </Pressable>
      </View>
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

export function VaccinationCardFormModal({
  visible,
  mode,
  initial,
  linkedVeterinarians = [],
  onClose,
  onSave,
}: Props) {
  const defaultVetRef = useRef(emptyVeterinarianBlock());
  const linkedListRef = useRef(linkedVeterinarians);
  linkedListRef.current = linkedVeterinarians;
  const linkedAddSeededRef = useRef(false);

  const [draft, setDraft] = useState<VaccinationCard>(() => emptyCard(emptyVeterinarianBlock()));
  const [customType, setCustomType] = useState("");
  const [linkedPresetId, setLinkedPresetId] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [persistError, setPersistError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) {
      linkedAddSeededRef.current = false;
      return;
    }
    setErrors({});
    setPersistError(null);
    setSaving(false);
    const linked = linkedListRef.current;
    if (mode === "edit" && initial) {
      setDraft({
        ...initial,
        applicationCompletedAt: initial.applicationCompletedAt ?? null,
        applicationCompletedByUser:
          initial.applicationCompletedByUser === true || initial.applicationCompletedByUser === false
            ? initial.applicationCompletedByUser
            : null,
        nextDueCompletedAt: initial.nextDueCompletedAt ?? null,
        nextDueCompletedByUser:
          initial.nextDueCompletedByUser === true || initial.nextDueCompletedByUser === false
            ? initial.nextDueCompletedByUser
            : null,
        recordKind: getVaccinationRecordKind(initial),
        seriesId: initial.seriesId ?? null,
      });
      setCustomType(
        initial.vaccineType && !isPresetVaccineLabel(initial.vaccineType) ? initial.vaccineType : "",
      );
      const m = linked.find((x) => vetBlockMatchesLinked(x, initial.veterinarian));
      setLinkedPresetId(m?.id ?? "");
      linkedAddSeededRef.current = true;
    } else {
      const first = linked[0];
      const vetBlock = first ? veterinarianToVaccinationBlock(first) : { ...defaultVetRef.current };
      setDraft(emptyCard(vetBlock));
      setCustomType("");
      setLinkedPresetId(first?.id ?? "");
      linkedAddSeededRef.current = Boolean(first);
    }
  }, [visible, mode, initial]);

  useEffect(() => {
    if (!visible || mode !== "add") return;
    if (linkedAddSeededRef.current) return;
    if (linkedVeterinarians.length === 0) return;
    const first = linkedVeterinarians[0];
    let applied = false;
    setDraft((prev) => {
      if (prev.vaccineName.trim() || (prev.applicationDate ?? "").trim()) return prev;
      applied = true;
      return { ...prev, veterinarian: veterinarianToVaccinationBlock(first) };
    });
    if (applied) {
      linkedAddSeededRef.current = true;
      setLinkedPresetId(first.id);
    }
  }, [visible, mode, linkedVeterinarians]);

  const today = todayIsoLocal();
  const isScheduled = getVaccinationRecordKind(draft) === "scheduled";
  const showNextPlanFields =
    !isScheduled && Boolean(draft.applicationDate) && draft.applicationDate <= today;

  const typeSelectValue =
    draft.vaccineType && isPresetVaccineLabel(draft.vaccineType)
      ? draft.vaccineType
      : PET_VACCINE_OTHER_VALUE;

  const linkedVetOptions = useMemo(
    () => [
      { value: "", label: "Manuel / farklı veteriner" },
      ...linkedVeterinarians.map((v) => ({
        value: v.id,
        label: `${(v.name ?? "").trim() || "—"} · ${(v.clinicName ?? "").trim() || "—"}`,
      })),
    ],
    [linkedVeterinarians],
  );

  const intervalOptions = useMemo(
    () => buildVaccinationIntervalOptions(draft.intervalMonths),
    [draft.intervalMonths],
  );

  const showLinkedVetPicker = linkedVeterinarians.length > 0;

  function resolvedVaccineType(): string {
    if (typeSelectValue === PET_VACCINE_OTHER_VALUE) return customType.trim();
    return draft.vaccineType;
  }

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (!draft.vaccineName.trim()) e.vaccineName = "Aşı adı kısa da olsa girilmelidir.";
    const vt = resolvedVaccineType();
    if (!vt) e.vaccineType = "Aşı türü seçin veya yazın.";
    if (!draft.applicationDate) e.applicationDate = "Uygulama tarihi seçin.";
    if (vaccinationApplicationNeedsUserCompletion(draft, today)) {
      e.applicationCompleted = "Bu aşı yapıldı mı? Lütfen Evet veya Hayır seçin.";
    }
    if (showNextPlanFields && vaccinationNextDueNeedsUserCompletion(draft, today)) {
      e.nextDueCompleted =
        "Sonraki aşı tarihi geçmiş veya bugün. Bu tarihteki aşı yapıldı mı? Lütfen Evet veya Hayır seçin.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleSuggestNext() {
    const vt = resolvedVaccineType();
    if (!draft.applicationDate || !vt) return;
    const months = draft.intervalMonths ?? suggestIntervalMonths(vt);
    const next = suggestNextDueDate(draft.applicationDate, vt, months);
    const clearNext = !next || next > today;
    setDraft((d) => ({
      ...d,
      nextDueDate: next,
      nextDueManual: false,
      intervalMonths: months,
      ...(clearNext ? { nextDueCompletedByUser: null, nextDueCompletedAt: null } : {}),
    }));
  }

  async function handleSubmit() {
    if (!validate()) return;
    setPersistError(null);
    setSaving(true);
    try {
      const vt = resolvedVaccineType();
      const now = new Date().toISOString();
      const applicationCompletedByUser =
        draft.applicationDate > today ? null : draft.applicationCompletedByUser;
      const nextDueCompletedByUser =
        !draft.nextDueDate || draft.nextDueDate > today ? null : draft.nextDueCompletedByUser;
      const resolvedLinkedVetId =
        linkedPresetId && isUuid(linkedPresetId) && linkedVeterinarians.some((v) => v.id === linkedPresetId)
          ? linkedPresetId
          : null;
      const createdByRole: VaccinationCard["createdByRole"] =
        mode === "add" ? "owner" : (draft.createdByRole ?? initial?.createdByRole ?? "owner");
      const pre: VaccinationCard = {
        ...draft,
        vaccineType: vt,
        applicationCompletedByUser,
        nextDueCompletedByUser,
        linkedVetUserId: resolvedLinkedVetId,
        createdByRole,
        updatedAt: now,
        lastUpdatedByRole: "owner",
        createdAt: mode === "add" ? now : draft.createdAt,
        id: mode === "add" ? newVaccinationCardId() : draft.id,
      };
      const cards = buildVaccinationCardsOnSave(pre, {
        mode,
        todayIso: today,
        savedAtIso: now,
        initial: mode === "edit" && initial ? initial : null,
        panelRole: "owner",
      });
      const err = await onSave(cards);
      if (err) {
        setPersistError(err);
        return;
      }
      onClose();
    } catch (e) {
      setPersistError(e instanceof Error ? e.message : "Kayıt başarısız.");
    } finally {
      setSaving(false);
    }
  }

  const appDateLabel =
    isScheduled || (draft.applicationDate && draft.applicationDate > today)
      ? "Plan tarihi"
      : "Uygulama tarihi";

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.wrap}>
        <View style={styles.header}>
          <View>
            <Text style={styles.kicker}>Aşı kartı</Text>
            <Text style={styles.title}>{mode === "add" ? "Yeni kayıt" : "Kaydı güncelle"}</Text>
          </View>
          <Pressable onPress={onClose} hitSlop={8}>
            <Text style={styles.close}>Kapat</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Section title="Temel bilgiler">
            <Text style={styles.label}>Aşı adı *</Text>
            <TextInput
              style={[styles.input, errors.vaccineName ? styles.inputError : null]}
              value={draft.vaccineName}
              onChangeText={(vaccineName) => setDraft((d) => ({ ...d, vaccineName }))}
              placeholder="Kart başlığında görünür"
              placeholderTextColor={brand.textLight}
            />
            {errors.vaccineName ? <Text style={styles.fieldError}>{errors.vaccineName}</Text> : null}

            <OptionPicker
              label="Aşı türü *"
              value={typeSelectValue}
              options={TYPE_OPTIONS}
              error={errors.vaccineType}
              onChange={(v) => {
                if (v === PET_VACCINE_OTHER_VALUE) {
                  setCustomType("");
                  setDraft((d) => ({
                    ...d,
                    vaccineType: "",
                    vaccineName: "",
                    intervalMonths: 12,
                  }));
                } else {
                  setCustomType("");
                  const months = suggestIntervalMonths(v);
                  setDraft((d) => ({
                    ...d,
                    vaccineType: v,
                    vaccineName: v,
                    intervalMonths: months,
                  }));
                }
              }}
            />

            {typeSelectValue === PET_VACCINE_OTHER_VALUE ? (
              <>
                <Text style={styles.label}>Özel aşı türü</Text>
                <TextInput
                  style={styles.input}
                  value={customType}
                  onChangeText={(v) => {
                    setCustomType(v);
                    setDraft((d) => ({
                      ...d,
                      vaccineType: v,
                      vaccineName: d.vaccineName.trim() ? d.vaccineName : v,
                    }));
                  }}
                  placeholder="Türü yazın"
                  placeholderTextColor={brand.textLight}
                />
              </>
            ) : null}

            <IsoDateField
              label={`${appDateLabel} *`}
              value={draft.applicationDate}
              error={errors.applicationDate}
              onChange={(v) => {
                setDraft((d) => {
                  if (v > today) {
                    return {
                      ...d,
                      applicationDate: v,
                      applicationCompletedByUser: null,
                      applicationCompletedAt: null,
                      nextDueDate: null,
                      nextDueCompletedByUser: null,
                      nextDueCompletedAt: null,
                    };
                  }
                  return {
                    ...d,
                    applicationDate: v,
                    applicationCompletedByUser: null,
                    applicationCompletedAt: null,
                    nextDueCompletedByUser: null,
                    nextDueCompletedAt: null,
                  };
                });
              }}
            />

            {draft.applicationDate && draft.applicationDate <= today ? (
              <YesNoField
                legend="Bu aşı yapıldı mı?"
                hint="Geçmiş veya bugünkü tarihlerde durumu siz netleştirin."
                value={draft.applicationCompletedByUser}
                error={errors.applicationCompleted}
                onChange={(applicationCompletedByUser) => {
                  setDraft((d) => ({ ...d, applicationCompletedByUser }));
                  setErrors((er) => {
                    const n = { ...er };
                    delete n.applicationCompleted;
                    return n;
                  });
                }}
              />
            ) : draft.applicationDate && draft.applicationDate > today ? (
              <Text style={styles.infoBox}>
                İleri tarihli uygulama planı yaklaşıyor olarak gösterilir; yapıldı sorusu gerekmez.
              </Text>
            ) : null}

            {showNextPlanFields ? (
              <IsoDateField
                label="Sonraki aşı planı (ayrı kayıt oluşur)"
                value={draft.nextDueDate ?? ""}
                onChange={(v) =>
                  setDraft((d) => ({
                    ...d,
                    nextDueDate: v || null,
                    nextDueManual: true,
                    nextDueCompletedByUser: null,
                    nextDueCompletedAt: null,
                  }))
                }
              />
            ) : null}

            {showNextPlanFields && draft.nextDueDate && draft.nextDueDate <= today ? (
              <YesNoField
                legend="Sonraki aşı tarihinde yapılması planlanan aşı gerçekleşti mi?"
                hint="Bu tarih bugün veya geçmişteyse onay gerekir."
                value={draft.nextDueCompletedByUser}
                error={errors.nextDueCompleted}
                onChange={(nextDueCompletedByUser) => {
                  setDraft((d) => ({ ...d, nextDueCompletedByUser }));
                  setErrors((er) => {
                    const n = { ...er };
                    delete n.nextDueCompleted;
                    return n;
                  });
                }}
              />
            ) : showNextPlanFields && draft.nextDueDate && draft.nextDueDate > today ? (
              <Text style={styles.infoBox}>
                Planlı aşı ayrı kart olarak oluşturulur; takvimde yaklaşan günle görünür.
              </Text>
            ) : null}

            {showNextPlanFields ? (
              <View style={styles.suggestRow}>
                <Pressable style={styles.suggestBtn} onPress={handleSuggestNext}>
                  <Text style={styles.suggestBtnText}>Sonraki tarihi otomatik hesapla</Text>
                </Pressable>
                <View style={styles.manualRow}>
                  <Switch
                    value={draft.nextDueManual}
                    onValueChange={(nextDueManual) => setDraft((d) => ({ ...d, nextDueManual }))}
                    trackColor={{ true: brand.primary, false: brand.border }}
                  />
                  <Text style={styles.manualLabel}>Sonraki tarihi elle girdim</Text>
                </View>
              </View>
            ) : null}

            <OptionPicker
              label="Yenileme aralığı"
              value={String(draft.intervalMonths ?? 12)}
              options={intervalOptions}
              onChange={(v) =>
                setDraft((d) => ({ ...d, intervalMonths: parseIntervalMonthsValue(v) }))
              }
            />

            <Text style={styles.label}>Doz bilgisi</Text>
            <TextInput
              style={styles.input}
              value={draft.doseInfo}
              onChangeText={(doseInfo) => setDraft((d) => ({ ...d, doseInfo }))}
              placeholder="Opsiyonel"
              placeholderTextColor={brand.textLight}
            />
          </Section>

          <Section title="Veteriner & klinik">
            {showLinkedVetPicker ? (
              <OptionPicker
                label="Bağlı veterineriniz"
                value={linkedPresetId}
                options={linkedVetOptions}
                onChange={(id) => {
                  setLinkedPresetId(id);
                  if (!id) {
                    setDraft((d) => ({ ...d, veterinarian: emptyVeterinarianBlock() }));
                    return;
                  }
                  const picked = linkedVeterinarians.find((x) => x.id === id);
                  if (picked) {
                    setDraft((d) => ({ ...d, veterinarian: veterinarianToVaccinationBlock(picked) }));
                  }
                }}
              />
            ) : null}
            <Text style={styles.label}>Veteriner adı</Text>
            <TextInput
              style={styles.input}
              value={draft.veterinarian.name}
              onChangeText={(name) => {
                setLinkedPresetId("");
                setDraft((d) => ({ ...d, veterinarian: { ...d.veterinarian, name } }));
              }}
              placeholderTextColor={brand.textLight}
            />
            <Text style={styles.label}>Klinik adı</Text>
            <TextInput
              style={styles.input}
              value={draft.veterinarian.clinicName}
              onChangeText={(clinicName) => {
                setLinkedPresetId("");
                setDraft((d) => ({ ...d, veterinarian: { ...d.veterinarian, clinicName } }));
              }}
              placeholderTextColor={brand.textLight}
            />
            <Text style={styles.label}>Klinik telefon</Text>
            <TextInput
              style={styles.input}
              value={draft.veterinarian.clinicPhone}
              onChangeText={(clinicPhone) => {
                setLinkedPresetId("");
                setDraft((d) => ({ ...d, veterinarian: { ...d.veterinarian, clinicPhone } }));
              }}
              keyboardType="phone-pad"
              placeholderTextColor={brand.textLight}
            />
            <Text style={styles.label}>Klinik e-posta</Text>
            <TextInput
              style={styles.input}
              value={draft.veterinarian.clinicEmail}
              onChangeText={(clinicEmail) => {
                setLinkedPresetId("");
                setDraft((d) => ({ ...d, veterinarian: { ...d.veterinarian, clinicEmail } }));
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholderTextColor={brand.textLight}
            />
            <Text style={styles.label}>Veteriner notu</Text>
            <TextInput
              style={[styles.input, styles.multi]}
              value={draft.veterinarian.vetNote}
              onChangeText={(vetNote) =>
                setDraft((d) => ({ ...d, veterinarian: { ...d.veterinarian, vetNote } }))
              }
              multiline
              placeholderTextColor={brand.textLight}
            />
          </Section>

          <Section title="Gözlem & reaksiyon">
            <Text style={styles.label}>Aşı sonrası gözlemler</Text>
            <TextInput
              style={[styles.input, styles.multi]}
              value={draft.healthObservations}
              onChangeText={(healthObservations) => setDraft((d) => ({ ...d, healthObservations }))}
              multiline
              placeholder="Enerji, iştah, davranış…"
              placeholderTextColor={brand.textLight}
            />
            <Text style={styles.label}>Yan etkiler ve dikkat notları</Text>
            <TextInput
              style={[styles.input, styles.multi]}
              value={draft.reactionsAndWarnings}
              onChangeText={(reactionsAndWarnings) =>
                setDraft((d) => ({ ...d, reactionsAndWarnings }))
              }
              multiline
              placeholderTextColor={brand.textLight}
            />
          </Section>

          <VaccinationReminderEditor
            value={draft.reminder}
            onChange={(reminder) => setDraft((d) => ({ ...d, reminder }))}
          />

          {persistError ? <Text style={styles.persistError}>{persistError}</Text> : null}

          <View style={styles.actions}>
            <Button title="Vazgeç" variant="outline" onPress={onClose} disabled={saving} />
            <Button title={saving ? "Kaydediliyor…" : "Kaydet"} onPress={() => void handleSubmit()} loading={saving} />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: brand.cream },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: brand.border,
    backgroundColor: brand.surface,
  },
  kicker: { fontSize: 11, fontWeight: "700", color: brand.primary, textTransform: "uppercase" },
  title: { fontSize: 20, fontWeight: "700", color: brand.text, marginTop: 4 },
  close: { fontSize: 16, fontWeight: "600", color: brand.primary },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xl * 3 },
  section: {
    marginBottom: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: brand.border,
    backgroundColor: brand.surface,
    padding: spacing.md,
  },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: brand.text, marginBottom: spacing.sm },
  label: { fontSize: 14, fontWeight: "600", color: brand.textMuted, marginBottom: 6, marginTop: spacing.sm },
  input: {
    backgroundColor: brand.cream,
    borderWidth: 1,
    borderColor: brand.border,
    borderRadius: radius.md,
    padding: 12,
    fontSize: 16,
    color: brand.text,
  },
  inputError: { borderColor: brand.danger },
  multi: { minHeight: 80, textAlignVertical: "top" },
  fieldError: { marginTop: 4, fontSize: 12, color: brand.danger },
  infoBox: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: brand.border,
    backgroundColor: brand.muted,
    fontSize: 13,
    lineHeight: 20,
    color: brand.textMuted,
  },
  yesNoBox: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: brand.border,
    backgroundColor: brand.muted,
  },
  yesNoLegend: { fontSize: 14, fontWeight: "700", color: brand.text },
  yesNoHint: { marginTop: 4, fontSize: 12, color: brand.textMuted, lineHeight: 18 },
  rowChips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: spacing.sm },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: brand.border,
    backgroundColor: brand.surface,
    maxWidth: "100%",
  },
  chipOn: { borderColor: brand.primary, backgroundColor: brand.muted },
  chipText: { fontSize: 13, color: brand.textMuted },
  chipTextOn: { color: brand.primary, fontWeight: "700" },
  suggestRow: { marginTop: spacing.md, gap: spacing.sm },
  suggestBtn: {
    alignSelf: "flex-start",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: brand.primary,
  },
  suggestBtnText: { fontSize: 14, fontWeight: "600", color: brand.primary },
  manualRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  manualLabel: { flex: 1, fontSize: 13, color: brand.textMuted },
  persistError: { color: brand.danger, marginTop: spacing.md, fontSize: 14 },
  actions: { marginTop: spacing.lg, gap: spacing.sm },
});
