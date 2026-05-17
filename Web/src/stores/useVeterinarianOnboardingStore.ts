import { create } from "zustand";
import type {
  VeterinarianIdentity,
  VeterinarianLocation,
  VeterinarianOnboardingPayload,
  VeterinarianProfessional,
} from "@/types/onboarding";
import { defaultVeterinarianWorkingHours } from "@/lib/working-hours";

export type VetFormStep = 0 | 1 | 2;

type VeterinarianOnboardingState = {
  step: VetFormStep;
  identity: VeterinarianIdentity;
  professional: VeterinarianProfessional;
  location: VeterinarianLocation;
  setStep: (step: VetFormStep) => void;
  patchIdentity: (patch: Partial<VeterinarianIdentity>) => void;
  patchProfessional: (patch: Partial<VeterinarianProfessional>) => void;
  patchLocation: (patch: Partial<VeterinarianLocation>) => void;
  setProfilePhoto: (file: File | null, previewUrl: string | null) => void;
  setDiplomaPdf: (file: File | null) => void;
  reset: () => void;
  buildPayload: () => VeterinarianOnboardingPayload;
};

const emptyIdentity: VeterinarianIdentity = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  profilePhotoFile: null,
  profilePhotoPreviewUrl: null,
};

const emptyProfessional: VeterinarianProfessional = {
  diplomaPdf: null,
  clinicCertificatePdf: null,
  identityDocumentPdf: null,
  diplomaReady: false,
  clinicCertificateReady: false,
  identityDocumentReady: false,
  universityName: "",
  graduationYear: "",
  licenseNumber: "",
  workplaceName: "",
  specialty: "",
  experienceYears: "",
};

const emptyLocation: VeterinarianLocation = {
  city: "",
  district: "",
  clinicAddress: "",
  workingHours: defaultVeterinarianWorkingHours(),
  hasEmergencyService: null,
  serviceOffer: {
    vaccination: true,
    surgery: true,
    general: true,
    emergency: true,
    homeVisit: true,
  },
};

export const useVeterinarianOnboardingStore = create<VeterinarianOnboardingState>(
  (set, get) => ({
    step: 0,
    identity: emptyIdentity,
    professional: emptyProfessional,
    location: emptyLocation,

    setStep: (step) => set({ step }),

    patchIdentity: (patch) =>
      set((s) => ({ identity: { ...s.identity, ...patch } })),

    patchProfessional: (patch) =>
      set((s) => ({ professional: { ...s.professional, ...patch } })),

    patchLocation: (patch) =>
      set((s) => ({ location: { ...s.location, ...patch } })),

    setProfilePhoto: (file, previewUrl) =>
      set((s) => ({
        identity: {
          ...s.identity,
          profilePhotoFile: file,
          profilePhotoPreviewUrl: previewUrl,
        },
      })),

    setDiplomaPdf: (file) =>
      set((s) => ({
        professional: {
          ...s.professional,
          diplomaPdf: file,
          diplomaReady: Boolean(file),
        },
      })),

    reset: () =>
      set({
        step: 0,
        identity: { ...emptyIdentity },
        professional: { ...emptyProfessional },
        location: { ...emptyLocation },
      }),

    buildPayload: () => {
      const { identity, professional, location } = get();
      return {
        identity: { ...identity, profilePhotoFile: identity.profilePhotoFile },
        professionalVerification: {
          status: "pending_admin_review",
          data: { ...professional },
        },
        location: { ...location },
      };
    },
  }),
);
