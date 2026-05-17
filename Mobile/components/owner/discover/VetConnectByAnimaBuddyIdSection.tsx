import FontAwesome from "@expo/vector-icons/FontAwesome";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { DiscoverUpsellFeature } from "@/components/owner/discover/PremiumDiscoverUpsellModal";
import { brand, radius, spacing } from "@/constants/theme";

type Props = {
  ownerAnimaBuddyId: string | null | undefined;
  isPremium: boolean;
  actionBusy: boolean;
  onUpsell: (feature: DiscoverUpsellFeature) => void;
  onSendToVetId: (vetAnimaBuddyId: string) => Promise<string | null>;
};

export function VetConnectByAnimaBuddyIdSection({
  ownerAnimaBuddyId,
  isPremium,
  actionBusy,
  onUpsell,
  onSendToVetId,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [vetIdInput, setVetIdInput] = useState("");
  const [localMsg, setLocalMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function handleSend() {
    setLocalMsg(null);
    const raw = vetIdInput.trim();
    if (!raw) {
      setLocalMsg({ ok: false, text: "Veteriner ID girin." });
      return;
    }
    if (!isPremium) {
      onUpsell("vet_connection");
      return;
    }
    const err = await onSendToVetId(raw);
    if (err) {
      setLocalMsg({ ok: false, text: err });
      return;
    }
    setVetIdInput("");
    setLocalMsg({ ok: true, text: "İstek gönderildi." });
  }

  return (
    <View style={styles.block}>
      <Pressable
        style={styles.header}
        onPress={() => setExpanded((e) => !e)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
      >
        <View style={styles.headerText}>
          <Text style={styles.title}>ID ile bağlantı</Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {expanded ? "Klinik ID’si girin veya kendi ID’nizi paylaşın" : "Klinik koduyla istek · gelen teklifler üstte"}
          </Text>
        </View>
        <FontAwesome name={expanded ? "chevron-up" : "chevron-down"} size={14} color={brand.textLight} />
      </Pressable>

      {expanded ? (
        <View style={styles.body}>
          {ownerAnimaBuddyId ? (
            <View style={styles.ownerRow}>
              <Text style={styles.ownerLabel}>Sizin ID</Text>
              <Text style={styles.ownerValue} selectable numberOfLines={1}>
                {ownerAnimaBuddyId}
              </Text>
            </View>
          ) : null}

          <View style={styles.sendRow}>
            <TextInput
              value={vetIdInput}
              onChangeText={(t) => {
                setLocalMsg(null);
                setVetIdInput(t.toUpperCase());
              }}
              placeholder="Veteriner ID"
              placeholderTextColor={brand.textLight}
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!actionBusy}
              style={styles.input}
            />
            <Pressable
              style={[styles.sendBtn, actionBusy && styles.sendBtnDisabled]}
              disabled={actionBusy}
              onPress={() => void handleSend()}
            >
              {actionBusy ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.sendBtnText}>Gönder</Text>
              )}
            </Pressable>
          </View>

          {!isPremium ? (
            <Text style={styles.premiumNote}>Premium gerekir</Text>
          ) : null}
          {localMsg ? (
            <Text style={[styles.feedback, localMsg.ok ? styles.feedbackOk : styles.feedbackErr]} numberOfLines={2}>
              {localMsg.text}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    marginTop: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: brand.surface,
    borderWidth: 1,
    borderColor: brand.border,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
  },
  headerText: { flex: 1, minWidth: 0 },
  title: { fontSize: 15, fontWeight: "700", color: brand.text },
  headerSub: { marginTop: 2, fontSize: 12, color: brand.textMuted },
  body: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: brand.border,
  },
  ownerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: brand.muted,
  },
  ownerLabel: { fontSize: 11, fontWeight: "700", color: brand.primary },
  ownerValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "monospace",
    color: brand.text,
  },
  sendRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  input: {
    flex: 1,
    height: 40,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: brand.border,
    backgroundColor: brand.cream,
    fontSize: 14,
    fontFamily: "monospace",
    color: brand.text,
  },
  sendBtn: {
    height: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: brand.primary,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 72,
  },
  sendBtnDisabled: { opacity: 0.7 },
  sendBtnText: { fontSize: 14, fontWeight: "700", color: "#fff" },
  premiumNote: { fontSize: 11, color: brand.textLight },
  feedback: { fontSize: 12, lineHeight: 16 },
  feedbackOk: { color: "#047857" },
  feedbackErr: { color: brand.danger },
});
