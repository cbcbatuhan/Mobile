import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { VaccinationCalendar } from "@/components/owner/VaccinationCalendar";
import { VaccinationCardFormModal } from "@/components/owner/VaccinationCardFormModal";
import { VaccinationStatusBadge } from "@/components/owner/VaccinationStatusBadge";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { Card } from "@/components/ui/Card";
import { formatDateTr } from "@/lib/format-tr";
import { buildCalendarMarkers } from "@/lib/vaccination/calendar-utils";
import { getEffectivePlanType } from "@/lib/plan-gating";
import { todayIsoLocal } from "@/lib/vaccination/dates";
import { sortVaccinationCardsForDisplay } from "@/lib/vaccination/list-sort";
import { computeVaccinationRecordStatus } from "@/lib/vaccination/status";
import { getSupabase } from "@/lib/supabase/client";
import { fetchLinkedVeterinarians } from "@/lib/supabase/owner-vet-connections";
import { useSessionStore } from "@/stores/useSessionStore";
import { brand, spacing } from "@/constants/theme";
import type { Pet, Veterinarian } from "@/types/owner-panel";
import type { VaccinationCard } from "@/types/vaccination";

type Props = {
  pet: Pet;
  primaryPetId: string | null;
  onUpdateCards: (cards: VaccinationCard[]) => Promise<string | null>;
  onSetReminders: (enabled: boolean) => Promise<string | null>;
};

export type PetVaccinationPanelHandle = {
  openAdd: () => void;
};

export const PetVaccinationPanel = forwardRef<PetVaccinationPanelHandle, Props>(
  function PetVaccinationPanel({ pet, primaryPetId, onUpdateCards, onSetReminders }, ref) {
  const planType = useSessionStore((s) => s.planType);
  const isPremium = getEffectivePlanType({ planType }) === "premium";
  const canManage = isPremium || !primaryPetId || pet.id === primaryPetId;

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [editing, setEditing] = useState<VaccinationCard | null>(null);
  const [anchorMonth, setAnchorMonth] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VaccinationCard | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [linkedVets, setLinkedVets] = useState<Veterinarian[]>([]);

  useEffect(() => {
    if (!canManage) return;
    let cancelled = false;
    void (async () => {
      try {
        const list = await fetchLinkedVeterinarians(getSupabase());
        if (!cancelled) setLinkedVets(list);
      } catch {
        if (!cancelled) setLinkedVets([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [canManage]);

  const sorted = useMemo(
    () => sortVaccinationCardsForDisplay(pet.vaccinationCards, todayIsoLocal()),
    [pet.vaccinationCards],
  );

  const markers = useMemo(() => buildCalendarMarkers(pet.vaccinationCards), [pet.vaccinationCards]);

  const listCards = useMemo(() => {
    if (!selectedDate) return sorted;
    return sorted.filter((c) => c.applicationDate.slice(0, 10) === selectedDate);
  }, [sorted, selectedDate]);

  if (!canManage) {
    return (
      <Card style={styles.gate}>
        <Text style={styles.gateTitle}>Aşı yönetimi Premium’da</Text>
        <Text style={styles.gateBody}>
          Free pakette aşı takvimi yalnızca ilk kayıtlı hayvanınız için düzenlenebilir. Bu hayvan için
          tam erişim için Premium’a geçin.
        </Text>
      </Card>
    );
  }

  function openAdd() {
    setModalMode("add");
    setEditing(null);
    setModalOpen(true);
  }

  useImperativeHandle(ref, () => ({ openAdd }), []);

  function openEdit(card: VaccinationCard) {
    setModalMode("edit");
    setEditing(card);
    setModalOpen(true);
  }

  async function handleSaveCards(cards: VaccinationCard[]): Promise<string | null> {
    const m = new Map(pet.vaccinationCards.map((c) => [c.id, c] as const));
    if (editing) m.delete(editing.id);
    for (const c of cards) m.set(c.id, c);
    return onUpdateCards(sortVaccinationCardsForDisplay(Array.from(m.values()), todayIsoLocal()));
  }

  async function executeDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const err = await onUpdateCards(pet.vaccinationCards.filter((c) => c.id !== deleteTarget.id));
    setDeleting(false);
    if (!err) setDeleteTarget(null);
  }

  return (
    <View>
      <View style={styles.reminderRow}>
        <Text style={styles.reminderLabel}>Aşı hatırlatmaları</Text>
        <Switch
          value={pet.vaccinationRemindersEnabled}
          onValueChange={(v) => {
            void onSetReminders(v);
          }}
          trackColor={{ true: brand.primary, false: brand.border }}
        />
      </View>

      <Text style={styles.sectionTitle}>Aşı takvimi</Text>
      <VaccinationCalendar
        anchorMonth={anchorMonth}
        onAnchorMonthChange={setAnchorMonth}
        markersByDate={markers}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
      />

      <View style={styles.listHeader}>
        <Text style={styles.sectionTitle}>
          {selectedDate ? formatDateTr(selectedDate) : "Tüm kayıtlar"}
        </Text>
        {selectedDate ? (
          <Pressable onPress={() => setSelectedDate(null)} hitSlop={8}>
            <Text style={styles.clearFilter}>Filtreyi kaldır</Text>
          </Pressable>
        ) : null}
      </View>

      {listCards.length === 0 ? (
        <Text style={styles.empty}>
          {selectedDate
            ? "Bu tarihte kayıt yok. Başka bir gün seçin veya yeni aşı ekleyin."
            : "Henüz aşı kartı yok. İlk kaydı ekleyerek başlayın."}
        </Text>
      ) : (
        listCards.map((card) => {
          const status = computeVaccinationRecordStatus(card);
          return (
            <Card key={card.id} style={styles.vaxCard}>
              <View style={styles.vaxHead}>
                <Text style={styles.vaxName}>{card.vaccineName || "Aşı"}</Text>
                <VaccinationStatusBadge status={status} />
              </View>
              <Text style={styles.vaxMeta}>
                {formatDateTr(card.applicationDate)}
                {card.vaccineType ? ` · ${card.vaccineType}` : ""}
              </Text>
              {card.doseInfo ? <Text style={styles.vaxNote}>{card.doseInfo}</Text> : null}
              <View style={styles.vaxActions}>
                <Pressable onPress={() => openEdit(card)}>
                  <Text style={styles.link}>Düzenle</Text>
                </Pressable>
                <Pressable onPress={() => setDeleteTarget(card)}>
                  <Text style={styles.linkDanger}>Sil</Text>
                </Pressable>
              </View>
            </Card>
          );
        })
      )}

      <VaccinationCardFormModal
        visible={modalOpen}
        mode={modalMode}
        initial={editing}
        linkedVeterinarians={linkedVets}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveCards}
      />

      <ConfirmModal
        visible={deleteTarget !== null}
        title="Aşı kaydını sil"
        message={
          deleteTarget
            ? `${deleteTarget.vaccineName || "Bu kayıt"} silinsin mi?`
            : ""
        }
        confirmLabel="Sil"
        destructive
        loading={deleting}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={() => void executeDelete()}
      />
    </View>
  );
  },
);

const styles = StyleSheet.create({
  gate: { marginTop: spacing.md },
  gateTitle: { fontSize: 17, fontWeight: "700", color: brand.text },
  gateBody: { marginTop: 8, fontSize: 14, lineHeight: 21, color: brand.textMuted },
  reminderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  reminderLabel: { fontSize: 15, fontWeight: "600", color: brand.text },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: brand.text,
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.lg,
  },
  clearFilter: { fontSize: 13, fontWeight: "600", color: brand.primary },
  empty: { fontSize: 14, color: brand.textMuted, textAlign: "center", paddingVertical: spacing.lg },
  vaxCard: { marginBottom: spacing.sm },
  vaxHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 },
  vaxName: { flex: 1, fontSize: 16, fontWeight: "700", color: brand.text },
  vaxMeta: { marginTop: 4, fontSize: 13, color: brand.textMuted },
  vaxNote: { marginTop: 6, fontSize: 13, color: brand.text, lineHeight: 18 },
  vaxActions: { flexDirection: "row", gap: spacing.lg, marginTop: spacing.sm },
  link: { fontSize: 14, fontWeight: "600", color: brand.primary },
  linkDanger: { fontSize: 14, fontWeight: "600", color: brand.danger },
});
