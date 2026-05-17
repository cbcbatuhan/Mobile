# AnimaBuddy Mobil — Yeni Bilgisayarda Kurulum Rehberi

Bu rehber, projeyi başka bir bilgisayara taşıdıktan sonra **mobil uygulamayı (Expo)** çalıştırmanız içindir.

---

## 1. Ne kopyalanmalı?

Tercih edilen: **tüm depo klasörünü** kopyalayın:

```
AnimaBuddy-version1-backends/
├── Mobile/          ← mobil uygulama (bu rehber)
├── Web/             ← web paneli (Supabase .env örneği burada)
├── supabase/        ← migration ve şema
└── ...
```

Sadece `Mobile/` klasörünü kopyalarsanız uygulama çalışır; ancak web ile aynı backend’i kullanmak için `Web/.env.local` veya eski makinedeki `Mobile/.env` dosyasına ihtiyacınız olur.

### Kopyalamayın (yeniden oluşturulur)

| Klasör / dosya | Neden |
|----------------|--------|
| `Mobile/node_modules/` | `npm install` ile gelir |
| `Mobile/.expo/` | Expo önbelleği |
| `Web/node_modules/` | Web ayrı kurulacaksa |
| `Web/.next/` | Web build çıktısı |

### Mutlaka taşıyın veya yeniden oluşturun

| Dosya | Açıklama |
|-------|----------|
| `Mobile/.env` | Supabase bağlantı bilgileri (**gizli** — USB/şifreli kanalla aktarın) |
| `Mobile/` kaynak kodu | `app/`, `components/`, `lib/`, `package.json` vb. |

`.env` genelde Git’e eklenmez. Eski bilgisayardan **güvenli şekilde** kopyalayın veya aşağıdaki adımla yeniden yazın.

---

## 2. Yeni bilgisayarda gereksinimler

| Yazılım | Önerilen sürüm | Not |
|---------|----------------|-----|
| **Node.js** | 20 LTS veya 22 LTS | [nodejs.org](https://nodejs.org/) |
| **npm** | Node ile gelir | `npm -v` ile kontrol |
| **Git** | İsteğe bağlı | Projeyi repo’dan çekecekseniz |

Kontrol:

```bash
node -v
npm -v
```

### Telefonda test (en kolay yol)

- **Expo Go** uygulamasını yükleyin: [expo.dev/go](https://expo.dev/go)
- Bilgisayar ve telefon **aynı Wi‑Fi** ağında olmalı

### Emülatör (isteğe bağlı)

- **Android:** Android Studio + sanal cihaz
- **iOS:** yalnızca **macOS** + Xcode (Windows’ta iOS simülatörü yok)

---

## 3. Projeyi klasöre yerleştirin

Klasör yolunda **Türkçe karakter ve boşluk** sorun çıkarabilir. Mümkünse kısa ve sade bir yol kullanın:

```
✅ C:\Projects\AnimaBuddy-version1-backends\Mobile
⚠️ C:\Users\...\ab backend\...   (boşluklu yol bazen Metro/Expo’da sorun çıkarır)
```

---

## 4. Ortam dosyası (`.env`)

`Mobile` klasöründe `.env` dosyası olmalı.

### Seçenek A — Eski bilgisayardan kopyala

Eski makinedeki `Mobile/.env` dosyasını yeni makinede aynı konuma kopyalayın.

### Seçenek B — Şablondan oluştur

```bash
cd Mobile
copy .env.example .env
```

Windows PowerShell:

```powershell
cd Mobile
Copy-Item .env.example .env
```

macOS / Linux:

```bash
cd Mobile
cp .env.example .env
```

Ardından `.env` içini doldurun. Değerler **Web** projesindeki Supabase ayarlarıyla aynı olmalı:

| Web (`Web/.env.local`) | Mobil (`Mobile/.env`) |
|------------------------|------------------------|
| `NEXT_PUBLIC_SUPABASE_URL` | `EXPO_PUBLIC_SUPABASE_URL` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `EXPO_PUBLIC_SUPABASE_ANON_KEY` |

Örnek yapı (gerçek anahtarları Supabase Dashboard → **Project Settings → API** bölümünden alın):

```env
EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

> **Güvenlik:** `.env` dosyasını e‑posta, public repo veya ekran görüntüsüyle paylaşmayın.

---

## 5. Bağımlılıkları yükleme

Terminalde `Mobile` klasörüne gidin:

```bash
cd Mobile
npm install
```

İlk kurulum birkaç dakika sürebilir.

---

## 6. Uygulamayı başlatma

```bash
npm start
```

Önbelleği temizleyerek başlatmak (taşıma sonrası önerilir):

```bash
npx expo start -c
```

Terminalde **QR kod** görünür.

### Telefonda açma

1. Expo Go’yu açın  
2. **Scan QR code** ile terminaldeki kodu tarayın  
3. Uygulama yüklenene kadar bekleyin  

### Android emülatör

Terminalde `a` tuşuna basın veya:

```bash
npm run android
```

### iOS simülatör (yalnızca Mac)

```bash
npm run ios
```

### Tarayıcıda (hızlı önizleme)

```bash
npm run web
```

---

## 7. Cursor / VS Code ile açma

1. **File → Open Folder**
2. Şunlardan birini seçin:
   - Sadece mobil: `.../AnimaBuddy-version1-backends/Mobile`
   - Tüm monorepo: `.../AnimaBuddy-version1-backends`
3. Entegre terminalde `npm start` çalıştırın

---

## 8. İlk giriş kontrol listesi

Uygulama açıldıktan sonra:

- [ ] Giriş / kayıt ekranı geliyor mu?
- [ ] Supabase hatası yok mu? (`.env` eksikse “Eksik ortam” benzeri hata görürsünüz)
- [ ] Hayvan sahibi paneli ve **Keşfet** sekmesi yükleniyor mu?

Test hesabı yoksa web panelinden veya Supabase Auth üzerinden kayıt oluşturun.

---

## 9. Sık karşılaşılan sorunlar

### “Eksik ortam: EXPO_PUBLIC_SUPABASE_URL…”

- `Mobile/.env` dosyası yok veya değişken adları yanlış  
- `.env` değiştirdikten sonra Expo’yu **durdurup** `npx expo start -c` ile yeniden başlatın  

### QR kod taranıyor ama bağlanmıyor

- PC ve telefon aynı Wi‑Fi’de mi?  
- VPN / kurumsal ağ Expo’yu engelliyor olabilir — farklı ağ veya USB ile tunnel deneyin: `npx expo start --tunnel`  

### `npm install` hataları

```bash
# node_modules silip tekrar
rm -rf node_modules
npm install
```

Windows PowerShell:

```powershell
Remove-Item -Recurse -Force node_modules
npm install
```

### Metro / cache garip davranıyor

```bash
npx expo start -c
```

### Klasör yolunda boşluk

Projeyi `C:\Projects\AnimaBuddy` gibi boşluksuz bir yola taşıyın.

---

## 10. Faydalı komutlar özeti

| Komut | Açıklama |
|-------|----------|
| `npm install` | Bağımlılıkları kurar |
| `npm start` | Expo geliştirme sunucusu |
| `npx expo start -c` | Önbellek temiz + başlat |
| `npx expo start --tunnel` | Farklı ağlarda QR ile bağlantı |
| `npm run android` | Android emülatör |
| `npm run ios` | iOS simülatör (Mac) |
| `npx tsc --noEmit` | TypeScript kontrolü |

---

## 11. Web projesi ile ilişki

Mobil uygulama, web ile **aynı Supabase projesini** kullanır. Web’i de yeni makinede çalıştıracaksanız:

```bash
cd Web
# .env.local dosyasını eski makineden kopyalayın veya oluşturun
npm install
npm run dev
```

Backend migration’lar `supabase/` klasöründedir; yalnızca mobil geliştirme yapıyorsanız Supabase Cloud zaten ayarlıysa ek kurulum gerekmez.

---

## 12. Kısa kurulum (tek sayfa özet)

```bash
# 1) Projeyi kopyala (node_modules hariç)
# 2) Mobile/.env dosyasını oluştur / kopyala
cd Mobile
npm install
npx expo start -c
# 3) Expo Go ile QR tara
```

Sorun olursa bu dosyadaki **9. bölüm**e bakın veya ekip içi `.env` / Supabase erişim bilgilerini doğrulayın.
