import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { UserRole } from "@/types/onboarding";
import type { VeterinarianAccessState } from "@/types/veterinarian-panel";
import type { PlanType } from "@/types/plan";
import { normalizePlanEmail } from "@/lib/normalize-plan-email";
import { syncOwnerPanelForHayvanSahibi } from "@/lib/sync-owner-panel-plan";
import { useUserPlanRegistryStore } from "@/stores/useUserPlanRegistryStore";

export type LoginResult =
  | { ok: true }
  | { ok: false; reason: "no_account" | "email_mismatch" };

/** Bakıcı: veterinerle aynı onay hattı modeli. `null` = eski mock oturumlar (tam erişim). */
export type CaregiverAccessState = "pending" | "approved" | "rejected";

type UserSessionState = {
  email: string | null;
  /**
   * Kullanıcı rolleri (hesapta tanımlı). `UserRole` listesi.
   * Profil tamamlanma: `roleSetupComplete` + `getProfileCompletionStatus` (bkz. `lib/role-access`).
   * Onay: `veterinarianAccessStatus` / `caregiverAccessStatus` + `getRoleApprovalState`.
   */
  enrolledRoles: UserRole[];
  /** İlgili rolün onboarding’i bitti mi — `profileCompletion` için kaynak (boolean). */
  roleSetupComplete: Partial<Record<UserRole, boolean>>;
  isLoggedIn: boolean;
  /** Son kullanılan / odaklanan panel rolü (UI & yönlendirme) */
  activeRole: UserRole | null;
  /**
   * Veteriner: onboarding sonrası admin onayı. `undefined` = eski oturumlar (tam erişim).
   * `pending` / `rejected` iken panel kısıtlı; `approved` tam erişim.
   */
  veterinarianAccessStatus: VeterinarianAccessState | null;
  /**
   * Eski mock alanı; bakıcı paneli artık bu duruma göre kısıtlanmaz. İleride yeniden kullanılabilir.
   */
  caregiverAccessStatus: CaregiverAccessState | null;
  /** Abonelik paketi; varsayılan Free. */
  planType: PlanType;

  beginRegistration: (email: string) => void;
  setEnrolledRoles: (roles: UserRole[]) => void;
  /** Giriş sonrası yeni rol ekler (kayıtlı değilse). Sahip/bakıcı için kurulum bayrağı atanır; yönlendirme `pathAfterEnrollingNewRole`. */
  enrollNewRole: (role: UserRole) => void;
  login: (email: string) => LoginResult;
  logout: () => void;
  setActiveRole: (role: UserRole | null) => void;
  markRoleSetupComplete: (role: UserRole) => void;
  finishRegistrationSession: () => void;
  setVeterinarianAccessStatus: (status: VeterinarianAccessState | null) => void;
  setCaregiverAccessStatus: (status: CaregiverAccessState | null) => void;
  setPlanType: (plan: PlanType) => void;
};

export const useUserSessionStore = create<UserSessionState>()(
  persist(
    (set, get) => ({
      email: null,
      enrolledRoles: [],
      roleSetupComplete: {},
      isLoggedIn: false,
      activeRole: null,
      veterinarianAccessStatus: null,
      caregiverAccessStatus: null,
      planType: "free",

      beginRegistration: (email) =>
        set({
          email: email.trim().toLowerCase(),
          enrolledRoles: [],
          roleSetupComplete: {},
          isLoggedIn: false,
          activeRole: null,
          veterinarianAccessStatus: null,
          caregiverAccessStatus: null,
          planType: "free",
        }),

      enrollNewRole: (role) => {
        set((s) => {
          if (s.enrolledRoles.includes(role)) {
            return { activeRole: role };
          }
          const nextComplete = { ...s.roleSetupComplete };
          if (role === "hayvan_sahibi" || role === "bakici") {
            nextComplete[role] = true;
          }
          return {
            enrolledRoles: [...s.enrolledRoles, role],
            activeRole: role,
            roleSetupComplete: nextComplete,
          };
        });
        if (role === "hayvan_sahibi") {
          syncOwnerPanelForHayvanSahibi(get().enrolledRoles, get().planType);
        }
      },

      setEnrolledRoles: (roles) => {
        set({
          enrolledRoles: [...roles],
        });
        syncOwnerPanelForHayvanSahibi(get().enrolledRoles, get().planType);
      },

      login: (email) => {
        const normalized = email.trim().toLowerCase();
        const { enrolledRoles, email: storedEmail } = get();
        if (enrolledRoles.length === 0) {
          return { ok: false, reason: "no_account" };
        }
        if (storedEmail && storedEmail !== normalized) {
          return { ok: false, reason: "email_mismatch" };
        }
        if (!storedEmail) {
          set({ email: normalized });
        }
        set({ isLoggedIn: true });
        {
          const e = get().email;
          if (e) {
            const ov =
              useUserPlanRegistryStore.getState().overrides[normalizePlanEmail(e)];
            if (ov !== undefined) {
              set({ planType: ov });
            }
          }
        }
        syncOwnerPanelForHayvanSahibi(get().enrolledRoles, get().planType);
        return { ok: true };
      },

      logout: () =>
        set({
          email: null,
          enrolledRoles: [],
          roleSetupComplete: {},
          isLoggedIn: false,
          activeRole: null,
          veterinarianAccessStatus: null,
          caregiverAccessStatus: null,
          planType: "free",
        }),

      setActiveRole: (role) => set({ activeRole: role }),

      markRoleSetupComplete: (role) =>
        set((s) => ({
          roleSetupComplete: { ...s.roleSetupComplete, [role]: true },
        })),

      finishRegistrationSession: () => {
        set({ isLoggedIn: true });
        {
          const e = get().email;
          if (e) {
            const ov =
              useUserPlanRegistryStore.getState().overrides[normalizePlanEmail(e)];
            if (ov !== undefined) {
              set({ planType: ov });
            }
          }
        }
        syncOwnerPanelForHayvanSahibi(get().enrolledRoles, get().planType);
      },

      setVeterinarianAccessStatus: (status) => set({ veterinarianAccessStatus: status }),

      setCaregiverAccessStatus: (status) => set({ caregiverAccessStatus: status }),

      setPlanType: (plan) => {
        const email = get().email;
        if (email) {
          useUserPlanRegistryStore.getState().setOverride(normalizePlanEmail(email), plan);
        }
        set({ planType: plan });
        syncOwnerPanelForHayvanSahibi(get().enrolledRoles, plan);
      },
    }),
    {
      name: "animabuddy-user-session",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        email: s.email,
        enrolledRoles: s.enrolledRoles,
        roleSetupComplete: s.roleSetupComplete,
        isLoggedIn: s.isLoggedIn,
        activeRole: s.activeRole,
        veterinarianAccessStatus: s.veterinarianAccessStatus,
        caregiverAccessStatus: s.caregiverAccessStatus,
        planType: s.planType,
      }),
    },
  ),
);
