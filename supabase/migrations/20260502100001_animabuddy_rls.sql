-- =============================================================================
-- AnimaBuddy — Row Level Security + yardımcı fonksiyonlar
-- Ön koşul: 20260502100000_animabuddy_schema.sql uygulanmış olmalı.
-- Not: service_role JWT istemcide kullanılmaz; bu rol RLS’yi BYPASS eder (Supabase).
--       authenticated/anon için aşağıdaki politikalar geçerlidir.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Yardımcı fonksiyonlar (SECURITY DEFINER — search_path sabit)
-- Açıklama: RLS içinde tekrarlayan alt sorguları tek yerde toplar; search_path
--           sabitlenmediğinde privilege escalation riski doğar.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_platform_admin (p_uid uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
  SELECT
    EXISTS (
      SELECT
        1
      FROM
        public.platform_admin_roles r
      WHERE
        r.user_id = p_uid);

$$;

COMMENT ON FUNCTION public.is_platform_admin (uuid) IS
  'Konsol RBAC: platform_admin_roles tablosunda kayıt var mı (doküman 1.9 / 9 S3).';

CREATE OR REPLACE FUNCTION public.is_approved_veterinarian (p_uid uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
  SELECT
    EXISTS (
      SELECT
        1
      FROM
        public.role_profiles_veterinarian v
      WHERE
        v.user_id = p_uid
        AND v.access_status = 'approved');

$$;

COMMENT ON FUNCTION public.is_approved_veterinarian (uuid) IS
  'Veteriner rehber / klinik erişimi: access_status = approved (doküman 2.1).';

CREATE OR REPLACE FUNCTION public.has_active_vet_owner_link (p_vet uuid, p_owner uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
  SELECT
    EXISTS (
      SELECT
        1
      FROM
        public.vet_owner_links l
      WHERE
        l.vet_user_id = p_vet
        AND l.owner_user_id = p_owner
        AND l.status = 'active'
        AND l.ended_at IS NULL);

$$;

COMMENT ON FUNCTION public.has_active_vet_owner_link (uuid, uuid) IS
  'pet ↔ vet: aktif köprü (ended_at NULL, status active) — doküman 1.4 / 8 Q1.';

CREATE OR REPLACE FUNCTION public.has_active_caregiver_owner_link (p_cg uuid, p_owner uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
  SELECT
    EXISTS (
      SELECT
        1
      FROM
        public.caregiver_owner_links l
      WHERE
        l.caregiver_user_id = p_cg
        AND l.owner_user_id = p_owner
        AND l.status = 'active'
        AND l.ended_at IS NULL);

$$;

COMMENT ON FUNCTION public.has_active_caregiver_owner_link (uuid, uuid) IS
  'Sahip ↔ bakıcı genel bağlantı (doküman 1.4).';

CREATE OR REPLACE FUNCTION public.has_active_care_on_pet (p_cg uuid, p_pet uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
  SELECT
    EXISTS (
      SELECT
        1
      FROM
        public.care_requests cr
      WHERE
        cr.pet_id = p_pet
        AND cr.caregiver_user_id = p_cg
        AND cr.status = 'active');

$$;

COMMENT ON FUNCTION public.has_active_care_on_pet (uuid, uuid) IS
  'pet ↔ sitter: yalnızca aktif care_requests ile hayvan verisi (eşleşme iptal = erişim yok).';

CREATE OR REPLACE FUNCTION public.owner_has_premium_subscription (p_owner uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
  SELECT
    EXISTS (
      SELECT
        1
      FROM
        public.subscriptions s
      WHERE
        s.user_id = p_owner
        AND s.plan_type = 'premium');

$$;

COMMENT ON FUNCTION public.owner_has_premium_subscription (uuid) IS
  'Sadece subscriptions.plan_type (§9 S2 — hayvan sahibi paketi); istemci güvenilmez.';

-- -----------------------------------------------------------------------------
-- RLS: tüm tablolar
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_profiles_owner ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_profiles_veterinarian ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_profiles_caregiver ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vet_verification_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.caregiver_verification_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vet_manual_patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_vaccination_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vet_visit_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vet_owner_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connection_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vet_owner_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.caregiver_owner_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.care_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.owner_favorite_caregivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.owner_favorite_veterinarians ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vet_time_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.thread_read_positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_prefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_review_eligibility ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_admin_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faq_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_export_requests ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- profiles
-- -----------------------------------------------------------------------------
CREATE POLICY profiles_select_self_or_admin ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid () OR public.is_platform_admin (auth.uid ()));

COMMENT ON POLICY profiles_select_self_or_admin ON public.profiles IS
  'Kullanıcı kendi profilini; admin tümünü (konsol). Rehber “public” alanlar ayrı view ile ayrılabilir.';

CREATE POLICY profiles_update_self ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid ())
  WITH CHECK (id = auth.uid ());

COMMENT ON POLICY profiles_update_self ON public.profiles IS
  'İstemci yalnız kendi satırını günceller; anima_buddy_id şema tetikleyicisiyle değiştirilemez.';

CREATE POLICY profiles_insert_self ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid ());

COMMENT ON POLICY profiles_insert_self ON public.profiles IS
  'Genelde auth tetikleyicisi yazar; manuel insert sadece id=auth.uid() ile.';

-- -----------------------------------------------------------------------------
-- user_roles
-- -----------------------------------------------------------------------------
CREATE POLICY user_roles_select_self_or_admin ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid () OR public.is_platform_admin (auth.uid ()));

COMMENT ON POLICY user_roles_select_self_or_admin ON public.user_roles IS
  'Kendi rolleri veya admin listesi.';

-- INSERT/UPDATE/DELETE: authenticated için politika yok → reddedilir (enroll RPC / service_role).

-- -----------------------------------------------------------------------------
-- role_profiles_*
-- -----------------------------------------------------------------------------
CREATE POLICY role_profiles_owner_rw_self ON public.role_profiles_owner FOR ALL TO authenticated
  USING (user_id = auth.uid ())
  WITH CHECK (user_id = auth.uid ());

COMMENT ON POLICY role_profiles_owner_rw_self ON public.role_profiles_owner IS
  'Sahip profili: yalnız sahip kullanıcı.';

CREATE POLICY role_profiles_vet_select_self_or_admin ON public.role_profiles_veterinarian FOR SELECT TO authenticated
  USING (user_id = auth.uid () OR public.is_platform_admin (auth.uid ()));

COMMENT ON POLICY role_profiles_vet_select_self_or_admin ON public.role_profiles_veterinarian IS
  'Vet kendi klinik profilini okur; admin doğrulama için okur.';

CREATE POLICY role_profiles_vet_update_self_fields ON public.role_profiles_veterinarian FOR UPDATE TO authenticated
  USING (user_id = auth.uid ())
  WITH CHECK (user_id = auth.uid ());

COMMENT ON POLICY role_profiles_vet_update_self_fields ON public.role_profiles_veterinarian IS
  'Vet kendi klinik alanlarını günceller; access_status yalnız şema tetikleyicisi + admin (service_role) ile değişir.';

CREATE POLICY role_profiles_cg_select_self_or_admin ON public.role_profiles_caregiver FOR SELECT TO authenticated
  USING (user_id = auth.uid () OR public.is_platform_admin (auth.uid ()));

CREATE POLICY role_profiles_cg_update_self_fields ON public.role_profiles_caregiver FOR UPDATE TO authenticated
  USING (user_id = auth.uid ())
  WITH CHECK (user_id = auth.uid ());

COMMENT ON POLICY role_profiles_cg_update_self_fields ON public.role_profiles_caregiver IS
  'Bakıcı kendi alanlarını günceller; verification_admin_status tetik + admin.';

-- -----------------------------------------------------------------------------
-- verification documents
-- -----------------------------------------------------------------------------
CREATE POLICY vet_docs_rw_owner ON public.vet_verification_documents FOR ALL TO authenticated
  USING (user_id = auth.uid ())
  WITH CHECK (user_id = auth.uid ());

COMMENT ON POLICY vet_docs_rw_owner ON public.vet_verification_documents IS
  'Vet kendi belge satırlarını yönetir; admin service_role ile (RLS bypass).';

CREATE POLICY cg_docs_rw_owner ON public.caregiver_verification_documents FOR ALL TO authenticated
  USING (user_id = auth.uid ())
  WITH CHECK (user_id = auth.uid ());

-- -----------------------------------------------------------------------------
-- subscriptions — frontend yazamaz: SELECT kendi; INSERT/UPDATE/DELETE yok
-- -----------------------------------------------------------------------------
CREATE POLICY subscriptions_select_own ON public.subscriptions FOR SELECT TO authenticated
  USING (user_id = auth.uid ());

COMMENT ON POLICY subscriptions_select_own ON public.subscriptions IS
  'Kullanıcı kendi planını okur; güncelleme yalnız service_role (Stripe/konsol).';

-- (INSERT/UPDATE/DELETE için authenticated politikası yok = reddedilir)

-- -----------------------------------------------------------------------------
-- pets — sahip tam; aktif vet link + onaylı vet; aktif bakım bakıcısı
-- -----------------------------------------------------------------------------
CREATE POLICY pets_select_owner_match ON public.pets FOR SELECT TO authenticated
  USING (
    owner_user_id = auth.uid ()
    OR (
      public.is_approved_veterinarian (auth.uid ())
      AND public.has_active_vet_owner_link (auth.uid (), owner_user_id))
    OR (
      public.has_active_caregiver_owner_link (auth.uid (), owner_user_id)
      AND public.has_active_care_on_pet (auth.uid (), id)));

COMMENT ON POLICY pets_select_owner_match ON public.pets IS
  'Sahiplik + aktif vet köprüsü + aktif bakıcı care_requests (pet bazlı) ortak sağlık görünürlüğü.';

CREATE POLICY pets_insert_owner_only ON public.pets FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = auth.uid ());

COMMENT ON POLICY pets_insert_owner_only ON public.pets IS
  'Hayvan yalnız sahibi oluşturur; free limit tetikleyicide (§3.6).';

CREATE POLICY pets_update_owner_or_linked_vet ON public.pets FOR UPDATE TO authenticated
  USING (
    owner_user_id = auth.uid ()
    OR (
      public.is_approved_veterinarian (auth.uid ())
      AND public.has_active_vet_owner_link (auth.uid (), owner_user_id)))
  WITH CHECK (
    owner_user_id = (
      SELECT
        p.owner_user_id
      FROM
        public.pets p
      WHERE
        p.id = pets.id));

COMMENT ON POLICY pets_update_owner_or_linked_vet ON public.pets IS
  'Sahip tam güncelleme; onaylı+aktif bağlı vet klinik alanları güncelleyebilir; owner_user_id tetik + WITH CHECK ile sabit.';

CREATE POLICY pets_delete_owner ON public.pets FOR DELETE TO authenticated
  USING (owner_user_id = auth.uid ());

-- -----------------------------------------------------------------------------
-- vet_manual_patients — yalnız oluşturan vet
-- -----------------------------------------------------------------------------
CREATE POLICY vet_manual_all_vet ON public.vet_manual_patients FOR ALL TO authenticated
  USING (vet_user_id = auth.uid ())
  WITH CHECK (vet_user_id = auth.uid ());

COMMENT ON POLICY vet_manual_all_vet ON public.vet_manual_patients IS
  'Manuel hasta: RLS ile yalnız vet kullanıcısı (§6.6).';

-- -----------------------------------------------------------------------------
-- pet_vaccination_records — XOR hedefe göre
-- -----------------------------------------------------------------------------
CREATE POLICY pvr_select_shared ON public.pet_vaccination_records FOR SELECT TO authenticated
  USING (
    (
      pet_id IS NOT NULL
      AND EXISTS (
        SELECT
          1
        FROM
          public.pets p
        WHERE
          p.id = pet_vaccination_records.pet_id
          AND (
            p.owner_user_id = auth.uid ()
            OR (
              public.is_approved_veterinarian (auth.uid ())
              AND public.has_active_vet_owner_link (auth.uid (), p.owner_user_id))
            OR (
              public.has_active_care_on_pet (auth.uid (), p.id)
              AND public.has_active_caregiver_owner_link (auth.uid (), p.owner_user_id)))))
    OR (
      vet_manual_patient_id IS NOT NULL
      AND EXISTS (
        SELECT
          1
        FROM
          public.vet_manual_patients m
        WHERE
          m.id = pet_vaccination_records.vet_manual_patient_id
          AND m.vet_user_id = auth.uid ())));

COMMENT ON POLICY pvr_select_shared ON public.pet_vaccination_records IS
  'Ortak aşı kartı: sahip + aktif vet + aktif bakım bakıcısı (pet kayıtları); manuel hasta yalnız vet.';

CREATE POLICY pvr_insert_update_owner_or_vet ON public.pet_vaccination_records FOR INSERT TO authenticated
  WITH CHECK (
    (
      pet_id IS NOT NULL
      AND EXISTS (
        SELECT
          1
        FROM
          public.pets p
        WHERE
          p.id = pet_id
          AND (
            p.owner_user_id = auth.uid ()
            OR (
              public.is_approved_veterinarian (auth.uid ())
              AND public.has_active_vet_owner_link (auth.uid (), p.owner_user_id)))))
    OR (
      vet_manual_patient_id IS NOT NULL
      AND EXISTS (
        SELECT
          1
        FROM
          public.vet_manual_patients m
        WHERE
          m.id = vet_manual_patient_id
          AND m.vet_user_id = auth.uid ())));

CREATE POLICY pvr_update_owner_or_vet ON public.pet_vaccination_records FOR UPDATE TO authenticated
  USING (
    (
      pet_id IS NOT NULL
      AND EXISTS (
        SELECT
          1
        FROM
          public.pets p
        WHERE
          p.id = pet_vaccination_records.pet_id
          AND (
            p.owner_user_id = auth.uid ()
            OR (
              public.is_approved_veterinarian (auth.uid ())
              AND public.has_active_vet_owner_link (auth.uid (), p.owner_user_id)))))
    OR (
      vet_manual_patient_id IS NOT NULL
      AND EXISTS (
        SELECT
          1
        FROM
          public.vet_manual_patients m
        WHERE
          m.id = pet_vaccination_records.vet_manual_patient_id
          AND m.vet_user_id = auth.uid ())))
  WITH CHECK (
    (
      pet_id IS NOT NULL
      AND vet_manual_patient_id IS NULL)
    OR (
      pet_id IS NULL
      AND vet_manual_patient_id IS NOT NULL));

CREATE POLICY pvr_delete_owner_or_vet_manual ON public.pet_vaccination_records FOR DELETE TO authenticated
  USING (
    (
      pet_id IS NOT NULL
      AND EXISTS (
        SELECT
          1
        FROM
          public.pets p
        WHERE
          p.id = pet_vaccination_records.pet_id
          AND p.owner_user_id = auth.uid ()))
    OR (
      vet_manual_patient_id IS NOT NULL
      AND EXISTS (
        SELECT
          1
        FROM
          public.vet_manual_patients m
        WHERE
          m.id = pet_vaccination_records.vet_manual_patient_id
          AND m.vet_user_id = auth.uid ())));

-- -----------------------------------------------------------------------------
-- vet_visit_reports
-- -----------------------------------------------------------------------------
CREATE POLICY vvr_all_vet_xor ON public.vet_visit_reports FOR ALL TO authenticated
  USING (vet_user_id = auth.uid ())
  WITH CHECK (vet_user_id = auth.uid ());

COMMENT ON POLICY vvr_all_vet_xor ON public.vet_visit_reports IS
  'Raporları yalnız yazan vet yönetir; hedef XOR şema CHECK ile.';

-- -----------------------------------------------------------------------------
-- vet_owner_links, connection_requests, vet_owner_invites
-- -----------------------------------------------------------------------------
CREATE POLICY vol_select_participants ON public.vet_owner_links FOR SELECT TO authenticated
  USING (vet_user_id = auth.uid () OR owner_user_id = auth.uid () OR public.is_platform_admin (auth.uid ()));

CREATE POLICY vol_insert_vet_only ON public.vet_owner_links FOR INSERT TO authenticated
  WITH CHECK (vet_user_id = auth.uid ());

CREATE POLICY vol_update_participants ON public.vet_owner_links FOR UPDATE TO authenticated
  USING (vet_user_id = auth.uid () OR owner_user_id = auth.uid ())
  WITH CHECK (vet_user_id = auth.uid () OR owner_user_id = auth.uid ());

COMMENT ON POLICY vol_update_participants ON public.vet_owner_links IS
  'Kopuş: ended_at / status güncellemesi taraflardan biri (§8 Q1); RPC tercih edilebilir.';

CREATE POLICY crq_select_parties ON public.connection_requests FOR SELECT TO authenticated
  USING (owner_user_id = auth.uid () OR vet_user_id = auth.uid ());

CREATE POLICY crq_insert_owner ON public.connection_requests FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = auth.uid ());

CREATE POLICY crq_update_parties ON public.connection_requests FOR UPDATE TO authenticated
  USING (owner_user_id = auth.uid () OR vet_user_id = auth.uid ());

CREATE POLICY voi_select_parties ON public.vet_owner_invites FOR SELECT TO authenticated
  USING (vet_user_id = auth.uid () OR resolved_owner_user_id = auth.uid ());

CREATE POLICY voi_insert_vet ON public.vet_owner_invites FOR INSERT TO authenticated
  WITH CHECK (vet_user_id = auth.uid ());

CREATE POLICY voi_update_parties ON public.vet_owner_invites FOR UPDATE TO authenticated
  USING (vet_user_id = auth.uid () OR resolved_owner_user_id = auth.uid ());

-- -----------------------------------------------------------------------------
-- caregiver_owner_links, care_requests
-- -----------------------------------------------------------------------------
CREATE POLICY col_select_participants ON public.caregiver_owner_links FOR SELECT TO authenticated
  USING (caregiver_user_id = auth.uid () OR owner_user_id = auth.uid ());

CREATE POLICY col_insert_participants ON public.caregiver_owner_links FOR INSERT TO authenticated
  WITH CHECK (caregiver_user_id = auth.uid () OR owner_user_id = auth.uid ());

CREATE POLICY col_update_participants ON public.caregiver_owner_links FOR UPDATE TO authenticated
  USING (caregiver_user_id = auth.uid () OR owner_user_id = auth.uid ());

CREATE POLICY careq_select_parties ON public.care_requests FOR SELECT TO authenticated
  USING (owner_user_id = auth.uid () OR caregiver_user_id = auth.uid ());

CREATE POLICY careq_insert_owner ON public.care_requests FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = auth.uid ());

CREATE POLICY careq_update_parties ON public.care_requests FOR UPDATE TO authenticated
  USING (owner_user_id = auth.uid () OR caregiver_user_id = auth.uid ());

-- -----------------------------------------------------------------------------
-- favorites
-- -----------------------------------------------------------------------------
CREATE POLICY ofc_all_owner ON public.owner_favorite_caregivers FOR ALL TO authenticated
  USING (owner_user_id = auth.uid ())
  WITH CHECK (owner_user_id = auth.uid ());

CREATE POLICY ofv_all_owner ON public.owner_favorite_veterinarians FOR ALL TO authenticated
  USING (owner_user_id = auth.uid ())
  WITH CHECK (owner_user_id = auth.uid ());

-- -----------------------------------------------------------------------------
-- vet_time_slots, appointments
-- -----------------------------------------------------------------------------
CREATE POLICY vts_vet_all ON public.vet_time_slots FOR ALL TO authenticated
  USING (vet_user_id = auth.uid ())
  WITH CHECK (vet_user_id = auth.uid ());

CREATE POLICY appt_select_parties ON public.appointments FOR SELECT TO authenticated
  USING (owner_user_id = auth.uid () OR vet_user_id = auth.uid ());

CREATE POLICY appt_insert_owner ON public.appointments FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = auth.uid ());

CREATE POLICY appt_update_parties ON public.appointments FOR UPDATE TO authenticated
  USING (owner_user_id = auth.uid () OR vet_user_id = auth.uid ());

-- -----------------------------------------------------------------------------
-- messaging — arşiv: INSERT yalnız archived_at IS NULL (uygulama + isteğe tetik)
-- -----------------------------------------------------------------------------
CREATE POLICY mt_select_participant ON public.message_threads FOR SELECT TO authenticated
  USING (user_low = auth.uid () OR user_high = auth.uid ());

COMMENT ON POLICY mt_select_participant ON public.message_threads IS
  'Katılımcılar thread’i görür (arşiv dahil read-only §8 Q1).';

CREATE POLICY mt_insert_participant ON public.message_threads FOR INSERT TO authenticated
  WITH CHECK (user_low = auth.uid () OR user_high = auth.uid ());

CREATE POLICY mt_update_participant ON public.message_threads FOR UPDATE TO authenticated
  USING (user_low = auth.uid () OR user_high = auth.uid ())
  WITH CHECK (user_low = auth.uid () OR user_high = auth.uid ());

CREATE POLICY msg_select_thread_member ON public.messages FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT
      1
    FROM
      public.message_threads t
    WHERE
      t.id = messages.thread_id
      AND (t.user_low = auth.uid () OR t.user_high = auth.uid ())));

CREATE POLICY msg_insert_thread_member_not_archived ON public.messages FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT
      1
    FROM
      public.message_threads t
    WHERE
      t.id = thread_id
      AND (t.user_low = auth.uid () OR t.user_high = auth.uid ())
      AND t.archived_at IS NULL)
      AND sender_user_id = auth.uid ());

COMMENT ON POLICY msg_insert_thread_member_not_archived ON public.messages IS
  'Bağlantı kopunca archived_at set; yeni mesaj INSERT engeli (§8 Q1).';

CREATE POLICY trp_rw_self ON public.thread_read_positions FOR ALL TO authenticated
  USING (user_id = auth.uid ())
  WITH CHECK (user_id = auth.uid ());

-- -----------------------------------------------------------------------------
-- notifications
-- -----------------------------------------------------------------------------
CREATE POLICY npref_rw_self ON public.notification_prefs FOR ALL TO authenticated
  USING (user_id = auth.uid ())
  WITH CHECK (user_id = auth.uid ());

CREATE POLICY notif_select_own ON public.notifications FOR SELECT TO authenticated
  USING (user_id = auth.uid ());

CREATE POLICY notif_update_own_read ON public.notifications FOR UPDATE TO authenticated
  USING (user_id = auth.uid ())
  WITH CHECK (user_id = auth.uid ());

-- INSERT notifications: yalnız service_role (politika yok)

-- -----------------------------------------------------------------------------
-- reviews pipeline
-- -----------------------------------------------------------------------------
CREATE POLICY sre_select_reviewer_or_target ON public.service_review_eligibility FOR SELECT TO authenticated
  USING (reviewer_user_id = auth.uid () OR target_user_id = auth.uid () OR public.is_platform_admin (auth.uid ()));

CREATE POLICY rev_select_visible ON public.reviews FOR SELECT TO authenticated
  USING (
    reviewer_user_id = auth.uid ()
    OR target_user_id = auth.uid ()
    OR moderation_status = 'published'
    OR public.is_platform_admin (auth.uid ()));

CREATE POLICY rev_insert_reviewer ON public.reviews FOR INSERT TO authenticated
  WITH CHECK (reviewer_user_id = auth.uid ());

CREATE POLICY rr_select_on_review ON public.review_replies FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT
      1
    FROM
      public.reviews r
    WHERE
      r.id = review_replies.review_id
      AND (
        r.reviewer_user_id = auth.uid ()
        OR r.target_user_id = auth.uid ()
        OR r.moderation_status = 'published')));

CREATE POLICY rr_insert_target_only ON public.review_replies FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT
      1
    FROM
      public.reviews r
    WHERE
      r.id = review_id
      AND r.target_user_id = auth.uid ())
      AND author_user_id = auth.uid ());

COMMENT ON POLICY rr_insert_target_only ON public.review_replies IS
  'Yanıtı yorumlanan profesyonel (target) yazar.';

-- -----------------------------------------------------------------------------
-- admin
-- -----------------------------------------------------------------------------
CREATE POLICY par_select_admin_or_self ON public.platform_admin_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid () OR public.is_platform_admin (auth.uid ()));

COMMENT ON POLICY par_select_admin_or_self ON public.platform_admin_roles IS
  'Admin rolleri: kendi satırı veya admin tam liste; yazma yalnız service_role.';

CREATE POLICY aal_select_admin ON public.admin_audit_logs FOR SELECT TO authenticated
  USING (public.is_platform_admin (auth.uid ()));

-- -----------------------------------------------------------------------------
-- §1.10
-- -----------------------------------------------------------------------------
CREATE POLICY st_select_requester_or_admin ON public.support_tickets FOR SELECT TO authenticated
  USING (requester_user_id = auth.uid () OR public.is_platform_admin (auth.uid ()));

CREATE POLICY st_insert_requester ON public.support_tickets FOR INSERT TO authenticated
  WITH CHECK (requester_user_id = auth.uid ());

CREATE POLICY uc_select_involved_or_admin ON public.user_complaints FOR SELECT TO authenticated
  USING (
    complainant_user_id = auth.uid ()
    OR accused_user_id = auth.uid ()
    OR public.is_platform_admin (auth.uid ()));

CREATE POLICY uc_insert_complainant ON public.user_complaints FOR INSERT TO authenticated
  WITH CHECK (complainant_user_id = auth.uid ());

CREATE POLICY ub_select_badges_directory ON public.user_badges FOR SELECT TO authenticated
  USING (
    user_id = auth.uid ()
    OR public.is_platform_admin (auth.uid ())
    OR EXISTS (
      SELECT
        1
      FROM
        public.role_profiles_veterinarian v
      WHERE
        v.user_id = user_badges.user_id
        AND v.access_status = 'approved')
    OR EXISTS (
      SELECT
        1
      FROM
        public.role_profiles_caregiver c
      WHERE
        c.user_id = user_badges.user_id
        AND c.verification_admin_status = 'approved'));

COMMENT ON POLICY ub_select_badges_directory ON public.user_badges IS
  'Onaylı vet/bakıcı rozetleri rehber için; anon için ayrı politika eklenebilir.';

CREATE POLICY faq_select_published ON public.faq_entries FOR SELECT TO anon, authenticated
  USING (published = true);

CREATE POLICY faq_write_admin ON public.faq_entries FOR ALL TO authenticated
  USING (public.is_platform_admin (auth.uid ()))
  WITH CHECK (public.is_platform_admin (auth.uid ()));

CREATE POLICY der_select_own ON public.data_export_requests FOR SELECT TO authenticated
  USING (user_id = auth.uid ());

CREATE POLICY der_insert_own ON public.data_export_requests FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid ());

-- -----------------------------------------------------------------------------
-- view (RLS altındaki tablolar üzerinden)
-- -----------------------------------------------------------------------------
-- -----------------------------------------------------------------------------
-- Grants (Supabase rolleri)
-- -----------------------------------------------------------------------------
-- anon: şema USAGE kalır; tablo SELECT yalnız gerçekten herkese açık tablolar.
--       RLS olmadan bile "SELECT *" denemesi privilege hatası verir (defense in depth).
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT SELECT ON public.faq_entries TO anon;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role, authenticated;
