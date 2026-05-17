-- Kaydı ilk oluşturan rol (sahip vs veteriner); son güncelleyenden bağımsız.

ALTER TABLE public.pet_vaccination_records
  ADD COLUMN IF NOT EXISTS created_by_role public.vaccination_editor_role NOT NULL DEFAULT 'owner';

COMMENT ON COLUMN public.pet_vaccination_records.created_by_role IS
  'Kaydı ilk oluşturan panel rolü. last_updated_by_role yalnızca son yazan paneli gösterir.';

-- Mevcut satırlar: en iyi yaklaşık eşleme (geçmişte veteriner düzenlediyse veteriner görünebilir).
UPDATE public.pet_vaccination_records
SET
  created_by_role = last_updated_by_role;
