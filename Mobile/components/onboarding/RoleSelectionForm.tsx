import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { brand } from "@/constants/theme";
import { ROLE_LABELS, ROLE_ORDER, type UserRole } from "@/types/onboarding";

const ROLE_BADGE: Record<UserRole, string> = {
  veteriner: "V",
  bakici: "B",
  hayvan_sahibi: "H",
};

type RoleSelectionFormProps = {
  selected: UserRole[];
  onToggle: (role: UserRole) => void;
  onSubmit: () => Promise<void>;
  /** Zaten kayıtlı roller (yeniden seçilemez, gri gösterilir) */
  alreadyEnrolled?: UserRole[];
};

export function RoleSelectionForm({
  selected,
  onToggle,
  onSubmit,
  alreadyEnrolled = [],
}: RoleSelectionFormProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const count = selected.length;
  const canContinue = count >= 1 && count <= 3;

  const helper = useMemo(() => {
    if (count === 0) return "Devam etmek için en az bir rol seçin.";
    if (count === 3) return "Üç rolün tamamını seçtiniz.";
    return "Birden fazla rol seçebilirsiniz; veteriner için ek profil adımı gerekir.";
  }, [count]);

  async function handlePress() {
    if (!canContinue || loading) return;
    setError(null);
    setLoading(true);
    try {
      await onSubmit();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Roller kaydedilemedi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Hangi rollerde yer alacaksınız?</Text>
      <Text style={styles.subtitle}>
        Hayvan sahibi ve bakıcı için ek form gerekmez. Veteriner seçerseniz kısa bir profil adımı
        olacak (şimdilik mobilde özet ekran).
      </Text>

      <View style={styles.list}>
        {ROLE_ORDER.map((role) => {
          const meta = ROLE_LABELS[role];
          const active = selected.includes(role);
          const enrolled = alreadyEnrolled.includes(role);
          const disableSelect = enrolled || (!active && selected.length >= 3);

          return (
            <Pressable
              key={role}
              style={[
                styles.card,
                active && styles.cardActive,
                enrolled && styles.cardEnrolled,
                disableSelect && !active && styles.cardDisabled,
              ]}
              onPress={() => !enrolled && onToggle(role)}
              disabled={disableSelect && !active}
            >
              <View style={[styles.badge, active && styles.badgeActive]}>
                <Text style={[styles.badgeText, active && styles.badgeTextActive]}>
                  {active ? "✓" : ROLE_BADGE[role]}
                </Text>
              </View>
              <Text style={styles.cardTitle}>{meta.title}</Text>
              <Text style={styles.cardDesc}>{meta.description}</Text>
              {enrolled ? (
                <Text style={styles.enrolledTag}>Zaten kayıtlı</Text>
              ) : active ? (
                <Text style={styles.selectedTag}>Seçildi</Text>
              ) : (
                <Text style={styles.tapHint}>Seçmek için dokunun</Text>
              )}
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.helper}>{helper}</Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        style={[styles.button, (!canContinue || loading) && styles.buttonDisabled]}
        onPress={() => void handlePress()}
        disabled={!canContinue || loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Devam et</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  title: { fontSize: 22, fontWeight: "700", color: brand.text },
  subtitle: { fontSize: 14, lineHeight: 20, color: brand.textMuted },
  list: { gap: 12, marginTop: 4 },
  card: {
    borderRadius: 14,
    borderWidth: 2,
    borderColor: brand.border,
    backgroundColor: brand.surface,
    padding: 16,
    gap: 6,
  },
  cardActive: {
    borderColor: brand.primary,
    backgroundColor: brand.muted,
  },
  cardEnrolled: {
    opacity: 0.65,
    backgroundColor: "#F0F0F0",
  },
  cardDisabled: {
    opacity: 0.5,
  },
  badge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: brand.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: brand.cream,
  },
  badgeActive: {
    backgroundColor: brand.primary,
    borderColor: brand.primary,
  },
  badgeText: { fontWeight: "700", color: brand.primary, fontSize: 16 },
  badgeTextActive: { color: "#fff" },
  cardTitle: { fontSize: 18, fontWeight: "600", color: brand.text },
  cardDesc: { fontSize: 14, lineHeight: 20, color: brand.textMuted },
  selectedTag: { marginTop: 4, fontSize: 13, fontWeight: "600", color: brand.primary },
  enrolledTag: { marginTop: 4, fontSize: 13, color: brand.textMuted },
  tapHint: { marginTop: 4, fontSize: 13, color: brand.textMuted },
  helper: { textAlign: "center", fontSize: 14, color: brand.textMuted },
  error: {
    textAlign: "center",
    fontSize: 14,
    color: brand.danger,
    backgroundColor: "#FEE2E2",
    padding: 10,
    borderRadius: 10,
  },
  button: {
    marginTop: 8,
    backgroundColor: brand.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  buttonDisabled: { opacity: 0.55 },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
});
