import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const APP_IDS = {
  test: {
    android: "ca-app-pub-3940256099942544~3347511713",
    ios: "ca-app-pub-3940256099942544~1458002511",
  },
  live: {
    android: "ca-app-pub-9920257812770003~9901411175",
    ios: "ca-app-pub-9920257812770003~1102747847",
  },
};

/** iOS closes an app that opens the photo library or camera without these texts. */
export const IOS_USAGE_TEXTS = {
  NSPhotoLibraryUsageDescription: "Kare30, videonuza eklemek için seçtiğiniz fotoğraf ve videolara erişir.",
  NSPhotoLibraryAddUsageDescription: "Kare30, hazırladığınız videoyu Fotoğraflar'a kaydetmek için izin ister.",
  NSCameraUsageDescription: "Kare30, videonuza eklemek üzere çekim yapabilmeniz için kameraya erişir.",
  NSMicrophoneUsageDescription: "Kare30, kamerayla video çekerken ses kaydedebilmek için mikrofona erişir.",
};

export function configureIOSUsageTexts(xml) {
  const missing = Object.entries(IOS_USAGE_TEXTS).filter(([key]) => !xml.includes(`<key>${key}</key>`));
  if (!missing.length) return xml;
  if (!xml.includes("<dict>")) throw Error("Info.plist yapısı beklenenden farklı.");
  const pairs = missing.map(([key, text]) => `<key>${key}</key>\n\t<string>${text}</string>`);
  return xml.replace("<dict>", `<dict>\n\t${pairs.join("\n\t")}`);
}

export function configureAndroid(xml, id) {
  const marker = "com.google.android.gms.ads.APPLICATION_ID";
  const tag = `<meta-data android:name="${marker}" android:value="${id}" />`;
  const existing = /<meta-data\b(?=[^>]*\bandroid:name="com\.google\.android\.gms\.ads\.APPLICATION_ID")[^>]*\/>/g;
  const matches = [...xml.matchAll(existing)];
  if (matches.length > 1) throw Error("Manifestte birden çok AdMob uygulama kimliği var.");
  if (matches.length === 1) return xml.replace(existing, tag);
  if (xml.includes(marker) || !xml.includes("</application>")) throw Error("Android manifest yapısı beklenenden farklı.");
  return xml.replace("</application>", `    ${tag}\n    </application>`);
}

export function configureIOS(xml, id) {
  const pair = `<key>GADApplicationIdentifier</key>\n\t<string>${id}</string>`;
  const existing = /<key>GADApplicationIdentifier<\/key>\s*<string>[^<]+<\/string>/g;
  const matches = [...xml.matchAll(existing)];
  if (matches.length > 1) throw Error("Info.plist içinde birden çok AdMob uygulama kimliği var.");
  if (matches.length === 1) return xml.replace(existing, pair);
  if (xml.includes("GADApplicationIdentifier") || !xml.includes("<dict>")) throw Error("Info.plist yapısı beklenenden farklı.");
  return xml.replace("<dict>", `<dict>\n\t${pair}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, target] = process.argv.slice(2);
  if (!(mode === "test" || mode === "live") || !["android", "ios", "all"].includes(target)) {
    throw Error("Kullanım: npm run mobile:configure -- test|live android|ios|all");
  }
  const configs = {
    android: ["android/app/src/main/AndroidManifest.xml", configureAndroid],
    ios: ["ios/App/App/Info.plist", (xml, id) => configureIOSUsageTexts(configureIOS(xml, id))],
  };
  const platforms = target === "all" ? ["android", "ios"] : [target];
  const changes = platforms.map((platform) => {
    const [file, apply] = configs[platform];
    if (!existsSync(file)) throw Error(`Önce npx cap add ${platform} çalıştırın.`);
    return [file, apply(readFileSync(file, "utf8"), APP_IDS[mode][platform])];
  });
  for (const [file, value] of changes) {
    writeFileSync(file, value);
    console.log(file + ": " + mode + " AdMob kimliği yazıldı.");
  }
}
