import { useLocalSearchParams, router } from "expo-router";
import { useMemo, useRef, useState } from "react";
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useOwnerPetsContext } from "@/components/owner/OwnerPetsContext";
import { PetFormModal } from "@/components/owner/PetFormModal";
import {
  PetVaccinationPanel,
  type PetVaccinationPanelHandle,
} from "@/components/owner/PetVaccinationPanel";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { PanelFab } from "@/components/ui/PanelFab";
import { Screen } from "@/components/ui/Screen";
import { formatDateTr } from "@/lib/format-tr";
import { getEffectivePlanType } from "@/lib/plan-gating";
import { useSessionStore } from "@/stores/useSessionStore";
import { brand, spacing } from "@/constants/theme";
import type { Pet, PetDraft } from "@/types/owner-panel";

const GENDER: Record<Pet["gender"], string> = {
  female: "Dişi",
  male: "Erkek",
  unknown: "Belirtilmedi",
};

function HealthBlock({ title, body }: { title: string; body: string }) {
  if (!body.trim()) return null;
  return (
    <View style={styles.healthBlock}>
      <Text style={styles.healthTitle}>{title}</Text>
      <Text style={styles.healthBody}>{body}</Text>
    </View>
  );
}

export default function OwnerPetDetailScreen() {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  const {
    pets,
    loading,
    error,
    reload,
    updatePetProfile,
    removePet,
    updatePetVaccinationCards,
    setPetVaccinationRemindersEnabled,
  } = useOwnerPetsContext();

  const pet = useMemo(() => pets.find((p) => p.id === petId) ?? null, [pets, petId]);
  const primaryPetId = pets[0]?.id ?? null;
  const planType = useSessionStore((s) => s.planType);
  const isPremium = getEffectivePlanType({ planType }) === "premium";
  const canManageVax = Boolean(pet && (isPremium || !primaryPetId || pet.id === primaryPetId));
  const vaxPanelRef = useRef<PetVaccinationPanelHandle>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (!pet && !loading) {
    return (
      <Screen style={styles.screen}>
        <Text style={styles.error}>{error ?? "Hayvan bulunamadı."}</Text>
        <Button title="Listeye dön" variant="outline" onPress={() => router.back()} style={styles.backBtn} />
      </Screen>
    );
  }

  async function executeDelete() {
    if (!pet) return;
    setDeleting(true);
    setDeleteError(null);
    const err = await removePet(pet.id);
    setDeleting(false);
    if (err) {
      setDeleteError(err);
      return;
    }
    setDeleteOpen(false);
    router.replace("/panel/hayvan-sahibi/hayvanlar");
  }

  async function handleEdit(draft: PetDraft, photoUri: string | null, mimeType?: string) {
    if (!pet) return "Kayıt yok.";
    const { vaccinationCards: _stale, ...profileOnly } = draft;
    return updatePetProfile(pet.id, profileOnly, photoUri, mimeType);
  }

  return (
    <Screen loading={loading && !pet} style={styles.screen}>
      {pet ? (
        <>
          <ScrollView
            contentContainerStyle={styles.scroll}
            refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void reload()} />}
          >
            <View style={styles.hero}>
              {pet.photoUrl ? (
                <Image source={{ uri: pet.photoUrl }} style={styles.photo} />
              ) : (
                <View style={styles.photoPlaceholder}>
                  <Text style={styles.photoInitial}>{pet.name.charAt(0).toUpperCase()}</Text>
                </View>
              )}
              <Text style={styles.name}>{pet.name}</Text>
              <Text style={styles.meta}>
                {pet.species} · {pet.breed} · {GENDER[pet.gender]}
              </Text>
              {pet.isCritical ? (
                <View style={styles.critical}>
                  <Text style={styles.criticalText}>Kritik takip</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.actions}>
              <Button title="Düzenle" variant="outline" onPress={() => setEditOpen(true)} style={styles.actionBtn} />
              <Button
                title="Sil"
                variant="danger"
                onPress={() => {
                  setDeleteError(null);
                  setDeleteOpen(true);
                }}
                style={styles.actionBtn}
              />
            </View>

            <Card style={styles.block}>
              <Text style={styles.blockTitle}>Özet</Text>
              <Row label="Yaş" value={pet.ageYears > 0 ? `${pet.ageYears} yıl` : "—"} />
              <Row label="Doğum" value={pet.birthDate ? formatDateTr(pet.birthDate) : "—"} />
              <Row label="Kilo" value={pet.weightKg > 0 ? `${pet.weightKg} kg` : "—"} />
              <Row
                label="Sonraki aşı"
                value={
                  pet.nextVaccineDate
                    ? `${pet.nextVaccineLabel ?? "Aşı"} — ${formatDateTr(pet.nextVaccineDate)}`
                    : "Plan yok"
                }
              />
              <Row label="Güncellendi" value={formatDateTr(pet.updatedAt)} />
            </Card>

            <Card style={styles.block}>
              <Text style={styles.blockTitle}>Sağlık bilgileri</Text>
              <HealthBlock title="Sağlık notları" body={pet.healthNotes} />
              <HealthBlock title="Geçmiş hastalıklar" body={pet.pastIllnesses} />
              <HealthBlock title="Güncel hastalıklar" body={pet.currentIllnesses} />
              <HealthBlock title="Alerjiler" body={pet.allergies} />
              <HealthBlock title="İlaçlar ve tedavi" body={pet.medications} />
              {!pet.healthNotes &&
              !pet.pastIllnesses &&
              !pet.currentIllnesses &&
              !pet.allergies &&
              !pet.medications ? (
                <Text style={styles.muted}>Henüz sağlık notu eklenmemiş.</Text>
              ) : null}
            </Card>

            {(pet.vetProceduresShared || pet.vetTreatmentShared) ? (
              <Card style={styles.block}>
                <Text style={styles.blockTitle}>Veteriner paylaşımı</Text>
                <HealthBlock title="Yapılan işlemler" body={pet.vetProceduresShared} />
                <HealthBlock title="Tedavi özeti" body={pet.vetTreatmentShared} />
              </Card>
            ) : null}

            <Card style={styles.block}>
              <Text style={styles.blockTitle}>Aşı takvimi</Text>
              <PetVaccinationPanel
                ref={vaxPanelRef}
                pet={pet}
                primaryPetId={primaryPetId}
                onUpdateCards={(cards) => updatePetVaccinationCards(pet.id, cards)}
                onSetReminders={(enabled) => setPetVaccinationRemindersEnabled(pet.id, enabled)}
              />
            </Card>
          </ScrollView>

          {canManageVax ? (
            <PanelFab
              icon="medkit"
              onPress={() => vaxPanelRef.current?.openAdd()}
              accessibilityLabel="Yeni aşı ekle"
            />
          ) : null}

          <PetFormModal
            visible={editOpen}
            mode="edit"
            pet={pet}
            onClose={() => setEditOpen(false)}
            onSubmit={handleEdit}
          />

          <ConfirmModal
            visible={deleteOpen}
            title={`${pet.name} silinsin mi?`}
            message={
              deleteError
                ? deleteError
                : "Tüm profil ve aşı kayıtları silinir. Bu işlem geri alınamaz."
            }
            confirmLabel="Sil"
            destructive
            loading={deleting}
            onCancel={() => {
              if (!deleting) {
                setDeleteOpen(false);
                setDeleteError(null);
              }
            }}
            onConfirm={() => void executeDelete()}
          />
        </>
      ) : null}
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xl * 3 },
  hero: { alignItems: "center", marginBottom: spacing.md },
  photo: { width: 104, height: 104, borderRadius: 52 },
  photoPlaceholder: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: brand.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  photoInitial: { fontSize: 40, fontWeight: "700", color: brand.primary },
  name: { marginTop: spacing.md, fontSize: 24, fontWeight: "800", color: brand.text },
  meta: { marginTop: 4, fontSize: 15, color: brand.textMuted, textAlign: "center" },
  critical: {
    marginTop: spacing.sm,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "rgba(225, 29, 72, 0.1)",
  },
  criticalText: { color: brand.danger, fontWeight: "700", fontSize: 12 },
  actions: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.lg },
  actionBtn: { flex: 1 },
  block: { marginBottom: spacing.md },
  blockTitle: { fontSize: 17, fontWeight: "700", color: brand.text, marginBottom: spacing.sm },
  row: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8, gap: 12 },
  rowLabel: { fontSize: 14, color: brand.textMuted },
  rowValue: { flex: 1, textAlign: "right", fontSize: 14, fontWeight: "600", color: brand.text },
  healthBlock: { marginBottom: spacing.sm },
  healthTitle: { fontSize: 12, fontWeight: "700", color: brand.textMuted, textTransform: "uppercase" },
  healthBody: { marginTop: 4, fontSize: 15, lineHeight: 22, color: brand.text },
  muted: { fontSize: 14, color: brand.textLight },
  error: { padding: spacing.lg, color: brand.danger, fontSize: 15 },
  backBtn: { marginHorizontal: spacing.lg },
});
