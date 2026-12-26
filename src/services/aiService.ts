import { Capacitor } from "@capacitor/core";

/**
 * Where the AI endpoints live. On the web the same server serves the page and
 * /api, so relative URLs work. Inside the Android/iOS package there is no
 * server behind the page: /api must point at a deployed https address, and
 * without one the AI controls are hidden instead of failing on tap.
 */
export function resolveApiBase(native: boolean, configured?: string): string | null {
  const base = (configured ?? "").trim().replace(/\/+$/, "");
  if (!base) return native ? null : "";
  if (/^https:\/\/[^/]+/.test(base)) return base;
  return native ? null : "";
}

const apiBase = resolveApiBase(
  Capacitor.isNativePlatform(),
  import.meta.env?.VITE_API_BASE_URL
);

export const AI_AVAILABLE = apiBase !== null;

export async function postAi<T>(path: string, body: unknown, fallbackError: string): Promise<T> {
  if (apiBase === null) throw new Error("Yapay zekâ bu sürümde kullanılamıyor.");
  let res: Response;
  try {
    res = await fetch(`${apiBase}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) throw new Error(data?.error || fallbackError);
  return data as T;
}
