// Capacitor configuration for building native Android (.apk/.aab) and iOS (.ipa) packages
const config = {
  appId: "com.kare30.studio",
  appName: "Kare 30",
  webDir: "dist",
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
};

export default config;
