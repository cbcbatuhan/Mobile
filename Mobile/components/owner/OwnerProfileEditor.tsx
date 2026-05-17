import FontAwesome from "@expo/vector-icons/FontAwesome";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SearchableOptionPicker } from "@/components/ui/SearchableOptionPicker";
import {
  getTurkeyCitySelectOptions,
  getTurkeyDistrictSelectOptions,
  matchTurkeyCityName,
  withLegacyLocationOption,
} from "@/lib/turkey-locations";
import { getSupabase } from "@/lib/supabase/client";
import {
  EMPTY_OWNER_PROFILE,
  fetchOwnerProfile,
  formatOwnerDisplayName,
  ownerProfileInitials,
  saveOwnerProfile,
} from "@/lib/supabase/owner-profile";
import { photoDisplayUri } from "@/lib/photo-display-url";
import { getEffectivePlanType } from "@/lib/plan-gating";
import { useSessionStore } from "@/stores/useSessionStore";
import { brand, radius, spacing } from "@/constants/theme";
import type { OwnerProfile } from "@/types/owner-panel";

type Props = {
  onSaved?: () => void;
};

export function OwnerProfileEditor({ onSaved }: Props) {
  const insets = useSafeAreaInsets();
  const sessionEmail = useSessionStore((s) => s.email);
  const planType = useSessionStore((s) => s.planType);
  const isPremium = getEffectivePlanType({ planType }) === "premium";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<OwnerProfile>(EMPTY_OWNER_PROFILE);
  const [draft, setDraft] = useState<OwnerProfile>(EMPTY_OWNER_PROFILE);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState("image/jpeg");
  const [removeAvatar, setRemoveAvatar] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const p = await fetchOwnerProfile(getSupabase());
      setProfile(p);
      setDraft(p);
      setRemoveAvatar(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Profil yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const displayName = formatOwnerDisplayName(profile, sessionEmail);
  const previewUri = removeAvatar ? null : photoUri ?? photoDisplayUri(draft.avatarUrl);
  const initials = ownerProfileInitials(profile, displayName);

  const cityOptions = useMemo(
    () => withLegacyLocationOption(getTurkeyCitySelectOptions(), draft.city),
    [draft.city],
  );
  const districtOptions = useMemo(
    () => withLegacyLocationOption(getTurkeyDistrictSelectOptions(draft.city), draft.district),
    [draft.city, draft.district],
  );

  async function pickPhoto() {
    setError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError("Galeri izni gerekli. Ayarlardan fotoğraf erişimini açın.");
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
    if (!asset.uri) {
      setError("Görsel seçilemedi.");
      return;
    }
    setPhotoUri(asset.uri);
    setPhotoMime(asset.mimeType ?? "image/jpeg");
    setRemoveAvatar(false);
  }

  async function handleSave() {
    if (!draft.firstName.trim() && !draft.lastName.trim()) {
      setError("Ad veya soyad girin.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await saveOwnerProfile(getSupabase(), draft, {
        photoUri: photoUri ?? undefined,
        photoMime,
        removeAvatar,
      });
      setProfile(updated);
      setDraft(updated);
      setPhotoUri(null);
      setRemoveAvatar(false);
      onSaved?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Profil kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <FontAwesome name="chevron-left" size={18} color={brand.primary} />
          <Text style={styles.backText}>Geri</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Profilim</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + spacing.xl }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={brand.primary} />
        }
      >
        <Card variant="muted" style={styles.idCard}>
          <Text style={styles.idLabel}>AnimaBuddy ID</Text>
          <Text style={styles.idValue}>{profile.animaBuddyId || "—"}</Text>
          <Text style={styles.idHint}>Bu kod bağlantı ve randevu eşleşmelerinde kullanılır; değiştirilemez.</Text>
        </Card>

        <Pressable style={styles.avatarBlock} onPress={() => void pickPhoto()}>
          {previewUri ? (
            <Image source={{ uri: previewUri }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarInitials}>{initials}</Text>
            </View>
          )}
          <Text style={styles.avatarAction}>Profil fotoğrafı değiştir</Text>
        </Pressable>

        {profile.avatarUrl || photoUri ? (
          <Pressable
            style={styles.removePhoto}
            onPress={() => {
              setRemoveAvatar(true);
              setPhotoUri(null);
              setDraft((d) => ({ ...d, avatarUrl: null }));
            }}
          >
            <Text style={styles.removePhotoText}>Fotoğrafı kaldır</Text>
          </Pressable>
        ) : null}

        {isPremium ? (
          <View style={styles.premiumPill}>
            <Text style={styles.premiumPillText}>Premium üye</Text>
          </View>
        ) : null}

        <Field
          label="Ad"
          value={draft.firstName}
          onChangeText={(firstName) => setDraft((d) => ({ ...d, firstName }))}
        />
        <Field
          label="Soyad"
          value={draft.lastName}
          onChangeText={(lastName) => setDraft((d) => ({ ...d, lastName }))}
        />
        <Field label="E-posta" value={profile.email} editable={false} hint="E-posta hesap ayarlarından değişir." />
        <Field
          label="Telefon"
          value={draft.phone}
          keyboardType="phone-pad"
          onChangeText={(phone) => setDraft((d) => ({ ...d, phone }))}
        />
        <SearchableOptionPicker
          label="Şehir (il)"
          value={draft.city}
          options={cityOptions}
          placeholder="İl seçin…"
          searchPlaceholder="İl ara…"
          onChange={(city) => {
            const matched = matchTurkeyCityName(city);
            setDraft((d) => ({ ...d, city: matched, district: "" }));
          }}
        />
        <SearchableOptionPicker
          label="İlçe"
          value={draft.district}
          options={districtOptions}
          placeholder={draft.city ? "İlçe seçin…" : "Önce il seçin"}
          searchPlaceholder="İlçe ara…"
          disabled={!draft.city}
          hint={draft.city ? undefined : "Önce şehir seçin."}
          onChange={(district) => setDraft((d) => ({ ...d, district }))}
        />
        <Field
          label="Hakkımda"
          value={draft.about}
          multiline
          onChangeText={(about) => setDraft((d) => ({ ...d, about }))}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button title={saving ? "Kaydediliyor…" : "Kaydet"} onPress={() => void handleSave()} loading={saving} />
        <Button title="Vazgeç" variant="outline" onPress={() => router.back()} disabled={saving} style={styles.cancel} />
      </ScrollView>
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  multiline,
  keyboardType,
  editable = true,
  hint,
}: {
  label: string;
  value: string;
  onChangeText?: (t: string) => void;
  multiline?: boolean;
  keyboardType?: "default" | "phone-pad";
  editable?: boolean;
  hint?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[
          styles.input,
          multiline && styles.inputMulti,
          !editable && styles.inputReadonly,
        ]}
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        multiline={multiline}
        keyboardType={keyboardType}
        placeholderTextColor={brand.textLight}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.cream },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: brand.border,
    backgroundColor: brand.surface,
  },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 4, minWidth: 72 },
  backText: { fontSize: 16, fontWeight: "600", color: brand.primary },
  headerTitle: { fontSize: 17, fontWeight: "700", color: brand.text },
  scroll: { padding: spacing.lg },
  idCard: { marginBottom: spacing.lg },
  idLabel: { fontSize: 11, fontWeight: "700", color: brand.primary, textTransform: "uppercase" },
  idValue: { fontSize: 22, fontWeight: "800", color: brand.text, marginTop: 4, letterSpacing: 1 },
  idHint: { marginTop: 6, fontSize: 12, lineHeight: 17, color: brand.textMuted },
  avatarBlock: { alignItems: "center", marginBottom: spacing.sm },
  avatar: {
    width: 112,
    height: 112,
    borderRadius: radius.xl,
    backgroundColor: brand.muted,
  },
  avatarPlaceholder: {
    width: 112,
    height: 112,
    borderRadius: radius.xl,
    backgroundColor: brand.muted,
    borderWidth: 1,
    borderColor: brand.borderPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitials: { fontSize: 36, fontWeight: "800", color: brand.primary },
  avatarAction: { marginTop: spacing.sm, fontSize: 14, fontWeight: "600", color: brand.primary },
  removePhoto: { alignSelf: "center", marginBottom: spacing.md },
  removePhotoText: { fontSize: 13, fontWeight: "600", color: brand.danger },
  premiumPill: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(245, 158, 11, 0.15)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    marginBottom: spacing.md,
  },
  premiumPillText: { fontSize: 11, fontWeight: "700", color: brand.warning },
  field: { marginBottom: spacing.md },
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
  inputMulti: { minHeight: 100, textAlignVertical: "top" },
  inputReadonly: { backgroundColor: brand.muted, color: brand.textMuted },
  hint: { marginTop: 4, fontSize: 12, color: brand.textMuted },
  row: { flexDirection: "row", gap: spacing.sm },
  half: { flex: 1, minWidth: 0 },
  error: { color: brand.danger, marginBottom: spacing.md, fontSize: 14 },
  cancel: { marginTop: spacing.sm },
});
