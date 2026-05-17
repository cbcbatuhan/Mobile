-- Klinik hasta satırı: veteriner notları, geçmiş, işlem özeti ve kritik bayrağı.

ALTER TABLE public.vet_manual_patients
ADD COLUMN IF NOT EXISTS past_illnesses text NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS procedures_text text NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS vet_private_notes text NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS is_critical boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.vet_manual_patients.past_illnesses IS 'Veteriner tarafından tutulan hastalık / kronik geçmiş özeti.';
COMMENT ON COLUMN public.vet_manual_patients.procedures_text IS 'Yapılan işlemler özeti (klinik).';
COMMENT ON COLUMN public.vet_manual_patients.vet_private_notes IS 'Sahip profiline yazılmayan veteriner iç notları.';
COMMENT ON COLUMN public.vet_manual_patients.is_critical IS 'Klinikte dikkat / kritik hasta işareti.';
