import { equal, match, doesNotMatch } from "node:assert/strict";
import { test } from "node:test";
import { selectRewardUnit, validReward } from "../src/services/adService";
import { APP_IDS, configureAndroid, configureIOS } from "../scripts/configure-mobile-admob.mjs";

test("reward unit source is platform-specific, native only, and QA uses Google samples", () => {
  equal(selectRewardUnit("web", "live"), null);
  equal(selectRewardUnit("ios", "off"), null);
  equal(selectRewardUnit("android", "typo"), null);
  match(selectRewardUnit("android", "test")!.id, /3940256099942544\/5224354917$/);
  match(selectRewardUnit("ios", "test")!.id, /3940256099942544\/1712485313$/);
  match(selectRewardUnit("android", "live")!.id, /9920257812770003\/4330033646$/);
  match(selectRewardUnit("ios", "live")!.id, /9920257812770003\/8865687798$/);
  equal(selectRewardUnit("android", "live")!.testing, false);
});

test("reward requires a genuine native reward payload; void/close cannot grant HD", () => {
  for (const payload of [undefined, null, {}, { amount: 0, type: "HD" },
    { amount: "1", type: "HD" }, { amount: 1, type: "" }, { amount: Infinity, type: "HD" }]) {
    equal(validReward(payload), false);
  }
  equal(validReward({ amount: 1, type: "1080p dışa aktarma" }), true);
});

test("native test and live metadata replace each other without duplicate keys", () => {
  const initialAndroid = "<manifest><application></application></manifest>";
  const initialIos = "<plist><dict></dict></plist>";
  const qaAndroid = configureAndroid(initialAndroid, APP_IDS.test.android);
  const qaIos = configureIOS(initialIos, APP_IDS.test.ios);
  equal(configureAndroid(qaAndroid, APP_IDS.test.android), qaAndroid);
  equal(configureIOS(qaIos, APP_IDS.test.ios), qaIos);
  const android = configureAndroid(qaAndroid, APP_IDS.live.android);
  const ios = configureIOS(qaIos, APP_IDS.live.ios);
  match(android, /9901411175/);
  match(ios, /1102747847/);
  doesNotMatch(android, /3940256099942544/);
  doesNotMatch(ios, /3940256099942544/);
});
