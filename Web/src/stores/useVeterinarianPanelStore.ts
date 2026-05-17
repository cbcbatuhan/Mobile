import { create } from "zustand";
import { formatVetPanelWorkingHours } from "@/lib/working-hours";
import { deriveNextVaccineSummary } from "@/lib/vaccination-summary";
import {
  createEmptyPersonalProfile,
  createEmptyVeterinarianClinicBrandingProfile,
  fetchVeterinarianPanelProfileBundle,
  persistVeterinarianPanelProfiles,
} from "@/lib/supabase/veterinarian-profile";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  acceptConnectionRequestAsVet,
  fetchLinkedOwnerDetailForVet,
  fetchVetIncomingConnectionRequests,
  fetchVetLinkedOwnerCards,
  fetchVetOutgoingInvitesFromDb,
  rejectConnectionRequestAsVet,
  vetEndOwnerLink,
  vetProposeOwnerInvite,
} from "@/lib/supabase/vet-connections";
import {
  insertVetVisitReport,
  fetchVetVisitReports,
  updateVetVisitReport,
  type VetVisitReportDraft,
  type VetVisitReportUpdateFields,
} from "@/lib/supabase/vet-visit-reports";
import {
  deleteVetManualPatient,
  fetchVetPatients,
  insertManualVetPatient,
  isVetLinkedPlatformPatient,
  persistLinkedPetVaccinationCards,
  persistManualPatientVaccinationCards,
  persistVetPatient,
  registerLinkedOwnerPetAsPatient as registerLinkedOwnerPetInDb,
  updateLinkedPetReminderPreference,
} from "@/lib/supabase/vet-patients";
import { fetchVeterinarianDashboardSummary } from "@/lib/supabase/vet-dashboard";
import { fetchVeterinarianAnalyticsBundle } from "@/lib/supabase/vet-analytics";
import {
  createDefaultWeeklyAvailabilityTemplate,
  fetchVetAppointmentsForPanel,
  fetchVetWeeklyAvailability,
  replaceVetWeeklyAvailability,
  vetCancelAppointment,
  vetSetAppointmentStatus,
  type VetWeeklyAvailabilityRow,
} from "@/lib/supabase/vet-appointments";
import type {
  VetDashboardIncomingMessage,
  VetDashboardRecentPatient,
  VetDashboardSystemNotice,
} from "@/types/vet-dashboard";
import type {
  LinkedOwnerListCard,
  LinkedOwnerSnapshot,
  OutgoingVetProposedLink,
  OwnerToVetConnectionRequest,
} from "@/types/vet-connections";
import type {
  VeterinarianClinicBrandingProfile,
  VeterinarianPersonalProfile,
  VeterinarianPatient,
  VeterinarianServiceOffer,
  VetAppointment,
  VetMessageThread,
  VetPatientDraft,
  VetPatientPersistInput,
  VetReport,
  VetReview,
  VetStatsSummary,
} from "@/types/veterinarian-panel";
import type { VeterinarianAnalyticsBundle } from "@/types/vet-analytics";
import { migrateVaccinationCardsList } from "@/lib/vaccination-migration";
import type { VaccinationCard } from "@/types/vaccination";

function normalizePatient(p: VeterinarianPatient): VeterinarianPatient {
  const cards = migrateVaccinationCardsList(p.vaccinationCards.map((c) => ({ ...c })));
  const n = deriveNextVaccineSummary(cards);
  return { ...p, vaccinationCards: cards, nextVaccineDate: n.date, nextVaccineLabel: n.label };
}

type ProposeResult =
  | { ok: true }
  | {
      ok: false;
      reason:
        | "empty"
        | "not_found"
        | "already_linked"
        | "pending"
        | "has_pending_to_vet"
        | "owner_free_plan"
        | "vet_not_approved"
        | "unknown";
    };

type VeterinarianPanelState = {
  personalProfile: VeterinarianPersonalProfile;
  clinicProfile: VeterinarianClinicBrandingProfile;
  patients: VeterinarianPatient[];
  appointments: VetAppointment[];
  /** Haftalık müsaitlik şablonu (ISO 1=Pzt … 7=Paz). */
  weeklyAvailability: VetWeeklyAvailabilityRow[];
  messageThreads: VetMessageThread[];
  reports: VetReport[];
  reportsLoading: boolean;
  reportsError: string | null;
  reviews: VetReview[];
  stats: VetStatsSummary;
  /** Özet RPC: son eklenen hastalar */
  vetDashboardRecentPatients: VetDashboardRecentPatient[];
  vetDashboardSystemNotices: VetDashboardSystemNotice[];
  vetDashboardRecentMessages: VetDashboardIncomingMessage[];
  vetDashboardLoaded: boolean;
  vetDashboardLoadError: string | null;
  vetAnalytics: VeterinarianAnalyticsBundle | null;
  vetAnalyticsLoading: boolean;
  vetAnalyticsError: string | null;
  /** Sahip → bu kliniğe gönderilen bekleyen istekler */
  ownerToVetConnectionRequests: OwnerToVetConnectionRequest[];
  /** Aktif bağlı hayvan sahipleri (özet kartlar). */
  linkedOwnerCards: LinkedOwnerListCard[];
  /** AnimaBuddy ID ile manuel; sahip onayı bekler */
  outgoingVetProposedLinks: OutgoingVetProposedLink[];

  patchPersonalProfile: (patch: Partial<VeterinarianPersonalProfile>) => void;
  patchClinicProfile: (patch: Partial<VeterinarianClinicBrandingProfile>) => void;
  setServiceOffer: (patch: Partial<VeterinarianServiceOffer>) => void;

  loadPatientsFromSupabase: () => Promise<string | null>;
  loadVetDashboardSummary: () => Promise<string | null>;
  loadVetAnalyticsFromSupabase: () => Promise<string | null>;
  loadVetAppointmentsFromSupabase: () => Promise<string | null>;
  loadVetWeeklyAvailabilityFromSupabase: () => Promise<string | null>;
  saveVetWeeklyAvailabilityToSupabase: () => Promise<string | null>;
  registerLinkedOwnerPetAsPatient: (ownerUserId: string, petId: string) => Promise<string | null>;
  addPatientFromDraft: (draft: VetPatientDraft) => Promise<string | null>;
  persistPatientToSupabase: (patientPetId: string, patch: VetPatientPersistInput) => Promise<string | null>;
  removeVetPatient: (patientPetId: string) => Promise<string | null>;
  updatePatientVaccinationCards: (petId: string, cards: VaccinationCard[]) => Promise<string | null>;
  setPatientVaccinationRemindersEnabled: (petId: string, enabled: boolean) => Promise<string | null>;

  updateVetAppointmentStatus: (id: string, status: "confirmed" | "rejected") => Promise<string | null>;
  cancelVetAppointment: (id: string) => Promise<string | null>;
  loadVisitReportsFromSupabase: () => Promise<string | null>;
  saveVisitReportToSupabase: (
    draft: VetVisitReportDraft,
  ) => Promise<{ error: string | null; newReportId?: string }>;
  updateVisitReportToSupabase: (patch: VetVisitReportUpdateFields) => Promise<{ error: string | null }>;
  setReviewReply: (id: string, reply: string | null) => void;
  markThreadRead: (id: string) => void;

  patchWeeklyAvailabilityDay: (weekdayIso: number, patch: Partial<VetWeeklyAvailabilityRow>) => void;
  loadVetConnectionsFromSupabase: () => Promise<string | null>;
  acceptOwnerToVetRequest: (requestId: string) => Promise<string | null>;
  rejectOwnerToVetRequest: (requestId: string) => Promise<string | null>;
  proposeLinkToOwnerByAnimaBuddyId: (raw: string) => Promise<ProposeResult>;
  loadLinkedOwnerDetail: (ownerUserId: string) => Promise<LinkedOwnerSnapshot | null>;
  removeLinkedOwnerConnection: (
    ownerUserId: string,
    removeLinkedPatientRecords: boolean,
  ) => Promise<string | null>;

  reloadProfileFromSupabase: () => Promise<string | null>;
  saveProfileToSupabase: (opts?: { avatarFile?: File | null; clinicLogoFile?: File | null }) => Promise<string | null>;
};

const EMPTY_VET_STATS: VetStatsSummary = {
  todayPatientCount: 0,
  weekVaccinationCount: 0,
  topConditions: [],
  totalPatients: 0,
  linkedPatientCount: 0,
  criticalPatientCount: 0,
};

export const useVeterinarianPanelStore = create<VeterinarianPanelState>((set, get) => ({
  personalProfile: createEmptyPersonalProfile(),
  clinicProfile: createEmptyVeterinarianClinicBrandingProfile(),
  patients: [],
  appointments: [],
  weeklyAvailability: createDefaultWeeklyAvailabilityTemplate(),
  messageThreads: [],
  reports: [],
  reportsLoading: false,
  reportsError: null,
  reviews: [],
  stats: { ...EMPTY_VET_STATS, topConditions: [...EMPTY_VET_STATS.topConditions] },
  vetDashboardRecentPatients: [],
  vetDashboardSystemNotices: [],
  vetDashboardRecentMessages: [],
  vetDashboardLoaded: false,
  vetDashboardLoadError: null,
  vetAnalytics: null,
  vetAnalyticsLoading: false,
  vetAnalyticsError: null,
  ownerToVetConnectionRequests: [],
  linkedOwnerCards: [],
  outgoingVetProposedLinks: [],

  patchPersonalProfile: (patch) =>
    set((s) => ({
      personalProfile: {
        ...s.personalProfile,
        ...patch,
        animaBuddyId: s.personalProfile.animaBuddyId,
      },
    })),

  patchClinicProfile: (patch) =>
    set((s) => {
      const { workingHours, adminDocumentStatus, ...rest } = patch;
      const next: VeterinarianClinicBrandingProfile = {
        ...s.clinicProfile,
        ...rest,
      };
      if (adminDocumentStatus) {
        next.adminDocumentStatus = { ...s.clinicProfile.adminDocumentStatus, ...adminDocumentStatus };
      }
      if (workingHours) {
        const merged = {
          ...s.clinicProfile.workingHours,
          ...workingHours,
          weekday: { ...s.clinicProfile.workingHours.weekday, ...workingHours.weekday },
          weekend: { ...s.clinicProfile.workingHours.weekend, ...workingHours.weekend },
        };
        next.workingHours = merged;
        next.workingHoursSummary = formatVetPanelWorkingHours(merged);
      }
      return { clinicProfile: next };
    }),

  setServiceOffer: (patch) =>
    set((s) => ({
      clinicProfile: { ...s.clinicProfile, serviceOffer: { ...s.clinicProfile.serviceOffer, ...patch } },
    })),

  loadPatientsFromSupabase: async () => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const list = await fetchVetPatients(supabase);
      set({ patients: list });
      void get().loadVetDashboardSummary();
      void get().loadVetAppointmentsFromSupabase();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Hastalar yüklenemedi.";
    }
  },

  loadVetDashboardSummary: async () => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const bundle = await fetchVeterinarianDashboardSummary(supabase);
      set({
        stats: bundle.stats,
        vetDashboardRecentPatients: bundle.recentPatients,
        vetDashboardSystemNotices: bundle.systemNotices,
        vetDashboardRecentMessages: bundle.recentIncomingMessages,
        vetDashboardLoaded: true,
        vetDashboardLoadError: null,
      });
      return null;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Özet verileri yüklenemedi.";
      set({
        vetDashboardLoaded: true,
        vetDashboardLoadError: msg,
      });
      return msg;
    }
  },

  loadVetAnalyticsFromSupabase: async () => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      set({ vetAnalyticsLoading: true, vetAnalyticsError: null });
      const { bundle, reviews } = await fetchVeterinarianAnalyticsBundle(supabase);
      set({
        vetAnalytics: bundle,
        reviews,
        vetAnalyticsLoading: false,
        vetAnalyticsError: null,
      });
      return null;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Analiz verileri yüklenemedi.";
      set({
        vetAnalyticsLoading: false,
        vetAnalyticsError: msg,
      });
      return msg;
    }
  },

  loadVetAppointmentsFromSupabase: async () => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const list = await fetchVetAppointmentsForPanel(supabase);
      set({ appointments: list });
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Randevular yüklenemedi.";
    }
  },

  loadVetWeeklyAvailabilityFromSupabase: async () => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const rows = await fetchVetWeeklyAvailability(supabase);
      set({ weeklyAvailability: rows });
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Müsaitlik şablonu yüklenemedi.";
    }
  },

  saveVetWeeklyAvailabilityToSupabase: async () => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const rows = get().weeklyAvailability;
      const res = await replaceVetWeeklyAvailability(supabase, rows);
      if (!res.ok) return res.error ?? "Kayıt başarısız.";
      const refreshed = await fetchVetWeeklyAvailability(supabase);
      set({ weeklyAvailability: refreshed });
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Müsaitlik kaydedilemedi.";
    }
  },

  registerLinkedOwnerPetAsPatient: async (ownerUserId, petId) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const { error } = await registerLinkedOwnerPetInDb(supabase, ownerUserId, petId);
      if (error) return error;
      const list = await fetchVetPatients(supabase);
      set({ patients: list });
      void get().loadVetDashboardSummary();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Hasta eklenemedi.";
    }
  },

  addPatientFromDraft: async (draft) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const { error } = await insertManualVetPatient(supabase, draft);
      if (error) return error;
      const list = await fetchVetPatients(supabase);
      set({ patients: list });
      void get().loadVetDashboardSummary();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Kayıt oluşturulamadı.";
    }
  },

  persistPatientToSupabase: async (patientPetId, patch) => {
    const p = get().patients.find((x) => x.id === patientPetId) ?? null;
    if (!p) return "Hasta bulunamadı.";
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const err = await persistVetPatient(supabase, p, patch);
      if (err) return err;
      const list = await fetchVetPatients(supabase);
      set({ patients: list });
      void get().loadVetDashboardSummary();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Kayıt güncellenemedi.";
    }
  },

  removeVetPatient: async (patientPetId) => {
    const p = get().patients.find((x) => x.id === patientPetId) ?? null;
    if (!p?.vetClinicRecordId) return "Bu kayıt kaldırılamıyor.";
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      await deleteVetManualPatient(supabase, p.vetClinicRecordId);
      const list = await fetchVetPatients(supabase);
      set({ patients: list });
      void get().loadVetDashboardSummary();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Hasta kaldırılamadı.";
    }
  },

  updatePatientVaccinationCards: async (petId, cards) => {
    const p = get().patients.find((x) => x.id === petId) ?? null;
    if (!p?.vetClinicRecordId) {
      set((s) => ({
        patients: s.patients.map((pat) => {
          if (pat.id !== petId) return pat;
          return normalizePatient({
            ...pat,
            vaccinationCards: cards,
            updatedAt: new Date().toISOString(),
          });
        }),
      }));
      return null;
    }
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      if (isVetLinkedPlatformPatient(p)) {
        await persistLinkedPetVaccinationCards(supabase, petId, cards);
      } else {
        await persistManualPatientVaccinationCards(supabase, p.vetClinicRecordId, cards);
      }
      const list = await fetchVetPatients(supabase);
      set({ patients: list });
      void get().loadVetDashboardSummary();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Aşı kayıtları kaydedilemedi.";
    }
  },

  setPatientVaccinationRemindersEnabled: async (petId, enabled) => {
    const p = get().patients.find((x) => x.id === petId) ?? null;
    if (p && isVetLinkedPlatformPatient(p)) {
      try {
        getSupabaseEnv();
        const supabase = createSupabaseBrowserClient();
        await updateLinkedPetReminderPreference(supabase, petId, enabled);
        const list = await fetchVetPatients(supabase);
        set({ patients: list });
        void get().loadVetDashboardSummary();
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : "Hatırlatma güncellenemedi.";
      }
    }
    set((s) => ({
      patients: s.patients.map((pat) =>
        pat.id === petId ? { ...pat, vaccinationRemindersEnabled: enabled, updatedAt: new Date().toISOString() } : pat,
      ),
    }));
    return null;
  },

  updateVetAppointmentStatus: async (id, status) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const res = await vetSetAppointmentStatus(supabase, id, status);
      if (!res.ok) return res.error ?? "Durum güncellenemedi.";
      await get().loadVetAppointmentsFromSupabase();
      await get().loadVetDashboardSummary();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Durum güncellenemedi.";
    }
  },

  cancelVetAppointment: async (id) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const res = await vetCancelAppointment(supabase, id);
      if (!res.ok) return res.error ?? "İptal edilemedi.";
      await get().loadVetAppointmentsFromSupabase();
      await get().loadVetDashboardSummary();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "İptal edilemedi.";
    }
  },

  loadVisitReportsFromSupabase: async () => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      set({ reportsLoading: true, reportsError: null });
      let pats = get().patients;
      if (!pats.length) {
        const pErr = await get().loadPatientsFromSupabase();
        if (pErr) {
          set({ reportsLoading: false, reportsError: pErr });
          return pErr;
        }
        pats = get().patients;
      }
      const list = await fetchVetVisitReports(supabase, pats);
      set({ reports: list, reportsLoading: false });
      return null;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Raporlar yüklenemedi.";
      set({ reportsLoading: false, reportsError: msg });
      return msg;
    }
  },

  saveVisitReportToSupabase: async (draft) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const res = await insertVetVisitReport(supabase, draft);
      if (res.error) return { error: res.error };
      const reloadErr = await get().loadVisitReportsFromSupabase();
      if (reloadErr) return { error: reloadErr };
      return { error: null, newReportId: res.id };
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Rapor kaydedilemedi." };
    }
  },

  updateVisitReportToSupabase: async (patch) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const res = await updateVetVisitReport(supabase, patch);
      if (res.error) return { error: res.error };
      const reloadErr = await get().loadVisitReportsFromSupabase();
      if (reloadErr) return { error: reloadErr };
      return { error: null };
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Rapor güncellenemedi." };
    }
  },

  setReviewReply: (id, reply) =>
    set((s) => ({
      reviews: s.reviews.map((r) => (r.id === id ? { ...r, vetReply: reply } : r)),
    })),

  markThreadRead: (id) =>
    set((s) => ({
      messageThreads: s.messageThreads.map((t) => (t.id === id ? { ...t, unread: 0 } : t)),
    })),

  patchWeeklyAvailabilityDay: (weekdayIso, patch) =>
    set((s) => ({
      weeklyAvailability: s.weeklyAvailability.map((d) => (d.weekday_iso === weekdayIso ? { ...d, ...patch } : d)),
    })),

  loadVetConnectionsFromSupabase: async () => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const [incoming, cards, outgoingRows] = await Promise.all([
        fetchVetIncomingConnectionRequests(supabase),
        fetchVetLinkedOwnerCards(supabase),
        fetchVetOutgoingInvitesFromDb(supabase),
      ]);
      const outgoing: OutgoingVetProposedLink[] = outgoingRows.map((r) => ({
        id: r.id,
        targetOwnerAnimaBuddyId: r.target_owner_anima_buddy_id ?? "",
        status: r.status as OutgoingVetProposedLink["status"],
        createdAt: r.created_at,
      }));
      set({
        ownerToVetConnectionRequests: incoming,
        linkedOwnerCards: cards,
        outgoingVetProposedLinks: outgoing,
      });
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Bağlantılar yüklenemedi.";
    }
  },

  acceptOwnerToVetRequest: async (requestId) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const err = await acceptConnectionRequestAsVet(supabase, requestId);
      if (err) return err;
      await get().loadVetConnectionsFromSupabase();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "İstek kabul edilemedi.";
    }
  },

  rejectOwnerToVetRequest: async (requestId) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const err = await rejectConnectionRequestAsVet(supabase, requestId);
      if (err) return err;
      await get().loadVetConnectionsFromSupabase();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "İstek reddedilemedi.";
    }
  },

  proposeLinkToOwnerByAnimaBuddyId: async (raw) => {
    const id = raw.trim();
    if (!id) return { ok: false, reason: "empty" };
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const res = await vetProposeOwnerInvite(supabase, id);
      if (!res.ok) return { ok: false, reason: res.reason };
      await get().loadVetConnectionsFromSupabase();
      return { ok: true };
    } catch {
      return { ok: false, reason: "unknown" };
    }
  },

  loadLinkedOwnerDetail: async (ownerUserId) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      return await fetchLinkedOwnerDetailForVet(supabase, ownerUserId);
    } catch {
      return null;
    }
  },

  removeLinkedOwnerConnection: async (ownerUserId, removeLinkedPatientRecords) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const err = await vetEndOwnerLink(supabase, ownerUserId, removeLinkedPatientRecords);
      if (err) return err;
      await get().loadVetConnectionsFromSupabase();
      void get().loadPatientsFromSupabase();
      void get().loadVetAppointmentsFromSupabase();
      void get().loadVetDashboardSummary();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Bağlantı kaldırılamadı.";
    }
  },

  reloadProfileFromSupabase: async () => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const bundle = await fetchVeterinarianPanelProfileBundle(supabase);
      set({ personalProfile: bundle.personal, clinicProfile: bundle.clinic });
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Profil yüklenemedi.";
    }
  },

  saveProfileToSupabase: async (opts) => {
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const personal = get().personalProfile;
      const clinic = get().clinicProfile;
      await persistVeterinarianPanelProfiles(supabase, personal, clinic, opts);
      const bundle = await fetchVeterinarianPanelProfileBundle(supabase);
      set({ personalProfile: bundle.personal, clinicProfile: bundle.clinic });
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Profil kaydedilemedi.";
    }
  },
}));
