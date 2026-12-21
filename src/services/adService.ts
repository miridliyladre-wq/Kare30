import { Capacitor } from "@capacitor/core";

type AdMode = "off" | "test" | "live";
type MobilePlatform = "android" | "ios";
export type RewardResult = "earned" | "closed" | "unavailable" | "consent";
const mode = (import.meta.env?.VITE_ADMOB_MODE || "off") as AdMode;
const DEMO_PUBLISHER = "ca-app-pub-3940256099942544";
const testIds: Record<MobilePlatform, string> = {
  android: `${DEMO_PUBLISHER}/5224354917`,
  ios: `${DEMO_PUBLISHER}/1712485313`,
};
const liveIds: Record<MobilePlatform, string> = {
  android: "ca-app-pub-9920257812770003/4330033646",
  ios: "ca-app-pub-9920257812770003/8865687798",
};

export function selectRewardUnit(platform: string, requestMode: string) {
  if (platform !== "android" && platform !== "ios") return null;
  if (requestMode === "test") return { id: testIds[platform], testing: true };
  if (requestMode === "live") return { id: liveIds[platform], testing: false };
  return null;
}

function configuredUnit() {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable("AdMob")) return null;
  return selectRewardUnit(Capacitor.getPlatform(), mode);
}

export function canOfferReward(): boolean {
  return configuredUnit() !== null;
}

export function canOpenAdPrivacy(): boolean {
  return mode === "live" && canOfferReward();
}

function deadline<T>(task: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("AdMob timeout")), ms);
    task.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

export async function openAdPrivacy(): Promise<"opened" | "not-required" | "unavailable"> {
  if (!canOpenAdPrivacy() || busy) return "unavailable";
  try {
    const { AdMob } = await import("@capacitor-community/admob");
    const info = await deadline(AdMob.requestConsentInfo(), 8000);
    if (info.privacyOptionsRequirementStatus !== "REQUIRED") return "not-required";
    await AdMob.showPrivacyOptionsForm();
    return "opened";
  } catch {
    return "unavailable";
  }
}

export function validReward(reward: unknown): boolean {
  if (!reward || typeof reward !== "object") return false;
  const value = reward as { amount?: unknown; type?: unknown };
  return typeof value.amount === "number" && Number.isFinite(value.amount) &&
    value.amount >= 1 && typeof value.type === "string" && Boolean(value.type.trim());
}

let initialized = false;
let busy = false;

export async function showNativeRewardedAd(signal?: AbortSignal): Promise<RewardResult> {
  const unit = configuredUnit();
  if (!unit || busy || signal?.aborted) return "unavailable";
  busy = true;
  try {
    const { AdMob, AdmobConsentStatus } = await import("@capacitor-community/admob");
    if (!unit.testing) {
      let info = await deadline(AdMob.requestConsentInfo(), 8000);
      if (signal?.aborted) return "unavailable";
      if (info.status === AdmobConsentStatus.REQUIRED && info.isConsentFormAvailable) {
        info = await AdMob.showConsentForm();
      }
      if (info.canRequestAds !== true) return "consent";
    }
    if (signal?.aborted) return "unavailable";
    if (!initialized) {
      await deadline(AdMob.initialize({ initializeForTesting: unit.testing }), 8000);
      initialized = true;
    }
    if (signal?.aborted) return "unavailable";
    await deadline(AdMob.prepareRewardVideoAd({ adId: unit.id, isTesting: unit.testing, npa: true }), 12000);
    if (signal?.aborted) return "unavailable";
    // The pinned native SDK resolves this call only in its earned-reward callback.
    // Dismissal before earning rejects with REWARDED_AD_CANCELLED.
    const reward = await AdMob.showRewardVideoAd({ adId: unit.id });
    return validReward(reward) ? "earned" : "closed";
  } catch (error) {
    return (error as { code?: unknown } | null)?.code === "REWARDED_AD_CANCELLED" ? "closed" : "unavailable";
  } finally {
    busy = false;
  }
}
