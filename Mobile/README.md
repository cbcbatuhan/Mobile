# AnimaBuddy Mobile

Expo (React Native) mobil uygulaması. **Hayvan sahibi**, **veteriner** ve **bakıcı** rollerinin tamamı için iskelet paneller içerir. Backend olarak `../supabase` ve web ile aynı Supabase projesi kullanılır.

## Kurulum

Yeni bilgisayara taşıma ve ayrıntılı adımlar için: **[MOBIL-KURULUM-REHBERI.md](./MOBIL-KURULUM-REHBERI.md)**

```bash
cd Mobile
cp .env.example .env   # Windows: copy .env.example .env
# .env içine Web/.env.local ile aynı Supabase URL ve anon key
npm install
npm start
```

Telefonda test: [Expo Go](https://expo.dev/go) ile QR kodu tarayın.

## Klasör yapısı

```
app/
  index.tsx              # Oturum yönlendirmesi
  (auth)/giris|kayit     # Giriş / kayıt
  onboarding/roller      # İlk rol kaydı (RPC)
  roller.tsx             # Çoklu rol seçimi
  panel/
    hayvan-sahibi/       # Sahip sekmeleri
    veteriner/           # Vet sekmeleri
    bakici/              # Bakıcı sekmeleri
lib/supabase/            # Supabase istemci + oturum
stores/                  # Zustand oturum store
types/                   # Paylaşılan tipler (web ile uyumlu)
```

## Sonraki adımlar

Web'deki `Web/src/lib/supabase/*.ts` dosyalarını `lib/supabase/` altına taşıyarak ekranları gerçek veriye bağlayın. Öncelik önerisi: hayvan sahibi → bakıcı → veteriner.
