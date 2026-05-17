# AnimaBuddy — Supabase Backend Yol Haritası

Bu doküman, mevcut frontend domain tipleri (`VaccinationCard`, `Pet`, `SharedOwnerAppointment`, `vet-connections`, `plan-gating`, çoklu rol oturumu, konsol RBAC) ile hizalı; **PostgreSQL + Supabase Auth + Realtime** üzerinden modüler bir backend planıdır.

---

## 1. Veritabanı tasarımı

**Genel ilke:** `auth.users.id` platform kullanıcı kimliği. İş verisi `profiles` ve ilişkili tablolarda; `anima_buddy_id` (frontend `animaBuddyId`) benzersiz ve değişmez public kimlik.

### 1.1 Kimlik ve roller

| Tablo | Amaç | Önemli alanlar |
|--------|------|----------------|
| `profiles` | Her kullanıcı tek satır | `id` → `auth.users.id`, `anima_buddy_id` (unique), `display_name`, `email` (sync), `phone`, `city`, `district`, `avatar_url`, `created_at` |
| `user_roles` | Çoklu rol (`enrolledRoles`) | `user_id`, `role` enum: `hayvan_sahibi` \| `veteriner` \| `bakici`, `setup_complete_at`, `UNIQUE(user_id, role)` |
| `role_profiles_owner` | Sahip profili | `user_id` PK/FK, `first_name`, `last_name`, `about`, … |
| `role_profiles_veterinarian` | Klinik profili | `user_id`, çalışma saatleri (JSONB veya `vet_working_hours`), `service_offer` (JSONB), `access_status` enum: `pending` \| `approved` \| `rejected` |
| `role_profiles_caregiver` | Bakıcı profili | `user_id`, `verification_admin_status`, premium metin alanları (JSONB veya kolonlar) |

**Veteriner belge hattı** (`adminDocumentStatus`): `vet_verification_documents` (`user_id`, `doc_type`, `storage_path`, `status`, `reviewed_by`, `reviewed_at`).

**Bakıcı belge hattı (§9 S7):** `caregiver_verification_documents` — **vet kuyruğundan ayrı** tablo ve konsol modülü; aynı inceleme *mantığı* paylaşılabilir, veri ve RBAC ayrı.

### 1.2 Abonelik

| Tablo | Amaç |
|--------|------|
| `subscriptions` | `user_id`, `plan_type` enum `free` \| `premium`, `source` (`stripe` / `manual` / `trial`), `current_period_end`, `updated_at` |

**§9 S2:** `subscriptions` **yalnızca hayvan sahibi** Free/Premium içindir. Aynı `user_id` hem sahip hem vet ise: `plan-gating` ve RPC’lerde **sahip paneli** bu satırı kullanır; vet/bakıcı tarafı **bu tabloya güvenmez** (profesyonel ücret MVP dışı — §9 S2).

Konsoldan paket atama: üretimde `subscriptions` tek kaynak; isteğe bağlı `subscription_events` audit.

### 1.3 Hayvan ve aşı (completed vs scheduled)

**Tek tablo:** `pet_vaccination_records`

| Alan | Not |
|------|-----|
| `id` | uuid |
| `pet_id` | → `pets` — **§9 S6:** `vet_manual_patient_id` ile **XOR** (`CHECK`: tam biri dolu); manuel hasta aşıları aynı tabloda |
| `vet_manual_patient_id` | → `vet_manual_patients` — platform `pets` dışı hasta; `pet_id` ile aynı anda dolu olamaz |
| `record_kind` | enum: `completed` \| `scheduled` — frontend `VaccinationRecordKind` |
| `series_id` | uuid nullable — aynı seri / form çifti (`seriesId`) |
| `vaccine_name`, `vaccine_type` | |
| `application_date` | date — completed: uygulama; scheduled: planlanan gün |
| `application_completed_by_user`, `application_completed_at` | scheduled’da null |
| `interval_months`, `dose_info`, `next_due_manual` | |
| `next_due_date` | nullable; migrasyon / deprecated |
| `vet_note`, `health_observations`, `reactions_and_warnings` | veya JSONB `clinical_notes` |
| Veteriner bilgisi | `linked_vet_user_id` nullable veya snapshot JSONB (`VaccinationVeterinarianInfo`) |
| `reminder` | JSONB (`VaccinationReminderPrefs`) |
| `last_updated_by_role` | enum `owner` \| `veterinarian` |
| `created_at`, `updated_at` | |

**İş kuralı:** Scheduled “yapıldı” onayında (A) satırı güncellemek veya (B) yeni `completed` satırı + `series_id` ile bağlamak ve scheduled’ı `superseded`/`cancelled` işaretlemek. Audit için **B** genelde daha net.

**Hayvan:** `pets` — `id`, `owner_user_id`, `name`, `species`, `breed`, `photo_url`, `birth_date`, `weight_kg`, `gender`, `health_notes`, `allergies`, `medications`, `vaccination_reminders_enabled`, `sort_order` (Free tek hayvan), `created_at`, `updated_at`.

`next_vaccine_date` / `next_vaccine_label` uygulama veya DB view ile türetilir.

**Manuel hasta kartı (§8 Q3):** `vet_manual_patients` — `vet_user_id`, sahip iletişim / sağlık snapshot; `linked_owner_user_id` / `linked_pet_id` opsiyonel.

**Klinik rapor (§8 Q2 + §9 S1):** `vet_visit_reports` — `vet_user_id`, metin alanları, `pdf_storage_path`, opsiyonel `appointment_id`; **hedef hayvan XOR:** `pet_id` **veya** `vet_manual_patient_id` (`CHECK` ile tam biri).

### 1.4 Bağlantılar (veteriner ↔ hayvan sahibi)

| Tablo | Amaç |
|--------|------|
| `connection_requests` | Sahip → vet (`OwnerToVetConnectionRequest`) |
| `vet_owner_invites` | Vet → sahip davet (`VetToOwnerConnectionInvite` / `OutgoingVetProposedLink`) |
| `vet_owner_links` | Onaylanmış bağlantı — RLS köprüsü; **§8 Q1:** `ended_at` / `status` ile kopuş (yeni mesaj kapalı) |

Bakıcı için: `caregiver_owner_links`, `care_requests` (frontend `CareRequest`, `CaregiverCareRequestItem`).

**Yer imleri (§8 Q4 + §9 S5):** `owner_favorite_caregivers`, `owner_favorite_veterinarians` — bağlantı / talep tablolarından **ayrı**; sadece liste.

### 1.5 Randevular

`appointments` — `vet_user_id`, `owner_user_id`, `pet_id`, `reason`, `description`/`notes`, `status` (`pending` \| `confirmed` \| `rejected` \| `cancelled`), `is_emergency`, `created_at`; **§8 Q13:** tercihen `vet_time_slot_id` FK (veya eşdeğeri) ile gerçek slota bağlanır — `date`/`start_time`/`end_time` slot’tan türetilebilir veya denormalize kalır. `slot_load` ihtiyaç halinde view.

Free limit: `FREE_OWNER_ACTIVE_APPOINTMENT_MAX = 1` — RPC veya transaction içi sayım (RLS tek başına yetmez).

### 1.6 Mesajlaşma

| Tablo | Amaç |
|--------|------|
| `message_threads` | `kind` (`vet_owner` \| `caregiver_owner`), katılımcılar (`user_low` / `user_high` — §8 Q12), `pet_id` nullable, `last_message_at`, `metadata` JSONB (tags), `archived_at` (§8 Q1) |
| `messages` | `thread_id`, `sender_user_id`, `body`, `attachment_storage_path`, `sent_at` |
| `thread_read_positions` | **§9 S4:** `user_id`, `thread_id`, `last_read_at` veya `last_read_message_id` — okunmamış sayacı (watermark); `messages` üzerinde tek `read_at` 1:1 için yetersiz, kullanılmaz veya isteğe bağlı |

### 1.7 Bildirimler

| Tablo | Amaç |
|--------|------|
| `notification_prefs` | `email`, `in_app`, `marketing` |
| `notifications` | `user_id`, `kind`, `title`, `body`, `read_at`, `payload` JSONB, `created_at` |

İleride: `device_tokens` + Edge Function (push).

### 1.8 Yorum / puan

| Tablo | Amaç |
|--------|------|
| `service_review_eligibility` | Hizmet sonrası tek kullanımlık satır (`ServiceToReview`) |
| `reviews` | Gönderilmiş değerlendirme (`SubmittedServiceReview`), `moderation_status` |
| `review_replies` | Vet / bakıcı yanıtı |

### 1.9 Admin

| Tablo | Amaç |
|--------|------|
| `platform_admin_roles` | **§9 S3 — kaynak doğruluk:** `user_id` → `profiles`, `role` enum (`super_admin` \| `moderator` \| `support` \| `readonly` — `ConsoleAdminRole` ile aynı küme), `UNIQUE(user_id, role)`; birden fazla rol mümkün. |
| `admin_audit_logs` | Konsol aksiyonları (`ConsoleAuditEntry`) |

Konsol bugün ayrı JWT ile çalışıyor (**geçiş:** §8 Q7 — hedef Supabase Auth + konsol oturumu); hassas işlemler yine sunucu + `service_role` veya kısıtlı RPC.

### 1.10 Destek, şikayet, rozet, içerik, KVKK dışa aktarma ve vet özeti (MVP — hepsi tanımlı)

Bu blok **§9.1’deki eski “açık iş” listesinin** yerine geçer; migration’da aşağıdaki tablolar veya view oluşturulur.

#### `support_tickets` (panel `destek` + konsol `support_tickets`)

| Alan | Tip / not |
|------|------------|
| `id` | uuid PK |
| `requester_user_id` | → `profiles` (giriş yapmış kullanıcı) |
| `subject`, `body` | Metin |
| `status` | `open` \| `in_progress` \| `resolved` \| `closed` |
| `priority` | opsiyonel smallint veya enum `low` \| `normal` \| `high` |
| `assigned_admin_id` | nullable → admin `user_id` |
| `created_at`, `updated_at` | |

#### `user_complaints` (panel `sikayet` + konsol `complaints`)

| Alan | Tip / not |
|------|------------|
| `id` | uuid PK |
| `complainant_user_id` | → `profiles` |
| `subject`, `body` | |
| `accused_user_id` | nullable — şikayet edilen kullanıcı |
| `context` | enum: `user` \| `message` \| `caregiver` \| `veterinarian` \| `other` |
| `related_thread_id`, `related_message_id` | nullable FK’ler (mesaj şikayeti) |
| `status` | `pending` \| `reviewing` \| `resolved` \| `dismissed` |
| `resolution_note` | nullable; admin iç notu |
| `resolved_by_admin_id` | nullable |
| `created_at`, `updated_at` | |

#### `user_badges` (bakıcı / ileride vet rozetleri; `CaregiverBadgeId` ile uyumlu slug)

| Alan | Tip / not |
|------|------------|
| `user_id` | → `profiles` (rozet taşıyan profesyonel veya kullanıcı) |
| `badge_slug` | text — değer kümesi frontend `CaregiverBadgeId` ile aynı (`verified_profile`, `fast_response`, …) |
| `source` | enum: `rule_engine` \| `admin_granted` |
| `granted_at` | timestamptz |
| `granted_by_admin_id` | nullable; `source=admin_granted` iken dolu |

`UNIQUE(user_id, badge_slug)` — aynı rozet iki kez verilmez.

**Otomatik kurallar (MVP — `source=rule_engine`):** `pg_cron` veya uygulama job’u günlük çalışır: (1) `high_rating` — ilgili kullanıcı bakıcı/vet profilinde son 90 günde ortalama ≥ 4,7 ve ≥ 5 onaylı yorum; (2) `fast_response` — mesaj thread’lerinde medyan ilk yanıt ≤ 2 saat (son 30 gün, min N konuşma); (3) `experienced_caregiver` — `care_requests` `tamamlandi` sayısı ≥ 3. Kural ihlalinde aynı job satırı **silmez**; admin `admin_granted` rozetini elle kaldırır (ayrı `revoked_at` kolonu eklenebilir veya soft delete). *Eşikler ürünle birlikte ince ayarlanır; şema bu alanları destekler.*

#### `faq_entries` (konsol `content_faq`)

| Alan | Tip / not |
|------|------------|
| `id` | uuid PK |
| `slug` | unique text (URL anahtarı) |
| `title` | |
| `body_markdown` | |
| `locale` | varsayılan `tr` |
| `sort_order` | int |
| `published` | boolean |
| `updated_at` | |
| `updated_by_admin_id` | nullable |

#### `data_export_requests` (KVKK dışa aktarma; konsol `data_export` + kullanıcı talebi)

| Alan | Tip / not |
|------|------------|
| `id` | uuid PK |
| `user_id` | → dışa aktarılan hesap |
| `status` | `pending` \| `processing` \| `ready` \| `failed` \| `expired` |
| `storage_path` | nullable — export zip private bucket |
| `requested_at`, `completed_at`, `expires_at` | `ready` sonrası örn. 7 gün içinde indirme süresi |

Üretim: `service_role` veya Edge job; kullanıcıya yalnız imzalı URL.

#### `v_veterinarian_dashboard_metrics` (view — `vet` “analiz / raporlar” mock yerine)

Salt okunur **VIEW**; tablo değil. Örnek türetilmiş alanlar: `vet_user_id`, `today_patient_count` (bugünkü `appointments` sayımı), `week_vaccination_count` (bağlı owner pet’lerinde `pet_vaccination_records` `record_kind=completed` ve `application_date` son 7 gün), `top_conditions` için ayrı normalize tablo MVP’de **zorunlu değil** — ilk sürümde view’de sabit boş jsonb veya basit `text[]` bırakılabilir; hasta teşhis modülü gelince doldurulur.

---

## 2. Authentication ve authorization (Supabase Auth + RLS)

### 2.1 Auth

- Panel: Supabase Auth (e-posta/şifre veya magic link).
- **Çoklu rol:** asıl kaynak `user_roles`; JWT özet tutulabilir, değişimde refresh.
- Veteriner **onay:** `access_status != approved` iken kısıtlı policy veya sadece kendi profil okuması.

### 2.2 RLS özeti

| Bağlam | Okuma | Yazma |
|--------|--------|--------|
| Sahip | Kendi profil, pet, aşı, bağlantı, randevu, thread | Kendi kaynaklarında CRUD |
| Veteriner | `vet_owner_links` üzerinden bağlı owner’ın pet + aşıları; kendi randevuları; ilgili thread’ler | Bağlı pet üzerinde kurallı yazım |
| Bakıcı | Bağlı / aktif care kapsamı | Profil + care request kuralları |
| Admin | `service_role` veya `is_admin()` + SECURITY DEFINER RPC | Konsol işlemleri |

**Index (RLS performansı):** `vet_owner_links(vet_user_id, owner_user_id)`, `pets(owner_user_id)`, `pet_vaccination_records(pet_id)`, `pet_vaccination_records(vet_manual_patient_id)` (§9 S6), `vet_manual_patients(vet_user_id)`, `messages(thread_id, sent_at DESC)`, `thread_read_positions(user_id, thread_id)`, `notifications(user_id, read_at)`.

### 2.3 Edge case’ler

- Aynı kullanıcıda çoklu rol: policy’ler OR ile birleşir.
- Bağlantı kopunca mesaj geçmişi: **§8 Q1 — read-only arşiv**, yeni mesaj kapalı (`ended_at` / `archived_at`).
- `anima_buddy_id` ile davet: `profiles` üzerinden `user_id` çözümü; davet satırında snapshot + `resolved_owner_user_id`.

---

## 3. Modül detayları

### 3.1 Auth & user / role

- **Tablolar:** `profiles`, `user_roles`, `role_profiles_*`, `vet_verification_documents`, `caregiver_verification_documents` (§9 S7).
- **API:** PostgREST + `mark_role_setup_complete` gibi RPC’ler; belge yükleme Storage + satır insert.
- **Frontend:** `lib/supabase/client.ts`, `hooks/useSession.ts`, `useUserSessionStore` hydrate.

### 3.2 Pet ve aşı

- **Tablolar:** `pets`, `pet_vaccination_records`.
- **API:** CRUD; `complete_vaccination_record(...)` transaction RPC.
- **Frontend:** React Query + mevcut `VaccinationCard` mapper; `vaccination_secondary_pet` için RPC başında limit.

### 3.3 Bağlantı ve randevu

- **Tablolar:** `vet_owner_links`, `connection_requests`, `vet_owner_invites`, `appointments`, **`vet_time_slots`** (§8 Q13; çalışma saatlerinden üretim / blok kuralları ayrı), isteğe bağlı `vet_availability_blocks` (haftalık şablon).
- **API:** `create_connection_request`, `respond_connection`, `create_appointment_request` RPC.
- **Frontend:** `useAppointmentBridgeStore` → API; `SharedOwnerAppointment` = DTO.

### 3.4 Mesajlaşma ve Realtime

- **Tablolar:** `message_threads`, `messages`, `thread_read_positions` (§9 S4).
- **API:** `get_or_create_thread` RPC; Realtime publication.
- **Frontend:** `postgres_changes` subscribe; owner / vet / bakıcı mesaj sayfaları.

### 3.5 Bildirimler

- **Tablolar:** `notifications`, `notification_prefs`.
- **Üretim:** trigger / pg_cron / Edge Function.
- **Frontend:** liste + `read_at` güncelleme; Realtime opsiyonel.

### 3.6 Free–Premium gating

- **Kaynak:** `subscriptions.plan_type` (**§9 S2:** yalnızca hayvan sahibi ürünü; aynı kullanıcıda vet/bakıcı rolü bu satıra otomatik bağlanmamalı).
- **Özellikler:** `second_pet`, `messages`, `vet_connection`, `directory_detail`, `advanced_search`, `appointments_cap`, `vaccination_secondary_pet` (`plan-gating.ts` ile hizalı).
- **Uygulama:** `assert_premium(user_id, feature)` veya RPC içi kontrol; UI gate yanında **sunucu zorunlu**.

### 3.7 Yorum / puanlama

- **Tablolar:** `service_review_eligibility`, `reviews`, `review_replies`.
- **API:** `submit_review` — idempotent, duplicate engeli.
- **Frontend:** `submitServiceReview` → RPC.

### 3.8 Admin paneli

- **Tablolar:** `platform_admin_roles`, `admin_audit_logs`, `vet_verification_documents`, `caregiver_verification_documents`, `support_tickets`, `user_complaints`, `user_badges`, `faq_entries`, `data_export_requests`.
- **Uygulama:** §8 Q7 sonrası konsol **Supabase session**; toplu/duyarlı işlemler için sunucuda `service_role` veya admin RPC. Audit `admin_audit_logs`.
- **Frontend:** `useConsoleAuditStore` yerine sunucu yazımı + fetch.

---

## 4. Güvenlik, performans, tutarlılık, ölçek

- **RLS:** tüm kullanıcı tablolarında; admin ayrı kanal.
- **Tutarlılık:** randevu durumu, bağlantı onayı, tek seferlik review → transaction RPC.
- **Ölçek:** medya Storage’da; listelerde cursor pagination; ağır raporlar için ileride ayrı analytics.

---

## 5. Adım adım geliştirme sırası

### Sprint 0 (1–2 gün)

1. Supabase proje + env.
2. `profiles` + `auth.users` trigger; `anima_buddy_id` üretimi.
3. Next.js App Router Supabase client pattern.
4. `supabase/migrations` git takibi.

### Sprint 1 (2–3 gün)

1. `user_roles`, `role_profiles_owner`.
2. RLS: kendi profil/roller.
3. Giriş/kayıt Supabase; session hydrate.
4. Veteriner `access_status` + placeholder policy.

### Sprint 2 (3–4 gün)

1. `pets`, `pet_vaccination_records` (`record_kind`, `series_id`).
2. RLS: sahip tam; vet policy Sprint 3’e bağlanabilir.
3. Mock → DB migrasyon script (mevcut `vaccination-migration` mantığına uyum).
4. React Query: pets + records.

### Sprint 3 (2–3 gün)

1. `vet_owner_links`, `connection_requests`, `vet_owner_invites`.
2. RLS: vet bağlı owner pet + aşılar.
3. Kabul/red RPC.
4. Bağlantı UI API bağlantısı.

### Sprint 4 (2–3 gün)

1. `appointments` + Free limit RPC.
2. `useAppointmentBridgeStore` + vet listesi aynı kaynak.

### Sprint 5 (3–4 gün)

1. `message_threads`, `messages`, RLS, Realtime.
2. Mesaj sayfaları subscribe + send.

### Sprint 6 (2 gün)

1. `notifications`, `notification_prefs`; basit üretim pipeline.
2. Bildirim UI.

### Sprint 7 (2–3 gün)

1. `subscriptions`; konsol plan API (`commitPlanForUserEmail` yerine sunucu).
2. Kritik RPC’lere limit/premium kontrolleri.

### Sprint 8 (2 gün)

1. Review tabloları + moderasyon alanı.
2. Değerlendirme ekranları.

### Sprint 9 (2–4 gün)

1. `admin_audit_logs`, `platform_admin_roles`; doğrulama kuyrukları.
2. **§1.10:** `support_tickets`, `user_complaints`, `user_badges`, `faq_entries`, `data_export_requests`; `v_veterinarian_dashboard_metrics` view.
3. Konsol sayfalarını sırayla gerçek veriye bağlama.

---

## 6. Önerilen RLS policy’leri (projeye göre)

Aşağıdakiler **şablon**dır; migration’da tablo/kolon adlarına göre uyarlanmalıdır. Varsayılan: tüm kullanıcı tablolarında RLS **açık**, önce `DENY ALL`, sonra ihtiyaç kadar `SELECT`/`INSERT`/`UPDATE`/`DELETE` policy.

### 6.1 Yardımcı fonksiyonlar (STABLE, `SECURITY DEFINER` dikkatli)

Öneri: tekrarlayan alt sorguları tek yerde toplamak (performans + tutarlılık).

- `public.is_same_user(uid uuid) returns boolean` → `uid = auth.uid()` (çoğu policy’de doğrudan da yazılabilir).
- `public.is_approved_veterinarian(uid uuid) returns boolean` → `role_profiles_veterinarian` satırında `access_status = 'approved'`.
- `public.vet_linked_to_owner(vet_id uuid, owner_id uuid) returns boolean` → `vet_owner_links`’te aktif satır.
- `public.user_owns_pet(uid uuid, pet_id uuid) returns boolean` → `pets.owner_user_id = uid`.
- `public.thread_participant(thread_id uuid, uid uuid) returns boolean` → `message_threads` içinde `user_low` / `user_high` = `uid` (§8 Q12).

**Not:** `SECURITY DEFINER` fonksiyonlar `search_path` sabitlenmeli; aksi halde privilege escalation riski.

### 6.2 `profiles`

| İşlem | Policy özeti |
|--------|----------------|
| SELECT | `auth.uid() = id` **veya** (rehber / bağlantı akışı gerekiyorsa) sınırlı public alanlar için ayrı **view** (`profiles_public`) + RLS’siz değil, view üzerinde policy; doğrudan tüm `profiles` açılmamalı. |
| INSERT | Genelde sadece trigger (`auth.users` → `profiles`); istemciden insert kapalı veya `id = auth.uid()` tek satır. |
| UPDATE | `auth.uid() = id`; `anima_buddy_id` kolonu **WITH CHECK** ile değiştirilemez (DB trigger veya sabit default). |
| DELETE | Genelde yok (GDPR silme ayrı RPC + service role). |

### 6.3 `user_roles` ve `role_profiles_*`

| Tablo | SELECT | INSERT/UPDATE/DELETE |
|--------|--------|----------------------|
| `user_roles` | Kendi `user_id`; **admin hariç** başkasının rollerini okuma kapalı. | Sahip: sadece güvenli akış (ör. onboarding RPC ile rol ekleme); doğrudan istemciden “istediğim rolü yaz” **kapalı** önerilir → `enroll_role` RPC. |
| `role_profiles_owner` | `user_id = auth.uid()`. | Aynı. |
| `role_profiles_veterinarian` | `user_id = auth.uid()`; admin konsolu service role ile. | `access_status` sadece admin veya trigger; vet kendi profil alanlarını günceller, onay alanı **WITH CHECK false** veya ayrı kolon bazlı policy. |
| `role_profiles_caregiver` | `user_id = auth.uid()`. | Benzer; `verification_admin_status` sadece admin/service. |

### 6.4 `subscriptions`

- **SELECT:** `user_id = auth.uid()` (kullanıcı kendi paketini görür). Başkasının planını gösterme (rehberde “premium rozeti” gerekiyorsa yine `profiles_public` / materialized özette alan).
- **INSERT/UPDATE/DELETE:** İstemci kapalı; Stripe webhook veya konsol Route Handler `service_role`.

### 6.5 `pets`

- **Tüm işlemler:** `owner_user_id = auth.uid()` **VEYA** (`is_approved_veterinarian(auth.uid())` **VE** `vet_linked_to_owner(auth.uid(), pets.owner_user_id)`).
- **INSERT:** Ek olarak Free “ikinci hayvan” kontrolü RLS ile zor olabilir → **RPC** veya `CHECK` + trigger sayımı önerilir (bkz. §7).

### 6.6 `pet_vaccination_records`

- **USING:** (1) `pet_id` doluysa — ilgili `pets` satırına sahip veya **bağlı onaylı vet** erişimi varsa. (2) **`vet_manual_patient_id` doluysa** — `vet_manual_patients.vet_user_id = auth.uid()` (platform sahibi bu kaydı görmez; link sonrası ürün kararı).
- **INSERT/UPDATE:** Sahip: kendi `pet_id` kayıtlarında tam yetki. Vet: bağlı owner’ın `pet_id` kayıtlarında kurallı yazım **veya** kendi `vet_manual_patient_id` kayıtlarında tam yetki (§9 S6).
- **DELETE:** Sahip (kendi pet’i); vet için manuel hasta / bağlı pet ürün kararı (genelde soft delete veya sadece sahip).

### 6.7 `vet_owner_links`, `connection_requests`, `vet_owner_invites`

- **link:** iki taraf da satırı görebilir (`vet_user_id` veya `owner_user_id` = `auth.uid()`).
- **request / invite:** gönderen ve alıcı görünürlüğü; status güncellemesi sadece yetkili taraf (ör. kabul: sadece `owner_user_id` veya sadece `vet_user_id` policy ile ayrı). Çift taraflı geçişlerde **race** için RPC tercih.

### 6.8 `appointments`

- SELECT/UPDATE: `owner_user_id = auth.uid()` **veya** `vet_user_id = auth.uid()`.
- INSERT: genelde sahip tarafı; status alanını sahibin `pending` dışına çekmesi **iş kuralı** ile kısıtlanmalı (vet onayı RPC).

### 6.9 `message_threads`, `messages`, `thread_read_positions`

- Thread: `user_low = auth.uid() OR user_high = auth.uid()` (veya kullanılan isimlendirme).
- Messages: `exists (select 1 from message_threads t where t.id = messages.thread_id and …)` + `sender_user_id = auth.uid()` insert için.
- `thread_read_positions`: `user_id = auth.uid()` ile SELECT/INSERT/UPDATE (kendi watermark’ı).
- **Realtime:** RLS ile uyumlu olmalı; publication sadece bu tablolar; kanal adı tahmin edilebilir olsa bile **policy** veri sızdırmamalı.

### 6.10 `notifications`, `notification_prefs`

- `notifications.user_id = auth.uid()`.
- UPDATE `read_at`: sadece kendi satırları.
- **INSERT:** istemci kapalı; sunucu/trigger/Edge.

### 6.11 `reviews`, `service_review_eligibility`, `review_replies`

- Eligibility: `reviewer_user_id = auth.uid()` SELECT; insert sunucu (hizmet tamamlanınca).
- Reviews: okuma — hedef profil sahibi veya moderasyon queue (admin). Yazma: `submit_review` RPC.
- Replies: `review` hedef kullanıcısı = `auth.uid()` ile sınırlı INSERT.

### 6.12 Doğrulama belgeleri + Storage

- **Vet — `vet_verification_documents`:** bucket örn. `vet_docs/{user_id}/...` → `auth.uid() = folder`; okuma: yükleyen vet + admin `service_role`; **anon liste yok**.
- **Bakıcı — `caregiver_verification_documents` (§9 S7):** ayrı bucket örn. `caregiver_docs/{user_id}/...`; aynı RLS deseni; vet bucket’ı ile **karıştırılmaz**.
- Metadata tablolarında insert: ilgili kullanıcı; okuma: admin kuyruğu (`service_role` veya kısıtlı policy).

### 6.13 Admin / konsol

- Panel kullanıcı JWT’si ile **tüm kullanıcıların** verisine geniş RLS açmayın.
- **Kesin karar (§8 Q7 + §9 S3):** Adminler **Supabase Auth**’ta; rollerin kaynağı **DB** (`platform_admin_roles` — §1.9); JWT’de isteğe bağlı özet varsa **rol değişiminde token yenileme** kuralı yazılmalı. Hassas toplu işlemler yine **sunucu tarafında** `service_role` veya kısıtlı admin RPC ile yapılmalı; istemciye `service_role` **asla** verilmez. (Mevcut `Web/src/lib/console/jwt.ts` akışı geçiş sürecinde emekliye ayrılır.)

### 6.14 §1.10 tabloları — RLS özeti

| Tablo | Kullanıcı policy | Admin |
|--------|-------------------|--------|
| `platform_admin_roles` | Kullanıcı **kendi** satırlarını okuyabilir (isteğe bağlı); başkasının admin rolü **görünmez**. | `service_role` / `is_admin()` tam CRUD. |
| `support_tickets` | `requester_user_id = auth.uid()` SELECT/INSERT; UPDATE sınırlı veya yok (status admin). | Tam liste ve status atama. |
| `user_complaints` | `complainant_user_id = auth.uid()` INSERT/SELECT kendi kayıtları. | Tam okuma ve status güncelleme. |
| `user_badges` | Herkes **published profil** bağlamında `SELECT` (rehber rozetleri); kendi profilinde tüm rozetleri görür. INSERT/DELETE yalnız admin veya `service_role` job (`rule_engine`). | `admin_granted` yaz/sil. |
| `faq_entries` | `published=true` olanlar herkese `SELECT`. INSERT/UPDATE/DELETE yalnız admin. | — |
| `data_export_requests` | `user_id = auth.uid()` SELECT; INSERT (talep) kendi adına. | İsteğe bağlı operasyon görünümü `service_role`. |

`v_veterinarian_dashboard_metrics` view: altındaki tabloların RLS’i geçer; view tanımı yalnızca `auth.uid()` ile erişilebilen randevu/aşı verisine dayanmalı.

---

## 7. Riskli güvenlik noktaları (bu repo bağlamında)

| Risk | Açıklama | Azaltma |
|------|-----------|---------|
| **Yalnızca UI ile plan/limit** | `plan-gating.ts` ve `syncWithSubscriptionPlan` şu an istemci tarafında; kötü niyetli istemci Free ile Premium API’yi çağırabilir. | Kritik insert/update **RPC + subscriptions kontrolü**; mümkünse DB tarafında assert. |
| **Çift kimlik sistemi** | Geçiş öncesi: `/console` JWT ile Supabase Auth ayrı; admin işlemleri iki tarafta tutarsız kalabilir. | **§8 Q7:** Konsol Supabase Auth’a taşınacak; geçişte audit + tek admin API yüzeyi; kritik işlemler transaction. |
| **DEV_CONSOLE_JWT_FALLBACK** | `jwt.ts` — production’da secret zorunlu, geliştirmede zayıf fallback var; prod’a sızıntı riski. | Prod deploy kontrol listesi; secret rotation. |
| **`anima_buddy_id` enumeration** | Public ID ile davet/arama; brute force / kullanıcı keşfi. | Rate limit; davetlerde tek kullanımlık token; minimum profil sızıntısı. |
| **Realtime + RLS** | Yanlış publication veya geniş policy başka thread’lere subscription ile sızıntı yapabilir. | Tablo bazlı publication testi; integration test. |
| **PostgREST filtre injection alışkanlığı** | `.select()` ile ilişkili deep graph açılırsa yanlış policy ile fazla join verisi. | View’ler ve minimal select; policy’de `exists` ile sıkı bağ. |
| **Storage imzalı URL süresi** | Belge URL’leri cache’lenirse yetkisiz erişim. | Kısa TTL; private bucket; erişim log. |
| **Çoklu rol aynı hesapta** | Bir policy “vet” iken diğer “sahip” verisini yanlışlıkla açabilir. | Policy’leri rol bazlı değil **kaynak sahipliği** bazlı yaz (sahip = `owner_user_id`; vet = link üzerinden). |
| **Onaysız veteriner** | `access_status pending` iken directory’de listelenme veya mesaj. | RLS + public directory view’de sadece `approved` + `profiles_public` alanları. |
| **RPC `SECURITY DEFINER`** | Hatalı `search_path` veya parametre doğrulaması yoksa privilege escalation. | Sabit `search_path`; parametreleri `auth.uid()` ile çapraz doğrula. |

---

## 8. Ürün ve teknik kararlar (kesinleştirildi)

Aşağıdaki maddeler proje sahibi onayıyla **Q1–Q14** üzerinden tek tek netleştirilmiştir. Migration ve RLS tasarımı buna göre ilerlemelidir.

### 8.1 Ürün ve veri modeli — karar özeti

- [x] **Mesaj (bağlantı kopunca):** Read-only arşiv; yeni mesaj kapalı (`ended_at` / `archived_at`, RLS buna göre).
- [x] **Vet raporu (`VetReport`):** Ayrı tablo `vet_visit_reports` (+ opsiyonel `appointment_id`, `pdf_storage_path`).
- [x] **Manuel hasta:** Ayrı `vet_manual_patients` (veya eşdeğer ad); MVP’de platform `pets` üzerinde `owner_user_id = null` yok.
- [x] **Favori vs hizmet (bakıcı + vet):** Ayrı — `owner_favorite_caregivers` / `owner_favorite_veterinarians` (§9 S5) vs `care_requests` / `caregiver_owner_links` / `vet_owner_links`.
- [x] **Değerlendirme hakkı (`service_review_eligibility`):** (1) Randevu `confirmed` ve **C2:** mümkünse slot **bitiş saati** geçmiş; `end_time` yoksa makul fallback (ör. aynı gün sonu veya `date < bugün`). (2) Bakım talebi `tamamlandi`. Sunucu RPC/trigger, duplicate engelli.
- [x] **Yorum moderasyonu:** **Hibrit (C)** — çoğu yorum doğrudan `published`; düşük puan ve/veya şüpheli içerik `pending_review`. Eşikler (ör. ★≤2, kelime listesi) sprintte parametreleştirilir; şema `moderation_status` + isteğe bağlı `pending_reason` önerilir.

### 8.2 Auth ve konsol — karar özeti

- [x] **Konsol kimliği:** Adminler **Supabase Auth**’ta; konsol oturumu Supabase (mevcut ayrı konsol JWT kodu emekliye ayrılır / kısa geçiş sonrası kaldırılır).
- [x] **E-posta:** Tek doğruluk **`auth.users.email`**; `profiles.email` **salt okunur trigger sync**; istemci bu kolonu güncelleyemez.

### 8.3 Teknik / operasyon — karar özeti

- [x] **Ödeme / Stripe:** MVP’de `subscriptions` **manuel + konsol**; Stripe **ayrı sprint**. State: `plan_type`, `source`, `cancelled_at` (trial/grace MVP’de isteğe bağlı minimal).
- [x] **GDPR / hesap kapatma:** Soft + anonimleştirme; **~30 gün** sonra kalıcı silme veya tam anonim job; fatura için zorunlu saklama ayrı politika metni.
- [x] **Zamanlanmış işler:** **`pg_cron`** (plan gereksinimleri karşılanmalı). Dış API (e-posta, push) gerekiyorsa cron’dan Edge/`http` çağrısı implementasyon notunda tanımlanır.

### 8.4 Şema detayları — karar özeti

- [x] **Mesaj thread:** İki katılımcı + **sıralı çift unique** (`user_low` / `user_high` veya eşdeğeri); grup sohbeti şimdilik yok.
- [x] **Slot / müsaitlik:** **Gerçek slot tablosu** (`vet_time_slots` vb.); çakışma DB kısıtları + randevu transaction ile yönetilir; `slot_load` gerekirse view/türetilmiş alan.
- [x] **Directory Free vs Premium:** **B seviyesi** — Free’de özet + şehir/ilçe + branş/headline + **yorum sayısı** (metin yok); Premium’da bio, tam yorum listesi, rozetler, çalışma saati detayı, acil bayrağı, sertifikalar; telefon/e-posta bağlantı veya policy sonrası.

### 8.5 Karar tablosu (Q1–Q14 — onaylı)

| ID | Karar | Onaylanan seçenek / içerik |
|----|--------|------------------------------|
| **Q1** | Bağlantı koptuğunda mesajlar | **A** — Geçmiş read-only; yeni mesaj yok; link/thread arşiv alanları. |
| **Q2** | Vet raporu depolama | **A** — `vet_visit_reports` ayrı tablo; `appointment_id` nullable; PDF path. |
| **Q3** | Manuel hasta | **A** — Ayrı tablo; platform `pets`’e null owner yok (MVP). |
| **Q4** | Favori vs hizmet bağlantısı | **A** — Ayrı tablolar. |
| **Q5** | Review eligibility tetikleri | **A + C2** — Randevu `confirmed` + slot bitişi (yoksa fallback); care `tamamlandi`; sunucu idempotent. |
| **Q6** | Yorum moderasyonu | **C** — Hibrit: varsayılan yayın + riskli içerik kuyruğu (eşik sprintte). |
| **Q7** | Konsol kimliği | **B** — Adminler Supabase Auth; konsol Supabase session. |
| **Q8** | `profiles.email` | **B** — `auth.users` kaynak; trigger sync; istemci yazamaz. |
| **Q9** | Stripe / abonelik | **A** — MVP manuel/konsol `subscriptions`; Stripe sonraki sprint. |
| **Q10** | GDPR / silme | **A** — Soft + ~30 gün sonra kalıcı/anonim; fatura retention ayrı. |
| **Q11** | Hatırlatma / cron | **B** — `pg_cron` (+ gerekirse dış API için çağrı). |
| **Q12** | Thread şeması | **A** — İki katılımcı + sıralı unique pair. |
| **Q13** | Slot modeli | **B** — Gerçek slot tablosu. |
| **Q14** | Directory görünürlük | **B** — Free’de özet + headline + review count; yorum metni Premium. |

### 8.6 Sonraki sprintte netleştirilecekler (karar değil, iş listesi)

- Q6: `pending_review` düşüren eşikler (minimum yıldız, kelime listesi, regex).
- Q5 C2: `appointments` şemasında `end_time` yoksa kullanılacak **tek** fallback kuralı (dokümante + test).
- Q7: Mevcut `Web/src/lib/console/jwt.ts` + cookie akışından Supabase session’a **geçiş adımları** (middleware, env, admin seed).
- Q11: Supabase projesinde `pg_cron` / uzantı kullanılabilirliği ve e-posta için tetik yolu.

---

## 9. Ek şema kararları (S1–S7)

**§1.10** ile destek, şikayet, rozet, FAQ, KVKK export ve vet dashboard view **tanımlandı**; ayrı “sonraki iş” listesi yoktur.

### 9.1 Şema ilişkileri — kesin cevaplar (S1–S7)

| ID | Soru | Karar |
|----|------|--------|
| **S1** | `vet_visit_reports` hedef hayvan | **XOR** — `pet_id` veya `vet_manual_patient_id`; `CHECK` ile tam biri. |
| **S2** | `subscriptions` kapsamı | **Yalnız hayvan sahibi** — `subscriptions` satırı sahip paketini taşır (§1.2). Vet/bakıcı **işletme ücreti** MVP kapsamı dışı; profesyonel özellikler `access_status` / doğrulama ile yönetilir. |
| **S3** | Konsol `ConsoleAdminRole` kaynağı | **C** — DB kaynak (örn. `platform_admin_roles`); JWT’de isteğe bağlı özet; drift için yenileme kuralı. |
| **S4** | Okundu / unread | **C** — `thread_read_positions` watermark; mesaj başına tek `read_at` 1:1 için yetmez. |
| **S5** | Vet favorileri | **A** — `owner_favorite_veterinarians` ayrı tablo (bakıcı favorileriyle aynı desen). |
| **S6** | Manuel hasta aşıları | **A** — `pet_vaccination_records` içinde `pet_id` **XOR** `vet_manual_patient_id`. |
| **S7** | Bakıcı vs vet doğrulama kuyruğu | **B** — Ayrı tablolar (`caregiver_verification_documents` vs `vet_verification_documents`) ve **ayrı konsol modülü**; RBAC ayrımı kolay. |

### 9.2 Mock paneller → Supabase tabloları (öncelik ve taşıma durumu)

Amaç: `Web/src/stores/useOwnerPanelStore.ts`, `useAppointmentBridgeStore`, `useVeterinarianPanelStore` ve `owner-panel-mock` / `veterinarian-panel-mock` içeriğini **roadmap §1** tablolarıyla bire bir hizalamak; önce **okuma (SELECT + RLS)**, sonra **yazma (INSERT/UPDATE + iş kuralları)**.

| Öncelik | Sahip paneli (UI / store alanı) | Şu anki mock / kalıcı istemci kaynağı | Hedef tablo(lar) | Not / durum |
|--------|----------------------------------|----------------------------------------|-------------------|--------------|
| **P0** | Hayvanlar, profil, aşı kartları | Supabase + store | `pets`, `role_profiles_owner`, `profiles`, `pet_vaccination_records` | Tamamlandı (mevcut kod). |
| **P0** | Abonelik Free/Premium | `subscriptions` + RPC | `subscriptions` | `set_own_subscription_plan` + hydrate (mevcut). |
| **P1** | Randevu talepleri (sahip liste + sekmeler) | `useAppointmentBridgeStore` (localStorage) | `appointments`, `vet_time_slots`, `pets`, `profiles` (vet adı) | **Okuma:** `get_owner_appointments_for_panel()` RPC + `Web/src/lib/supabase/owner-appointments.ts` (`fetchOwnerAppointmentsForPanel`). **Yazma:** henüz köprüde; sıradaki adım `appointments` INSERT + slot seçimi / çakışma (§8 Q13). |
| **P1** | Veteriner bağlantısı (sahip → vet isteği, bekleyen) | `pendingVetConnectionIds`, `sendVetConnectionRequestMock` | `connection_requests` | Store’daki string `vet-*` id’leri → gerçek `vet_user_id` (uuid) ile `profiles` eşlemesi gerekir; directory / arama sonucu uuid taşımalı. |
| **P1** | Vet → sahip davet kutusu | `vetToOwnerConnectionInvites` | `vet_owner_invites` | Davet çözümü `resolved_owner_user_id`; RLS mevcut. |
| **P1** | Onaylı bağlı veterinerler | `linkedVeterinarianIds` | `vet_owner_links` | `ended_at` / status ile kopuş (§8 Q1); mesaj thread arşivi ile uyum. |
| **P2** | Mesajlaşma (sahip thread listesi) | `MOCK_MESSAGES` + `messages` store (Premium senkronu) | `message_threads`, `messages`, `thread_read_positions` | `kind` = `vet_owner` \| `caregiver_owner`; unread §9 S4. Vet `profiles` okuması için sahip tarafında benzer **DEFINER liste RPC** veya public directory view. |
| **P2** | Bakım talepleri (sahip) | `MOCK_CARE_REQUESTS` | `care_requests` | `care_request_status` ↔ UI `beklemede` / `devam` / `tamamlandi` / `iptal` eşlemesi. |
| **P2** | Son veteriner ziyaretleri / özet | `MOCK_LAST_VISITS` | `vet_visit_reports`, isteğe bağlı `appointments` | Rapor XOR: `pet_id` veya `vet_manual_patient_id` (§1.3). |
| **P2** | Rehber favoriler | `favoriteCaregiverIds`, `favoriteVeterinarianIds` | `owner_favorite_caregivers`, `owner_favorite_veterinarians` | Bağlantı tablolarından ayrı (§8 Q4). |
| **P3** | Bildirim / gizlilik / güvenlik tercihleri | `MOCK_*_PREFS` | `notification_prefs`, ileride ayrı tablolar veya `profiles` JSONB | Şemada `notification_prefs` var; gizlilik/güvenlik MVP genişletmesi. |
| **P3** | Değerlendirme kuyruğu + gönderilen yorumlar | `servicesReadyToReview`, `submittedServiceReviews` | `service_review_eligibility`, `reviews`, `review_replies` | Eligibility kuralları §8 Q5. |
| **P3** | Hesap dondurma / e-posta / şifre (ayarlar) | Store mock aksiyonları | `profiles` / auth flow / ticket tabloları | Üretimde Auth + destek ticket; roadmap §1.10. |

**Veteriner paneli (mock dosya: `veterinarian-panel-mock.ts`)** — aynı şema üzerinden ikinci öncelik sırası:

| Öncelik | Alan | Hedef |
|--------|------|--------|
| P1 | Randevu kuyruğu / takvim | `appointments`, `vet_time_slots` |
| P1 | Bağlı sahip özetleri | `vet_owner_links` + `profiles` / `pets` (RLS köprüsü) |
| P2 | Mesaj thread’leri | `message_threads`, `messages` |
| P2 | Klinik raporlar | `vet_visit_reports` |
| P2 | Hasta listesi (platform pet) | `pets` (bağlı owner üzerinden) + `vet_manual_patients` |
| P3 | İstatistik / analiz kartları | `v_veterinarian_dashboard_metrics` (view, §1.10) |

**Teknik borç (taşıma sırasında çözülecek):** mock rehber `MOCK_VETERINARIANS` satır `id` değerleri uuid değil; DB ile köprülemeden önce directory API’sinin `profiles.id` / `anima_buddy_id` döndürmesi gerekir.

---

## İlgili frontend referansları

- `Web/src/types/vaccination.ts` — `VaccinationRecordKind`, `VaccinationCard`
- `Web/src/types/owner-panel.ts` — `Pet`, mesaj thread, bildirim tercihleri
- `Web/src/types/veterinarian-panel.ts` — hasta, randevu, mesaj, review
- `Web/src/types/appointment-bridge.ts` — `SharedOwnerAppointment`
- `Web/src/types/vet-connections.ts` — bağlantı ve davet tipleri
- `Web/src/types/plan.ts`, `Web/src/lib/plan-gating.ts` — Free/Premium
- `Web/src/types/owner-reviews-and-directory.ts` — review eligibility
- `Web/src/types/console.ts` — admin roller ve özellikler
- `Web/src/stores/useUserSessionStore.ts` — çoklu rol ve vet onay durumu
- `Web/src/lib/supabase/owner-appointments.ts` — sahip randevu listesi (§9.2 P1 okuma)

---

*Son güncelleme: §9.2 mock panel → tablo eşlemesi + sahip randevu okuma RPC (`get_owner_appointments_for_panel`); §1.10 MVP tabloları + §6.14 RLS; §9.1 S1–S7.*
