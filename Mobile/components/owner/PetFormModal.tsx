import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Button } from "@/components/ui/Button";
import { IsoDateField } from "@/components/ui/IsoDateField";
import { todayIsoLocal } from "@/lib/vaccination/dates";
import { brand, radius, spacing } from "@/constants/theme";
import type { Pet, PetDraft, PetGender } from "@/types/owner-panel";

const GENDERS: { value: PetGender; label: string }[] = [
  { value: "female", label: "Dişi" },
  { value: "male", label: "Erkek" },
  { value: "unknown", label: "Belirtilmiyor" },
];

const emptyDraft: PetDraft = {
  name: "",
  species: "",
  breed: "",
  photoUrl: null,
  ageYears: 0,
  birthDate: "",
  weightKg: 0,
  gender: "unknown",
  healthNotes: "",
  pastIllnesses: "",
  currentIllnesses: "",
  allergies: "",
  medications: "",
  vetProceduresShared: "",
  vetTreatmentShared: "",
  isCritical: false,
  vaccinationCards: [],
  vaccinationRemindersEnabled: true,
  nextVaccineDate: null,
  nextVaccineLabel: null,
};

function petToDraft(pet: Pet): PetDraft {
  const { id: _id, createdAt: _c, updatedAt: _u, vaccinationCards, ...rest } = pet;
  return { ...rest, vaccinationCards: vaccinationCards.map((c) => ({ ...c })) };
}

function ageFromBirthDate(birthDate: string): number {
  if (!birthDate) return 0;
  const d = new Date(birthDate);
  if (Number.isNaN(d.getTime())) return 0;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / (365.25 * 24 * 60 * 60 * 1000)));
}

type PetFormModalProps = {
  visible: boolean;
  mode: "add" | "edit";
  pet: Pet | null;
  onClose: () => void;
  onSubmit: (draft: PetDraft, photoUri: string | null, mimeType?: string) => Promise<string | null>;
};

export function PetFormModal({ visible, mode, pet, onClose, onSubmit }: PetFormModalProps) {
  const [draft, setDraft] = useState<PetDraft>(emptyDraft);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState("image/jpeg");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!visible) return;
    setError(null);
    setFieldErrors({});
    setPhotoUri(null);
    if (mode === "edit" && pet) setDraft(petToDraft(pet));
    else setDraft(emptyDraft);
  }, [visible, mode, pet]);

  async function pickPhoto() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError("Galeri izni gerekli.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setPhotoUri(asset.uri);
    setPhotoMime(asset.mimeType ?? "image/jpeg");
    setDraft((d) => ({ ...d, photoUrl: asset.uri }));
  }

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (!draft.name.trim()) e.name = "İsim gereklidir.";
    if (!draft.species.trim()) e.species = "Tür gereklidir.";
    if (!draft.breed.trim()) e.breed = "Cins gereklidir.";
    if (!draft.birthDate.trim()) e.birthDate = "Doğum tarihi girin.";
    if (draft.weightKg <= 0 || draft.weightKg > 120) e.weightKg = "Geçerli kilo girin.";
    setFieldErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSave() {
    if (!validate()) return;
    const withAge = { ...draft, ageYears: ageFromBirthDate(draft.birthDate) };
    setSaving(true);
    setError(null);
    const err = await onSubmit(withAge, photoUri, photoMime);
    setSaving(false);
    if (err) {
      setError(err);
      return;
    }
    onClose();
  }

  const previewUri = photoUri ?? draft.photoUrl;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.wrap}>
        <View style={styles.header}>
          <Text style={styles.title}>{mode === "add" ? "Yeni dost" : "Profili düzenle"}</Text>
          <Pressable onPress={onClose}>
            <Text style={styles.close}>Kapat</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.section}>Temel bilgiler</Text>
          <Pressable style={styles.photoBtn} onPress={() => void pickPhoto()}>
            {previewUri ? (
              <Image source={{ uri: previewUri }} style={styles.photo} />
            ) : (
              <Text style={styles.photoPlaceholder}>Fotoğraf ekle</Text>
            )}
          </Pressable>

          <Field
            label="İsim *"
            value={draft.name}
            error={fieldErrors.name}
            onChangeText={(name) => setDraft((d) => ({ ...d, name }))}
          />
          <Field
            label="Tür *"
            value={draft.species}
            error={fieldErrors.species}
            placeholder="Kedi, Köpek…"
            onChangeText={(species) => setDraft((d) => ({ ...d, species }))}
          />
          <Field
            label="Cins *"
            value={draft.breed}
            error={fieldErrors.breed}
            onChangeText={(breed) => setDraft((d) => ({ ...d, breed }))}
          />
          <IsoDateField
            label="Doğum tarihi *"
            value={draft.birthDate}
            error={fieldErrors.birthDate}
            maximumDateIso={todayIsoLocal()}
            onChange={(birthDate) =>
              setDraft((d) => ({ ...d, birthDate, ageYears: ageFromBirthDate(birthDate) }))
            }
          />
          {draft.birthDate ? (
            <Text style={styles.ageHint}>
              Tahmini yaş: {ageFromBirthDate(draft.birthDate)} yıl
            </Text>
          ) : null}
          <Field
            label="Kilo (kg) *"
            value={draft.weightKg ? String(draft.weightKg) : ""}
            error={fieldErrors.weightKg}
            keyboardType="decimal-pad"
            onChangeText={(t) =>
              setDraft((d) => ({ ...d, weightKg: Number.parseFloat(t.replace(",", ".")) || 0 }))
            }
          />

          <Text style={styles.label}>Cinsiyet</Text>
          <View style={styles.chips}>
            {GENDERS.map((g) => (
              <Pressable
                key={g.value}
                style={[styles.chip, draft.gender === g.value && styles.chipOn]}
                onPress={() => setDraft((d) => ({ ...d, gender: g.value }))}
              >
                <Text style={[styles.chipText, draft.gender === g.value && styles.chipTextOn]}>
                  {g.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.section}>Sağlık</Text>
          {mode === "edit" && pet?.isCritical ? (
            <View style={styles.criticalBox}>
              <Text style={styles.criticalTitle}>Kritik takip</Text>
              <Text style={styles.criticalBody}>
                Bağlı veterineriniz bu kaydı kritik işaretledi; yalnızca klinik güncelleyebilir.
              </Text>
            </View>
          ) : null}

          <Field
            label="Sağlık notları"
            value={draft.healthNotes}
            multiline
            onChangeText={(healthNotes) => setDraft((d) => ({ ...d, healthNotes }))}
          />
          <Field
            label="Geçmiş hastalıklar"
            value={draft.pastIllnesses}
            multiline
            onChangeText={(pastIllnesses) => setDraft((d) => ({ ...d, pastIllnesses }))}
          />
          <Field
            label="Güncel hastalıklar"
            value={draft.currentIllnesses}
            multiline
            onChangeText={(currentIllnesses) => setDraft((d) => ({ ...d, currentIllnesses }))}
          />
          <Field
            label="Alerjiler"
            value={draft.allergies}
            multiline
            onChangeText={(allergies) => setDraft((d) => ({ ...d, allergies }))}
          />
          <Field
            label="İlaçlar ve tedavi"
            value={draft.medications}
            multiline
            onChangeText={(medications) => setDraft((d) => ({ ...d, medications }))}
          />

          {mode === "edit" && pet ? (
            <View style={styles.vetBox}>
              <Text style={styles.vetTitle}>Veteriner paylaşımı (salt okunur)</Text>
              <Text style={styles.vetLabel}>Yapılan işlemler</Text>
              <Text style={styles.vetBody}>{pet.vetProceduresShared?.trim() || "—"}</Text>
              <Text style={styles.vetLabel}>Tedavi özeti</Text>
              <Text style={styles.vetBody}>{pet.vetTreatmentShared?.trim() || "—"}</Text>
            </View>
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button
            title={mode === "add" ? "Kaydet" : "Güncelle"}
            onPress={() => void handleSave()}
            loading={saving}
            style={styles.save}
          />
        </ScrollView>
      </View>
    </Modal>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  keyboardType,
  error,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: "default" | "decimal-pad";
  error?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, multiline && styles.inputMulti]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={brand.textLight}
        multiline={multiline}
        keyboardType={keyboardType}
      />
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: brand.cream },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: brand.border,
  },
  title: { fontSize: 20, fontWeight: "700", color: brand.text },
  close: { fontSize: 16, fontWeight: "600", color: brand.primary },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  section: {
    fontSize: 16,
    fontWeight: "700",
    color: brand.text,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  photoBtn: {
    alignSelf: "center",
    width: 112,
    height: 112,
    borderRadius: radius.xl,
    backgroundColor: brand.muted,
    borderWidth: 1,
    borderColor: brand.borderPrimary,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginBottom: spacing.md,
  },
  photo: { width: "100%", height: "100%" },
  photoPlaceholder: { color: brand.primary, fontWeight: "600" },
  field: { marginBottom: spacing.md },
  ageHint: {
    fontSize: 13,
    color: brand.textMuted,
    marginTop: -spacing.sm,
    marginBottom: spacing.md,
  },
  label: { fontSize: 14, fontWeight: "600", color: brand.textMuted, marginBottom: 6 },
  input: {
    backgroundColor: brand.surface,
    borderWidth: 1,
    borderColor: brand.border,
    borderRadius: radius.md,
    padding: 12,
    fontSize: 16,
    color: brand.text,
  },
  inputMulti: { minHeight: 80, textAlignVertical: "top" },
  fieldError: { marginTop: 4, fontSize: 12, color: brand.danger },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: spacing.md },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: brand.border,
    backgroundColor: brand.surface,
  },
  chipOn: { borderColor: brand.primary, backgroundColor: brand.muted },
  chipText: { fontSize: 14, color: brand.textMuted },
  chipTextOn: { color: brand.primary, fontWeight: "700" },
  criticalBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: "rgba(225, 29, 72, 0.08)",
    marginBottom: spacing.md,
  },
  criticalTitle: { fontWeight: "700", color: brand.danger },
  criticalBody: { marginTop: 4, fontSize: 13, color: brand.textMuted, lineHeight: 18 },
  vetBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: brand.muted,
    borderWidth: 1,
    borderColor: brand.borderPrimary,
    marginBottom: spacing.md,
  },
  vetTitle: { fontWeight: "700", color: brand.text, marginBottom: spacing.sm },
  vetLabel: { fontSize: 12, fontWeight: "600", color: brand.textMuted, marginTop: 8 },
  vetBody: { fontSize: 14, color: brand.text, lineHeight: 20, marginTop: 2 },
  error: { color: brand.danger, marginBottom: spacing.sm },
  save: { marginTop: spacing.sm },
});
