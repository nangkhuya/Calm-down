import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

interface RateEntry {
  timestamps: number[];
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
}

export function hashClientIdentifier(rawIdentifier: string): string {
  return crypto.createHash('sha256').update(rawIdentifier).digest('hex').slice(0, 16);
}

export function createRateLimiter(options: RateLimiterOptions) {
  const store = new Map<string, RateEntry>();

  // Periodic cleanup to keep memory bounded
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - options.windowMs;
    for (const [key, entry] of store.entries()) {
      entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);
      if (entry.timestamps.length === 0) {
        store.delete(key);
      }
    }
  }, options.windowMs);

  cleanupTimer.unref?.();

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
    const rawIp = req.ip || req.socket.remoteAddress || 'unknown';
    const clientKey = hashClientIdentifier(rawIp);
    const now = Date.now();
    const cutoff = now - options.windowMs;

    const existing = store.get(clientKey);
    const recent = existing ? existing.timestamps.filter((ts) => ts > cutoff) : [];

    if (recent.length >= options.maxRequests) {
      res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Bạn đang gửi khá nhanh. Hãy hít thở chậm lại một nhịp rồi thử lại sau ít phút nhé.',
      });
      return;
    }

    recent.push(now);
    store.set(clientKey, { timestamps: recent });
    next();
  };
}
