import type { NextFunction, Request, Response } from "express";

/** Origins the Capacitor Android and iOS shells load the app from. */
export const APP_ORIGINS = ["https://localhost", "capacitor://localhost"];

export function allowedOrigins(extra?: string): Set<string> {
  return new Set([
    ...APP_ORIGINS,
    ...(extra ?? "").split(",").map((origin) => origin.trim()).filter(Boolean),
  ]);
}

export function cors(origins: Set<string>) {
  return (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin && origins.has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    }
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  };
}

export interface LimitOptions {
  perClient: number;
  windowMs: number;
  perDay: number;
}

/**
 * In-memory limits for one server process: a short window per client and a
 * daily ceiling for everyone, so a single visitor cannot use up the AI quota.
 */
export function createLimiter({ perClient, windowMs, perDay }: LimitOptions) {
  const clients = new Map<string, { count: number; resetAt: number }>();
  let day = { count: 0, resetAt: 0 };

  return function take(client: string, now = Date.now()): { ok: boolean; retryAfterSec: number } {
    if (now >= day.resetAt) day = { count: 0, resetAt: now + 24 * 60 * 60 * 1000 };
    for (const [key, entry] of clients) if (now >= entry.resetAt) clients.delete(key);

    const entry = clients.get(client) ?? { count: 0, resetAt: now + windowMs };
    const blockedUntil =
      entry.count >= perClient ? entry.resetAt : day.count >= perDay ? day.resetAt : 0;
    if (blockedUntil) {
      return { ok: false, retryAfterSec: Math.max(1, Math.ceil((blockedUntil - now) / 1000)) };
    }
    entry.count += 1;
    day.count += 1;
    clients.set(client, entry);
    return { ok: true, retryAfterSec: 0 };
  };
}

export function limitRequests(take: ReturnType<typeof createLimiter>) {
  return (req: Request, res: Response, next: NextFunction) => {
    const { ok, retryAfterSec } = take(req.ip ?? "unknown");
    if (ok) {
      next();
      return;
    }
    res.setHeader("Retry-After", String(retryAfterSec));
    res.status(429).json({ error: "Çok fazla istek gönderildi. Lütfen biraz bekleyip tekrar deneyin." });
  };
}
