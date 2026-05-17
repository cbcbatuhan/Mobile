-- list_owner_evaluations_dashboard içinde INSERT vardı; STABLE olamaz (PG: INSERT is not allowed in a non-volatile function).
ALTER FUNCTION public.list_owner_evaluations_dashboard () VOLATILE;
