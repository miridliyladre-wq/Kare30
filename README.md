# Kare30 — 30 Saniyelik Sinematik Sosyal Medya Video Stüdyosu

Reels, TikTok ve YouTube Shorts için **en fazla 30 saniyelik**, yüksek gerçekçilikli, basit kullanımlı ve reklam destekli video stüdyosu. Web (PWA), **Android** ve **iOS** paketlemeye hazırdır.

## Temel Özellikler

- **Tek Ekran Stüdyo:** Sayfa kaydırmadan canlı önizleme, 30 sn sahne şeridi ve `Fikir · Sahne · Görünüm · Ses` alt sekmeleri.
- **Gerçekçi Sinema Motoru (Cihazda 60fps):** 5 sinema renk profili (LUT), 35mm film greni, lens gölgesi, yumuşak/hızlı geçişler, kamera hareketleri ve kelime bazlı kinetik altyazılar.
- **Ücretsiz Gemini API Desteği:**
  - `gemini-helium`: Tek cümleden 30 sn altı sahne planı, altyazı güçlendirme ve video kalite analizi.
  - `gemini-3.8-flash-lite-tts`: Doğal Türkçe stüdyo seslendirme (WAV).
- **Reklam Destekli Gelir Modeli:**
  - Web: Google AdSense (`VITE_ADSENSE_CLIENT_ID`, `VITE_ADSENSE_BANNER_SLOT`)
  - Android & iOS: Google AdMob Banner + 5 sn Ödüllü Reklam (`@capacitor-community/admob`) ile ücretsiz **1080p Full HD filigransız** dışa aktarım.

---

## Kurulum ve Çalıştırma (Web)

```bash
npm install
cp .env.example .env
# .env içine ücretsiz GEMINI_API_KEY anahtarınızı ekleyin
npm run dev
```

Doğrulama: `npm test` kayıt/medya regresyonlarını, `npm run lint` tipleri denetler.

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

## Android ve iOS Uygulaması Oluşturma (Capacitor)

Bu repo `capacitor.config.ts` ve `mobile/` yapılandırmasıyla Android ve iOS derlemesine hazırdır.

```bash
# 1. Web derlemesini üretin
npm run build

# 2. Capacitor ve AdMob eklentilerini kurun
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios @capacitor-community/admob

# 3. Android ve iOS projelerini oluşturun
npx cap add android
npx cap add ios
npx cap sync
```

### Android (.apk / .aab)
1. `mobile/android-manifest-admob.xml` içindeki `APPLICATION_ID` ve izinleri `android/app/src/main/AndroidManifest.xml` dosyasına ekleyin.
2. `npx cap open android` komutuyla Android Studio'da açıp **Build > Generate Signed Bundle / APK** ile derleyin.

### iOS (.ipa)
1. `mobile/ios-info-plist-admob.xml` içindeki `GADApplicationIdentifier` ve izinleri `ios/App/App/Info.plist` dosyasına ekleyin.
2. `npx cap open ios` komutuyla Xcode'da açıp imzalayarak App Store / TestFlight'a gönderin.
