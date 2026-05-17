# GitHub’a yükleme

Bu klasörde Git deposu hazırlandı. **İlk commit** oluşturuldu; `.env` ve `node_modules` yüklenmez.

## 1. GitHub’a giriş (bir kez)

Terminalde (PowerShell):

```powershell
gh auth login
```

- **GitHub.com** seçin  
- **HTTPS** önerilir  
- Tarayıcı ile giriş yapın veya token yapıştırın  

Kontrol:

```powershell
gh auth status
```

## 2. Yeni repo oluştur ve gönder

Proje kökünde:

```powershell
cd "c:\Users\korkuluk\Desktop\ab backend\AnimaBuddy-version1-backends"

gh repo create AnimaBuddy-version1-backends --private --source=. --remote=origin --push --description "AnimaBuddy Web + Mobile + Supabase"
```

- **Public** istiyorsanız `--private` yerine `--public` yazın.  
- Repo adı doluysa farklı isim verin: `AnimaBuddy-backends` vb.

## 3. Alternatif (GitHub web arayüzü)

1. [github.com/new](https://github.com/new) → boş repo oluşturun (README eklemeyin).  
2. Sonra:

```powershell
git remote add origin https://github.com/KULLANICI_ADINIZ/REPO_ADI.git
git branch -M main
git push -u origin main
```

## Yeni bilgisayarda klonlama

```powershell
git clone https://github.com/KULLANICI_ADINIZ/AnimaBuddy-version1-backends.git
cd AnimaBuddy-version1-backends
```

Ardından:

- `Mobile/.env` — [MOBIL-KURULUM-REHBERI.md](./Mobile/MOBIL-KURULUM-REHBERI.md)  
- `Web/.env.local` — Supabase URL ve anon key  

## Güvenlik notu

| Dosya | Git’e gider mi? |
|-------|------------------|
| `Mobile/.env` | Hayır |
| `Web/.env.local` | Hayır |
| `Mobile/.env.example` | Evet (şablon) |

Supabase anahtarlarını asla commit etmeyin.
