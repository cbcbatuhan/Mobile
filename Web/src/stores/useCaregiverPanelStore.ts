import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { dayOffsetFromTodayLocal, getTodayLocalIso } from "@/lib/format-tr";
import {
  buildInitialRollingWeekAvailability,
  defaultSlotsForIsoDate,
  MOCK_CAREGIVER_MESSAGES,
  MOCK_CAREGIVER_NOTIFICATION_PREFS,
  MOCK_CAREGIVER_PLAN,
  MOCK_CAREGIVER_PROFILE,
  MOCK_CAREGIVER_REQUESTS,
  MOCK_CAREGIVER_REVIEWS,
  MOCK_CAREGIVER_SERVICES,
  MOCK_CAREGIVER_VERIFICATION,
} from "@/lib/caregiver-panel-mock";
import type {
  CaregiverBadgeId,
  CaregiverDaySlotBundle,
  CaregiverCareRequestItem,
  CaregiverDayPart,
  CaregiverMessageThread,
  CaregiverPlanPreferences,
  CaregiverPremiumSections,
  CaregiverProfile,
  CaregiverReview,
  CaregiverServiceOffering,
  CaregiverVerification,
  CaregiverVerificationAdminStatus,
  CaregiverVerificationState,
  DaySlotStatus,
} from "@/types/caregiver-panel";
import { EMPTY_CAREGIVER_VERIFICATION_STATE } from "@/types/caregiver-panel";
import type { CaregiverNotificationPrefs } from "@/types/caregiver-panel";
import type {
  CaregiverDashboardBundle,
  CaregiverDashboardCounts,
  CaregiverSystemNotification,
} from "@/lib/supabase/caregiver-dashboard-bundle";
import { CAREGIVER_DASHBOARD_COUNTS_ZERO } from "@/lib/supabase/caregiver-dashboard-bundle";

function pruneAvailabilityToMin(
  rec: Record<string, CaregiverDaySlotBundle>,
  minDateInclusive: string,
): Record<string, CaregiverDaySlotBundle> {
  const next: Record<string, CaregiverDaySlotBundle> = {};
  for (const k of Object.keys(rec)) {
    if (k >= minDateInclusive) next[k] = rec[k] as CaregiverDaySlotBundle;
  }
  return next;
}

type CaregiverPanelState = {
  profile: CaregiverProfile;
  services: CaregiverServiceOffering[];
  /** ISO tarih (YYYY-MM-DD) → o günün slotları; farklı haftalar aynı kayıtta tutulur */
  availabilityByDate: Record<string, CaregiverDaySlotBundle>;
  requests: CaregiverCareRequestItem[];
  messages: CaregiverMessageThread[];
  reviews: CaregiverReview[];
  /** Özet RPC sonrası sistem bildirimleri (son yükleme). */
  systemNotifications: CaregiverSystemNotification[];
  /** Özet kartları için sunucu sayımları; `syncFromCaregiverDashboardBundle` ile güncellenir. */
  dashboardCounts: CaregiverDashboardCounts;
  dashboardRatingAvg: number;
  plan: CaregiverPlanPreferences;
  verification: CaregiverVerification;
  /** Sunucudan yüklenen iki akış (safe + professional) için tam durum. */
  verificationState: CaregiverVerificationState;
  notificationPrefs: CaregiverNotificationPrefs;
  accountFrozen: boolean;
  pendingEmailChange: string | null;

  patchProfile: (patch: Partial<CaregiverProfile>) => void;
  /** Sunucudan gelen tam profil (ör. profil sayfası yükleme). */
  replaceCaregiverProfile: (next: CaregiverProfile) => void;
  patchPremium: (patch: Partial<CaregiverPremiumSections>) => void;
  setProfilePhoto: (previewUrl: string | null) => void;
  setCertificatePdf: (fileName: string | null) => void;

  updateService: (kind: CaregiverServiceOffering["kind"], patch: Partial<CaregiverServiceOffering>) => void;
  replaceServices: (next: CaregiverServiceOffering[]) => void;

  setDayPartStatus: (date: string, part: CaregiverDayPart, status: DaySlotStatus) => void;
  /** Bugünden önceki günlerin slot kaydını siler (veri günü geçince temiz pencere). */
  prunePastAvailability: () => void;

  patchPlan: (patch: Partial<CaregiverPlanPreferences>) => void;

  markThreadRead: (id: string) => void;
  setReviewReply: (reviewId: string, reply: string | null) => void;

  setVerificationPatch: (patch: Partial<CaregiverVerification>) => void;
  submitVerificationForReviewMock: () => void;
  setCaregiverVerificationState: (state: CaregiverVerificationState) => void;

  setNotificationPrefs: (patch: Partial<CaregiverNotificationPrefs>) => void;
  setAccountFrozen: (v: boolean) => void;
  requestEmailChangeMock: (email: string) => void;
  clearPendingEmailChange: () => void;
  requestAccountDeletionMock: (payload: { password: string }) => void;
  requestPasswordChangeMock: (payload: { current: string; next: string }) => void;

  /** Bakıcı özet RPC — talepler, mesajlar, yorumlar, bildirimler ve özet sayımları. */
  syncFromCaregiverDashboardBundle: (bundle: CaregiverDashboardBundle) => void;
};

export function computeCaregiverBadges(s: CaregiverPanelState): CaregiverBadgeId[] {
  const badges: CaregiverBadgeId[] = [];
  if (s.verificationState.role.safeStatus === "approved") badges.push("safe_caregiver");
  if (s.verificationState.role.professionalStatus === "approved") badges.push("professional_caregiver");
  const avg =
    s.dashboardCounts.reviewsPublished > 0 && s.dashboardRatingAvg > 0
      ? s.dashboardRatingAvg
      : s.reviews.length === 0
        ? 0
        : s.reviews.reduce((a, r) => a + r.rating, 0) / s.reviews.length;
  if (avg >= 4.7) badges.push("high_rating");
  const done = s.requests.filter((r) => r.status === "tamamlandi").length;
  if (done >= 2) badges.push("experienced_caregiver");
  if (s.messages.some((m) => m.unread === 0 && m.lastPreview.length > 0)) badges.push("fast_response");
  return badges;
}

export const useCaregiverPanelStore = create<CaregiverPanelState>((set) => ({
  profile: { ...MOCK_CAREGIVER_PROFILE, premium: { ...MOCK_CAREGIVER_PROFILE.premium } },
  services: MOCK_CAREGIVER_SERVICES.map((s) => ({ ...s })),
  availabilityByDate: buildInitialRollingWeekAvailability(),
  requests: MOCK_CAREGIVER_REQUESTS.map((r) => ({ ...r })),
  messages: MOCK_CAREGIVER_MESSAGES.map((m) => ({ ...m })),
  reviews: MOCK_CAREGIVER_REVIEWS.map((r) => ({ ...r })),
  systemNotifications: [],
  dashboardCounts: { ...CAREGIVER_DASHBOARD_COUNTS_ZERO },
  dashboardRatingAvg: 0,
  plan: { ...MOCK_CAREGIVER_PLAN },
  verification: { ...MOCK_CAREGIVER_VERIFICATION },
  verificationState: {
    role: { ...EMPTY_CAREGIVER_VERIFICATION_STATE.role },
    safe: { active: null, history: [] },
    professional: { active: null, history: [] },
  },
  notificationPrefs: { ...MOCK_CAREGIVER_NOTIFICATION_PREFS },
  accountFrozen: false,
  pendingEmailChange: null,

  patchProfile: (patch) =>
    set((s) => {
      const { animaBuddyId: _ignore, premium, ...rest } = patch;
      return {
        profile: {
          ...s.profile,
          ...rest,
          animaBuddyId: s.profile.animaBuddyId,
          premium: premium ? { ...s.profile.premium, ...premium } : s.profile.premium,
        },
      };
    }),

  replaceCaregiverProfile: (next) =>
    set({
      profile: {
        ...next,
        animaBuddyId: next.animaBuddyId,
        premium: { ...next.premium },
      },
    }),

  patchPremium: (patch) =>
    set((s) => ({
      profile: { ...s.profile, premium: { ...s.profile.premium, ...patch } },
    })),

  setProfilePhoto: (previewUrl) =>
    set((s) => ({ profile: { ...s.profile, profilePhotoPreviewUrl: previewUrl } })),

  setCertificatePdf: (fileName) =>
    set((s) => ({ profile: { ...s.profile, certificatePdfFileName: fileName } })),

  updateService: (kind, patch) =>
    set((s) => ({
      services: s.services.map((x) => (x.kind === kind ? { ...x, ...patch } : x)),
    })),

  replaceServices: (next) =>
    set({
      services: next.map((x) => ({ ...x })),
    }),

  setDayPartStatus: (date, part, status) =>
    set((s) => {
      const min = getTodayLocalIso();
      if (date < min) {
        return s;
      }
      const pruned = pruneAvailabilityToMin(s.availabilityByDate, min);
      const current = pruned[date];
      const off = dayOffsetFromTodayLocal(date);
      const indexForDefault = ((off % 7) + 7) % 7;
      const base = current ?? defaultSlotsForIsoDate(date, indexForDefault);
      return {
        availabilityByDate: {
          ...pruned,
          [date]: { ...base, [part]: status },
        },
      };
    }),

  prunePastAvailability: () =>
    set((s) => ({
      availabilityByDate: pruneAvailabilityToMin(s.availabilityByDate, getTodayLocalIso()),
    })),

  patchPlan: (patch) => set((s) => ({ plan: { ...s.plan, ...patch } })),

  markThreadRead: (id) =>
    set((s) => ({
      messages: s.messages.map((m) => (m.id === id ? { ...m, unread: 0 } : m)),
    })),

  setReviewReply: (reviewId, reply) =>
    set((s) => ({
      reviews: s.reviews.map((r) => (r.id === reviewId ? { ...r, caregiverReply: reply } : r)),
    })),

  setVerificationPatch: (patch) =>
    set((s) => ({ verification: { ...s.verification, ...patch } })),

  submitVerificationForReviewMock: () => {
    set((s) => ({
      verification: {
        ...s.verification,
        adminStatus: "pending_review" as CaregiverVerificationAdminStatus,
      },
    }));
  },

  setCaregiverVerificationState: (state) =>
    set((s) => ({
      verificationState: state,
      verification: {
        ...s.verification,
        adminStatus: state.role.safeStatus,
      },
    })),

  setNotificationPrefs: (patch) =>
    set((s) => ({
      notificationPrefs: { ...s.notificationPrefs, ...patch },
    })),

  setAccountFrozen: (v) => set({ accountFrozen: v }),

  requestEmailChangeMock: (email) => {
    console.log("[AnimaBuddy mock] Bakıcı e-posta değişikliği", email);
    set({ pendingEmailChange: email.trim() || null });
  },

  clearPendingEmailChange: () => set({ pendingEmailChange: null }),

  requestAccountDeletionMock: (payload) => {
    console.log("[AnimaBuddy mock] Bakıcı hesap silme", payload.password.length);
  },

  requestPasswordChangeMock: (payload) => {
    console.log("[AnimaBuddy mock] Bakıcı şifre değişikliği", payload.current.length, payload.next.length);
  },

  syncFromCaregiverDashboardBundle: (bundle) =>
    set((s) => ({
      requests: bundle.requests,
      messages: bundle.messages,
      reviews: bundle.reviews,
      systemNotifications: bundle.notifications,
      dashboardCounts: bundle.counts,
      dashboardRatingAvg: bundle.ratingAvg,
      verification: {
        ...s.verification,
        adminStatus: bundle.verificationAdminStatus,
      },
      verificationState: {
        ...s.verificationState,
        role: {
          ...s.verificationState.role,
          safeStatus: bundle.verificationAdminStatus,
        },
      },
      profile: {
        ...s.profile,
        firstName: bundle.profileFirstName || s.profile.firstName,
        lastName: bundle.profileLastName || s.profile.lastName,
        animaBuddyId: bundle.animaBuddyId || s.profile.animaBuddyId,
      },
    })),
}));

export function useCaregiverBadges() {
  return useCaregiverPanelStore(
    useShallow((s) => computeCaregiverBadges(s)),
  );
}
