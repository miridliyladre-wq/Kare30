import { equal, deepEqual, match } from "node:assert/strict";
import { test } from "node:test";
import { resolveApiBase } from "../src/services/aiService";
import { allowedOrigins, cors, createLimiter, limitRequests } from "../serverGuard.ts";
import { APP_IDS, configureIOS, configureIOSUsageTexts, IOS_USAGE_TEXTS } from "../scripts/configure-mobile-admob.mjs";

test("a phone package without a server address turns AI off; the web keeps relative URLs", () => {
  equal(resolveApiBase(true, undefined), null);
  equal(resolveApiBase(true, "  "), null);
  equal(resolveApiBase(true, "http://insecure.example"), null);
  equal(resolveApiBase(true, "https://api.example.com/"), "https://api.example.com");
  equal(resolveApiBase(false, undefined), "");
  equal(resolveApiBase(false, "https://api.example.com"), "https://api.example.com");
});

test("limits stop one client, then everyone at the daily ceiling, and reopen on time", () => {
  const take = createLimiter({ perClient: 2, windowMs: 1000, perDay: 3 });
  equal(take("a", 0).ok, true);
  equal(take("a", 1).ok, true);
  deepEqual(take("a", 2), { ok: false, retryAfterSec: 1 });
  equal(take("b", 3).ok, true);
  equal(take("c", 4).ok, false);
  equal(take("a", 86_400_000).ok, true);
});

function call(handler: ReturnType<typeof cors>, req: object) {
  const headers: Record<string, string> = {};
  const out = { headers, status: 200, body: undefined as unknown, next: false };
  const res = {
    setHeader: (k: string, v: string) => { headers[k] = v; },
    status: (code: number) => { out.status = code; return res; },
    json: (body: unknown) => { out.body = body; },
    end: () => {},
  };
  handler(req as never, res as never, () => { out.next = true; });
  return out;
}

test("only the phone apps and listed sites may call the API from another origin", () => {
  const guard = cors(allowedOrigins("https://kare30.example, "));
  for (const origin of ["https://localhost", "capacitor://localhost", "https://kare30.example"]) {
    equal(call(guard, { method: "POST", headers: { origin } }).headers["Access-Control-Allow-Origin"], origin);
  }
  equal(call(guard, { method: "POST", headers: { origin: "https://evil.example" } }).headers["Access-Control-Allow-Origin"], undefined);
  const preflight = call(guard, { method: "OPTIONS", headers: { origin: "https://localhost" } });
  equal(preflight.status, 204);
  equal(preflight.next, false);
});

test("a blocked request gets 429 with a Turkish message and a retry time", () => {
  const guard = limitRequests(createLimiter({ perClient: 1, windowMs: 60_000, perDay: 10 }));
  equal(call(guard, { ip: "1.1.1.1" }).next, true);
  const blocked = call(guard, { ip: "1.1.1.1" });
  equal(blocked.status, 429);
  equal(blocked.next, false);
  match((blocked.body as { error: string }).error, /bekleyip/);
  equal(Number(blocked.headers["Retry-After"]) > 0, true);
});

test("every iOS permission text is written once and an existing text is kept", () => {
  const once = configureIOSUsageTexts(configureIOS("<plist><dict></dict></plist>", APP_IDS.test.ios));
  for (const key of Object.keys(IOS_USAGE_TEXTS)) equal(once.split(`<key>${key}</key>`).length, 2);
  equal(configureIOSUsageTexts(once), once);
  const custom = "<plist><dict><key>NSCameraUsageDescription</key><string>Özel</string></dict></plist>";
  match(configureIOSUsageTexts(custom), /<string>Özel<\/string>/);
});
