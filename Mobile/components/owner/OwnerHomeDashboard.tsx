import FontAwesome from "@expo/vector-icons/FontAwesome";
import { router, useFocusEffect, type Href } from "expo-router";
import { useCallback } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { UpcomingItemsSection } from "@/components/owner/UpcomingItemsSection";
import { useOwnerHomeData } from "@/hooks/useOwnerHomeData";
import { formatDateTr } from "@/lib/format-tr";
import { photoDisplayUri } from "@/lib/photo-display-url";
import {
  formatOwnerDisplayName,
  ownerProfileInitials,
} from "@/lib/supabase/owner-profile";
import { brand, radius, spacing } from "@/constants/theme";
import { getEffectivePlanType } from "@/lib/plan-gating";
import { refreshSessionSnapshot } from "@/lib/supabase/refresh-session";
import { useSessionStore } from "@/stores/useSessionStore";
import type { CareRequest } from "@/types/owner-panel";

const PET_PLACEHOLDER =
  "https://images.unsplash.com/photo-1633722710685-cb100d548e2c?w=200&h=200&fit=crop";

const QUICK_ACTIONS: {
  id: string;
  label: string;
  icon: React.ComponentProps<typeof FontAwesome>["name"];
  href: Href;
}[] = [
  { id: "asi", label: "Aşı\nKayıtları", icon: "medkit", href: "/panel/hayvan-sahibi/hayvanlar" },
  { id: "randevu", label: "Randevu\nAl", icon: "calendar", href: "/panel/hayvan-sahibi/randevular" },
  { id: "bakim", label: "Bakım\nTalebi", icon: "clipboard", href: "/panel/hayvan-sahibi/bakim-talepleri" },
  { id: "ara", label: "Veteriner\n& Bakıcı", icon: "search", href: "/panel/hayvan-sahibi/kesfet" },
];

const CARE_STATUS_LABEL: Record<CareRequest["status"], string> = {
  beklemede: "Beklemede",
  devam: "Devam ediyor",
  tamamlandi: "Tamamlandı",
  tamamlanmadi: "Tamamlanmadı",
  iptal: "İptal",
};

export function OwnerHomeDashboard() {
  const insets = useSafeAreaInsets();
  const email = useSessionStore((s) => s.email);
  const planType = useSessionStore((s) => s.planType);
  const isPremium = getEffectivePlanType({ planType }) === "premium";
  const { loading, error, bundle, pets, profile, activeCare, unreadNotif, upcomingItems, refresh } =
    useOwnerHomeData();
  const displayName = formatOwnerDisplayName(profile, email);
  const avatarInitials = ownerProfileInitials(profile, displayName);
  const avatarUrl = photoDisplayUri(profile?.avatarUrl ?? null);
  const primaryPet = pets[0] ?? null;
  const unreadMessages = isPremium ? (bundle?.unreadMessageCount ?? 0) : null;

  useFocusEffect(
    useCallback(() => {
      void (async () => {
        await refreshSessionSnapshot();
        await refresh();
      })();
    }, [refresh]),
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void refresh()} tintColor={brand.primary} />}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
      >
        <View style={styles.topBar}>
          <Pressable
            style={styles.profileTap}
            onPress={() => router.push("/panel/hayvan-sahibi/profil")}
            accessibilityRole="button"
            accessibilityLabel="Profilimi düzenle"
          >
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarInitials}>{avatarInitials}</Text>
              </View>
            )}
            <View style={styles.brandRow}>
              <Text style={styles.brandMark}>AnimaBuddy</Text>
              <Text style={styles.greeting}>Merhaba, {displayName}</Text>
            </View>
          </Pressable>
          <Pressable style={styles.bellBtn} onPress={() => router.push("/panel/hayvan-sahibi/hesabim")}>
            <FontAwesome name="bell-o" size={20} color={brand.text} />
            {unreadNotif > 0 ? <View style={styles.bellDot} /> : null}
          </Pressable>
        </View>

        <Text style={styles.pageLead}>
          Hayvanlarınız, aşı takibi, randevular ve bakım talepleri tek özet ekranda.
        </Text>

        {error ? (
          <Card style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable style={styles.retryBtn} onPress={() => void refresh()}>
              <Text style={styles.retryText}>Yeniden dene</Text>
            </Pressable>
          </Card>
        ) : null}

        {/* Hayvan kartı */}
        {primaryPet ? (
          <Pressable onPress={() => router.push("/panel/hayvan-sahibi/hayvanlar")}>
            <Card variant="muted" style={styles.petCard}>
              <View style={styles.petRow}>
                <Image
                  source={{ uri: primaryPet.photoUrl ?? PET_PLACEHOLDER }}
                  style={styles.petPhoto}
                />
                <View style={styles.petInfo}>
                  <View style={styles.petNameRow}>
                    <Text style={styles.petName}>{primaryPet.name}</Text>
                    {pets.length > 1 ? (
                      <Text style={styles.petMore}>+{pets.length - 1} hayvan</Text>
                    ) : null}
                  </View>
                  <Text style={styles.petMeta}>
                    {[primaryPet.species, primaryPet.breed].filter(Boolean).join(" • ") || "Tür / ırk"}
                  </Text>
                  <Pressable
                    style={styles.vaxLink}
                    onPress={() => router.push("/panel/hayvan-sahibi/hayvanlar")}
                  >
                    <FontAwesome name="medkit" size={12} color={brand.primary} />
                    <Text style={styles.vaxLinkText}>Aşı kayıtları ve takvim</Text>
                  </Pressable>
                </View>
                <FontAwesome name="chevron-right" size={14} color={brand.textLight} />
              </View>
            </Card>
          </Pressable>
        ) : (
          <Card variant="muted" style={styles.emptyPet}>
            <FontAwesome name="paw" size={28} color={brand.primary} />
            <Text style={styles.emptyPetTitle}>Henüz hayvan kaydı yok</Text>
            <Text style={styles.emptyPetBody}>İlk dostunuzu ekleyerek aşı ve sağlık bilgilerini takip edin.</Text>
            <Pressable style={styles.primaryBtn} onPress={() => router.push("/panel/hayvan-sahibi/hayvanlar")}>
              <Text style={styles.primaryBtnText}>Hayvan ekle</Text>
            </Pressable>
          </Card>
        )}

        <SectionHeader title="Hızlı işlemler" />
        <View style={styles.quickGrid}>
          {QUICK_ACTIONS.map((item) => (
            <Pressable key={item.id} style={styles.quickItem} onPress={() => router.push(item.href)}>
              <View style={styles.quickIconWrap}>
                <FontAwesome name={item.icon} size={18} color={brand.primary} />
              </View>
              <Text style={styles.quickLabel}>{item.label}</Text>
            </Pressable>
          ))}
        </View>

        <UpcomingItemsSection items={upcomingItems} loading={loading} isPremium={isPremium} />

        {/* Gerçek özet metrikleri — web DashboardView ile uyumlu */}
        <SectionHeader title="Özet" />
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <View style={styles.statIconWrap}>
              <FontAwesome name="paw" size={18} color={brand.primary} />
            </View>
            <Text style={styles.statValue}>{loading ? "…" : pets.length}</Text>
            <Text style={styles.statLabel}>Hayvan</Text>
          </View>
          <View style={styles.statItem}>
            <View style={styles.statIconWrap}>
              <FontAwesome name="clipboard" size={18} color={brand.primary} />
            </View>
            <Text style={styles.statValue}>{loading ? "…" : activeCare.length}</Text>
            <Text style={styles.statLabel}>Bakım</Text>
          </View>
          <View style={styles.statItem}>
            <View style={styles.statIconWrap}>
              <FontAwesome name="comments" size={18} color={brand.primary} />
            </View>
            <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {loading ? "…" : unreadMessages === null ? "—" : unreadMessages}
            </Text>
            <Text style={styles.statLabel}>Mesaj</Text>
          </View>
          <View style={styles.statItem}>
            <View style={styles.statIconWrap}>
              <FontAwesome name="bell" size={18} color={brand.primary} />
            </View>
            <Text style={styles.statValue}>{loading ? "…" : unreadNotif}</Text>
            <Text style={styles.statLabel}>Bildirim</Text>
          </View>
        </View>

        {!isPremium ? (
          <Card style={styles.premiumBanner}>
            <Text style={styles.premiumTitle}>Premium özellikler</Text>
            <Text style={styles.premiumBody}>
              Randevu özeti, mesajlaşma ve bakım talepleri detayı Premium plan ile açılır.
            </Text>
          </Card>
        ) : null}

        {/* Bakım talepleri — rezervasyon değil */}
        <SectionHeader
          title="Bakım talepleri"
          actionLabel="Tümü"
          onAction={() => router.push("/panel/hayvan-sahibi/bakim-talepleri")}
        />
        {activeCare.length === 0 ? (
          <Card>
            <Text style={styles.emptySection}>Açık bakım talebi yok.</Text>
          </Card>
        ) : (
          activeCare.slice(0, 3).map((c) => (
            <Pressable
              key={c.id}
              onPress={() => router.push("/panel/hayvan-sahibi/bakim-talepleri")}
            >
              <Card style={styles.listCard}>
                <View style={styles.listRow}>
                  <View style={styles.listIcon}>
                    <FontAwesome name="home" size={16} color={brand.primary} />
                  </View>
                  <View style={styles.listBody}>
                    <Text style={styles.listTitle}>{c.title}</Text>
                    <Text style={styles.listMeta}>
                      {c.petName} · {CARE_STATUS_LABEL[c.status]}
                    </Text>
                  </View>
                  <View style={[styles.statusPill, c.status === "devam" && styles.statusPillActive]}>
                    <Text style={styles.statusPillText}>{CARE_STATUS_LABEL[c.status]}</Text>
                  </View>
                </View>
              </Card>
            </Pressable>
          ))
        )}

        {/* Son veteriner ziyaretleri */}
        <SectionHeader title="Son veteriner ziyaretleri" />
        {(bundle?.lastVetVisits.length ?? 0) === 0 ? (
          <Card>
            <Text style={styles.emptySection}>Henüz ziyaret raporu yok.</Text>
          </Card>
        ) : (
          (bundle?.lastVetVisits ?? []).slice(0, 3).map((v) => (
            <Card key={v.id} style={styles.listCard}>
              <Text style={styles.listTitle}>
                {v.petName} — {v.clinicName}
              </Text>
              <Text style={styles.listMeta}>{formatDateTr(v.date)}</Text>
            </Card>
          ))
        )}

        {/* Mesaj önizleme */}
        <SectionHeader
          title="Mesajlar"
          actionLabel="Tümü"
          onAction={() => router.push("/panel/hayvan-sahibi/mesajlar")}
        />
        {!isPremium ? (
          <Card>
            <Text style={styles.emptySection}>Mesaj listesi Premium ile açılır.</Text>
          </Card>
        ) : (bundle?.messageThreads.length ?? 0) === 0 ? (
          <Card>
            <Text style={styles.emptySection}>Henüz mesaj yok.</Text>
          </Card>
        ) : (
          (bundle?.messageThreads ?? []).slice(0, 3).map((t) => (
            <Pressable key={t.id} onPress={() => router.push("/panel/hayvan-sahibi/mesajlar")}>
              <Card style={styles.listCard}>
                <View style={styles.listRow}>
                  <View style={styles.listIcon}>
                    <FontAwesome
                      name={t.participantRole === "bakici" ? "user" : "stethoscope"}
                      size={16}
                      color={brand.primary}
                    />
                  </View>
                  <View style={styles.listBody}>
                    <Text style={styles.listTitle}>{t.participantName}</Text>
                    <Text style={styles.listMeta} numberOfLines={1}>
                      {t.lastMessagePreview || "Mesaj yok"}
                    </Text>
                  </View>
                  {t.unreadCount > 0 ? (
                    <View style={styles.unreadBadge}>
                      <Text style={styles.unreadBadgeText}>{t.unreadCount}</Text>
                    </View>
                  ) : null}
                </View>
              </Card>
            </Pressable>
          ))
        )}

        {/* Sistem bildirimleri — aktivite yerine */}
        <SectionHeader title="Sistem bildirimleri" />
        {(bundle?.notifications.length ?? 0) === 0 ? (
          <Card>
            <Text style={styles.emptySection}>Bildirim yok.</Text>
          </Card>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.notifScroll}>
            {(bundle?.notifications ?? []).slice(0, 6).map((n) => (
              <Card key={n.id} style={styles.notifChip}>
                <Text style={styles.notifTitle} numberOfLines={2}>
                  {n.title}
                </Text>
                <Text style={styles.notifBody} numberOfLines={2}>
                  {n.body}
                </Text>
                {n.readAt == null ? (
                  <Text style={styles.notifUnread}>Okunmadı</Text>
                ) : null}
              </Card>
            ))}
          </ScrollView>
        )}

        {loading ? (
          <ActivityIndicator style={styles.loader} color={brand.primary} />
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.cream },
  scroll: { paddingHorizontal: spacing.lg },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  profileTap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minWidth: 0,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: brand.muted,
  },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: brand.muted,
    borderWidth: 1,
    borderColor: brand.borderPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitials: {
    fontSize: 17,
    fontWeight: "800",
    color: brand.primary,
  },
  brandRow: { flex: 1, gap: 2, minWidth: 0 },
  brandMark: {
    fontSize: 13,
    fontWeight: "800",
    color: brand.primary,
    letterSpacing: 0.3,
  },
  greeting: { fontSize: 18, fontWeight: "700", color: brand.text },
  bellBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: brand.surface,
    borderWidth: 1,
    borderColor: brand.borderPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  bellDot: {
    position: "absolute",
    top: 9,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: brand.danger,
    borderWidth: 1.5,
    borderColor: brand.surface,
  },
  pageLead: {
    fontSize: 14,
    lineHeight: 20,
    color: brand.textMuted,
    marginBottom: spacing.md,
  },
  errorCard: { marginBottom: spacing.md, borderColor: "#FECDD3", backgroundColor: "#FFF1F2" },
  errorText: { color: brand.danger, fontSize: 14 },
  retryBtn: { marginTop: spacing.sm, alignSelf: "flex-start" },
  retryText: { color: brand.primary, fontWeight: "600" },
  petCard: { marginBottom: spacing.xs },
  petRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  petPhoto: { width: 68, height: 68, borderRadius: radius.md, backgroundColor: brand.muted },
  petInfo: { flex: 1, gap: 4 },
  petNameRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  petName: { fontSize: 19, fontWeight: "800", color: brand.text },
  petMore: { fontSize: 12, color: brand.textMuted, fontWeight: "600" },
  petMeta: { fontSize: 13, color: brand.textMuted },
  vaxLink: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  vaxLinkText: { fontSize: 13, fontWeight: "600", color: brand.primary },
  emptyPet: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.lg },
  emptyPetTitle: { fontSize: 17, fontWeight: "700", color: brand.text },
  emptyPetBody: { fontSize: 14, color: brand.textMuted, textAlign: "center", lineHeight: 20 },
  primaryBtn: {
    marginTop: spacing.sm,
    backgroundColor: brand.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: radius.md,
  },
  primaryBtnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  quickGrid: { flexDirection: "row", gap: spacing.sm },
  quickItem: {
    flex: 1,
    backgroundColor: brand.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: brand.borderPrimary,
    paddingVertical: spacing.md,
    alignItems: "center",
    gap: 8,
  },
  quickIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: brand.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  quickLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: brand.text,
    textAlign: "center",
    lineHeight: 14,
  },
  statsRow: {
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "stretch",
  },
  statItem: {
    flex: 1,
    minWidth: 0,
    backgroundColor: brand.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: brand.borderPrimary,
    paddingVertical: spacing.md,
    paddingHorizontal: 4,
    alignItems: "center",
    gap: 6,
  },
  statIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: brand.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: {
    fontSize: 20,
    fontWeight: "800",
    color: brand.text,
    textAlign: "center",
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: brand.textMuted,
    textAlign: "center",
    lineHeight: 14,
  },
  premiumBanner: {
    marginTop: spacing.md,
    borderColor: brand.borderPrimary,
    backgroundColor: brand.muted,
  },
  premiumTitle: { fontSize: 15, fontWeight: "700", color: brand.primary },
  premiumBody: { marginTop: 4, fontSize: 13, lineHeight: 18, color: brand.textMuted },
  emptySection: { fontSize: 14, color: brand.textMuted },
  listCard: { marginBottom: spacing.sm },
  listRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  listIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: brand.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  listBody: { flex: 1 },
  listTitle: { fontSize: 15, fontWeight: "600", color: brand.text },
  listMeta: { fontSize: 12, color: brand.textMuted, marginTop: 2 },
  statusPill: {
    backgroundColor: brand.muted,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  statusPillActive: { backgroundColor: "rgba(123, 97, 255, 0.15)" },
  statusPillText: { fontSize: 10, fontWeight: "700", color: brand.primary },
  notifScroll: { marginBottom: spacing.md },
  notifChip: { width: 220, marginRight: spacing.sm },
  notifTitle: { fontSize: 13, fontWeight: "700", color: brand.text },
  notifBody: { fontSize: 12, color: brand.textMuted, marginTop: 4, lineHeight: 17 },
  notifUnread: { marginTop: 6, fontSize: 11, fontWeight: "600", color: brand.primary },
  unreadBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: brand.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  unreadBadgeText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  loader: { marginVertical: spacing.lg },
});
