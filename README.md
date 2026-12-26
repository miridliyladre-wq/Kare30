# Kare30 — 30 Saniyelik Sinematik Sosyal Medya Video Stüdyosu

Reels, TikTok ve YouTube Shorts için **en fazla 30 saniyelik**, yüksek gerçekçilikli, kısa video düzenleme stüdyosu. Web önizlemesi ve Android/iOS paket hazırlığı vardır.

## Temel Özellikler

- **Tek Ekran Stüdyo:** Kalıcı önizleme, 30 sn sahne şeridi ve telefonda **Klip ekle · Yazı ve ses · İndir** akışı.
- **Sinema görünümü:** 5 sinema renk profili (LUT), 35mm film greni, lens gölgesi, yumuşak/hızlı geçişler, kamera hareketleri ve kelime bazlı kinetik altyazılar.
- **Ücretsiz Gemini API Desteği:**
  - `gemini-helium`: Tek cümleden 30 sn altı sahne planı, altyazı güçlendirme ve video kalite analizi.
  - `gemini-3.8-flash-lite-tts`: Doğal Türkçe stüdyo seslendirme (WAV).
- **İndirme:** 720p reklamsız; Android/iOS’ta 1080p için isteğe bağlı tek ödüllü reklam noktası.

---

## Kurulum ve Çalıştırma (Web)

```bash
npm ci
cp .env.example .env
# .env içine ücretsiz GEMINI_API_KEY anahtarınızı ekleyin
npm run dev
```

Doğrulama: `npm test` kayıt, medya ve ödül regresyonlarını, `npm run lint` tipleri denetler.

### Proje kaydı ve dışa aktarma

- **Kaydet**, yüklenen fotoğraf, video ve müziği; üretilen seslendirmeyi tarayıcının IndexedDB depolamasına kaydeder. Kayıtlar aynı cihaz ve site adresinden **Projelerim** ile açılır. Tarayıcı verileri silinirse bunlar da silinir; bulut yedeği değildir. Önceki sürümün zaten attığı medya dosyaları geri getirilemez.
- Dışa aktarma, H.264 video ile AAC ses kaydı destekleniyorsa MP4 üretir. Yalnızca WebM kaydedebilen tarayıcılarda gerçek biçim açıkça yazılır. İşleme bitince **İndir**, destekleyen cihazlarda ayrıca **Videoyu Paylaş** görünür. Fiziksel cihazlarda Kamera Rulosu/Fotoğraflar ve hedef uygulama paylaşımı ayrıca doğrulanmalıdır.
- Yerel düzenleme için Gemini kullanmak zorunlu değildir; yapay zekâ komutları için sunucuda anahtar gerekir.

Üretim derlemesi:

```bash
npm run build
npm run start
```

---

## Android ve iOS test paketi (Capacitor)

```bash
npm ci
npm run build
npx cap add android
# iOS tarafında, Xcode bulunan macOS'ta bir kez:
npx cap add ios
npm run mobile:sync -- test android
# iOS için: npm run mobile:sync -- test ios
```

Test modu Google'ın örnek uygulama ve ödüllü birim kimliklerini birlikte kullanır. Canlı reklam isteği göndermez. Reklam görünmüyorsa, kapatılırsa ya da izin yoksa yeni 1080p hakkı verilmez; reklamsız 720p çalışmaya devam eder. Bir reklamı tamamlayınca bir 1080p indirme hakkı eklenir; hak ancak dosya başarılı üretildikten sonra kullanılır. Eski sürümdeki kaydedilmiş haklar korunur.

Ödüllü reklam yalnızca dışa aktarma penceresinden, kullanıcı özellikle istediğinde açılır. Web’de reklam çağrısı yapılmaz. Açılış reklamı, banner, zorunlu geçiş ve sahte sponsor sayacı yok.

### Telefonda yapay zekâ

Telefon paketinin içinde sunucu yoktur. `VITE_API_BASE_URL` boşsa Fikir sekmesi, AI altyazı, AI seslendirme ve AI kalite kontrolü telefonda gizlenir; düzenleme, müzik ve indirme çalışır. Açmak için bu sunucuyu bir https adresinde yayınlayın, adresi `VITE_API_BASE_URL` olarak verip paketi yeniden üretin.

Sunucu, ziyaretçi başına 10 dakikada 20 ve toplamda günde 500 yapay zekâ isteğiyle sınırlıdır (`AI_LIMIT_PER_CLIENT`, `AI_LIMIT_PER_DAY`). Sayaç bellektedir: sunucu yeniden başlayınca sıfırlanır, birden çok kopya çalışırsa her kopya ayrı sayar.

`npm run mobile:sync` iOS fotoğraf, kamera ve mikrofon izin metinlerini de `Info.plist` dosyasına yazar.

### Canlı sürüm kapısı

Önce Android ve iOS'ta Google test reklamıyla kazanma, erken kapatma ve ağ hatası; ayrıca 720p/1080p dosya indirme veya paylaşımı denenmelidir. Canlıya geçmeden önce mağaza kaydı/AdMob hazırlığı ve ilgili Google UMP gizlilik mesajlarını, reklam açıklaması ve gizlilik beyanlarını tamamlayın. `npm run mobile:sync -- live android` (veya `ios`) canlı uygulama kimliğini doğru platforma yazar ve aynı kipte web varlıklarını üretir; bu komut **mağazaya göndermez**. Canlı kod UMP olumlu yanıt vermedikçe istek yapmaz; kişiselleştirilmemiş istek kullanır ve ATT izni istemez.

`com.kare30.studio` tek uygulama kimliğidir. Android ve iOS, AdMob’da ayrı kayıtlar ve iki ayrı reklam birimi kullanır; biri diğer platformda kullanılmaz.
