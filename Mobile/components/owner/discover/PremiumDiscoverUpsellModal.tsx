import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { brand, radius, spacing } from "@/constants/theme";

export type DiscoverUpsellFeature =
  | "directory_detail"
  | "directory_search"
  | "vet_connection"
  | "messages";

const COPY: Record<DiscoverUpsellFeature, { title: string; message: string }> = {
  directory_detail: {
    title: "Profil detayı Premium’da",
    message:
      "Veteriner ve bakıcı profillerinin tamamı, iletişim bilgileri ve yorumlar Premium plan ile açılır. Listeyi her planda görebilirsiniz.",
  },
  directory_search: {
    title: "Gelişmiş arama Premium’da",
    message:
      "İsim, klinik, il ve uzmanlığa göre arama Premium plan ile kullanılabilir. Konumunuza yakın kayıtlar her planda önce listelenir.",
  },
  vet_connection: {
    title: "Veteriner bağlantısı Premium’da",
    message:
      "Kliniklerle bağlantı kurmak, gelen teklifleri onaylamak ve kayıtlarınızı ilişkilendirmek Premium plan ile açılır.",
  },
  messages: {
    title: "Mesajlaşma Premium’da",
    message:
      "Bakıcı ve veterinerlerle sohbet başlatmak Premium üyelik ile açılır. Liste ve favoriler her planda kullanılabilir.",
  },
};

type Props = {
  visible: boolean;
  feature: DiscoverUpsellFeature | null;
  onClose: () => void;
};

export function PremiumDiscoverUpsellModal({ visible, feature, onClose }: Props) {
  if (!feature) return null;
  const copy = COPY[feature];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Kapat" />
        <View style={styles.sheet}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>Premium</Text>
          </View>
          <Text style={styles.title}>{copy.title}</Text>
          <Text style={styles.message}>{copy.message}</Text>
          <Button title="Anladım" onPress={onClose} style={styles.btn} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "center",
    padding: spacing.lg,
  },
  sheet: {
    backgroundColor: brand.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: brand.borderPrimary,
  },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: brand.muted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    marginBottom: spacing.sm,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: brand.primary,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  title: { fontSize: 18, fontWeight: "700", color: brand.text },
  message: { marginTop: 8, fontSize: 15, lineHeight: 22, color: brand.textMuted },
  btn: { marginTop: spacing.lg },
});
