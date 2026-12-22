import type { Express, Request, Response } from 'express';
import { checkSharedRateLimit } from '../utils.ts';

const TARGET_CODES = ['USD', 'SAR', 'SGD', 'MYR', 'JPY', 'EUR', 'GBP', 'AUD'] as const;

let cachedRates: {
  rates: Record<(typeof TARGET_CODES)[number], number>;
  source: string;
  updatedAt: string;
  expiresAt: number;
} | null = null;

async function fetchLiveFxRatesToIdr(): Promise<{
  rates: Record<(typeof TARGET_CODES)[number], number>;
  source: string;
  updatedAt: string;
}> {
  const now = Date.now();
  if (cachedRates && cachedRates.expiresAt > now) {
    return {
      rates: cachedRates.rates,
      source: cachedRates.source,
      updatedAt: cachedRates.updatedAt,
    };
  }

  // Primary free public endpoint (no API key required): open.er-api.com (base IDR)
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/IDR', {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'kas-keluarga-app/1.0' },
    });
    if (!res.ok) {
      throw new Error(`FX API HTTP ${res.status}`);
    }
    const payload = (await res.json()) as {
      result?: string;
      time_last_update_utc?: string;
      rates?: Record<string, number>;
    };
    const apiRates = payload.rates;
    if (!apiRates || typeof apiRates !== 'object') {
      throw new Error('Invalid FX payload');
    }

    const out = {} as Record<(typeof TARGET_CODES)[number], number>;
    for (const code of TARGET_CODES) {
      const idrToForeign = Number(apiRates[code]);
      if (!Number.isFinite(idrToForeign) || idrToForeign <= 0) {
        throw new Error(`Missing rate for ${code}`);
      }
      // Convert to IDR per 1 unit of foreign currency
      const value = 1 / idrToForeign;
      out[code] = code === 'JPY' ? Math.round(value * 100) / 100 : Math.round(value);
    }

    const updatedAt = payload.time_last_update_utc || new Date().toISOString();
    cachedRates = {
      rates: out,
      source: 'ExchangeRate-API (open.er-api.com)',
      updatedAt,
      expiresAt: now + 30 * 60 * 1000, // 30-min cache
    };
    return { rates: out, source: cachedRates.source, updatedAt };
  } finally {
    clearTimeout(timeout);
  }
}

export function registerFxRatesRoute(
  app: Express,
  verifyAuth: (authHeader: string | undefined) => Promise<{ uid: string; emailVerified: boolean } | null>,
): void {
  app.get('/api/fx-rates', async (req: Request, res: Response) => {
    const authUser = await verifyAuth(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({
        error: 'Silakan masuk dengan akun Google terlebih dahulu untuk memperbarui kurs.',
      });
      return;
    }

    const limitCheck = checkSharedRateLimit(`fx_rates:uid:${authUser.uid}`, 12, 60_000);
    if (!limitCheck.allowed) {
      res.setHeader('Retry-After', String(limitCheck.retryAfterSec));
      res.status(429).json({
        error: `Batas pembaruan kurs tercapai sementara. Coba lagi dalam ${limitCheck.retryAfterSec} detik.`,
      });
      return;
    }

    try {
      const data = await fetchLiveFxRatesToIdr();
      res.json(data);
    } catch {
      res.status(502).json({
        error: 'Gagal mengambil kurs terbaru dari layanan eksternal. Anda tetap dapat mengisi kurs secara manual.',
      });
    }
  });
}
