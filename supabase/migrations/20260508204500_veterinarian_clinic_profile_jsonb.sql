-- Veteriner onboarding / klinik profili: §1.1 role_profiles_veterinarian genişletmesi.
-- working_hours + service_offer mevcut; kişisel/klinik metin alanları JSONB’de tutulur.

ALTER TABLE public.role_profiles_veterinarian
  ADD COLUMN IF NOT EXISTS clinic_profile jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.role_profiles_veterinarian.clinic_profile IS
  'Üniversite, mezuniyet yılı, ruhsat, iş yeri, uzmanlık, deneyim, adres, acil bayrak, about; istemci VeterinarianClinicProfile ile uyumlu.';
