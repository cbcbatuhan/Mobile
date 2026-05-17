import FontAwesome from "@expo/vector-icons/FontAwesome";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PanelSettings } from "@/components/panel/PanelSettings";
import { photoDisplayUri } from "@/lib/photo-display-url";
import { getSupabase } from "@/lib/supabase/client";
import {
  fetchOwnerProfile,
  formatOwnerDisplayName,
  ownerProfileInitials,
} from "@/lib/supabase/owner-profile";
import { useSessionStore } from "@/stores/useSessionStore";
import { brand, radius, spacing } from "@/constants/theme";
import type { OwnerProfile } from "@/types/owner-panel";

const MENU: { href: string; label: string; icon: React.ComponentProps<typeof FontAwesome>["name"] }[] = [
  { href: "/panel/hayvan-sahibi/randevular", label: "Randevularım", icon: "calendar" },
  { href: "/panel/hayvan-sahibi/bakim-talepleri", label: "Bakım talepleri", icon: "paw" },
  { href: "/panel/hayvan-sahibi/ayarlar", label: "Ayarlar", icon: "cog" },
];

export default function OwnerAccountScreen() {
  const insets = useSafeAreaInsets();
  const email = useSessionStore((s) => s.email);
  const [profile, setProfile] = useState<OwnerProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const p = await fetchOwnerProfile(getSupabase());
      setProfile(p);
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadProfile();
    }, [loadProfile]),
  );

  const displayName = formatOwnerDisplayName(profile, email);
  const initials = ownerProfileInitials(profile, displayName);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.sm }]}
    >
      <Text style={styles.title}>Hesabım</Text>
      <Text style={styles.subtitle}>Profil, panel menüsü ve hesap ayarları</Text>

      <Pressable style={styles.profileCard} onPress={() => router.push("/panel/hayvan-sahibi/profil")}>
        {loading ? (
          <ActivityIndicator color={brand.primary} style={styles.profileLoader} />
        ) : photoDisplayUri(profile?.avatarUrl) ? (
          <Image source={{ uri: photoDisplayUri(profile?.avatarUrl)! }} style={styles.avatar} />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <Text style={styles.avatarInitials}>{initials}</Text>
          </View>
        )}
        <View style={styles.profileText}>
          <Text style={styles.profileName}>{displayName}</Text>
          <Text style={styles.profileMeta}>{profile?.email || email}</Text>
          {profile?.animaBuddyId ? (
            <Text style={styles.profileId}>ID: {profile.animaBuddyId}</Text>
          ) : null}
          <Text style={styles.profileEdit}>Profili düzenle</Text>
        </View>
        <FontAwesome name="chevron-right" size={14} color={brand.textLight} />
      </Pressable>

      <View style={styles.menu}>
        {MENU.map((item) => (
          <Pressable
            key={item.href}
            style={styles.menuRow}
            onPress={() => router.push(item.href as never)}
          >
            <FontAwesome name={item.icon} size={20} color={brand.primary} />
            <Text style={styles.menuLabel}>{item.label}</Text>
            <FontAwesome name="chevron-right" size={14} color={brand.textLight} />
          </Pressable>
        ))}
      </View>

      <PanelSettings roleLabel="Hayvan sahibi" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: brand.cream },
  content: { paddingBottom: spacing.xl * 2 },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: brand.text,
    paddingHorizontal: spacing.lg,
  },
  subtitle: {
    fontSize: 15,
    color: brand.textMuted,
    paddingHorizontal: spacing.lg,
    marginTop: 4,
    marginBottom: spacing.md,
  },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.lg,
    padding: spacing.md,
    backgroundColor: brand.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: brand.borderPrimary,
  },
  profileLoader: { width: 56, height: 56 },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: brand.muted,
  },
  avatarPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: brand.muted,
    borderWidth: 1,
    borderColor: brand.borderPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitials: { fontSize: 18, fontWeight: "800", color: brand.primary },
  profileText: { flex: 1, minWidth: 0 },
  profileName: { fontSize: 17, fontWeight: "700", color: brand.text },
  profileMeta: { fontSize: 13, color: brand.textMuted, marginTop: 2 },
  profileId: { fontSize: 12, fontWeight: "600", color: brand.primary, marginTop: 4 },
  profileEdit: { fontSize: 13, fontWeight: "600", color: brand.primary, marginTop: 6 },
  menu: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.lg,
    backgroundColor: brand.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: brand.border,
    overflow: "hidden",
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: brand.border,
  },
  menuLabel: { flex: 1, fontSize: 16, fontWeight: "600", color: brand.text },
});
