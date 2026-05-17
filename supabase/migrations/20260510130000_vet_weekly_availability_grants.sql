-- vet_weekly_availability, ALL TABLES grant’ından sonra eklendi; authenticated + service_role için açık izin.

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vet_weekly_availability TO authenticated;

GRANT ALL ON public.vet_weekly_availability TO service_role;
