/**
 * Unified Ad Service for Kare30
 * - Web: loads Google AdSense when VITE_ADSENSE_CLIENT_ID is provided
 * - Android & iOS (Capacitor): bridges to @capacitor-community/admob Banner & Rewarded Video Ads
 * - Fallback: seamless built-in native sponsor & 5s rewarded ad experience
 */

export type AdPlatform = "web" | "android" | "ios";

interface CapacitorAdMobPlugin {
  initialize: (opts?: { testingDevices?: string[]; initializeForTesting?: boolean }) => Promise<void>;
  showBanner: (opts: {
    adId: string;
    adSize?: string;
    position?: string;
    isTesting?: boolean;
  }) => Promise<void>;
  hideBanner: () => Promise<void>;
  prepareRewardVideoAd: (opts: { adId: string; isTesting?: boolean }) => Promise<void>;
  showRewardVideoAd: () => Promise<{ type?: string; amount?: number }>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    AdMob?: CapacitorAdMobPlugin;
  };
}

// Google official AdMob test IDs (safe for Android Studio & Xcode testing)
const TEST_IDS = {
  android: {
    banner: "ca-app-pub-3940256099942544/6300978111",
    rewarded: "ca-app-pub-3940256099942544/5224354917",
  },
  ios: {
    banner: "ca-app-pub-3940256099942544/2934735716",
    rewarded: "ca-app-pub-3940256099942544/1712485313",
  },
};

export function getAdPlatform(): AdPlatform {
  if (typeof window === "undefined") return "web";
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  if (cap?.isNativePlatform?.()) {
    const p = cap.getPlatform?.();
    if (p === "android") return "android";
    if (p === "ios") return "ios";
  }
  return "web";
}

export function getWebAdSenseConfig(): {
  clientId: string;
  bannerSlot: string;
  enabled: boolean;
} {
  const clientId = (import.meta.env.VITE_ADSENSE_CLIENT_ID || "").trim();
  const bannerSlot = (import.meta.env.VITE_ADSENSE_BANNER_SLOT || "").trim();
  return {
    clientId,
    bannerSlot,
    enabled: clientId.startsWith("ca-pub-") && bannerSlot.length > 0,
  };
}

let adSenseScriptPromise: Promise<void> | null = null;

export function ensureAdSenseScript(clientId: string): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  if (adSenseScriptPromise) return adSenseScriptPromise;

  adSenseScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-kare30-adsense="true"]'
    );
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
    script.crossOrigin = "anonymous";
    script.dataset.kare30Adsense = "true";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("AdSense script failed"));
    document.head.appendChild(script);
  });

  return adSenseScriptPromise;
}

let nativeAdMobInitialized = false;

export async function initializeMobileAds(): Promise<boolean> {
  const platform = getAdPlatform();
  if (platform === "web") return false;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  const admob = cap?.Plugins?.AdMob;
  if (!admob) return false;

  if (!nativeAdMobInitialized) {
    await admob.initialize({ initializeForTesting: true });
    nativeAdMobInitialized = true;
  }

  const bannerId =
    platform === "android"
      ? (import.meta.env.VITE_ADMOB_ANDROID_BANNER_ID || "").trim() || TEST_IDS.android.banner
      : (import.meta.env.VITE_ADMOB_IOS_BANNER_ID || "").trim() || TEST_IDS.ios.banner;

  try {
    await admob.showBanner({
      adId: bannerId,
      adSize: "ADAPTIVE_BANNER",
      position: "BOTTOM_CENTER",
      isTesting: bannerId === TEST_IDS[platform].banner,
    });
  } catch {
    // Banner errors are non-blocking
  }
  return true;
}

/**
 * Triggers a native Android/iOS AdMob Rewarded Video Ad if running inside Capacitor.
 * Returns true if native rewarded ad completed, or null if web fallback should run.
 */
export async function showNativeRewardedAd(): Promise<boolean | null> {
  const platform = getAdPlatform();
  if (platform === "web") return null;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  const admob = cap?.Plugins?.AdMob;
  if (!admob) return null;

  const rewardedId =
    platform === "android"
      ? (import.meta.env.VITE_ADMOB_ANDROID_REWARDED_ID || "").trim() || TEST_IDS.android.rewarded
      : (import.meta.env.VITE_ADMOB_IOS_REWARDED_ID || "").trim() || TEST_IDS.ios.rewarded;

  try {
    await admob.prepareRewardVideoAd({
      adId: rewardedId,
      isTesting: rewardedId === TEST_IDS[platform].rewarded,
    });
    const reward = await admob.showRewardVideoAd();
    return Boolean(reward);
  } catch {
    return null;
  }
}
