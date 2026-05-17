import { useMemo, useState } from "react";
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useOwnerPetsContext } from "@/components/owner/OwnerPetsContext";
import { PetFormModal } from "@/components/owner/PetFormModal";
import { PetListCard } from "@/components/owner/PetListCard";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { PanelFab, TAB_BAR_FAB_OFFSET } from "@/components/ui/PanelFab";
import { Screen } from "@/components/ui/Screen";
import { brand, spacing } from "@/constants/theme";
import { getEffectivePlanType } from "@/lib/plan-gating";
import { useSessionStore } from "@/stores/useSessionStore";
import type { Pet, PetDraft } from "@/types/owner-panel";

export default function OwnerPetsListScreen() {
  const { pets, loading, error, reload, addPet, updatePetProfile, removePet } = useOwnerPetsContext();
  const planType = useSessionStore((s) => s.planType);
  const isPremium = useMemo(() => getEffectivePlanType({ planType }) === "premium", [planType]);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [editingPet, setEditingPet] = useState<Pet | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Pet | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function openAdd() {
    if (!isPremium && pets.length >= 1) {
      Alert.alert(
        "Premium gerekli",
        "Free pakette yalnızca 1 hayvan ekleyebilirsiniz.",
      );
      return;
    }
    setModalMode("add");
    setEditingPet(null);
    setModalOpen(true);
  }

  function openEdit(pet: Pet) {
    setModalMode("edit");
    setEditingPet(pet);
    setModalOpen(true);
  }

  function confirmDelete(pet: Pet) {
    setDeleteError(null);
    setDeleteTarget(pet);
  }

  async function executeDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    const err = await removePet(deleteTarget.id);
    setDeleting(false);
    if (err) {
      setDeleteError(err);
      return;
    }
    setDeleteTarget(null);
  }

  async function handleSubmit(draft: PetDraft, photoUri: string | null, mimeType?: string) {
    if (modalMode === "add") {
      if (!isPremium && pets.length >= 1) {
        return "İkinci hayvan için Premium üyelik gerekir.";
      }
      return addPet(draft, photoUri, mimeType);
    }
    if (editingPet) {
      const { vaccinationCards: _stale, ...profileOnly } = draft;
      return updatePetProfile(editingPet.id, profileOnly, photoUri, mimeType);
    }
    return "Kayıt bulunamadı.";
  }

  const canAddPet = isPremium || pets.length < 1;

  return (
    <Screen style={styles.screen} loading={loading && pets.length === 0}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void reload()} />}
      >
        <Text style={styles.title}>Hayvanlarım</Text>
        <Text style={styles.subtitle}>
          Profil, sağlık notları ve aşı takvimini tek yerden yönetin.
        </Text>

        {!isPremium && pets.length >= 1 ? (
          <View style={styles.banner}>
            <Text style={styles.bannerText}>
              Free pakette yalnızca <Text style={styles.bannerStrong}>1 hayvan</Text> ekleyebilirsiniz.
            </Text>
          </View>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {pets.length === 0 && !loading ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Henüz hayvan yok</Text>
            <Text style={styles.emptyBody}>
              Sağ alttaki pati simgesiyle ilk dostunuzun profilini oluşturun; aşı ve sağlık bilgilerini buradan yönetin.
            </Text>
          </View>
        ) : (
          pets.map((pet) => (
            <PetListCard
              key={pet.id}
              pet={pet}
              onPress={() =>
                router.push({
                  pathname: "/panel/hayvan-sahibi/hayvanlar/[petId]",
                  params: { petId: pet.id },
                })
              }
              onEdit={() => openEdit(pet)}
              onDelete={() => confirmDelete(pet)}
            />
          ))
        )}
      </ScrollView>

      <PanelFab
        icon="paw"
        onPress={openAdd}
        disabled={!canAddPet}
        accessibilityLabel={
          canAddPet ? "Yeni hayvan ekle" : "Yeni hayvan ekle, Premium gerekli"
        }
      />

      <PetFormModal
        visible={modalOpen}
        mode={modalMode}
        pet={editingPet}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
      />

      <ConfirmModal
        visible={deleteTarget !== null}
        title={deleteTarget ? `${deleteTarget.name} silinsin mi?` : ""}
        message={
          deleteError
            ? deleteError
            : "Bu işlem geri alınamaz. Profil ve aşı kayıtları kaldırılır."
        }
        confirmLabel="Sil"
        destructive
        loading={deleting}
        onCancel={() => {
          if (!deleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        onConfirm={() => void executeDelete()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: {
    padding: spacing.lg,
    paddingBottom: TAB_BAR_FAB_OFFSET + 80,
  },
  title: { fontSize: 26, fontWeight: "800", color: brand.text },
  subtitle: { marginTop: 6, fontSize: 15, lineHeight: 22, color: brand.textMuted },
  banner: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: 14,
    backgroundColor: "rgba(217, 119, 6, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(217, 119, 6, 0.35)",
  },
  bannerText: { fontSize: 14, color: "#78350F", lineHeight: 20 },
  bannerStrong: { fontWeight: "700" },
  error: { marginTop: spacing.md, color: brand.danger, fontSize: 14 },
  empty: { marginTop: spacing.xl, alignItems: "center" },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: brand.text },
  emptyBody: {
    marginTop: 8,
    fontSize: 15,
    color: brand.textMuted,
    textAlign: "center",
    lineHeight: 22,
    maxWidth: 320,
  },
});
