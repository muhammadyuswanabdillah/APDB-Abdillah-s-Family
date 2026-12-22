import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';

export interface FirebaseConfigFile {
  apiKey?: string;
  projectId?: string;
}

export function loadFirebaseConfig(baseDir: string): FirebaseConfigFile {
  try {
    const configPath = path.resolve(baseDir, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseConfigFile;
    }
  } catch {
    // ignore config load error
  }
  return {};
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const sharedRateBuckets = new Map<string, RateBucket>();

export function checkSharedRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (sharedRateBuckets.size > 2000) {
    for (const [k, v] of sharedRateBuckets.entries()) {
      if (v.resetAt <= now) sharedRateBuckets.delete(k);
    }
  }
  const existing = sharedRateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    sharedRateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function createSimpleRateLimit(scope: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const forwarded = req.headers['x-forwarded-for'];
    const ip =
      typeof forwarded === 'string' && forwarded.trim()
        ? forwarded.split(',')[0].trim().slice(0, 64)
        : (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
    const result = checkSharedRateLimit(`${scope}:ip:${ip}`, maxRequests, windowMs);
    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan. Silakan tunggu ${result.retryAfterSec} detik.`,
      });
      return;
    }
    next();
  };
}
