import FontAwesome from "@expo/vector-icons/FontAwesome";
import { router, useFocusEffect, type Href } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CaregiverDiscoverCard } from "@/components/owner/discover/CaregiverDiscoverCard";
import {
  CaregiverDiscoverHeaderSections,
  type CaregiverAvailFilter,
} from "@/components/owner/discover/CaregiverDiscoverHeaderSections";
import { DiscoverSegmentTabs } from "@/components/owner/discover/DiscoverSegmentTabs";
import { useOwnerDiscoverContext } from "@/components/owner/discover/OwnerDiscoverContext";
import {
  PremiumDiscoverUpsellModal,
  type DiscoverUpsellFeature,
} from "@/components/owner/discover/PremiumDiscoverUpsellModal";
import { VeterinarianDiscoverCard } from "@/components/owner/discover/VeterinarianDiscoverCard";
import { VetDiscoverHeaderSections } from "@/components/owner/discover/VetDiscoverHeaderSections";
import { brand, radius, spacing } from "@/constants/theme";
import type { Caregiver, Veterinarian } from "@/types/owner-panel";

function filterVets(list: Veterinarian[], q: string): Veterinarian[] {
  const query = q.trim().toLowerCase();
  if (!query) return list;
  return list.filter(
    (v) =>
      v.name.toLowerCase().includes(query) ||
      (v.clinicName ?? "").toLowerCase().includes(query) ||
      (v.city ?? "").toLowerCase().includes(query) ||
      (v.district ?? "").toLowerCase().includes(query) ||
      (v.specialty ?? "").toLowerCase().includes(query) ||
      (v.clinicAddress ?? "").toLowerCase().includes(query) ||
      (v.summary ?? "").toLowerCase().includes(query),
  );
}

function filterCaregivers(list: Caregiver[], q: string): Caregiver[] {
  const query = q.trim().toLowerCase();
  if (!query) return list;
  return list.filter(
    (c) =>
      c.name.toLowerCase().includes(query) ||
      c.city.toLowerCase().includes(query) ||
      c.district.toLowerCase().includes(query) ||
      c.headline.toLowerCase().includes(query) ||
      c.bio.toLowerCase().includes(query) ||
      c.serviceLabels.some((l) => l.toLowerCase().includes(query)),
  );
}

export function OwnerDiscoverScreen() {
  const insets = useSafeAreaInsets();
  const {
    segment,
    setSegment,
    profile,
    veterinarians,
    caregivers,
    linkedVets,
    linkedIds,
    pendingVetIds,
    vetInvites,
    favoriteVetIds,
    favoriteVets,
    favoriteCgIds,
    favoriteCaregivers,
    favoriteVetPending,
    favoriteCgPending,
    actionBusy,
    actionError,
    setActionError,
    loading,
    error,
    refresh,
    isPremium,
    sendVetConnectionRequest,
    sendVetConnectionByAnimaBuddyId,
    cancelVetConnectionRequest,
    removeLinkedVeterinarian,
    acceptVetInvite,
    declineVetInvite,
    toggleFavoriteVeterinarian,
    toggleFavoriteCaregiver,
  } = useOwnerDiscoverContext();
  const [search, setSearch] = useState("");
  const [availFilter, setAvailFilter] = useState<CaregiverAvailFilter>("");
  const [upsell, setUpsell] = useState<DiscoverUpsellFeature | null>(null);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const filteredVets = useMemo(() => {
    if (!isPremium || !search.trim()) return veterinarians;
    return filterVets(veterinarians, search);
  }, [veterinarians, search, isPremium]);

  const filteredCaregivers = useMemo(() => {
    let list = caregivers;
    if (availFilter) list = list.filter((c) => c.availability === availFilter);
    if (isPremium && search.trim()) list = filterCaregivers(list, search);
    return list;
  }, [caregivers, search, isPremium, availFilter]);

  const locationHint =
    profile?.city?.trim() || profile?.district?.trim()
      ? `Profiliniz: ${[profile.district, profile.city].filter(Boolean).join(", ")} — yakın kayıtlar önce`
      : "Profil il/ilçe bilginizi ekleyin; size yakın kayıtlar önce listelenir.";

  function openVet(id: string) {
    router.push(`/panel/hayvan-sahibi/kesfet/veteriner/${id}` as Href);
  }

  function openCaregiver(id: string) {
    if (!isPremium) {
      setUpsell("directory_detail");
      return;
    }
    router.push(`/panel/hayvan-sahibi/kesfet/bakici/${id}` as Href);
  }

  function openMessagesWithCaregiver(caregiverId: string) {
    if (!isPremium) {
      setUpsell("messages");
      return;
    }
    router.push({
      pathname: "/panel/hayvan-sahibi/mesajlar",
      params: { startCaregiver: caregiverId },
    });
  }

  function onSearchFocus() {
    if (!isPremium) setUpsell("directory_search");
  }

  const vetHandlers = {
    onOpenProfile: openVet,
    onToggleFavorite: toggleFavoriteVeterinarian,
    onSendConnection: sendVetConnectionRequest,
    onCancelConnection: cancelVetConnectionRequest,
    onRemoveConnection: removeLinkedVeterinarian,
    onUpsell: setUpsell,
    isPremium,
    linkedIds,
    pendingVetIds,
    favoriteVetIds,
    favoriteVetPending,
    actionBusy,
  };

  const cgHandlers = {
    onOpenProfile: openCaregiver,
    onToggleFavorite: toggleFavoriteCaregiver,
    onMessage: openMessagesWithCaregiver,
    onUpsell: setUpsell,
    isPremium,
    favoriteCgIds,
    favoriteCgPending,
    actionBusy,
  };

  const listData =
    segment === "veterinerler"
      ? (filteredVets as (Veterinarian | Caregiver)[])
      : (filteredCaregivers as (Veterinarian | Caregiver)[]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <FlatList
        data={listData}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={() => void refresh()} tintColor={brand.primary} />
        }
        ListHeaderComponent={
          <View>
            <Text style={styles.title}>Keşfet</Text>
            <Text style={styles.subtitle}>Onaylı veteriner ve bakıcı dizini</Text>
            <DiscoverSegmentTabs segment={segment} onChange={setSegment} />
            <Text style={styles.locationHint}>{locationHint}</Text>
            <View style={styles.searchWrap}>
              <FontAwesome name="search" size={16} color={brand.textLight} style={styles.searchIcon} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                onFocus={onSearchFocus}
                placeholder={isPremium ? "Ara…" : "Arama Premium ile"}
                placeholderTextColor={brand.textLight}
                editable={isPremium}
                style={[styles.searchInput, !isPremium && styles.searchDisabled]}
              />
              {!isPremium ? (
                <Pressable onPress={() => setUpsell("directory_search")} hitSlop={8}>
                  <FontAwesome name="lock" size={16} color={brand.primary} />
                </Pressable>
              ) : null}
            </View>
            {!isPremium ? (
              <View style={styles.freeBanner}>
                <Text style={styles.freeBannerText}>
                  Liste her planda açık; bağlantı, detay profil ve arama Premium ile.
                </Text>
              </View>
            ) : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {actionError ? (
              <Pressable onPress={() => setActionError(null)} style={styles.actionErr}>
                <Text style={styles.actionErrText}>{actionError}</Text>
              </Pressable>
            ) : null}
            {loading && listData.length === 0 && segment === "bakicilar" ? (
              <ActivityIndicator style={styles.loader} color={brand.primary} />
            ) : null}
            {segment === "veterinerler" ? (
              <VetDiscoverHeaderSections
                profile={profile}
                vetInvites={vetInvites}
                linkedVets={linkedVets}
                favoriteVets={favoriteVets}
                onAcceptInvite={acceptVetInvite}
                onDeclineInvite={declineVetInvite}
                onSendByAnimaBuddyId={sendVetConnectionByAnimaBuddyId}
                {...vetHandlers}
              />
            ) : (
              <CaregiverDiscoverHeaderSections
                favoriteCaregivers={favoriteCaregivers}
                availFilter={availFilter}
                onAvailFilterChange={setAvailFilter}
                {...cgHandlers}
              />
            )}
          </View>
        }
        renderItem={({ item }) =>
          segment === "veterinerler" ? (
            <VeterinarianDiscoverCard
              vet={item as Veterinarian}
              favorited={favoriteVetIds.includes(item.id)}
              favoriteBusy={Boolean(favoriteVetPending[item.id])}
              linked={linkedIds.has(item.id)}
              pending={pendingVetIds.has(item.id)}
              actionBusy={Boolean(actionBusy)}
              onOpenProfile={() => {
                if (!isPremium) {
                  setUpsell("directory_detail");
                  return;
                }
                openVet(item.id);
              }}
              onToggleFavorite={() => void toggleFavoriteVeterinarian(item.id)}
              onSendConnection={() => {
                if (!isPremium) {
                  setUpsell("vet_connection");
                  return;
                }
                void sendVetConnectionRequest(item.id);
              }}
              onCancelConnection={() => void cancelVetConnectionRequest(item.id)}
              onRemoveConnection={() => void removeLinkedVeterinarian(item.id)}
            />
          ) : (
            <CaregiverDiscoverCard
              caregiver={item as Caregiver}
              favorited={favoriteCgIds.includes(item.id)}
              favoriteBusy={Boolean(favoriteCgPending[item.id])}
              actionBusy={Boolean(actionBusy)}
              onOpenProfile={() => openCaregiver(item.id)}
              onToggleFavorite={() => void toggleFavoriteCaregiver(item.id)}
              onMessage={() => openMessagesWithCaregiver(item.id)}
            />
          )
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <FontAwesome
                name={segment === "veterinerler" ? "stethoscope" : "heart"}
                size={32}
                color={brand.textLight}
              />
              <Text style={styles.emptyTitle}>
                {segment === "veterinerler" ? "Veteriner bulunamadı" : "Bakıcı bulunamadı"}
              </Text>
              <Text style={styles.emptyBody}>
                {search.trim() && isPremium
                  ? "Arama kriterlerinizi değiştirmeyi deneyin."
                  : "Henüz dizinde kayıt yok veya yüklenemedi."}
              </Text>
            </View>
          ) : segment === "veterinerler" ? (
            <ActivityIndicator style={styles.loader} color={brand.primary} />
          ) : null
        }
      />
      <PremiumDiscoverUpsellModal visible={upsell !== null} feature={upsell} onClose={() => setUpsell(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.cream },
  list: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  title: { fontSize: 26, fontWeight: "800", color: brand.text },
  subtitle: { marginTop: 4, fontSize: 15, color: brand.textMuted },
  locationHint: { marginTop: spacing.sm, fontSize: 13, lineHeight: 18, color: brand.textMuted },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    height: 44,
    borderRadius: radius.lg,
    backgroundColor: brand.surface,
    borderWidth: 1,
    borderColor: brand.border,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 15, color: brand.text },
  searchDisabled: { color: brand.textLight },
  freeBanner: {
    marginTop: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: brand.muted,
    borderWidth: 1,
    borderColor: brand.borderPrimary,
  },
  freeBannerText: { fontSize: 13, lineHeight: 18, color: brand.textMuted },
  error: { marginTop: spacing.sm, fontSize: 14, color: brand.danger },
  actionErr: {
    marginTop: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.4)",
  },
  actionErrText: { fontSize: 13, color: "#92400e" },
  loader: { marginTop: spacing.xl },
  separator: { height: spacing.md },
  empty: { alignItems: "center", paddingVertical: 48, gap: 8 },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: brand.text },
  emptyBody: { fontSize: 14, color: brand.textMuted, textAlign: "center" },
});
