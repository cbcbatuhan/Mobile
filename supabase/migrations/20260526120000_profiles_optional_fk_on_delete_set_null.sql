-- auth.users silinirken profiles CASCADE silinir; aşağıdaki isteğe bağlı profile FK'ları
-- varsayılan NO ACTION olduğu için silmeyi bloklar. ON DELETE SET NULL ile düzeltilir.

ALTER TABLE public.vet_verification_documents
  DROP CONSTRAINT IF EXISTS vet_verification_documents_reviewed_by_fkey,
  ADD CONSTRAINT vet_verification_documents_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.profiles (id) ON DELETE SET NULL;

ALTER TABLE public.caregiver_verification_documents
  DROP CONSTRAINT IF EXISTS caregiver_verification_documents_reviewed_by_fkey,
  ADD CONSTRAINT caregiver_verification_documents_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.profiles (id) ON DELETE SET NULL;

ALTER TABLE public.vet_manual_patients
  DROP CONSTRAINT IF EXISTS vet_manual_patients_linked_owner_user_id_fkey,
  ADD CONSTRAINT vet_manual_patients_linked_owner_user_id_fkey FOREIGN KEY (linked_owner_user_id) REFERENCES public.profiles (id) ON DELETE SET NULL;

ALTER TABLE public.pet_vaccination_records
  DROP CONSTRAINT IF EXISTS pet_vaccination_records_linked_vet_user_id_fkey,
  ADD CONSTRAINT pet_vaccination_records_linked_vet_user_id_fkey FOREIGN KEY (linked_vet_user_id) REFERENCES public.profiles (id) ON DELETE SET NULL;

ALTER TABLE public.vet_owner_invites
  DROP CONSTRAINT IF EXISTS vet_owner_invites_resolved_owner_user_id_fkey,
  ADD CONSTRAINT vet_owner_invites_resolved_owner_user_id_fkey FOREIGN KEY (resolved_owner_user_id) REFERENCES public.profiles (id) ON DELETE SET NULL;

ALTER TABLE public.support_tickets
  DROP CONSTRAINT IF EXISTS support_tickets_assigned_admin_id_fkey,
  ADD CONSTRAINT support_tickets_assigned_admin_id_fkey FOREIGN KEY (assigned_admin_id) REFERENCES public.profiles (id) ON DELETE SET NULL;

ALTER TABLE public.user_complaints
  DROP CONSTRAINT IF EXISTS user_complaints_resolved_by_admin_id_fkey,
  ADD CONSTRAINT user_complaints_resolved_by_admin_id_fkey FOREIGN KEY (resolved_by_admin_id) REFERENCES public.profiles (id) ON DELETE SET NULL;

ALTER TABLE public.user_badges
  DROP CONSTRAINT IF EXISTS user_badges_granted_by_admin_id_fkey,
  ADD CONSTRAINT user_badges_granted_by_admin_id_fkey FOREIGN KEY (granted_by_admin_id) REFERENCES public.profiles (id) ON DELETE SET NULL;

ALTER TABLE public.faq_entries
  DROP CONSTRAINT IF EXISTS faq_entries_updated_by_admin_id_fkey,
  ADD CONSTRAINT faq_entries_updated_by_admin_id_fkey FOREIGN KEY (updated_by_admin_id) REFERENCES public.profiles (id) ON DELETE SET NULL;

COMMENT ON CONSTRAINT vet_verification_documents_reviewed_by_fkey ON public.vet_verification_documents IS
  'İnceleyen admin silinince reviewed_by null olur (auth.users silmeyi engellemez).';
