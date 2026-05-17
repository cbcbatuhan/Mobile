-- =============================================================================
-- AnimaBuddy — core schema (PostgreSQL / Supabase)
-- Kaynak: docs/backend-roadmap-supabase.md
-- Bu dosya: enum'lar, tablolar, FK, CHECK, indeksler, veri bütünlüğü tetikleri.
-- RLS: ayrı migration dosyasında (20260502100001_animabuddy_rls.sql).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Extensions
-- -----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- -----------------------------------------------------------------------------
-- ENUM types
-- -----------------------------------------------------------------------------
CREATE TYPE public.app_user_role AS ENUM (
  'hayvan_sahibi',
  'veteriner',
  'bakici'
);

CREATE TYPE public.plan_type AS ENUM ('free', 'premium');

CREATE TYPE public.subscription_source AS ENUM (
  'signup',
  'manual',
  'stripe',
  'trial'
);

CREATE TYPE public.vet_access_status AS ENUM (
  'pending',
  'approved',
  'rejected'
);

CREATE TYPE public.caregiver_verification_status AS ENUM (
  'none',
  'pending_review',
  'approved',
  'rejected'
);

CREATE TYPE public.document_review_status AS ENUM (
  'not_submitted',
  'pending_review',
  'approved',
  'rejected'
);

CREATE TYPE public.vaccination_record_kind AS ENUM ('completed', 'scheduled');

CREATE TYPE public.vaccination_editor_role AS ENUM ('owner', 'veterinarian');

CREATE TYPE public.link_status AS ENUM ('active', 'ended', 'cancelled');

CREATE TYPE public.connection_request_status AS ENUM (
  'pending',
  'accepted',
  'declined',
  'cancelled'
);

CREATE TYPE public.vet_invite_status AS ENUM (
  'pending',
  'accepted',
  'declined',
  'cancelled'
);

CREATE TYPE public.appointment_status AS ENUM (
  'pending',
  'confirmed',
  'rejected',
  'cancelled'
);

CREATE TYPE public.care_request_status AS ENUM (
  'pending',
  'active',
  'completed',
  'cancelled'
);

CREATE TYPE public.message_thread_kind AS ENUM ('vet_owner', 'caregiver_owner');

CREATE TYPE public.support_ticket_status AS ENUM (
  'open',
  'in_progress',
  'resolved',
  'closed'
);

CREATE TYPE public.support_priority AS ENUM ('low', 'normal', 'high');

CREATE TYPE public.complaint_context AS ENUM (
  'user',
  'message',
  'caregiver',
  'veterinarian',
  'other'
);

CREATE TYPE public.complaint_status AS ENUM (
  'pending',
  'reviewing',
  'resolved',
  'dismissed'
);

CREATE TYPE public.export_status AS ENUM (
  'pending',
  'processing',
  'ready',
  'failed',
  'expired'
);

CREATE TYPE public.review_moderation_status AS ENUM (
  'published',
  'pending_review',
  'hidden'
);

CREATE TYPE public.badge_source AS ENUM ('rule_engine', 'admin_granted');

CREATE TYPE public.console_admin_role AS ENUM (
  'super_admin',
  'moderator',
  'support',
  'readonly'
);

CREATE TYPE public.pet_gender AS ENUM ('female', 'male', 'unknown');

CREATE TYPE public.vet_time_slot_state AS ENUM ('available', 'blocked', 'booked');

-- -----------------------------------------------------------------------------
-- profiles — 1:1 auth.users; anima_buddy_id değişmez (tetik ile korunur)
-- -----------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  anima_buddy_id text NOT NULL,
  display_name text,
  email text,
  phone text,
  city text,
  district text,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_anima_buddy_id_unique UNIQUE (anima_buddy_id),
  CONSTRAINT profiles_anima_buddy_id_format CHECK (
    anima_buddy_id ~ '^[a-z0-9][a-z0-9_-]{2,63}$'
  )
);

CREATE INDEX profiles_email_lower_idx ON public.profiles (lower(email));

COMMENT ON TABLE public.profiles IS
  'Platform kullanıcı kök kaydı; id = auth.users.id. E-posta auth.users ile trigger senkron (§8 Q8).';

-- -----------------------------------------------------------------------------
-- user_roles — çoklu rol (enrolledRoles)
-- -----------------------------------------------------------------------------
CREATE TABLE public.user_roles (
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  role public.app_user_role NOT NULL,
  setup_complete_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role)
);

CREATE INDEX user_roles_user_id_idx ON public.user_roles (user_id);

COMMENT ON TABLE public.user_roles IS
  'Hesap başına birden fazla rol; RLS ile doğrudan INSERT genelde kapalı — enroll RPC önerilir.';

-- -----------------------------------------------------------------------------
-- role_profiles_* — rol bazlı genişletilmiş profiller
-- -----------------------------------------------------------------------------
CREATE TABLE public.role_profiles_owner (
  user_id uuid PRIMARY KEY REFERENCES public.profiles (id) ON DELETE CASCADE,
  first_name text,
  last_name text,
  about text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.role_profiles_veterinarian (
  user_id uuid PRIMARY KEY REFERENCES public.profiles (id) ON DELETE CASCADE,
  working_hours jsonb NOT NULL DEFAULT '{}'::jsonb,
  service_offer jsonb NOT NULL DEFAULT '{}'::jsonb,
  access_status public.vet_access_status NOT NULL DEFAULT 'pending',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.role_profiles_caregiver (
  user_id uuid PRIMARY KEY REFERENCES public.profiles (id) ON DELETE CASCADE,
  verification_admin_status public.caregiver_verification_status NOT NULL DEFAULT 'none',
  premium_sections jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN public.role_profiles_veterinarian.access_status IS
  'Onaysız veteriner rehber/mesaj kısıtı RLS ile bu alana bağlı.';

-- -----------------------------------------------------------------------------
-- Doğrulama belgeleri (vet / bakıcı ayrı tablolar — §9 S7)
-- -----------------------------------------------------------------------------
CREATE TABLE public.vet_verification_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  doc_type text NOT NULL,
  storage_path text NOT NULL,
  status public.document_review_status NOT NULL DEFAULT 'pending_review',
  reviewed_by uuid REFERENCES public.profiles (id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vet_verification_documents_doc_type_nonempty CHECK (length(trim(doc_type)) > 0)
);

CREATE INDEX vet_verification_documents_user_status_idx
  ON public.vet_verification_documents (user_id, status);

CREATE TABLE public.caregiver_verification_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  doc_type text NOT NULL,
  storage_path text NOT NULL,
  status public.document_review_status NOT NULL DEFAULT 'pending_review',
  reviewed_by uuid REFERENCES public.profiles (id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT caregiver_verification_documents_doc_type_nonempty CHECK (
    length(trim(doc_type)) > 0
  )
);

CREATE INDEX caregiver_verification_documents_user_status_idx
  ON public.caregiver_verification_documents (user_id, status);

-- -----------------------------------------------------------------------------
-- subscriptions — yalnız hayvan sahibi paketi (§9 S2); kullanıcı JWT ile yazılamaz
-- -----------------------------------------------------------------------------
CREATE TABLE public.subscriptions (
  user_id uuid PRIMARY KEY REFERENCES public.profiles (id) ON DELETE CASCADE,
  plan_type public.plan_type NOT NULL DEFAULT 'free',
  source public.subscription_source NOT NULL DEFAULT 'signup',
  current_period_end timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subscriptions_owner_scope_note CHECK (true)
);

COMMENT ON TABLE public.subscriptions IS
  'Free/Premium yalnızca hayvan sahibi ürünü. Güncelleme yalnız service_role / güvenilir RPC (Stripe, konsol).';

CREATE INDEX subscriptions_plan_idx ON public.subscriptions (plan_type);

-- -----------------------------------------------------------------------------
-- pets — her zaman gerçek sahip; NULL owner yok (§8 Q3)
-- -----------------------------------------------------------------------------
CREATE TABLE public.pets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  owner_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  name text NOT NULL,
  species text NOT NULL DEFAULT '',
  breed text NOT NULL DEFAULT '',
  photo_url text,
  birth_date date,
  weight_kg numeric(8, 2),
  gender public.pet_gender NOT NULL DEFAULT 'unknown',
  health_notes text NOT NULL DEFAULT '',
  allergies text NOT NULL DEFAULT '',
  medications text NOT NULL DEFAULT '',
  vaccination_reminders_enabled boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pets_name_nonempty CHECK (length(trim(name)) > 0)
);

CREATE INDEX pets_owner_idx ON public.pets (owner_user_id);
CREATE INDEX pets_owner_sort_idx ON public.pets (owner_user_id, sort_order);

ALTER TABLE public.pets
ADD CONSTRAINT pets_owner_pet_composite UNIQUE (owner_user_id, id);

COMMENT ON TABLE public.pets IS
  'Platform hayvanı; sahiplik pets.owner_user_id. Vet/bakıcı erişimi eşleşme tabloları üzerinden (RLS).';

-- -----------------------------------------------------------------------------
-- vet_manual_patients — platform dışı hasta kartı (§8 Q3)
-- -----------------------------------------------------------------------------
CREATE TABLE public.vet_manual_patients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  vet_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  owner_display_name text,
  owner_phone text,
  owner_email text,
  city text,
  district text,
  species text NOT NULL DEFAULT '',
  breed text NOT NULL DEFAULT '',
  birth_date date,
  weight_kg numeric(8, 2),
  gender public.pet_gender NOT NULL DEFAULT 'unknown',
  health_notes text NOT NULL DEFAULT '',
  allergies text NOT NULL DEFAULT '',
  medications text NOT NULL DEFAULT '',
  linked_owner_user_id uuid REFERENCES public.profiles (id),
  linked_pet_id uuid REFERENCES public.pets (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vet_manual_patients_link_consistency CHECK (
    (linked_pet_id IS NULL AND linked_owner_user_id IS NULL)
    OR (linked_pet_id IS NOT NULL AND linked_owner_user_id IS NOT NULL)
  )
);

CREATE INDEX vet_manual_patients_vet_idx ON public.vet_manual_patients (vet_user_id);

COMMENT ON TABLE public.vet_manual_patients IS
  'Vet’e özel klinik hasta; RLS: yalnız oluşturan vet. İsteğe bağlı platform bağlantısı.';

-- -----------------------------------------------------------------------------
-- pet_vaccination_records — XOR pet_id / vet_manual_patient_id (§9 S6)
-- -----------------------------------------------------------------------------
CREATE TABLE public.pet_vaccination_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  pet_id uuid REFERENCES public.pets (id) ON DELETE CASCADE,
  vet_manual_patient_id uuid REFERENCES public.vet_manual_patients (id) ON DELETE CASCADE,
  record_kind public.vaccination_record_kind NOT NULL,
  series_id uuid,
  vaccine_name text NOT NULL,
  vaccine_type text NOT NULL DEFAULT '',
  application_date date NOT NULL,
  application_completed_by_user boolean,
  application_completed_at timestamptz,
  next_due_date date,
  next_due_completed_by_user boolean,
  next_due_completed_at timestamptz,
  next_due_manual boolean NOT NULL DEFAULT false,
  interval_months int,
  dose_info text NOT NULL DEFAULT '',
  veterinarian jsonb NOT NULL DEFAULT '{}'::jsonb,
  linked_vet_user_id uuid REFERENCES public.profiles (id),
  health_observations text NOT NULL DEFAULT '',
  reactions_and_warnings text NOT NULL DEFAULT '',
  reminder jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_updated_by_role public.vaccination_editor_role NOT NULL DEFAULT 'owner',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pet_vaccination_xor_target CHECK (
    (
      pet_id IS NOT NULL
      AND vet_manual_patient_id IS NULL
    )
    OR (
      pet_id IS NULL
      AND vet_manual_patient_id IS NOT NULL
    )
  )
);

CREATE INDEX pet_vaccination_records_pet_idx ON public.pet_vaccination_records (pet_id)
WHERE
  pet_id IS NOT NULL;

CREATE INDEX pet_vaccination_records_manual_idx ON public.pet_vaccination_records (vet_manual_patient_id)
WHERE
  vet_manual_patient_id IS NOT NULL;

CREATE INDEX pet_vaccination_records_series_idx ON public.pet_vaccination_records (series_id)
WHERE
  series_id IS NOT NULL;

CREATE INDEX pet_vaccination_records_app_date_idx ON public.pet_vaccination_records (application_date);

COMMENT ON TABLE public.pet_vaccination_records IS
  'Ortak aşı kartı: sahip + aktif vet eşleşmesi (pet) veya yalnız vet (manuel hasta).';

-- -----------------------------------------------------------------------------
-- vet_visit_reports — XOR pet / manuel hasta (§9 S1)
-- -----------------------------------------------------------------------------
CREATE TABLE public.vet_visit_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  vet_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  pet_id uuid REFERENCES public.pets (id) ON DELETE SET NULL,
  vet_manual_patient_id uuid REFERENCES public.vet_manual_patients (id) ON DELETE SET NULL,
  appointment_id uuid,
  visit_date date NOT NULL,
  diagnosis text NOT NULL DEFAULT '',
  procedures text NOT NULL DEFAULT '',
  treatment_plan text NOT NULL DEFAULT '',
  prescription text NOT NULL DEFAULT '',
  vet_note text NOT NULL DEFAULT '',
  print_ready boolean NOT NULL DEFAULT false,
  pdf_storage_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vet_visit_reports_xor_target CHECK (
    (
      pet_id IS NOT NULL
      AND vet_manual_patient_id IS NULL
    )
    OR (
      pet_id IS NULL
      AND vet_manual_patient_id IS NOT NULL
    )
  )
);

CREATE INDEX vet_visit_reports_vet_idx ON public.vet_visit_reports (vet_user_id);
CREATE INDEX vet_visit_reports_pet_idx ON public.vet_visit_reports (pet_id)
WHERE
  pet_id IS NOT NULL;

CREATE INDEX vet_visit_reports_manual_idx ON public.vet_visit_reports (vet_manual_patient_id)
WHERE
  vet_manual_patient_id IS NOT NULL;

COMMENT ON TABLE public.vet_visit_reports IS
  'Klinik rapor; hedef hayvan XOR. appointment_id FK aşağıda appointments sonrası eklenecek.';

-- -----------------------------------------------------------------------------
-- vet_owner_links — aktif eşleşme köprüsü; ended_at ile erişim kapanır (§8 Q1)
-- -----------------------------------------------------------------------------
CREATE TABLE public.vet_owner_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  vet_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  status public.link_status NOT NULL DEFAULT 'active',
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vet_owner_links_no_self CHECK (vet_user_id <> owner_user_id),
  CONSTRAINT vet_owner_links_end_consistency CHECK (
    (
      status = 'active'
      AND ended_at IS NULL
    )
    OR (status <> 'active')
  )
);

CREATE UNIQUE INDEX vet_owner_links_one_active_per_pair ON public.vet_owner_links (
  vet_user_id,
  owner_user_id
)
WHERE
  status = 'active'
  AND ended_at IS NULL;

CREATE INDEX vet_owner_links_vet_idx ON public.vet_owner_links (vet_user_id);
CREATE INDEX vet_owner_links_owner_idx ON public.vet_owner_links (owner_user_id);

COMMENT ON TABLE public.vet_owner_links IS
  'pet ↔ veterinarian: aktif satır varken vet, o sahibin platform pet ve aşı kayıtlarına RLS ile erişir.';

-- -----------------------------------------------------------------------------
-- connection_requests, vet_owner_invites
-- -----------------------------------------------------------------------------
CREATE TABLE public.connection_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  owner_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  vet_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  status public.connection_request_status NOT NULL DEFAULT 'pending',
  message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT connection_requests_no_self CHECK (owner_user_id <> vet_user_id)
);

CREATE INDEX connection_requests_owner_idx ON public.connection_requests (owner_user_id);
CREATE INDEX connection_requests_vet_idx ON public.connection_requests (vet_user_id);

CREATE TABLE public.vet_owner_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  vet_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  target_owner_anima_buddy_id text,
  resolved_owner_user_id uuid REFERENCES public.profiles (id),
  status public.vet_invite_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX vet_owner_invites_vet_idx ON public.vet_owner_invites (vet_user_id);
CREATE INDEX vet_owner_invites_resolved_owner_idx ON public.vet_owner_invites (resolved_owner_user_id);

-- -----------------------------------------------------------------------------
-- caregiver_owner_links + care_requests — pet ↔ sitter eşleşmesi (aktif talep)
-- -----------------------------------------------------------------------------
CREATE TABLE public.caregiver_owner_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  caregiver_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  status public.link_status NOT NULL DEFAULT 'active',
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT caregiver_owner_links_no_self CHECK (caregiver_user_id <> owner_user_id),
  CONSTRAINT caregiver_owner_links_end_consistency CHECK (
    (
      status = 'active'
      AND ended_at IS NULL
    )
    OR (status <> 'active')
  )
);

CREATE UNIQUE INDEX caregiver_owner_links_one_active_per_pair ON public.caregiver_owner_links (
  caregiver_user_id,
  owner_user_id
)
WHERE
  status = 'active'
  AND ended_at IS NULL;

CREATE INDEX caregiver_owner_links_caregiver_idx ON public.caregiver_owner_links (caregiver_user_id);
CREATE INDEX caregiver_owner_links_owner_idx ON public.caregiver_owner_links (owner_user_id);

CREATE TABLE public.care_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  owner_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  caregiver_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  pet_id uuid NOT NULL REFERENCES public.pets (id) ON DELETE CASCADE,
  status public.care_request_status NOT NULL DEFAULT 'pending',
  title text,
  detail text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT care_requests_pet_owner_fk FOREIGN KEY (owner_user_id, pet_id) REFERENCES public.pets (
    owner_user_id,
    id
  ) ON DELETE CASCADE
);

CREATE INDEX care_requests_pet_status_idx ON public.care_requests (pet_id, status);
CREATE INDEX care_requests_caregiver_status_idx ON public.care_requests (caregiver_user_id, status);

-- -----------------------------------------------------------------------------
-- Favoriler (bağlantıdan ayrı — §8 Q4 / §9 S5)
-- -----------------------------------------------------------------------------
CREATE TABLE public.owner_favorite_caregivers (
  owner_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  caregiver_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_user_id, caregiver_user_id),
  CONSTRAINT owner_favorite_caregivers_no_self CHECK (owner_user_id <> caregiver_user_id)
);

CREATE TABLE public.owner_favorite_veterinarians (
  owner_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  vet_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_user_id, vet_user_id),
  CONSTRAINT owner_favorite_veterinarians_no_self CHECK (owner_user_id <> vet_user_id)
);

-- -----------------------------------------------------------------------------
-- vet_time_slots + appointments (§8 Q13)
-- -----------------------------------------------------------------------------
CREATE TABLE public.vet_time_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  vet_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  state public.vet_time_slot_state NOT NULL DEFAULT 'available',
  CONSTRAINT vet_time_slots_range CHECK (end_at > start_at)
);

CREATE INDEX vet_time_slots_vet_start_idx ON public.vet_time_slots (vet_user_id, start_at);

ALTER TABLE public.vet_time_slots
ADD CONSTRAINT vet_time_slots_no_overlap EXCLUDE USING gist (
  vet_user_id WITH =,
  tstzrange (start_at, end_at, '[)') WITH &&
);

COMMENT ON CONSTRAINT vet_time_slots_no_overlap ON public.vet_time_slots IS
  'Aynı vet için zaman aralığı çakışması yok (gist + btree_gist).';

CREATE TABLE public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  vet_time_slot_id uuid REFERENCES public.vet_time_slots (id),
  vet_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  pet_id uuid NOT NULL REFERENCES public.pets (id) ON DELETE CASCADE,
  reason text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  status public.appointment_status NOT NULL DEFAULT 'pending',
  is_emergency boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT appointments_no_self_vet_owner CHECK (vet_user_id <> owner_user_id),
  CONSTRAINT appointments_pet_owner_fk FOREIGN KEY (owner_user_id, pet_id) REFERENCES public.pets (
    owner_user_id,
    id
  ) ON DELETE CASCADE
);

CREATE INDEX appointments_vet_date_idx ON public.appointments (vet_user_id, created_at);
CREATE INDEX appointments_owner_status_idx ON public.appointments (owner_user_id, status);
CREATE INDEX appointments_pet_idx ON public.appointments (pet_id);

-- FK appointment from reports (deferred circular safe order)
ALTER TABLE public.vet_visit_reports
ADD CONSTRAINT vet_visit_reports_appointment_fk FOREIGN KEY (appointment_id) REFERENCES public.appointments (id) ON DELETE SET NULL;

CREATE INDEX vet_visit_reports_appointment_idx ON public.vet_visit_reports (appointment_id)
WHERE
  appointment_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- Mesajlaşma — user_low < user_high (tetik), arşiv (§8 Q1), watermark (§9 S4)
-- -----------------------------------------------------------------------------
CREATE TABLE public.message_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  kind public.message_thread_kind NOT NULL,
  user_low uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  user_high uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  pet_id uuid REFERENCES public.pets (id) ON DELETE SET NULL,
  last_message_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT message_threads_distinct_users CHECK (user_low <> user_high),
  CONSTRAINT message_threads_sorted_users CHECK (user_low < user_high)
);

CREATE UNIQUE INDEX message_threads_uq_vet_owner_nopet ON public.message_threads (kind, user_low, user_high)
WHERE
  kind = 'vet_owner'
  AND pet_id IS NULL;

CREATE UNIQUE INDEX message_threads_uq_vet_owner_pet ON public.message_threads (kind, user_low, user_high, pet_id)
WHERE
  kind = 'vet_owner'
  AND pet_id IS NOT NULL;

CREATE UNIQUE INDEX message_threads_uq_cg_owner_nopet ON public.message_threads (kind, user_low, user_high)
WHERE
  kind = 'caregiver_owner'
  AND pet_id IS NULL;

CREATE UNIQUE INDEX message_threads_uq_cg_owner_pet ON public.message_threads (kind, user_low, user_high, pet_id)
WHERE
  kind = 'caregiver_owner'
  AND pet_id IS NOT NULL;

CREATE INDEX message_threads_user_low_idx ON public.message_threads (user_low);
CREATE INDEX message_threads_user_high_idx ON public.message_threads (user_high);

CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  thread_id uuid NOT NULL REFERENCES public.message_threads (id) ON DELETE CASCADE,
  sender_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  body text NOT NULL,
  attachment_storage_path text,
  sent_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT messages_body_nonempty CHECK (length(trim(body)) > 0)
);

CREATE INDEX messages_thread_sent_idx ON public.messages (thread_id, sent_at DESC);

CREATE TABLE public.thread_read_positions (
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  thread_id uuid NOT NULL REFERENCES public.message_threads (id) ON DELETE CASCADE,
  last_read_at timestamptz NOT NULL DEFAULT now(),
  last_read_message_id uuid REFERENCES public.messages (id) ON DELETE SET NULL,
  PRIMARY KEY (user_id, thread_id)
);

-- -----------------------------------------------------------------------------
-- Bildirimler
-- -----------------------------------------------------------------------------
CREATE TABLE public.notification_prefs (
  user_id uuid PRIMARY KEY REFERENCES public.profiles (id) ON DELETE CASCADE,
  email boolean NOT NULL DEFAULT true,
  in_app boolean NOT NULL DEFAULT true,
  marketing boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  kind text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  read_at timestamptz,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notifications_user_unread_idx ON public.notifications (user_id, read_at);

-- -----------------------------------------------------------------------------
-- Yorum / puan
-- -----------------------------------------------------------------------------
CREATE TABLE public.service_review_eligibility (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  reviewer_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  target_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  target_kind text NOT NULL,
  service_context text NOT NULL DEFAULT '',
  pet_id uuid REFERENCES public.pets (id) ON DELETE SET NULL,
  completed_at timestamptz NOT NULL,
  consumed_at timestamptz,
  related_appointment_id uuid REFERENCES public.appointments (id) ON DELETE SET NULL,
  related_care_request_id uuid REFERENCES public.care_requests (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT service_review_eligibility_no_self CHECK (reviewer_user_id <> target_user_id),
  CONSTRAINT service_review_eligibility_single_source CHECK (
    NOT (
      related_appointment_id IS NOT NULL
      AND related_care_request_id IS NOT NULL
    )
  )
);

CREATE UNIQUE INDEX service_review_eligibility_uq_open_appt ON public.service_review_eligibility (
  reviewer_user_id,
  target_user_id,
  related_appointment_id
)
WHERE
  consumed_at IS NULL
  AND related_appointment_id IS NOT NULL;

CREATE UNIQUE INDEX service_review_eligibility_uq_open_care ON public.service_review_eligibility (
  reviewer_user_id,
  target_user_id,
  related_care_request_id
)
WHERE
  consumed_at IS NULL
  AND related_care_request_id IS NOT NULL;

CREATE UNIQUE INDEX service_review_eligibility_uq_open_generic ON public.service_review_eligibility (
  reviewer_user_id,
  target_user_id
)
WHERE
  consumed_at IS NULL
  AND related_appointment_id IS NULL
  AND related_care_request_id IS NULL;

CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  eligibility_id uuid UNIQUE REFERENCES public.service_review_eligibility (id) ON DELETE SET NULL,
  reviewer_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  target_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  rating smallint NOT NULL,
  comment text NOT NULL,
  moderation_status public.review_moderation_status NOT NULL DEFAULT 'published',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reviews_rating_range CHECK (
    rating BETWEEN 1 AND 5
  ),
  CONSTRAINT reviews_comment_nonempty CHECK (length(trim(comment)) > 0)
);

CREATE INDEX reviews_target_idx ON public.reviews (target_user_id, moderation_status);

CREATE TABLE public.review_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  review_id uuid NOT NULL REFERENCES public.reviews (id) ON DELETE CASCADE,
  author_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT review_replies_body_nonempty CHECK (length(trim(body)) > 0)
);

-- -----------------------------------------------------------------------------
-- Admin
-- -----------------------------------------------------------------------------
CREATE TABLE public.platform_admin_roles (
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  role public.console_admin_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role)
);

CREATE TABLE public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  admin_user_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  action text NOT NULL,
  target text,
  meta jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX admin_audit_logs_created_idx ON public.admin_audit_logs (created_at DESC);

-- -----------------------------------------------------------------------------
-- §1.10 — destek, şikayet, rozet, FAQ, export
-- -----------------------------------------------------------------------------
CREATE TABLE public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  requester_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  subject text NOT NULL,
  body text NOT NULL,
  status public.support_ticket_status NOT NULL DEFAULT 'open',
  priority public.support_priority NOT NULL DEFAULT 'normal',
  assigned_admin_id uuid REFERENCES public.profiles (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.user_complaints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  complainant_user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  subject text NOT NULL,
  body text NOT NULL,
  accused_user_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  context public.complaint_context NOT NULL DEFAULT 'other',
  related_thread_id uuid REFERENCES public.message_threads (id) ON DELETE SET NULL,
  related_message_id uuid REFERENCES public.messages (id) ON DELETE SET NULL,
  status public.complaint_status NOT NULL DEFAULT 'pending',
  resolution_note text,
  resolved_by_admin_id uuid REFERENCES public.profiles (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.user_badges (
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  badge_slug text NOT NULL,
  source public.badge_source NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  granted_by_admin_id uuid REFERENCES public.profiles (id),
  PRIMARY KEY (user_id, badge_slug),
  CONSTRAINT user_badges_slug_format CHECK (
    badge_slug ~ '^[a-z][a-z0-9_]{1,63}$'
  )
);

CREATE TABLE public.faq_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  body_markdown text NOT NULL,
  locale text NOT NULL DEFAULT 'tr',
  sort_order int NOT NULL DEFAULT 0,
  published boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by_admin_id uuid REFERENCES public.profiles (id)
);

CREATE TABLE public.data_export_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  status public.export_status NOT NULL DEFAULT 'pending',
  storage_path text,
  requested_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  expires_at timestamptz
);

CREATE INDEX data_export_requests_user_status_idx ON public.data_export_requests (user_id, status);

-- -----------------------------------------------------------------------------
-- View — vet dashboard (§1.10); güvenlik: security_invoker (PG15+) veya alt tablo RLS
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_veterinarian_dashboard_metrics WITH (security_invoker = true) AS
SELECT
  p.id AS vet_user_id,
  (
    SELECT COUNT(*)::int
    FROM public.appointments a
    WHERE
      a.vet_user_id = p.id
      AND a.created_at::date = (now() AT TIME ZONE 'utc')::date
  ) AS today_patient_count,
  (
    SELECT COUNT(*)::int
    FROM public.pet_vaccination_records r
    INNER JOIN public.pets pet ON pet.id = r.pet_id
    INNER JOIN public.vet_owner_links l ON l.owner_user_id = pet.owner_user_id
      AND l.vet_user_id = p.id
      AND l.status = 'active'
      AND l.ended_at IS NULL
    WHERE
      r.record_kind = 'completed'
      AND r.application_date >= ((now() AT TIME ZONE 'utc')::date - 7)
  ) AS week_vaccination_count,
  '{}'::jsonb AS top_conditions_placeholder
FROM
  public.profiles p;

COMMENT ON VIEW public.v_veterinarian_dashboard_metrics IS
  'Invoker: çağıran kullanıcı RLS altında yalnız kendi satırını görür (vet_user_id = auth.uid()).';

-- -----------------------------------------------------------------------------
-- Tetikleyiciler: profiles.animabuddy_id, subscriptions defaults, thread sort
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._generate_anima_buddy_id ()
  RETURNS text
  LANGUAGE sql
  AS $$
  SELECT
    'ab-' || replace(gen_random_uuid()::text, '-', '');
$$;

CREATE OR REPLACE FUNCTION public.handle_new_profile ()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
BEGIN
  IF NEW.anima_buddy_id IS NULL OR length(trim(NEW.anima_buddy_id)) = 0 THEN
    NEW.anima_buddy_id := public._generate_anima_buddy_id ();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_before_insert_anima_buddy
BEFORE INSERT ON public.profiles
FOR EACH ROW
EXECUTE PROCEDURE public.handle_new_profile ();

CREATE OR REPLACE FUNCTION public.forbid_anima_buddy_id_update ()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
BEGIN
  IF NEW.anima_buddy_id IS DISTINCT FROM OLD.anima_buddy_id THEN
    RAISE EXCEPTION 'anima_buddy_id immutable';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_before_update_anima_buddy
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE PROCEDURE public.forbid_anima_buddy_id_update ();

CREATE OR REPLACE FUNCTION public.handle_new_user_subscription ()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
BEGIN
  INSERT INTO public.subscriptions (user_id, plan_type, source)
    VALUES (NEW.id, 'free', 'signup')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_after_insert_subscription
AFTER INSERT ON public.profiles
FOR EACH ROW
EXECUTE PROCEDURE public.handle_new_user_subscription ();

CREATE OR REPLACE FUNCTION public.enforce_pet_free_limit ()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  cnt int;
  pl public.plan_type;
BEGIN
  SELECT
    s.plan_type INTO pl
  FROM
    public.subscriptions s
  WHERE
    s.user_id = NEW.owner_user_id;
  IF pl IS NULL THEN
    pl := 'free';
  END IF;
  IF pl = 'premium' THEN
    RETURN NEW;
  END IF;
  SELECT
    COUNT(*) INTO cnt
  FROM
    public.pets p
  WHERE
    p.owner_user_id = NEW.owner_user_id;
  IF TG_OP = 'INSERT' AND cnt >= 1 THEN
    RAISE EXCEPTION 'FREE_OWNER_PET_LIMIT: free planda en fazla 1 hayvan';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_pets_before_insert_subscription_limit
BEFORE INSERT ON public.pets
FOR EACH ROW
EXECUTE PROCEDURE public.enforce_pet_free_limit ();

COMMENT ON FUNCTION public.enforce_pet_free_limit IS
  'plan-gating second_pet: DB insert engeli (doküman 3.6). Premium sınırsız (MVP).';

-- -----------------------------------------------------------------------------
-- auth.users — profil + varsayılan abonelik zinciri (Supabase)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_auth_user_created ()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public, auth
  AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
    VALUES (NEW.id, NEW.email)
  ON CONFLICT (id) DO UPDATE
    SET email = COALESCE(EXCLUDED.email, public.profiles.email),
    updated_at = now();
  INSERT INTO public.subscriptions (user_id, plan_type, source)
    VALUES (NEW.id, 'free', 'signup')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auth_user_after_insert_profile
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE PROCEDURE public.handle_auth_user_created ();

COMMENT ON FUNCTION public.handle_auth_user_created IS
  'auth.users eklendiğinde profiles upsert; subscriptions free satırı ON CONFLICT ile idempotent (tekrar tetik güvenli).';

-- -----------------------------------------------------------------------------
-- pets.owner_user_id — taşıma yok (hijack önlemi; RLS ile birlikte)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pets_freeze_owner_user_id ()
  RETURNS trigger
  LANGUAGE plpgsql
  AS $$
BEGIN
  IF NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id THEN
    RAISE EXCEPTION 'pets.owner_user_id immutable';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_pets_before_update_freeze_owner
BEFORE UPDATE ON public.pets
FOR EACH ROW
EXECUTE PROCEDURE public.pets_freeze_owner_user_id ();

-- -----------------------------------------------------------------------------
-- Manuel hasta — linked_pet / linked_owner tutarlılığı
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_manual_patient_link_consistency ()
  RETURNS trigger
  LANGUAGE plpgsql
  AS $$
BEGIN
  IF NEW.linked_pet_id IS NOT NULL AND NEW.linked_owner_user_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT
        1
      FROM
        public.pets p
      WHERE
        p.id = NEW.linked_pet_id
        AND p.owner_user_id = NEW.linked_owner_user_id) THEN
      RAISE EXCEPTION 'MANUAL_PATIENT_LINK: linked_pet sahibi linked_owner ile eşleşmiyor';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_vet_manual_patients_before_write_link
BEFORE INSERT OR UPDATE ON public.vet_manual_patients
FOR EACH ROW
EXECUTE PROCEDURE public.enforce_manual_patient_link_consistency ();

-- -----------------------------------------------------------------------------
-- role_profiles_* — access_status / verification_admin_status (yalnız admin veya DB rolü)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.role_profiles_veterinarian_lock_access_status ()
  RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = public
  AS $$
BEGIN
  IF NEW.access_status IS DISTINCT FROM OLD.access_status THEN
    IF current_user IN ('service_role', 'postgres')
      OR EXISTS (
        SELECT
          1
        FROM
          public.platform_admin_roles r
        WHERE
          r.user_id = auth.uid ()) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'VET_ACCESS_STATUS: access_status yalnız platform yöneticisi veya service_role';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_role_profiles_veterinarian_before_update_access
BEFORE UPDATE ON public.role_profiles_veterinarian
FOR EACH ROW
EXECUTE PROCEDURE public.role_profiles_veterinarian_lock_access_status ();

CREATE OR REPLACE FUNCTION public.role_profiles_caregiver_lock_verification_admin ()
  RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = public
  AS $$
BEGIN
  IF NEW.verification_admin_status IS DISTINCT FROM OLD.verification_admin_status THEN
    IF current_user IN ('service_role', 'postgres')
      OR EXISTS (
        SELECT
          1
        FROM
          public.platform_admin_roles r
        WHERE
          r.user_id = auth.uid ()) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'CG_VERIFICATION_ADMIN: verification_admin_status yalnız platform yöneticisi veya service_role';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_role_profiles_caregiver_before_update_verification
BEFORE UPDATE ON public.role_profiles_caregiver
FOR EACH ROW
EXECUTE PROCEDURE public.role_profiles_caregiver_lock_verification_admin ();

-- -----------------------------------------------------------------------------
-- vet_visit_reports — pet veya manuel hasta, vet ile tutarlı ve aktif vet-owner köprüsü
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_vet_visit_report_targets ()
  RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = public
  AS $$
BEGIN
  IF NEW.pet_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT
        1
      FROM
        public.pets p
        INNER JOIN public.vet_owner_links l ON l.owner_user_id = p.owner_user_id
          AND l.vet_user_id = NEW.vet_user_id
          AND l.status = 'active'
          AND l.ended_at IS NULL
      WHERE
        p.id = NEW.pet_id) THEN
      RAISE EXCEPTION 'VET_VISIT_REPORT_PET: aktif vet-owner köprüsü veya pet eşleşmesi yok';
    END IF;
  ELSIF NEW.vet_manual_patient_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT
        1
      FROM
        public.vet_manual_patients m
      WHERE
        m.id = NEW.vet_manual_patient_id
        AND m.vet_user_id = NEW.vet_user_id) THEN
      RAISE EXCEPTION 'VET_VISIT_REPORT_MANUAL: manuel hasta bu vet ile eşleşmiyor';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_vet_visit_reports_before_ins_upd_targets
BEFORE INSERT OR UPDATE ON public.vet_visit_reports
FOR EACH ROW
EXECUTE PROCEDURE public.enforce_vet_visit_report_targets ();
