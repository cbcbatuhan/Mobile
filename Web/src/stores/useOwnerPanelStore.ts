import { create } from "zustand";
import { MOCK_NOTIFICATION_PREFS, MOCK_PRIVACY_PREFS, MOCK_SECURITY_PREFS } from "@/lib/owner-panel-mock";
import { revokePetBlobUrl } from "@/lib/pet-photo-url";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  EMPTY_OWNER_PROFILE,
  fetchOwnerProfile,
  persistOwnerProfile,
} from "@/lib/supabase/owner-profile";
import {
  deleteOwnerPet,
  fetchOwnerPets,
  insertOwnerPet,
  petRowToPet,
  updateOwnerPet,
} from "@/lib/supabase/owner-pets";
import { fetchVaccinationRecordsForPets, replacePetVaccinationRecords } from "@/lib/supabase/pet-vaccination-records";
import { uploadOwnerProfileAvatar } from "@/lib/supabase/profile-photo-storage";
import { uploadOwnerPetPhoto } from "@/lib/supabase/pet-photo-storage";
import { deriveNextVaccineSummary } from "@/lib/vaccination-summary";
import type {
  CareRequest,
  Caregiver,
  MessageThread,
  OwnerProfile,
  OwnerSystemNotification,
  Pet,
  PetDraft,
  PrivacyPrefs,
  NotificationPrefs,
  SecurityPrefs,
  Veterinarian,
  VetVisitSummaryItem,
} from "@/types/owner-panel";
import type { VetToOwnerConnectionInvite } from "@/types/vet-connections";
import type { VaccinationCard } from "@/types/vaccination";
import { migrateVaccinationCardsList } from "@/lib/vaccination-migration";
import type { PlanType } from "@/types/plan";
import { getLoggedInUserEffectivePlanType } from "@/lib/plan-gating";
import { fetchOwnerAppointmentsForPanel } from "@/lib/supabase/owner-appointments";
import {
  createOwnerAppointmentRequest,
  ownerCancelAppointment,
} from "@/lib/supabase/vet-appointments";
import type { OwnerPendingOutgoingRequest } from "@/lib/supabase/vet-connections";
import type { SharedOwnerAppointment } from "@/types/appointment-bridge";
import { fetchDirectoryCaregivers } from "@/lib/supabase/caregiver-directory";
import {
  addFavoriteCaregiver,
  addFavoriteVeterinarian,
  fetchOwnerFavoriteIds,
  removeFavoriteCaregiver,
  removeFavoriteVeterinarian,
} from "@/lib/supabase/owner-favorites";
import {
  cancelOwnerConnectionRequest,
  endVetOwnerLinkAsOwner,
  fetchDirectoryVeterinarians,
  fetchOwnerVetConnectionState,
  ownerRespondVetInvite,
  sendOwnerVetConnectionRequest,
} from "@/lib/supabase/vet-connections";
import { fetchOwnerDashboardBundle } from "@/lib/supabase/owner-dashboard-bundle";
import type { AccountSettingsBundle } from "@/lib/supabase/account-settings";

function normalizeVaccinationCardsList(cards: VaccinationCard[]): VaccinationCard[] {
  return migrateVaccinationCardsList(
    cards.map((c) => ({
      ...c,
      applicationCompletedAt: c.applicationCompletedAt ?? null,
      nextDueCompletedByUser: c.nextDueCompletedByUser ?? null,
      nextDueCompletedAt: c.nextDueCompletedAt ?? null,
    })),
  );
}

type OwnerPanelState = {
  profile: OwnerProfile;
  /** Yalnızca `owner_user_id === auth.uid()` hayvanları (`fetchOwnerPets`); veteriner bağlantısındaki başka sahiplerin pet’leri burada tutulmaz. */
  pets: Pet[];
  favoriteCaregiverIds: string[];
  favoriteVeterinarianIds: string[];
  /** Favori butonu istek sürerken (çift tıklama / yarış engeli). */
  favoriteVetTogglePending: Record<string, boolean>;
  favoriteCaregiverTogglePending: Record<string, boolean>;
  /** Onaylı bakıcı rehberi (Supabase RPC). */
  directoryCaregivers: Caregiver[];
  /** Onaylı veteriner rehberi (Supabase). */
  directoryVeterinarians: Veterinarian[];
  /** Bağlı veteriner kartları (sunucu özeti). */
  linkedVeterinarians: Veterinarian[];
  /** Giden bekleyen bağlantı istekleri (istek kimliği + hedef veteriner). */
  pendingOutgoingRequests: OwnerPendingOutgoingRequest[];
  /** Bağlantı isteği gönderilmiş veteriner kullanıcı id’leri (UI uyumu). */
  pendingVetConnectionIds: string[];
  /** Veteriner, AnimaBuddy ID ile gönderdiği; sahip onayı bekleyen teklifler */
  vetToOwnerConnectionInvites: VetToOwnerConnectionInvite[];
  /** Supabase appointments — sahip paneli. */
  ownerAppointments: SharedOwnerAppointment[];
  ownerAppointmentsLoaded: boolean;
  ownerAppointmentsError: string | null;
  viewedCaregiverIds: string[];
  workedCaregiverIds: string[];
  linkedVeterinarianIds: string[];
  lastVetVisits: VetVisitSummaryItem[];
  messages: MessageThread[];
  careRequests: CareRequest[];
  /** `notifications` tablosu (özet kartı). */
  systemNotifications: OwnerSystemNotification[];
  ownerDashboardLoading: boolean;
  ownerDashboardError: string | null;
  notificationPrefs: NotificationPrefs;
  privacyPrefs: PrivacyPrefs;
  securityPrefs: SecurityPrefs;

  /** Profil + sahip rol satırını Supabase’e yazar; başarıda store’u sunucu verisiyle yeniler. */
  saveOwnerProfile: (
    next: OwnerProfile,
    opts?: { avatarFile?: File | null },
  ) => Promise<string | null>;
  reloadProfileFromSupabase: () => Promise<string | null>;

  setPetsFromServer: (pets: Pet[]) => void;
  reloadPetsFromSupabase: () => Promise<string | null>;
  /** `photoFile`: yeni seçilen dosya; blob önizleme URL’si DB’ye yazılmaz, önce Storage’a yüklenir. */
  addPet: (input: PetDraft, photoFile?: File | null) => Promise<string | null>;
  updatePet: (id: string, patch: Partial<PetDraft>, photoFile?: File | null) => Promise<string | null>;
  removePet: (id: string) => Promise<string | null>;

  updatePetVaccinationCards: (petId: string, cards: VaccinationCard[]) => Promise<string | null>;
  setPetVaccinationRemindersEnabled: (petId: string, enabled: boolean) => Promise<string | null>;

  toggleFavoriteCaregiver: (caregiverId: string) => Promise<string | null>;
  toggleFavoriteVeterinarian: (vetId: string) => Promise<string | null>;
  loadOwnerFavorites: () => Promise<string | null>;
  loadDirectoryCaregivers: () => Promise<string | null>;
  loadDirectoryVeterinarians: () => Promise<string | null>;
  loadOwnerVetConnections: () => Promise<string | null>;
  loadOwnerAppointments: () => Promise<string | null>;
  /** Özet + mesaj / ziyaret / bakım talebi / bildirim verilerini tek RPC ile senkronlar. */
  loadOwnerDashboardBundle: () => Promise<string | null>;
  requestOwnerAppointment: (input: {
    vetUserId: string;
    petId: string;
    slotStartIso: string;
    reason: string;
    description: string;
  }) => Promise<string | null>;
  cancelOwnerAppointment: (appointmentId: string) => Promise<string | null>;
  sendVetConnectionRequest: (vetUserId: string, message?: string) => Promise<string | null>;
  cancelVetConnectionRequestForVet: (vetUserId: string) => Promise<string | null>;
  removeLinkedVeterinarian: (vetUserId: string) => Promise<string | null>;
  acceptVetToOwnerConnectionInvite: (inviteId: string) => Promise<string | null>;
  declineVetToOwnerConnectionInvite: (inviteId: string) => Promise<string | null>;

  markThreadRead: (threadId: string) => void;
  updateCareRequestStatus: (id: string, status: CareRequest["status"]) => void;

  setNotificationPrefs: (patch: Partial<NotificationPrefs>) => void;
  setPrivacyPrefs: (patch: Partial<PrivacyPrefs>) => void;
  setSecurityPrefs: (patch: Partial<SecurityPrefs>) => void;

  accountFrozen: boolean;
  /** Supabase Auth `new_email` beklerken dolu olabilir. */
  pendingEmailChange: string | null;

  setAccountFrozen: (frozen: boolean) => void;
  setPendingEmailChange: (email: string | null) => void;
  /** Hesap ayarları sunucudan geldikten sonra bildirim / gizlilik / MFA özeti / dondurma / bekleyen e-posta. */
  syncFromAccountSettingsBundle: (bundle: AccountSettingsBundle, twoFactorEnabled: boolean) => void;

  /** Abonelik planına göre Premium-only alanları doldurur veya Free için temizler (mock). */
  syncWithSubscriptionPlan: (plan: PlanType) => void;
};

export const useOwnerPanelStore = create<OwnerPanelState>((set, get) => ({
  profile: { ...EMPTY_OWNER_PROFILE },
  pets: [],
  favoriteCaregiverIds: [],
  favoriteVeterinarianIds: [],
  favoriteVetTogglePending: {},
  favoriteCaregiverTogglePending: {},
  directoryCaregivers: [],
  directoryVeterinarians: [],
  linkedVeterinarians: [],
  pendingOutgoingRequests: [],
  pendingVetConnectionIds: [],
  vetToOwnerConnectionInvites: [],
  ownerAppointments: [],
  ownerAppointmentsLoaded: false,
  ownerAppointmentsError: null,
  viewedCaregiverIds: [],
  workedCaregiverIds: [],
  linkedVeterinarianIds: [],
  lastVetVisits: [],
  messages: [],
  careRequests: [],
  systemNotifications: [],
  ownerDashboardLoading: false,
  ownerDashboardError: null,
  notificationPrefs: { ...MOCK_NOTIFICATION_PREFS },
  privacyPrefs: { ...MOCK_PRIVACY_PREFS },
  securityPrefs: { ...MOCK_SECURITY_PREFS },
  accountFrozen: false,
  pendingEmailChange: null,

  reloadProfileFromSupabase: async () => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const profile = await fetchOwnerProfile(supabase);
      set({ profile });
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Profil yüklenemedi.";
    }
  },

  saveOwnerProfile: async (next, opts) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return "Oturum bulunamadı. Lütfen tekrar giriş yapın.";

      let merged: OwnerProfile = { ...next, animaBuddyId: get().profile.animaBuddyId };
      if (opts?.avatarFile) {
        const url = await uploadOwnerProfileAvatar(supabase, user.id, opts.avatarFile);
        merged = { ...merged, avatarUrl: url };
      }
      await persistOwnerProfile(supabase, merged);
      const profile = await fetchOwnerProfile(supabase);
      set({ profile });
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Profil kaydedilemedi.";
    }
  },

  setPetsFromServer: (pets) => set({ pets }),

  reloadPetsFromSupabase: async () => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const list = await fetchOwnerPets(supabase);
      set({ pets: list });
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Hayvanlar yüklenemedi.";
    }
  },

  addPet: async (input, photoFile) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return "Oturum bulunamadı. Lütfen tekrar giriş yapın.";
      const sortOrder = get().pets.length;
      let pet = await insertOwnerPet(supabase, user.id, input, sortOrder);
      if (photoFile) {
        try {
          const url = await uploadOwnerPetPhoto(supabase, user.id, pet.id, photoFile);
          const row = await updateOwnerPet(supabase, pet.id, { photoUrl: url });
          pet = petRowToPet(row, pet.vaccinationCards);
        } catch (upErr) {
          const msg = upErr instanceof Error ? upErr.message : "Fotoğraf yüklenemedi.";
          void (await get().reloadPetsFromSupabase());
          return `${msg} Hayvan kaydı oluşturuldu; fotoğrafı düzenlemeden tekrar yükleyebilirsiniz.`;
        }
      }
      set((s) => ({ pets: [...s.pets, pet] }));
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Hayvan eklenemedi.";
    }
  },

  updatePet: async (id, patch, photoFile) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return "Oturum bulunamadı. Lütfen tekrar giriş yapın.";
      let resolved: Partial<PetDraft> = { ...patch };
      if (photoFile) {
        const url = await uploadOwnerPetPhoto(supabase, user.id, id, photoFile);
        resolved = { ...resolved, photoUrl: url };
      }
      const { vaccinationCards: vaxSync, ...petFields } = resolved;
      const row = await updateOwnerPet(supabase, id, petFields);
      let mergedCards = get().pets.find((p) => p.id === id)?.vaccinationCards ?? [];
      if (vaxSync !== undefined) {
        await replacePetVaccinationRecords(supabase, id, vaxSync);
        const vaxMap = await fetchVaccinationRecordsForPets(supabase, [id]);
        mergedCards = normalizeVaccinationCardsList((vaxMap.get(id) ?? []).map((c) => ({ ...c })));
      }
      set((s) => ({
        pets: s.pets.map((p) => {
          if (p.id !== id) return p;
          if (p.photoUrl?.startsWith("blob:")) {
            revokePetBlobUrl(p.photoUrl);
          }
          return petRowToPet(row, mergedCards);
        }),
      }));
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Hayvan güncellenemedi.";
    }
  },

  removePet: async (id) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      await deleteOwnerPet(supabase, id);
      set((s) => {
        const victim = s.pets.find((p) => p.id === id);
        revokePetBlobUrl(victim?.photoUrl);
        return { pets: s.pets.filter((p) => p.id !== id) };
      });
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Hayvan silinemedi.";
    }
  },

  updatePetVaccinationCards: async (petId, cards) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      await replacePetVaccinationRecords(supabase, petId, cards);
      const vaxMap = await fetchVaccinationRecordsForPets(supabase, [petId]);
      const fresh = normalizeVaccinationCardsList((vaxMap.get(petId) ?? []).map((c) => ({ ...c })));
      const summary = deriveNextVaccineSummary(fresh);
      set((s) => ({
        pets: s.pets.map((p) =>
          p.id === petId
            ? {
                ...p,
                vaccinationCards: fresh,
                nextVaccineDate: summary.date,
                nextVaccineLabel: summary.label,
                updatedAt: new Date().toISOString(),
              }
            : p,
        ),
      }));
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Aşı kayıtları kaydedilemedi.";
    }
  },

  setPetVaccinationRemindersEnabled: async (petId, enabled) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      await updateOwnerPet(supabase, petId, { vaccinationRemindersEnabled: enabled });
      set((s) => ({
        pets: s.pets.map((p) =>
          p.id === petId ? { ...p, vaccinationRemindersEnabled: enabled } : p,
        ),
      }));
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Hatırlatma ayarı kaydedilemedi.";
    }
  },

  toggleFavoriteCaregiver: async (caregiverId) => {
    const prevIds = get().favoriteCaregiverIds;
    const has = prevIds.includes(caregiverId);
    if (get().favoriteCaregiverTogglePending[caregiverId]) return "İşlem sürüyor.";
    const nextIds = has ? prevIds.filter((x) => x !== caregiverId) : [...prevIds, caregiverId];
    set((s) => ({
      favoriteCaregiverIds: nextIds,
      favoriteCaregiverTogglePending: { ...s.favoriteCaregiverTogglePending, [caregiverId]: true },
    }));
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const err = has ? await removeFavoriteCaregiver(supabase, caregiverId) : await addFavoriteCaregiver(supabase, caregiverId);
      if (err) throw new Error(err);
      set((s) => {
        const { [caregiverId]: _, ...rest } = s.favoriteCaregiverTogglePending;
        return { favoriteCaregiverTogglePending: rest };
      });
      return null;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Favori güncellenemedi.";
      set((s) => {
        const { [caregiverId]: _, ...rest } = s.favoriteCaregiverTogglePending;
        return {
          favoriteCaregiverIds: prevIds,
          favoriteCaregiverTogglePending: rest,
        };
      });
      return msg;
    }
  },

  toggleFavoriteVeterinarian: async (vetId) => {
    const prevIds = get().favoriteVeterinarianIds;
    const has = prevIds.includes(vetId);
    if (get().favoriteVetTogglePending[vetId]) return "İşlem sürüyor.";
    const nextIds = has ? prevIds.filter((x) => x !== vetId) : [...prevIds, vetId];
    set((s) => ({
      favoriteVeterinarianIds: nextIds,
      favoriteVetTogglePending: { ...s.favoriteVetTogglePending, [vetId]: true },
    }));
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const err = has ? await removeFavoriteVeterinarian(supabase, vetId) : await addFavoriteVeterinarian(supabase, vetId);
      if (err) throw new Error(err);
      set((s) => {
        const { [vetId]: _, ...rest } = s.favoriteVetTogglePending;
        return { favoriteVetTogglePending: rest };
      });
      return null;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Favori güncellenemedi.";
      set((s) => {
        const { [vetId]: _, ...rest } = s.favoriteVetTogglePending;
        return {
          favoriteVeterinarianIds: prevIds,
          favoriteVetTogglePending: rest,
        };
      });
      return msg;
    }
  },

  loadOwnerFavorites: async () => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const ids = await fetchOwnerFavoriteIds(supabase);
      set({
        favoriteVeterinarianIds: ids.veterinarianIds,
        favoriteCaregiverIds: ids.caregiverIds,
      });
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Favoriler yüklenemedi.";
    }
  },

  loadDirectoryCaregivers: async () => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const list = await fetchDirectoryCaregivers(supabase);
      set({ directoryCaregivers: list });
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Bakıcı listesi yüklenemedi.";
    }
  },

  loadDirectoryVeterinarians: async () => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const list = await fetchDirectoryVeterinarians(supabase);
      set({ directoryVeterinarians: list });
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Veteriner listesi yüklenemedi.";
    }
  },

  loadOwnerVetConnections: async () => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const bundle = await fetchOwnerVetConnectionState(supabase);
      set({
        linkedVeterinarians: bundle.linked,
        linkedVeterinarianIds: bundle.linked.map((v) => v.id),
        pendingOutgoingRequests: bundle.pendingOutgoing,
        pendingVetConnectionIds: bundle.pendingOutgoing.map((r) => r.vetUserId),
        vetToOwnerConnectionInvites: bundle.vetInvites,
      });
      void get().loadOwnerAppointments();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Bağlantı bilgileri yüklenemedi.";
    }
  },

  loadOwnerAppointments: async () => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const p = get().profile;
      const ownerName = `${p.firstName} ${p.lastName}`.trim() || "Hayvan sahibi";
      const list = await fetchOwnerAppointmentsForPanel(supabase, {
        animaBuddyId: p.animaBuddyId,
        displayName: ownerName,
        phone: p.phone,
      });
      set({ ownerAppointments: list, ownerAppointmentsLoaded: true, ownerAppointmentsError: null });
      return null;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Randevular yüklenemedi.";
      set({ ownerAppointmentsLoaded: true, ownerAppointmentsError: msg });
      return msg;
    }
  },

  loadOwnerDashboardBundle: async () => {
    set({ ownerDashboardLoading: true, ownerDashboardError: null });
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const bundle = await fetchOwnerDashboardBundle(supabase);
      set({
        messages: bundle.messageThreads,
        lastVetVisits: bundle.lastVetVisits,
        careRequests: bundle.careRequests,
        notificationPrefs: bundle.notificationPrefs,
        systemNotifications: bundle.notifications,
        ownerDashboardLoading: false,
        ownerDashboardError: null,
      });
      return null;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Özet verileri yüklenemedi.";
      set({ ownerDashboardLoading: false, ownerDashboardError: msg });
      return msg;
    }
  },

  requestOwnerAppointment: async (input) => {
    if (getLoggedInUserEffectivePlanType() === "free") {
      return "Veteriner randevusu oluşturmak Premium üyelik gerektirir.";
    }
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const res = await createOwnerAppointmentRequest(supabase, {
        vetUserId: input.vetUserId,
        petId: input.petId,
        slotStartIso: input.slotStartIso,
        reason: input.reason,
        description: input.description,
      });
      if (!res.ok) return res.error;
      await get().loadOwnerAppointments();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Randevu talebi gönderilemedi.";
    }
  },

  cancelOwnerAppointment: async (appointmentId) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const res = await ownerCancelAppointment(supabase, appointmentId);
      if (!res.ok) return res.error ?? "İptal edilemedi.";
      await get().loadOwnerAppointments();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "İptal edilemedi.";
    }
  },

  sendVetConnectionRequest: async (vetUserId, message) => {
    if (getLoggedInUserEffectivePlanType() === "free") {
      return "Bu işlem Premium üyelik gerektirir.";
    }
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const res = await sendOwnerVetConnectionRequest(supabase, vetUserId, message);
      if (!res.ok) return res.message;
      await get().loadOwnerVetConnections();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "İstek gönderilemedi.";
    }
  },

  cancelVetConnectionRequestForVet: async (vetUserId) => {
    const row = get().pendingOutgoingRequests.find((r) => r.vetUserId === vetUserId);
    if (!row) return null;
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const err = await cancelOwnerConnectionRequest(supabase, row.requestId);
      if (err) return err;
      await get().loadOwnerVetConnections();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "İstek iptal edilemedi.";
    }
  },

  removeLinkedVeterinarian: async (vetUserId) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const err = await endVetOwnerLinkAsOwner(supabase, vetUserId);
      if (err) return err;
      await get().loadOwnerVetConnections();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Bağlantı kaldırılamadı.";
    }
  },

  acceptVetToOwnerConnectionInvite: async (inviteId) => {
    if (getLoggedInUserEffectivePlanType() === "free") {
      return "Bu işlem Premium üyelik gerektirir.";
    }
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const err = await ownerRespondVetInvite(supabase, inviteId, true);
      if (err) return err;
      await get().loadOwnerVetConnections();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Teklif onaylanamadı.";
    }
  },

  declineVetToOwnerConnectionInvite: async (inviteId) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const err = await ownerRespondVetInvite(supabase, inviteId, false);
      if (err) return err;
      await get().loadOwnerVetConnections();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Teklif reddedilemedi.";
    }
  },

  markThreadRead: (threadId) =>
    set((s) => ({
      messages: s.messages.map((m) =>
        m.id === threadId ? { ...m, unreadCount: 0 } : m,
      ),
    })),

  updateCareRequestStatus: (id, status) => {
    if (getLoggedInUserEffectivePlanType() === "free") return;
    set((s) => ({
      careRequests: s.careRequests.map((c) => (c.id === id ? { ...c, status } : c)),
    }));
  },

  setNotificationPrefs: (patch) =>
    set((s) => ({
      notificationPrefs: { ...s.notificationPrefs, ...patch },
    })),

  setPrivacyPrefs: (patch) =>
    set((s) => ({ privacyPrefs: { ...s.privacyPrefs, ...patch } })),

  setSecurityPrefs: (patch) =>
    set((s) => ({ securityPrefs: { ...s.securityPrefs, ...patch } })),

  setAccountFrozen: (frozen) => set({ accountFrozen: frozen }),

  setPendingEmailChange: (email) => set({ pendingEmailChange: email }),

  syncFromAccountSettingsBundle: (bundle, twoFactorEnabled) =>
    set((s) => ({
      notificationPrefs: {
        email: bundle.notificationPrefs.email,
        inApp: bundle.notificationPrefs.inApp,
        marketing: bundle.notificationPrefs.marketing,
      },
      privacyPrefs: {
        profileVisibleToPros: bundle.profilesFlags.privacy.profileVisibleToPros,
        showPhoneToFavorites: bundle.profilesFlags.privacy.showPhoneToFavoritesOnly,
      },
      securityPrefs: { ...s.securityPrefs, twoFactorEnabled },
      accountFrozen: bundle.profilesFlags.accountFrozen,
      pendingEmailChange: bundle.pendingNewEmail,
    })),

  syncWithSubscriptionPlan: (plan) => {
    if (plan === "free") {
      set({
        linkedVeterinarianIds: [],
        linkedVeterinarians: [],
        pendingVetConnectionIds: [],
        pendingOutgoingRequests: [],
        vetToOwnerConnectionInvites: [],
        ownerAppointments: [],
        ownerAppointmentsLoaded: true,
        ownerAppointmentsError: null,
      });
      void get().loadOwnerVetConnections();
      void get().loadOwnerAppointments();
      void get().loadOwnerDashboardBundle();
      return;
    }
    void get().loadOwnerVetConnections();
    void get().loadOwnerDashboardBundle();
  },
}));

export function getCaregiverById(id: string): Caregiver | undefined {
  return useOwnerPanelStore.getState().directoryCaregivers.find((c) => c.id === id);
}

export function listCaregivers(): Caregiver[] {
  return useOwnerPanelStore.getState().directoryCaregivers;
}

export function getDirectoryVeterinarianById(id: string): Veterinarian | undefined {
  const s = useOwnerPanelStore.getState();
  return s.linkedVeterinarians.find((v) => v.id === id) ?? s.directoryVeterinarians.find((v) => v.id === id);
}

export function listDirectoryVeterinarians(): Veterinarian[] {
  return useOwnerPanelStore.getState().directoryVeterinarians;
}
