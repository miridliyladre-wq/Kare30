// Capacitor configuration for building native Android (.apk/.aab) and iOS (.ipa) packages
const config = {
  appId: "com.kare30.studio",
  appName: "Kare30",
  webDir: "dist",
  bundledWebRuntime: false,
  server: {
    androidScheme: "https",
    iosScheme: "https",
  },
  ios: {
    contentInset: "automatic",
    preferredContentMode: "mobile",
  },
  android: {
    backgroundColor: "#09090B",
    allowMixedContent: false,
  },
  plugins: {
    AdMob: {
      // Replace with your live Google AdMob App IDs before Play Store / App Store submission
      androidAppId: "ca-app-pub-3940256099942544~3347511713",
      iosAppId: "ca-app-pub-3940256099942544~1458002511",
    },
  },
};

export default config;
