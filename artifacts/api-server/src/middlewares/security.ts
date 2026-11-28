import { timingSafeEqual } from "node:crypto";
import type { Request, RequestHandler } from "express";

export function securityHeaders(): RequestHandler {
  const isProd = process.env.NODE_ENV === "production";
  return (_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    if (isProd) {
      res.setHeader(
        "Strict-Transport-Security",
        "max-age=31536000; includeSubDomains",
      );
    }
    next();
  };
}

export function verifyCronSecret(
  authorizationHeader: string | undefined,
  expectedSecret: string | undefined = process.env.CRON_SECRET,
): boolean {
  const secret = expectedSecret?.trim();
  if (!secret || !authorizationHeader) return false;
  const match = /^Bearer\s+(.+)$/i.exec(authorizationHeader.trim());
  if (!match) return false;
  const supplied = Buffer.from(match[1], "utf8");
  const expected = Buffer.from(secret, "utf8");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  keyPrefix: string;
}): RequestHandler {
  const buckets = new Map<string, RateLimitBucket>();

  const prune = (now: number) => {
    if (buckets.size < 500) return;
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  };

  return (req: Request, res, next) => {
    const now = Date.now();
    prune(now);
    const xff = req.headers["x-forwarded-for"];
    const forwardedIp = (Array.isArray(xff) ? xff[0] : xff)?.split(",")[0]?.trim();
    const actor =
      req.marketplaceUserId !== undefined
        ? `user:${req.marketplaceUserId}`
        : `ip:${forwardedIp || req.ip || "unknown"}`;
    const key = `${options.keyPrefix}:${actor}`;
    const current = buckets.get(key);

    if (!current || current.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    if (current.count >= options.max) {
      const retryAfterSeconds = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfterSeconds));
      res.status(429).json({
        error: "Too many requests. Please wait a moment and try again.",
      });
      return;
    }

    current.count += 1;
    next();
  };
}
