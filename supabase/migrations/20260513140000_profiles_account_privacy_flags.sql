-- Hesap düzeyi: dondurma, gizlilik bayrakları, silme talebi zamanı (klinik profilden ayrı).

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_frozen boolean NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS privacy_profile_visible_to_pros boolean NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS privacy_show_phone_to_favorites_only boolean NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS account_deletion_requested_at timestamptz;

COMMENT ON COLUMN public.profiles.account_frozen IS
  'Kullanıcı hesabını dondurduğunda true; uygulama politikasına göre panele erişim kısıtlanabilir.';

COMMENT ON COLUMN public.profiles.privacy_profile_visible_to_pros IS
  'Profil / iletişim öneri akışlarında profesyonellere görünürlük (hesap düzeyi).';

COMMENT ON COLUMN public.profiles.privacy_show_phone_to_favorites_only IS
  'Telefon numarasını yalnızca favorilere göster tercihi (hesap düzeyi).';

COMMENT ON COLUMN public.profiles.account_deletion_requested_at IS
  'Kullanıcı kalıcı silme talebini onayladığında doldurulur; tam silme işlemi yönetici / arka plan süreci ile tamamlanabilir.';
