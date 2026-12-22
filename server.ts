import 'dotenv/config';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import { WebSocket, WebSocketServer } from 'ws';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  downloadMediaMessage,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys';
import QRCode from 'qrcode';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EXPENSE_CATEGORIES = [
  'Keperluan Rumah Tangga',
  'Angsuran Rumah',
  'Kasih Orang Tua',
  'Dana Liburan',
  'Listrik',
  'Tagihan Internet',
  'BBM',
  'Tiket Kereta',
  'Parkir Stasiun',
] as const;

const INCOME_CATEGORIES = [
  'Gaji Bulanan',
  'Usaha & Sampingan',
  'Bonus & Tunjangan',
  'Investasi & Dividen',
  'Sumber Dana Lainnya',
] as const;

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_AUDIO_MIME = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'audio/wav',
]);

function normalizeAudioMime(rawMime: string): string {
  const base = rawMime.split(';')[0].trim().toLowerCase();
  if (base === 'audio/mp3') return 'audio/mpeg';
  return base;
}

function sanitizeAiTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of tags) {
    if (typeof item !== 'string') continue;
    const norm = item
      .trim()
      .toLowerCase()
      .replace(/^#+/, '')
      .replace(/[^a-z0-9\-_]/g, '')
      .slice(0, 30);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      out.push(norm);
    }
    if (out.length >= 6) break;
  }
  return out;
}

interface FirebaseConfigFile {
  apiKey?: string;
  projectId?: string;
}

function loadFirebaseConfig(): FirebaseConfigFile {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseConfigFile;
    }
  } catch {
    // ignore config load error
  }
  return {};
}

const firebaseConfig = loadFirebaseConfig();

// Sliding-window rate limiter store (in-memory, bounded cleanup)
interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): {
  allowed: boolean;
  retryAfterSec: number;
} {
  const now = Date.now();
  if (rateBuckets.size > 2000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 64);
  }
  return (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
}

function createApiRateLimitMiddleware(scope: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = getClientIp(req);
    const result = checkRateLimit(`${scope}:ip:${ip}`, maxRequests, windowMs);
    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan ke server. Silakan tunggu ${result.retryAfterSec} detik lalu coba lagi.`,
      });
      return;
    }
    next();
  };
}

function hasValidImageMagicBytes(base64Data: string, mime: string): boolean {
  try {
    const head = Buffer.from(base64Data.slice(0, 48), 'base64');
    if (head.length < 4) return false;
    if (mime === 'image/jpeg') {
      return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    }
    if (mime === 'image/png') {
      return head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    }
    if (mime === 'image/gif') {
      return (
        head[0] === 0x47 &&
        head[1] === 0x49 &&
        head[2] === 0x46 &&
        head[3] === 0x38
      );
    }
    if (mime === 'image/webp') {
      return (
        head.length >= 12 &&
        head.subarray(0, 4).toString('ascii') === 'RIFF' &&
        head.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    return false;
  } catch {
    return false;
  }
}

async function verifyFirebaseIdToken(
  authHeader: string | undefined,
): Promise<{ uid: string; emailVerified: boolean } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 8192 || /\s/.test(idToken)) {
    return null;
  }

  if (!firebaseConfig.apiKey) {
    return null;
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{ localId?: string; emailVerified?: boolean; disabled?: boolean }>;
    };
    const userRecord = data.users?.[0];
    if (!userRecord?.localId || userRecord.disabled) {
      return null;
    }
    return {
      uid: userRecord.localId,
      emailVerified: Boolean(userRecord.emailVerified),
    };
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers compatible with iframe preview & Google Sign-In popup
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'geolocation=(), camera=(self), microphone=(self), payment=(), usb=()',
    );
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  app.use('/api', createApiRateLimitMiddleware('api_global', 90, 60_000));
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/free-movies', async (req, res) => {
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({
        error: 'Sesi login atau verifikasi email tidak valid. Silakan masuk ulang terlebih dahulu.',
      });
      return;
    }

    const userLimit = checkRateLimit(`free_movies:uid:${authUser.uid}`, 30, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Batas pencarian katalog tercapai sementara. Coba lagi dalam ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const COLLECTION_ALLOWLIST: Record<string, string> = {
      all: '(collection:feature_films OR collection:animationandcartoons)',
      feature_films: 'collection:feature_films',
      animationandcartoons: 'collection:animationandcartoons',
      comedy_films: 'collection:comedy_films',
      SciFi_Horror: 'collection:SciFi_Horror',
      classic_tv: 'collection:classic_tv',
    };

    const rawCollection = typeof req.query.collection === 'string' ? req.query.collection : 'all';
    const collectionExpr = COLLECTION_ALLOWLIST[rawCollection] || COLLECTION_ALLOWLIST.all;

    const rawSearch = typeof req.query.q === 'string' ? req.query.q : '';
    const safeSearch = rawSearch.replace(/[^\p{L}\p{N}\s-]/gu, ' ').trim().slice(0, 60);

    const queryParts = ['mediatype:movies', collectionExpr];
    if (safeSearch) {
      queryParts.push(`(title:(${safeSearch}) OR subject:(${safeSearch}))`);
    }

    const params = new URLSearchParams({
      q: queryParts.join(' AND '),
      output: 'json',
      rows: '18',
      page: '1',
    });
    params.append('fl[]', 'identifier');
    params.append('fl[]', 'title');
    params.append('fl[]', 'year');
    params.append('fl[]', 'description');
    params.append('fl[]', 'creator');
    params.append('sort[]', 'downloads desc');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10_000);

    try {
      const apiRes = await fetch(`https://archive.org/advancedsearch.php?${params.toString()}`, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'kas-keluarga-app/1.0',
        },
      });
      if (!apiRes.ok) {
        throw new Error(`Archive API status ${apiRes.status}`);
      }
      const payload = (await apiRes.json()) as {
        response?: {
          docs?: Array<{
            identifier?: string;
            title?: string | string[];
            year?: string | number;
            description?: string | string[];
            creator?: string | string[];
          }>;
        };
      };

      const docs = Array.isArray(payload.response?.docs) ? payload.response.docs : [];
      const items = docs
        .filter((d) => typeof d.identifier === 'string' && /^[A-Za-z0-9._-]+$/.test(d.identifier))
        .map((d) => {
          const id = d.identifier as string;
          const rawTitle = Array.isArray(d.title) ? d.title[0] : d.title;
          const rawDesc = Array.isArray(d.description) ? d.description[0] : d.description;
          const rawCreator = Array.isArray(d.creator) ? d.creator[0] : d.creator;
          const yearStr = d.year ? ` (${String(d.year).slice(0, 4)})` : '';
          const cleanDesc = String(rawDesc || '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 140);

          return {
            id: `ia-${id}`,
            title: `${String(rawTitle || id).slice(0, 90)}${yearStr}`,
            provider: String(rawCreator || 'Internet Archive').slice(0, 45),
            category: rawCollection === 'animationandcartoons' ? 'edukasi_anak' : 'film_gratis',
            region: 'Domain Publik',
            url: `https://archive.org/details/${encodeURIComponent(id)}`,
            embedUrl: `https://archive.org/embed/${encodeURIComponent(id)}`,
            description:
              cleanDesc ||
              'Film / tontonan domain publik gratis yang dapat langsung diputar di pemutar internal aplikasi.',
          };
        });

      res.json({ items });
    } catch {
      res.status(502).json({
        error: 'Gagal mengambil katalog film gratis dari Internet Archive. Coba lagi sebentar.',
      });
    } finally {
      clearTimeout(timeoutId);
    }
  });

  app.post('/api/scan-receipt', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }

    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({
        error: 'Sesi login tidak valid. Silakan masuk ulang dengan akun Google terlebih dahulu.',
      });
      return;
    }

    const userLimit = checkRateLimit(`ai_uid:${authUser.uid}`, 20, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan AI dalam 1 menit. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error:
          'Layanan pemindaian AI belum aktif karena GEMINI_API_KEY belum tersedia di Settings > Secrets.',
      });
      return;
    }

    const body = req.body as { imageBase64?: unknown; mimeType?: unknown };
    const rawBase64 = typeof body?.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const rawMime = typeof body?.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';

    if (!rawBase64 || rawBase64.length > 9_500_000) {
      res.status(400).json({ error: 'Ukuran gambar terlalu besar atau file gambar kosong.' });
      return;
    }

    const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    if (!ALLOWED_IMAGE_MIME.has(normalizedMime)) {
      res.status(400).json({
        error: 'Format gambar harus JPG, PNG, WEBP, atau GIF.',
      });
      return;
    }

    const cleanBase64 = rawBase64.replace(/^data:[^;]+;base64,/, '');
    if (!/^[A-Za-z0-9+/=]+$/.test(cleanBase64) || !hasValidImageMagicBytes(cleanBase64, normalizedMime)) {
      res.status(400).json({ error: 'File gambar tidak valid atau rusak.' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = [
        'Analisis gambar struk belanja, tagihan, transfer bank, atau screenshot checkout marketplace (seperti Shopee, Tokopedia, TikTok Shop, Lazada, Alfamart, Indomaret, PLN, KAI) berikut ini.',
        'Ekstrak informasi transaksi dalam Bahasa Indonesia.',
        `Untuk pengeluaran, pilih kategori yang paling sesuai dari daftar tepat ini: ${EXPENSE_CATEGORIES.join(', ')}.`,
        `Untuk pemasukan (misalnya bukti transfer masuk atau pencairan dana penjualan toko), pilih kategori dari daftar tepat ini: ${INCOME_CATEGORIES.join(', ')}.`,
        'Tentukan juga subCategory singkat (misal: "Belanja Dapur & Sembako", "Kebutuhan Anak & Susu", "Makan Luar & Jajan", "Token Listrik Prabayar") dan maksimal 4 tag singkat huruf kecil tanpa spasi (misal: ["harian", "promo"]).',
        'Jika struk memiliki rincian barang, ekstrak daftar barang ke array items (maksimal 8 item utama dengan nama, qty singkat opsional, dan harga satuan/total angka bulat).',
        'Nominal harus berupa angka bulat Rupiah (tanpa titik/koma). Jika tanggal terbaca, format YYYY-MM-DD; jika tidak terbaca, kembalikan string kosong "".',
        'Deskripsi singkat maksimal 100 karakter mencantumkan nama toko/marketplace dan barang/keperluan utama.',
      ].join(' ');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: normalizedMime,
                data: cleanBase64,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              type: {
                type: Type.STRING,
                description: 'Must be "expense" or "income".',
              },
              category: {
                type: Type.STRING,
                description: 'Best matching category from the provided list.',
              },
              subCategory: {
                type: Type.STRING,
                description: 'Short Indonesian sub-category label.',
              },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Up to 4 lowercase short tags without spaces or #.',
              },
              amount: {
                type: Type.INTEGER,
                description: 'Total transaction amount in Indonesian Rupiah.',
              },
              transactionDate: {
                type: Type.STRING,
                description: 'Date in YYYY-MM-DD format or empty string if unavailable.',
              },
              merchant: {
                type: Type.STRING,
                description: 'Store, marketplace, or sender name.',
              },
              description: {
                type: Type.STRING,
                description: 'Short Indonesian summary of the transaction.',
              },
              confidenceNote: {
                type: Type.STRING,
                description: 'Brief note in Indonesian on what was read from the image.',
              },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    qty: { type: Type.STRING },
                    price: { type: Type.INTEGER },
                  },
                  required: ['name'],
                },
              },
            },
            required: ['type', 'category', 'amount', 'transactionDate', 'merchant', 'description'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        type?: string;
        category?: string;
        subCategory?: string;
        tags?: unknown;
        amount?: number;
        transactionDate?: string;
        merchant?: string;
        description?: string;
        confidenceNote?: string;
        items?: Array<{ name?: string; qty?: string; price?: number }>;
      };

      const txType = parsed.type === 'income' ? 'income' : 'expense';
      const validCats: readonly string[] =
        txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      const matchedCategory = validCats.includes(parsed.category || '')
        ? (parsed.category as string)
        : validCats[0];

      const safeAmount = Math.max(0, Math.min(100_000_000_000, Math.round(Number(parsed.amount) || 0)));
      const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(parsed.transactionDate || '')
        ? (parsed.transactionDate as string)
        : '';

      const safeItems = Array.isArray(parsed.items)
        ? parsed.items
            .slice(0, 8)
            .map((it) => ({
              name: String(it?.name || '').trim().slice(0, 60),
              qty: typeof it?.qty === 'string' ? it.qty.trim().slice(0, 20) : '',
              price:
                typeof it?.price === 'number' && Number.isFinite(it.price) && it.price > 0
                  ? Math.min(100_000_000_000, Math.round(it.price))
                  : undefined,
            }))
            .filter((it) => it.name.length > 0)
        : [];

      res.json({
        type: txType,
        category: matchedCategory,
        subCategory: String(parsed.subCategory || '').trim().slice(0, 60),
        tags: sanitizeAiTags(parsed.tags),
        amount: safeAmount,
        transactionDate: safeDate,
        merchant: String(parsed.merchant || '').slice(0, 60),
        description: String(parsed.description || matchedCategory).slice(0, 140),
        confidenceNote: String(parsed.confidenceNote || '').slice(0, 160),
        items: safeItems,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          error:
            'Kunci Gemini API belum valid atau belum dikonfigurasi. Periksa Settings > Secrets.',
        });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Batas permintaan pemindaian AI tercapai sementara. Coba lagi sebentar.',
        });
        return;
      }
      res.status(500).json({
        error: 'Gagal membaca struk atau screenshot dengan AI. Pastikan gambar cukup jelas.',
      });
    }
  });

  app.post('/api/smart-parse', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }

    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({
        error: 'Sesi login tidak valid. Silakan masuk ulang terlebih dahulu.',
      });
      return;
    }

    const userLimit = checkRateLimit(`ai_uid:${authUser.uid}`, 20, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan AI dalam 1 menit. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Layanan AI belum aktif karena GEMINI_API_KEY belum tersedia.',
      });
      return;
    }

    const body = req.body as {
      text?: unknown;
      todayDate?: unknown;
      sourceNames?: unknown;
      memberNames?: unknown;
    };
    const rawText = typeof body?.text === 'string' ? body.text.trim() : '';
    if (!rawText || rawText.length > 400) {
      res.status(400).json({
        error: 'Masukkan kalimat transaksi singkat antara 1 hingga 400 karakter.',
      });
      return;
    }

    const todayDate =
      typeof body?.todayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayDate)
        ? body.todayDate
        : new Date().toISOString().slice(0, 10);
    const sourceNames = Array.isArray(body?.sourceNames)
      ? body.sourceNames
          .filter((s): s is string => typeof s === 'string')
          .map((s) => s.replace(/[\r\n"`]/g, ' ').trim().slice(0, 50))
          .slice(0, 30)
      : [];
    const memberNames = Array.isArray(body?.memberNames)
      ? body.memberNames
          .filter((m): m is string => typeof m === 'string')
          .map((m) => m.replace(/[\r\n"`]/g, ' ').trim().slice(0, 40))
          .slice(0, 20)
      : ['Ayah', 'Ibu', 'Bersama'];

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const sanitizedInput = rawText.replace(/[\r\n`]/g, ' ');
      const prompt = [
        `Tanggal hari ini: ${todayDate}.`,
        `Ubah kalimat transaksi keluarga berbahasa Indonesia berikut menjadi JSON terstruktur: "${sanitizedInput}".`,
        'Pahami singkatan angka Indonesia seperti "rb"/"ribu" (x1.000), "jt"/"juta" (x1.000.000), "k" (x1.000).',
        `Jika pengeluaran, pilih kategori tepat dari: ${EXPENSE_CATEGORIES.join(', ')}.`,
        `Jika pemasukan, pilih kategori tepat dari: ${INCOME_CATEGORIES.join(', ')}.`,
        'Berikan juga subCategory singkat yang relevan (atau "" jika tidak spesifik) serta maksimal 4 tag singkat huruf kecil tanpa spasi/#.',
        sourceNames.length > 0
          ? `Cocokkan nama sumber dana paling dekat dari daftar ini jika disebut (atau string kosong ""): ${sourceNames.join(', ')}.`
          : 'Jika sumber dana disebut, tulis namanya; jika tidak, string kosong "".',
        `Cocokkan anggota pencatat paling dekat dari: ${memberNames.join(', ')} (default "Bersama").`,
        'Jika tanggal disebut (mis. "kemarin", "tanggal 5"), ubah menjadi YYYY-MM-DD relatif terhadap tanggal hari ini; jika tidak disebut, gunakan tanggal hari ini.',
      ].join(' ');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING, description: '"expense" or "income"' },
              category: { type: Type.STRING },
              subCategory: { type: Type.STRING },
              tags: { type: Type.ARRAY, items: { type: Type.STRING } },
              amount: { type: Type.INTEGER },
              transactionDate: { type: Type.STRING },
              fundingSourceName: { type: Type.STRING },
              memberName: { type: Type.STRING },
              description: { type: Type.STRING },
            },
            required: [
              'type',
              'category',
              'amount',
              'transactionDate',
              'fundingSourceName',
              'memberName',
              'description',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        type?: string;
        category?: string;
        subCategory?: string;
        tags?: unknown;
        amount?: number;
        transactionDate?: string;
        fundingSourceName?: string;
        memberName?: string;
        description?: string;
      };

      const txType = parsed.type === 'income' ? 'income' : 'expense';
      const validCats: readonly string[] =
        txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      const matchedCategory = validCats.includes(parsed.category || '')
        ? (parsed.category as string)
        : validCats[0];

      const safeAmount = Math.max(0, Math.min(100_000_000_000, Math.round(Number(parsed.amount) || 0)));
      const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(parsed.transactionDate || '')
        ? (parsed.transactionDate as string)
        : todayDate;

      res.json({
        type: txType,
        category: matchedCategory,
        subCategory: String(parsed.subCategory || '').trim().slice(0, 60),
        tags: sanitizeAiTags(parsed.tags),
        amount: safeAmount,
        transactionDate: safeDate,
        fundingSourceName: String(parsed.fundingSourceName || '').slice(0, 60),
        memberName: String(parsed.memberName || 'Bersama').slice(0, 40),
        description: String(parsed.description || rawText).slice(0, 140),
      });
    } catch {
      res.status(500).json({
        error: 'Gagal memahami kalimat transaksi. Coba sertakan nominal yang jelas, misalnya "Beli bensin 100rb".',
      });
    }
  });

  app.post('/api/voice-parse', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }

    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({
        error: 'Sesi login tidak valid. Silakan masuk ulang terlebih dahulu.',
      });
      return;
    }

    const userLimit = checkRateLimit(`ai_uid:${authUser.uid}`, 20, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan AI dalam 1 menit. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Layanan suara AI belum aktif karena GEMINI_API_KEY belum tersedia di Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      audioBase64?: unknown;
      mimeType?: unknown;
      transcriptHint?: unknown;
      todayDate?: unknown;
      sourceNames?: unknown;
      memberNames?: unknown;
    };

    const rawBase64 = typeof body?.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const rawMime = typeof body?.mimeType === 'string' ? body.mimeType : '';
    const normalizedMime = normalizeAudioMime(rawMime || 'audio/webm');
    const transcriptHint =
      typeof body?.transcriptHint === 'string'
        ? body.transcriptHint.replace(/[\r\n`]/g, ' ').trim().slice(0, 400)
        : '';

    if (!rawBase64 || rawBase64.length > 6_000_000) {
      res.status(400).json({ error: 'Rekaman suara kosong atau durasi terlalu panjang.' });
      return;
    }
    if (!ALLOWED_AUDIO_MIME.has(normalizedMime)) {
      res.status(400).json({ error: 'Format audio tidak didukung oleh server.' });
      return;
    }

    const cleanBase64 = rawBase64.replace(/^data:[^;]+;base64,/, '');
    if (!cleanBase64 || !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
      res.status(400).json({ error: 'Data rekaman audio tidak valid.' });
      return;
    }

    const todayDate =
      typeof body?.todayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayDate)
        ? body.todayDate
        : new Date().toISOString().slice(0, 10);
    const sourceNames = Array.isArray(body?.sourceNames)
      ? body.sourceNames
          .filter((s): s is string => typeof s === 'string')
          .map((s) => s.replace(/[\r\n"`]/g, ' ').trim().slice(0, 50))
          .slice(0, 30)
      : [];
    const memberNames = Array.isArray(body?.memberNames)
      ? body.memberNames
          .filter((m): m is string => typeof m === 'string')
          .map((m) => m.replace(/[\r\n"`]/g, ' ').trim().slice(0, 40))
          .slice(0, 20)
      : ['Ayah', 'Ibu', 'Bersama'];

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const transcribeRes = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: normalizedMime,
                data: cleanBase64,
              },
            },
            {
              text: 'Transcribe this Indonesian voice note accurately, preserving numbers and Indonesian currency terms like ribu, rb, juta, jt.',
            },
          ],
        },
      });

      const spokenText = (transcribeRes.text ?? '').replace(/[\r\n`]/g, ' ').trim().slice(0, 400);
      const effectiveTranscript = spokenText || transcriptHint;
      if (!effectiveTranscript) {
        res.status(400).json({
          error: 'Suara belum terdengar jelas. Coba ucapkan lebih dekat dengan mikrofon.',
        });
        return;
      }

      const parsePrompt = [
        `Tanggal hari ini: ${todayDate}.`,
        `Ubah hasil transkrip suara transaksi keluarga berbahasa Indonesia berikut menjadi JSON terstruktur: "${effectiveTranscript}".`,
        'Pahami singkatan angka Indonesia seperti "rb"/"ribu" (x1.000), "jt"/"juta" (x1.000.000), "k" (x1.000).',
        `Jika pengeluaran, pilih kategori tepat dari: ${EXPENSE_CATEGORIES.join(', ')}.`,
        `Jika pemasukan, pilih kategori tepat dari: ${INCOME_CATEGORIES.join(', ')}.`,
        'Berikan juga subCategory singkat yang relevan (atau "" jika tidak spesifik) serta maksimal 4 tag singkat huruf kecil tanpa spasi/#.',
        sourceNames.length > 0
          ? `Cocokkan nama sumber dana paling dekat dari daftar ini jika disebut (atau string kosong ""): ${sourceNames.join(', ')}.`
          : 'Jika sumber dana disebut, tulis namanya; jika tidak, string kosong "".',
        `Cocokkan anggota pencatat paling dekat dari: ${memberNames.join(', ')} (default "Bersama").`,
        'Jika tanggal disebut (mis. "kemarin", "tanggal 5"), ubah menjadi YYYY-MM-DD relatif terhadap tanggal hari ini; jika tidak disebut, gunakan tanggal hari ini.',
      ].join(' ');

      const parseRes = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: parsePrompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING },
              category: { type: Type.STRING },
              subCategory: { type: Type.STRING },
              tags: { type: Type.ARRAY, items: { type: Type.STRING } },
              amount: { type: Type.INTEGER },
              transactionDate: { type: Type.STRING },
              fundingSourceName: { type: Type.STRING },
              memberName: { type: Type.STRING },
              description: { type: Type.STRING },
            },
            required: [
              'type',
              'category',
              'amount',
              'transactionDate',
              'fundingSourceName',
              'memberName',
              'description',
            ],
          },
        },
      });

      const parsed = JSON.parse((parseRes.text ?? '{}').trim()) as {
        type?: string;
        category?: string;
        subCategory?: string;
        tags?: unknown;
        amount?: number;
        transactionDate?: string;
        fundingSourceName?: string;
        memberName?: string;
        description?: string;
      };

      const txType = parsed.type === 'income' ? 'income' : 'expense';
      const validCats: readonly string[] =
        txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      const matchedCategory = validCats.includes(parsed.category || '')
        ? (parsed.category as string)
        : validCats[0];
      const safeAmount = Math.max(0, Math.min(100_000_000_000, Math.round(Number(parsed.amount) || 0)));
      const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(parsed.transactionDate || '')
        ? (parsed.transactionDate as string)
        : todayDate;

      res.json({
        transcript: effectiveTranscript,
        type: txType,
        category: matchedCategory,
        subCategory: String(parsed.subCategory || '').trim().slice(0, 60),
        tags: sanitizeAiTags(parsed.tags),
        amount: safeAmount,
        transactionDate: safeDate,
        fundingSourceName: String(parsed.fundingSourceName || '').slice(0, 60),
        memberName: String(parsed.memberName || 'Bersama').slice(0, 40),
        description: String(parsed.description || effectiveTranscript).slice(0, 140),
      });
    } catch {
      res.status(500).json({
        error: 'Gagal memproses rekaman suara. Pastikan mikrofon jelas dan coba lagi.',
      });
    }
  });

  app.post('/api/ai-insights', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }

    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({
        error: 'Sesi login tidak valid. Silakan masuk ulang terlebih dahulu.',
      });
      return;
    }

    const userLimit = checkRateLimit(`ai_uid:${authUser.uid}`, 20, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan AI dalam 1 menit. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Layanan AI belum aktif karena GEMINI_API_KEY belum tersedia.',
      });
      return;
    }

    const body = req.body as {
      question?: unknown;
      summaryContext?: unknown;
    };
    const question =
      typeof body?.question === 'string'
        ? body.question.replace(/[\r\n`]/g, ' ').trim().slice(0, 300)
        : '';
    const rawContext = JSON.stringify(body?.summaryContext ?? {}).slice(0, 8000);

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = [
        'Anda adalah penasihat keuangan keluarga Indonesia yang ramah, objektif, dan ringkas.',
        `Berikut ringkasan data keuangan keluarga (dalam Rupiah): ${rawContext}.`,
        question
          ? `Jawab pertanyaan spesifik pengguna ini secara langsung berdasarkan angka di atas: "${question}".`
          : 'Buat evaluasi kesehatan kas bulan ini, perbandingan dengan bulan sebelumnya bila ada, serta saran penghematan dan target tabungan yang realistis.',
        'Gunakan format Rupiah Indonesia (contoh Rp 1.500.000) dan bahasa Indonesia yang hangat serta praktis.',
      ].join(' ');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              answer: { type: Type.STRING },
              highlights: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              recommendations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['headline', 'answer', 'highlights', 'recommendations'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        headline?: string;
        answer?: string;
        highlights?: string[];
        recommendations?: string[];
      };

      res.json({
        headline: String(parsed.headline || 'Ringkasan Keuangan Keluarga').slice(0, 140),
        answer: String(parsed.answer || '').slice(0, 1200),
        highlights: Array.isArray(parsed.highlights)
          ? parsed.highlights.slice(0, 4).map((x) => String(x).slice(0, 200))
          : [],
        recommendations: Array.isArray(parsed.recommendations)
          ? parsed.recommendations.slice(0, 4).map((x) => String(x).slice(0, 200))
          : [],
      });
    } catch {
      res.status(500).json({
        error: 'Gagal membuat analisis AI saat ini. Coba lagi sebentar.',
      });
    }
  });

  app.post('/api/smart-savings', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }

    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({
        error: 'Sesi login tidak valid. Silakan masuk ulang terlebih dahulu.',
      });
      return;
    }

    const userLimit = checkRateLimit(`ai_uid:${authUser.uid}`, 20, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan AI dalam 1 menit. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Layanan AI belum aktif karena GEMINI_API_KEY belum tersedia di Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      goalFocus?: unknown;
      spendingContext?: unknown;
    };

    const allowedFocuses = new Set(['seimbang', 'agresif', 'dana_darurat', 'pendidikan']);
    const goalFocus =
      typeof body?.goalFocus === 'string' && allowedFocuses.has(body.goalFocus)
        ? body.goalFocus
        : 'seimbang';

    if (!body?.spendingContext || typeof body.spendingContext !== 'object') {
      res.status(400).json({ error: 'Data pola pengeluaran bulanan tidak valid.' });
      return;
    }

    const rawContext = JSON.stringify(body.spendingContext).slice(0, 12_000);

    const focusGuidance: Record<string, string> = {
      seimbang: 'Prioritaskan penghematan yang realistis tanpa mengorbankan kebutuhan pokok keluarga.',
      agresif: 'Fokus memangkas pengeluaran non-esensial dan gaya hidup secara optimal untuk memaksimalkan surplus kas.',
      dana_darurat: 'Arahkan penghematan untuk mempercepat pengumpulan Dana Darurat keluarga.',
      pendidikan: 'Arahkan penghematan untuk mempercepat tabungan Dana Pendidikan Anak.',
    };

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = [
        'Anda adalah perencana keuangan keluarga Indonesia yang tajam dalam membaca pola pengeluaran rumah tangga dari data transaksi nyata.',
        `Mode tujuan penghematan pengguna: "${goalFocus}". ${focusGuidance[goalFocus]}`,
        `Berikut ringkasan data pola pengeluaran bulanan keluarga (dalam Rupiah): ${rawContext}.`,
        'Tugas Anda:',
        '1) Evaluasi kesehatan pengeluaran bulan ini (healthStatus: "sehat" bila terkendali dan surplus baik, "waspada" bila ada pos melonjak atau mepet pemasukan, "boros" bila pengeluaran melampaui batas wajar/defisit).',
        '2) Temukan 3 hingga 4 observasi pola belanja yang spesifik dan berbasis angka dari data (misalnya lonjakan kategori dibanding bulan lalu, belanja akhir pekan vs hari kerja, frekuensi belanja kecil yang menumpuk, atau sub-kategori dominan).',
        '3) Berikan 3 hingga 4 saran penghematan konkret yang paling berdampak. Untuk setiap saran, WAJIB pilih category yang tepat dari daftar kategori pengeluaran yang ada pada data, cantumkan currentMonthlySpend, targetMonthlySpend (harus lebih kecil atau sama dengan currentMonthlySpend), potentialMonthlySavings (= selisih realistis), suggestedBudgetLimit (batas anggaran bulanan yang masuk akal untuk kategori tersebut), priority ("tinggi", "sedang", atau "cepat"), dan langkah praktis actionStep dalam Bahasa Indonesia.',
        '4) Hitung total estimatedMonthlySavings (jumlah realistis yang bisa dihemat per bulan) dan estimatedAnnualSavings (= estimatedMonthlySavings * 12).',
        '5) Akhiri dengan thirtyDayChallenge: 1 tantangan hemat 30 hari yang praktis untuk keluarga.',
        'Gunakan bahasa Indonesia yang hangat, spesifik, dan angka Rupiah bulat tanpa desimal.',
      ].join(' ');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              healthStatus: { type: Type.STRING },
              estimatedMonthlySavings: { type: Type.INTEGER },
              estimatedAnnualSavings: { type: Type.INTEGER },
              patternObservations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    category: { type: Type.STRING },
                    priority: { type: Type.STRING },
                    currentMonthlySpend: { type: Type.INTEGER },
                    targetMonthlySpend: { type: Type.INTEGER },
                    potentialMonthlySavings: { type: Type.INTEGER },
                    suggestedBudgetLimit: { type: Type.INTEGER },
                    actionStep: { type: Type.STRING },
                  },
                  required: [
                    'title',
                    'category',
                    'priority',
                    'currentMonthlySpend',
                    'targetMonthlySpend',
                    'potentialMonthlySavings',
                    'suggestedBudgetLimit',
                    'actionStep',
                  ],
                },
              },
              thirtyDayChallenge: { type: Type.STRING },
            },
            required: [
              'headline',
              'healthStatus',
              'estimatedMonthlySavings',
              'estimatedAnnualSavings',
              'patternObservations',
              'recommendations',
              'thirtyDayChallenge',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        headline?: string;
        healthStatus?: string;
        estimatedMonthlySavings?: number;
        estimatedAnnualSavings?: number;
        patternObservations?: unknown;
        recommendations?: Array<{
          title?: string;
          category?: string;
          priority?: string;
          currentMonthlySpend?: number;
          targetMonthlySpend?: number;
          potentialMonthlySavings?: number;
          suggestedBudgetLimit?: number;
          actionStep?: string;
        }>;
        thirtyDayChallenge?: string;
      };

      const safeInt = (val: unknown) =>
        Math.max(0, Math.min(100_000_000_000, Math.round(Number(val) || 0)));

      const healthStatus =
        parsed.healthStatus === 'boros' || parsed.healthStatus === 'waspada'
          ? parsed.healthStatus
          : 'sehat';

      const recommendations = Array.isArray(parsed.recommendations)
        ? parsed.recommendations.slice(0, 4).map((rec) => {
            const currentMonthlySpend = safeInt(rec?.currentMonthlySpend);
            const rawTarget = safeInt(rec?.targetMonthlySpend);
            const targetMonthlySpend =
              currentMonthlySpend > 0 ? Math.min(currentMonthlySpend, rawTarget) : rawTarget;
            const computedSave = Math.max(0, currentMonthlySpend - targetMonthlySpend);
            const potentialMonthlySavings =
              safeInt(rec?.potentialMonthlySavings) || computedSave;
            const suggestedBudgetLimit =
              safeInt(rec?.suggestedBudgetLimit) || targetMonthlySpend;
            const rawCat = String(rec?.category || '').trim();
            const matchedCat = EXPENSE_CATEGORIES.includes(
              rawCat as (typeof EXPENSE_CATEGORIES)[number],
            )
              ? rawCat
              : rawCat || EXPENSE_CATEGORIES[0];
            const priority =
              rec?.priority === 'tinggi' || rec?.priority === 'cepat'
                ? rec.priority
                : 'sedang';

            return {
              title: String(rec?.title || `Optimalkan Pos ${matchedCat}`).slice(0, 100),
              category: matchedCat.slice(0, 60),
              priority,
              currentMonthlySpend,
              targetMonthlySpend,
              potentialMonthlySavings,
              suggestedBudgetLimit,
              actionStep: String(rec?.actionStep || '').slice(0, 260),
            };
          })
        : [];

      const sumRecSavings = recommendations.reduce(
        (acc, r) => acc + r.potentialMonthlySavings,
        0,
      );
      const estimatedMonthlySavings = safeInt(parsed.estimatedMonthlySavings) || sumRecSavings;
      const estimatedAnnualSavings =
        safeInt(parsed.estimatedAnnualSavings) || estimatedMonthlySavings * 12;

      res.json({
        goalFocus,
        headline: String(
          parsed.headline || 'Analisis Pola Pengeluaran & Peluang Hemat Keluarga',
        ).slice(0, 160),
        healthStatus,
        estimatedMonthlySavings,
        estimatedAnnualSavings,
        patternObservations: Array.isArray(parsed.patternObservations)
          ? parsed.patternObservations
              .slice(0, 4)
              .map((x) => String(x).trim().slice(0, 220))
              .filter(Boolean)
          : [],
        recommendations,
        thirtyDayChallenge: String(parsed.thirtyDayChallenge || '').slice(0, 260),
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          error:
            'Kunci Gemini API belum valid atau belum dikonfigurasi. Periksa Settings > Secrets.',
        });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Batas permintaan analisis AI tercapai sementara. Coba lagi sebentar.',
        });
        return;
      }
      res.status(500).json({
        error: 'Gagal menganalisis pola pengeluaran dengan AI saat ini. Silakan coba lagi.',
      });
    }
  });

  app.post('/api/spending-trend-audit', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }

    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({
        error: 'Sesi login tidak valid. Silakan masuk ulang terlebih dahulu.',
      });
      return;
    }

    const userLimit = checkRateLimit(`ai_uid:${authUser.uid}`, 20, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan AI dalam 1 menit. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Layanan AI belum aktif karena GEMINI_API_KEY belum tersedia di Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      horizonMonths?: unknown;
      cutIntensity?: unknown;
      trendContext?: unknown;
    };

    const rawHorizon = Number(body?.horizonMonths);
    const horizonMonths = rawHorizon === 3 || rawHorizon === 12 ? rawHorizon : 6;
    const allowedIntensity = new Set(['ringan', 'moderat', 'ketat']);
    const cutIntensity =
      typeof body?.cutIntensity === 'string' && allowedIntensity.has(body.cutIntensity)
        ? body.cutIntensity
        : 'moderat';

    if (!body?.trendContext || typeof body.trendContext !== 'object') {
      res.status(400).json({ error: 'Data tren pengeluaran bulanan tidak valid.' });
      return;
    }

    const rawContext = JSON.stringify(body.trendContext).slice(0, 14_000);

    const intensityGuidance: Record<string, string> = {
      ringan:
        'Pangkas hanya pos hiburan, jajan, dan langganan yang paling mudah dikurangi (10–20%) tanpa mengubah rutinitas utama keluarga.',
      moderat:
        'Pangkas pos diskresioner/non-esensial serta belanja impulsif yang trennya menanjak (20–35%) secara seimbang.',
      ketat:
        'Lakukan audit ketat terhadap seluruh pos non-esensial & semi-esensial (30–50%) sambil tetap melindungi kebutuhan pokok dan kewajiban tetap keluarga.',
    };

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = [
        'Anda adalah auditor keuangan rumah tangga Indonesia yang ahli menganalisis tren pengeluaran lintas bulan dan memisahkan kebutuhan esensial vs pos non-esensial.',
        `Horizon analisis tren: ${horizonMonths} bulan terakhir. Tingkat pengetatan pemotongan: "${cutIntensity}". ${intensityGuidance[cutIntensity]}`,
        `Berikut data tren pengeluaran bulanan keluarga (dalam Rupiah): ${rawContext}.`,
        'Tugas Anda:',
        '1) Tentukan trendVerdict: "terkendali" (tren stabil/turun & non-esensial kecil), "waspada_inflasi_gaya_hidup" (tren perlahan naik di pos non-esensial), atau "perlu_pemangkasan" (tren melonjak / belanja non-esensial tinggi / menekan surplus kas).',
        '2) Tulis headline singkat dan trendSummary yang merangkum pergerakan tren pengeluaran bulanan serta titik kebocoran utama.',
        '3) Tulis essentialRatioNote yang menjelaskan keseimbangan pos pokok/wajib vs pos gaya hidup/non-esensial.',
        '4) Identifikasi 3 hingga 5 kandidat pos belanja tidak esensial atau semi-esensial (cutCandidates) yang layak dipotong berdasarkan tren kenaikan, sub-kategori, catatan item transaksi, dan frekuensi. Setiap kandidat WAJIB mencantumkan:',
        '   - itemName: nama pos/kebiasaan belanja spesifik yang terlihat di data (mis. "Dana Liburan & Rekreasi", "Jajan/Kopi Sub-kategori ...", atau kategori terkait),',
        '   - category: WAJIB pilih nama kategori persis seperti yang ada di data transaksi agar batas anggaran dapat langsung diperbarui,',
        '   - essentiality: "non_esensial" atau "semi_esensial",',
        '   - trendDirection: "naik_tajam", "naik_perlahan", atau "stabil_tinggi",',
        '   - trendNote: deskripsi tren berbasis angka nyata antarbulan,',
        '   - currentAvgMonthly: rata-rata pengeluaran bulanan kategori/pos tersebut,',
        '   - recommendedCutAmount: nominal pemotongan bulanan yang disarankan (> 0 dan <= currentAvgMonthly),',
        '   - newMonthlyTarget: currentAvgMonthly - recommendedCutAmount (>= 0),',
        '   - cutReason: mengapa pos ini tergolong tidak esensial atau berlebih,',
        '   - practicalAlternative: langkah pengganti yang ramah keluarga.',
        '5) Cantumkan protectedEssentials (2–3 pos kebutuhan pokok/wajib seperti cicilan, listrik, kebutuhan rumah tangga dasar yang sengaja tidak disarankan dipotong sembarangan).',
        '6) Hitung totalNonEssentialMonthly, totalRecommendedCut, dan annualImpact (= totalRecommendedCut * 12). Gunakan angka Rupiah bulat dan Bahasa Indonesia yang objektif serta empatik.',
      ].join(' ');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              trendVerdict: { type: Type.STRING },
              trendSummary: { type: Type.STRING },
              essentialRatioNote: { type: Type.STRING },
              totalNonEssentialMonthly: { type: Type.INTEGER },
              totalRecommendedCut: { type: Type.INTEGER },
              annualImpact: { type: Type.INTEGER },
              protectedEssentials: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              cutCandidates: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemName: { type: Type.STRING },
                    category: { type: Type.STRING },
                    essentiality: { type: Type.STRING },
                    trendDirection: { type: Type.STRING },
                    trendNote: { type: Type.STRING },
                    currentAvgMonthly: { type: Type.INTEGER },
                    recommendedCutAmount: { type: Type.INTEGER },
                    newMonthlyTarget: { type: Type.INTEGER },
                    cutReason: { type: Type.STRING },
                    practicalAlternative: { type: Type.STRING },
                  },
                  required: [
                    'itemName',
                    'category',
                    'essentiality',
                    'trendDirection',
                    'trendNote',
                    'currentAvgMonthly',
                    'recommendedCutAmount',
                    'newMonthlyTarget',
                    'cutReason',
                    'practicalAlternative',
                  ],
                },
              },
            },
            required: [
              'headline',
              'trendVerdict',
              'trendSummary',
              'essentialRatioNote',
              'totalNonEssentialMonthly',
              'totalRecommendedCut',
              'annualImpact',
              'protectedEssentials',
              'cutCandidates',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        headline?: string;
        trendVerdict?: string;
        trendSummary?: string;
        essentialRatioNote?: string;
        totalNonEssentialMonthly?: number;
        totalRecommendedCut?: number;
        annualImpact?: number;
        protectedEssentials?: unknown;
        cutCandidates?: Array<{
          itemName?: string;
          category?: string;
          essentiality?: string;
          trendDirection?: string;
          trendNote?: string;
          currentAvgMonthly?: number;
          recommendedCutAmount?: number;
          newMonthlyTarget?: number;
          cutReason?: string;
          practicalAlternative?: string;
        }>;
      };

      const safeInt = (val: unknown) =>
        Math.max(0, Math.min(100_000_000_000, Math.round(Number(val) || 0)));

      const trendVerdict =
        parsed.trendVerdict === 'perlu_pemangkasan' ||
        parsed.trendVerdict === 'waspada_inflasi_gaya_hidup'
          ? parsed.trendVerdict
          : 'terkendali';

      const cutCandidates = Array.isArray(parsed.cutCandidates)
        ? parsed.cutCandidates.slice(0, 5).map((item) => {
            const currentAvgMonthly = safeInt(item?.currentAvgMonthly);
            const rawCut = safeInt(item?.recommendedCutAmount);
            const recommendedCutAmount =
              currentAvgMonthly > 0 ? Math.min(currentAvgMonthly, rawCut) : rawCut;
            const computedTarget = Math.max(0, currentAvgMonthly - recommendedCutAmount);
            const rawTarget = safeInt(item?.newMonthlyTarget);
            const newMonthlyTarget =
              currentAvgMonthly > 0
                ? Math.min(currentAvgMonthly, rawTarget || computedTarget)
                : rawTarget;
            const rawCat = String(item?.category || '').trim();
            const matchedCat = EXPENSE_CATEGORIES.includes(
              rawCat as (typeof EXPENSE_CATEGORIES)[number],
            )
              ? rawCat
              : rawCat || EXPENSE_CATEGORIES[0];
            const essentiality =
              item?.essentiality === 'semi_esensial' ? 'semi_esensial' : 'non_esensial';
            const trendDirection =
              item?.trendDirection === 'naik_tajam' || item?.trendDirection === 'naik_perlahan'
                ? item.trendDirection
                : 'stabil_tinggi';

            return {
              itemName: String(item?.itemName || `Pos ${matchedCat}`).slice(0, 100),
              category: matchedCat.slice(0, 60),
              essentiality,
              trendDirection,
              trendNote: String(item?.trendNote || '').slice(0, 180),
              currentAvgMonthly,
              recommendedCutAmount,
              newMonthlyTarget,
              cutReason: String(item?.cutReason || '').slice(0, 220),
              practicalAlternative: String(item?.practicalAlternative || '').slice(0, 220),
            };
          })
        : [];

      const sumCuts = cutCandidates.reduce((acc, c) => acc + c.recommendedCutAmount, 0);
      const totalRecommendedCut = safeInt(parsed.totalRecommendedCut) || sumCuts;
      const totalNonEssentialMonthly =
        safeInt(parsed.totalNonEssentialMonthly) ||
        cutCandidates.reduce((acc, c) => acc + c.currentAvgMonthly, 0);
      const annualImpact = safeInt(parsed.annualImpact) || totalRecommendedCut * 12;

      res.json({
        horizonMonths,
        cutIntensity,
        headline: String(
          parsed.headline || 'Audit Tren Pengeluaran & Rekomendasi Pemangkasan',
        ).slice(0, 160),
        trendVerdict,
        trendSummary: String(parsed.trendSummary || '').slice(0, 500),
        essentialRatioNote: String(parsed.essentialRatioNote || '').slice(0, 280),
        totalNonEssentialMonthly,
        totalRecommendedCut,
        annualImpact,
        protectedEssentials: Array.isArray(parsed.protectedEssentials)
          ? parsed.protectedEssentials
              .slice(0, 3)
              .map((x) => String(x).trim().slice(0, 140))
              .filter(Boolean)
          : [],
        cutCandidates,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          error:
            'Kunci Gemini API belum valid atau belum dikonfigurasi. Periksa Settings > Secrets.',
        });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Batas permintaan analisis AI tercapai sementara. Coba lagi sebentar.',
        });
        return;
      }
      res.status(500).json({
        error: 'Gagal menganalisis tren pengeluaran bulanan dengan AI saat ini. Silakan coba lagi.',
      });
    }
  });

  app.post('/api/parse-marketplace', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }

    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({
        error: 'Sesi login tidak valid. Silakan masuk ulang terlebih dahulu.',
      });
      return;
    }

    const userLimit = checkRateLimit(`ai_uid:${authUser.uid}`, 20, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan AI dalam 1 menit. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Layanan AI belum aktif karena GEMINI_API_KEY belum tersedia di Settings > Secrets.',
      });
      return;
    }

    const body = req.body as { rawText?: unknown; todayDate?: unknown; defaultMode?: unknown };
    const rawText = typeof body?.rawText === 'string' ? body.rawText.trim() : '';
    if (!rawText || rawText.length > 4000) {
      res.status(400).json({
        error: 'Tempel teks rincian pesanan/chat antara 1 hingga 4.000 karakter.',
      });
      return;
    }

    const todayDate =
      typeof body?.todayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayDate)
        ? body.todayDate
        : new Date().toISOString().slice(0, 10);
    const defaultMode = body?.defaultMode === 'income' ? 'income' : 'expense';

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = [
        `Tanggal hari ini: ${todayDate}. Mode bawaan: ${defaultMode}.`,
        'Ekstrak data transaksi dari teks pesanan marketplace (Shopee, Tokopedia, TikTok Shop, Lazada, Blibli, Grab, Gojek) atau pesan WhatsApp/Telegram berikut:',
        `"""${rawText.slice(0, 3800)}"""`,
        `Jika pengeluaran, pilih kategori tepat dari: ${EXPENSE_CATEGORIES.join(', ')}.`,
        `Jika pemasukan (misal pencairan saldo penjualan seller), pilih kategori tepat dari: ${INCOME_CATEGORIES.join(', ')}.`,
        'Ekstrak daftar nama barang utama (maksimal 8 item) ke array items agar dapat dicocokkan dengan checklist belanja keluarga.',
        'Nominal harus angka bulat Rupiah (total akhir pembayaran / transfer bersih). Tanggal format YYYY-MM-DD (gunakan tanggal hari ini jika tidak tertera).',
      ].join(' ');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING },
              marketplace: { type: Type.STRING },
              merchant: { type: Type.STRING },
              category: { type: Type.STRING },
              amount: { type: Type.INTEGER },
              transactionDate: { type: Type.STRING },
              description: { type: Type.STRING },
              items: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'type',
              'marketplace',
              'merchant',
              'category',
              'amount',
              'transactionDate',
              'description',
              'items',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        type?: string;
        marketplace?: string;
        merchant?: string;
        category?: string;
        amount?: number;
        transactionDate?: string;
        description?: string;
        items?: string[];
      };

      const txType = parsed.type === 'income' ? 'income' : 'expense';
      const validCats: readonly string[] =
        txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      const matchedCategory = validCats.includes(parsed.category || '')
        ? (parsed.category as string)
        : validCats[0];
      const safeAmount = Math.max(0, Math.min(100_000_000_000, Math.round(Number(parsed.amount) || 0)));
      const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(parsed.transactionDate || '')
        ? (parsed.transactionDate as string)
        : todayDate;

      res.json({
        type: txType,
        marketplace: String(parsed.marketplace || 'Marketplace').slice(0, 40),
        merchant: String(parsed.merchant || '').slice(0, 60),
        category: matchedCategory,
        amount: safeAmount,
        transactionDate: safeDate,
        description: String(parsed.description || 'Belanja Marketplace').slice(0, 140),
        items: Array.isArray(parsed.items)
          ? parsed.items.slice(0, 8).map((x) => String(x).trim().slice(0, 80)).filter(Boolean)
          : [],
      });
    } catch {
      res.status(500).json({
        error: 'Gagal mengekstrak teks pesanan marketplace. Pastikan rincian nominal dan barang terlihat jelas.',
      });
    }
  });

  app.get('/api/messaging/status', async (req, res) => {
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({
        error: 'Sesi login tidak valid. Silakan masuk ulang terlebih dahulu.',
      });
      return;
    }
    const telegramReady = Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim());
    const whatsappReady = Boolean(
      process.env.WHATSAPP_CLOUD_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim(),
    );
    res.json({ telegramReady, whatsappReady });
  });

  app.post('/api/messaging/telegram-send', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }

    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({ error: 'Sesi login tidak valid.' });
      return;
    }

    const userLimit = checkRateLimit(`msg_uid:${authUser.uid}`, 15, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak pengiriman pesan. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
    if (!botToken) {
      res.status(503).json({
        error: 'TELEGRAM_BOT_TOKEN belum diatur di Settings > Secrets.',
      });
      return;
    }

    const body = req.body as { chatId?: unknown; text?: unknown };
    const chatId = typeof body?.chatId === 'string' ? body.chatId.trim() : '';
    const text = typeof body?.text === 'string' ? body.text.trim() : '';

    if (!/^-?\d{5,20}$/.test(chatId)) {
      res.status(400).json({ error: 'Chat ID Telegram tidak valid (harus berupa angka, mis. 123456789).' });
      return;
    }
    if (!text || text.length > 2000) {
      res.status(400).json({ error: 'Panjang pesan harus antara 1 hingga 2.000 karakter.' });
      return;
    }

    try {
      const tgRes = await fetch(
        `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text,
            disable_web_page_preview: true,
          }),
          signal: AbortSignal.timeout(8000),
        },
      );
      const tgPayload = (await tgRes.json()) as { ok?: boolean; description?: string };
      if (!tgRes.ok || !tgPayload.ok) {
        res.status(502).json({
          error: `Telegram menolak pengiriman (${String(tgPayload.description || tgRes.status).slice(0, 120)}).`,
        });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(502).json({ error: 'Gagal menghubungi server Telegram. Coba lagi sebentar.' });
    }
  });

  app.post('/api/messaging/telegram-sync', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }

    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({ error: 'Sesi login tidak valid.' });
      return;
    }

    const userLimit = checkRateLimit(`msg_uid:${authUser.uid}`, 15, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak sinkronisasi Telegram. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
    if (!botToken) {
      res.status(503).json({
        error: 'TELEGRAM_BOT_TOKEN belum diatur di Settings > Secrets.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'GEMINI_API_KEY belum tersedia untuk membaca catatan chat Telegram.',
      });
      return;
    }

    const body = req.body as { chatId?: unknown; todayDate?: unknown };
    const filterChatId = typeof body?.chatId === 'string' ? body.chatId.trim() : '';
    if (filterChatId && !/^-?\d{5,20}$/.test(filterChatId)) {
      res.status(400).json({ error: 'Format Chat ID Telegram tidak valid.' });
      return;
    }
    const todayDate =
      typeof body?.todayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayDate)
        ? body.todayDate
        : new Date().toISOString().slice(0, 10);

    try {
      const tgRes = await fetch(
        `https://api.telegram.org/bot${encodeURIComponent(botToken)}/getUpdates?limit=25&allowed_updates=%5B%22message%22%5D`,
        { signal: AbortSignal.timeout(8000) },
      );
      if (!tgRes.ok) {
        res.status(502).json({ error: 'Gagal mengambil pesan terbaru dari Bot Telegram.' });
        return;
      }
      const tgJson = (await tgRes.json()) as {
        ok?: boolean;
        result?: Array<{
          update_id?: number;
          message?: {
            text?: string;
            date?: number;
            chat?: { id?: number | string };
            from?: { first_name?: string; username?: string };
          };
        }>;
      };
      const updates = Array.isArray(tgJson.result) ? tgJson.result : [];
      const candidateMessages = updates
        .filter((u) => {
          const msg = u.message;
          if (!msg?.text || msg.text.startsWith('/start')) return false;
          if (filterChatId && String(msg.chat?.id ?? '') !== filterChatId) return false;
          return true;
        })
        .slice(-10)
        .map((u) => {
          const msg = u.message!;
          const msgDate = msg.date
            ? new Date(msg.date * 1000).toISOString().slice(0, 10)
            : todayDate;
          return {
            updateId: Number(u.update_id) || 0,
            chatId: String(msg.chat?.id ?? ''),
            senderName: String(msg.from?.first_name || msg.from?.username || 'Telegram').slice(0, 40),
            rawText: msg.text!.replace(/^\/catat(@\S+)?\s*/i, '').trim().slice(0, 300),
            dateHint: msgDate,
          };
        })
        .filter((m) => m.rawText.length > 0);

      if (candidateMessages.length === 0) {
        res.json({ drafts: [] });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = [
        `Tanggal hari ini: ${todayDate}.`,
        'Ubah daftar pesan catatan kas Telegram berikut menjadi JSON array transaksi. Abaikan pesan yang tidak mengandung nominal atau transaksi (set amount = 0 untuk diabaikan).',
        `Kategori pengeluaran valid: ${EXPENSE_CATEGORIES.join(', ')}.`,
        `Kategori pemasukan valid: ${INCOME_CATEGORIES.join(', ')}.`,
        `Daftar pesan: ${JSON.stringify(candidateMessages)}`,
      ].join(' ');

      const aiRes = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                updateId: { type: Type.INTEGER },
                type: { type: Type.STRING },
                category: { type: Type.STRING },
                amount: { type: Type.INTEGER },
                transactionDate: { type: Type.STRING },
                description: { type: Type.STRING },
              },
              required: ['updateId', 'type', 'category', 'amount', 'transactionDate', 'description'],
            },
          },
        },
      });

      const parsedArr = JSON.parse((aiRes.text ?? '[]').trim()) as Array<{
        updateId?: number;
        type?: string;
        category?: string;
        amount?: number;
        transactionDate?: string;
        description?: string;
      }>;

      const byUpdateId = new Map(candidateMessages.map((m) => [m.updateId, m]));
      const drafts = (Array.isArray(parsedArr) ? parsedArr : [])
        .map((item) => {
          const orig = byUpdateId.get(Number(item.updateId) || 0);
          if (!orig) return null;
          const amount = Math.max(0, Math.min(100_000_000_000, Math.round(Number(item.amount) || 0)));
          if (amount <= 0) return null;
          const txType = item.type === 'income' ? 'income' : 'expense';
          const validCats: readonly string[] =
            txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
          const category = validCats.includes(item.category || '')
            ? (item.category as string)
            : validCats[0];
          const transactionDate = /^\d{4}-\d{2}-\d{2}$/.test(item.transactionDate || '')
            ? (item.transactionDate as string)
            : orig.dateHint;
          return {
            updateId: orig.updateId,
            chatId: orig.chatId,
            senderName: orig.senderName,
            rawText: orig.rawText,
            type: txType,
            category,
            amount,
            transactionDate,
            description: String(item.description || orig.rawText).slice(0, 140),
          };
        })
        .filter(Boolean);

      res.json({ drafts });
    } catch {
      res.status(500).json({ error: 'Gagal menyinkronkan pesan dari Bot Telegram.' });
    }
  });

  app.post('/api/messaging/whatsapp-send', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }

    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({ error: 'Sesi login tidak valid.' });
      return;
    }

    const userLimit = checkRateLimit(`msg_uid:${authUser.uid}`, 15, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak pengiriman pesan WhatsApp. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const waToken = process.env.WHATSAPP_CLOUD_TOKEN?.trim();
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
    if (!waToken || !phoneNumberId || !/^\d{5,30}$/.test(phoneNumberId)) {
      res.status(503).json({
        error: 'WHATSAPP_CLOUD_TOKEN atau WHATSAPP_PHONE_NUMBER_ID belum diatur di Settings > Secrets.',
      });
      return;
    }

    const body = req.body as { phone?: unknown; text?: unknown };
    const rawPhone = typeof body?.phone === 'string' ? body.phone.replace(/[^\d]/g, '') : '';
    const normalizedPhone = rawPhone.startsWith('0') ? `62${rawPhone.slice(1)}` : rawPhone;
    const text = typeof body?.text === 'string' ? body.text.trim() : '';

    if (!/^\d{9,16}$/.test(normalizedPhone)) {
      res.status(400).json({ error: 'Nomor WhatsApp tujuan tidak valid (gunakan awalan 628...).' });
      return;
    }
    if (!text || text.length > 2000) {
      res.status(400).json({ error: 'Panjang pesan harus antara 1 hingga 2.000 karakter.' });
      return;
    }

    try {
      const waRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${waToken}`,
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: normalizedPhone,
            type: 'text',
            text: { body: text },
          }),
          signal: AbortSignal.timeout(8000),
        },
      );
      if (!waRes.ok) {
        const errPayload = (await waRes.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        res.status(502).json({
          error: `WhatsApp Cloud API menolak pengiriman (${String(errPayload.error?.message || waRes.status).slice(0, 120)}).`,
        });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(502).json({ error: 'Gagal menghubungi WhatsApp Cloud API. Coba lagi sebentar.' });
    }
  });

  // =========================================================================
  // WhatsApp Web Multi-Device (Baileys) Per-UID Session Manager & Routes
  // =========================================================================
  type WaWebConnStatus = 'disconnected' | 'connecting' | 'qr_ready' | 'connected' | 'error';

  interface WaIncomingCandidate {
    id: string;
    senderJid: string;
    senderPhone: string;
    senderName: string;
    fromSelf: boolean;
    rawText: string;
    dateHint: string;
    receivedAt: number;
    hasImage: boolean;
    imageBase64?: string;
    imageMime?: string;
  }

  interface WaWebUserSession {
    uid: string;
    status: WaWebConnStatus;
    sock: WASocket | null;
    qrDataUrl: string | null;
    phone: string | null;
    pushName: string | null;
    lastError: string | null;
    updatedAt: number;
    reconnectAttempts: number;
    reconnectTimer: ReturnType<typeof setTimeout> | null;
    manualDisconnect: boolean;
    connectingPromise: Promise<void> | null;
    incomingQueue: WaIncomingCandidate[];
    sentMessageIds: Set<string>;
    seenIncomingIds: Set<string>;
  }

  const WA_SESSIONS_ROOT = path.resolve(__dirname, '.wa-sessions');
  const SAFE_WA_UID_REGEX = /^[a-zA-Z0-9_-]{6,128}$/;
  const WA_MAX_INCOMING_QUEUE = 40;
  const WA_MAX_IMAGE_BYTES = 4 * 1024 * 1024;
  const WA_NOMINAL_HINT_REGEX =
    /(\/catat\b|\brp\b|\b\d{1,3}(?:[.,]\d{3})+\b|\b\d+(?:[.,]\d+)?\s*(?:rb|ribu|k|jt|juta)\b|\b(?:beli|bayar|gaji|masuk|keluar|bensin|bbm|makan|belanja|parkir|tol|listrik|wifi|transfer)\b.{0,28}\d{3,})/i;
  const waUserSessions = new Map<string, WaWebUserSession>();

  const waSilentLogger = {
    level: 'silent',
    child() {
      return waSilentLogger;
    },
    trace() {},
    debug() {},
    info() {},
    warn() {},
    error() {},
  };

  function resolveWaSessionDir(uid: string): string {
    if (!SAFE_WA_UID_REGEX.test(uid)) {
      throw new Error('Identitas sesi pengguna tidak valid.');
    }
    const resolved = path.resolve(WA_SESSIONS_ROOT, uid);
    if (!resolved.startsWith(WA_SESSIONS_ROOT + path.sep)) {
      throw new Error('Path sesi WhatsApp tidak valid.');
    }
    return resolved;
  }

  function hasSavedWaCreds(uid: string): boolean {
    try {
      const dir = resolveWaSessionDir(uid);
      return fs.existsSync(path.join(dir, 'creds.json'));
    } catch {
      return false;
    }
  }

  function clearSavedWaCreds(uid: string): void {
    try {
      const dir = resolveWaSessionDir(uid);
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    } catch {
      // ignore cleanup error
    }
  }

  function getOrCreateWaSession(uid: string): WaWebUserSession {
    const existing = waUserSessions.get(uid);
    if (existing) return existing;
    const created: WaWebUserSession = {
      uid,
      status: 'disconnected',
      sock: null,
      qrDataUrl: null,
      phone: null,
      pushName: null,
      lastError: null,
      updatedAt: Date.now(),
      reconnectAttempts: 0,
      reconnectTimer: null,
      manualDisconnect: false,
      connectingPromise: null,
      incomingQueue: [],
      sentMessageIds: new Set<string>(),
      seenIncomingIds: new Set<string>(),
    };
    waUserSessions.set(uid, created);
    return created;
  }

  function rememberSentWaId(session: WaWebUserSession, messageId: string | null | undefined) {
    if (!messageId) return;
    session.sentMessageIds.add(messageId);
    if (session.sentMessageIds.size > 200) {
      const first = session.sentMessageIds.values().next().value;
      if (first) session.sentMessageIds.delete(first);
    }
  }

  function extractWaMessageText(msg: WAMessage): string {
    const content = msg.message;
    if (!content) return '';
    return (
      content.conversation ||
      content.extendedTextMessage?.text ||
      content.imageMessage?.caption ||
      content.documentWithCaptionMessage?.message?.documentMessage?.caption ||
      ''
    ).trim();
  }

  function parseWaTxFallback(rawText: string, dateHint: string) {
    const cleaned = rawText.replace(/^\/catat\s*/i, '').trim();
    const isIncome = /\b(gaji|masuk|bonus|terima|profit|untung|thr|dividen|freelance|income)\b/i.test(cleaned);
    const amountRegex = /(?:rp\.?\s*)?(\d+(?:[.,]\d+)?)\s*(jt|juta|rb|ribu|k)?\b/i;
    const match = cleaned.match(amountRegex);
    let amount = 0;
    if (match) {
      const numRaw = match[1].replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.');
      const base = Number.parseFloat(numRaw);
      const unit = (match[2] || '').toLowerCase();
      if (Number.isFinite(base) && base > 0) {
        if (unit === 'jt' || unit === 'juta') amount = Math.round(base * 1_000_000);
        else if (unit === 'rb' || unit === 'ribu' || unit === 'k') amount = Math.round(base * 1_000);
        else amount = Math.round(base);
      }
    }
    const lower = cleaned.toLowerCase();
    let category: string = isIncome ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0];
    if (isIncome) {
      if (/\b(bonus|thr|tunjangan)\b/.test(lower)) category = 'Bonus & Tunjangan';
      else if (/\b(usaha|jualan|sampingan|freelance|order)\b/.test(lower)) category = 'Usaha & Sampingan';
      else if (/\b(dividen|bunga|investasi|profit)\b/.test(lower)) category = 'Investasi & Dividen';
      else if (!/\bgaji\b/.test(lower)) category = 'Sumber Dana Lainnya';
    } else {
      if (/\b(bensin|bbm|pertalite|pertamax|solar|shell|spbu|pertamina)\b/.test(lower)) category = 'BBM';
      else if (/\b(listrik|pln|token)\b/.test(lower)) category = 'Listrik';
      else if (/\b(wifi|internet|indihome|biznet|pulsa|paket data|kuota)\b/.test(lower)) category = 'Tagihan Internet';
      else if (/\b(kpr|angsuran|cicilan rumah|kontrakan|ipl)\b/.test(lower)) category = 'Angsuran Rumah';
      else if (/\b(orang tua|ibu|ayah|mama|papa|bapak)\b/.test(lower)) category = 'Kasih Orang Tua';
      else if (/\b(liburan|wisata|hotel|jalan-jalan|rekreasi)\b/.test(lower)) category = 'Dana Liburan';
      else if (/\b(kereta|krl|mrt|lrt|kai|commuter)\b/.test(lower)) category = 'Tiket Kereta';
      else if (/\b(parkir|stasiun|valet)\b/.test(lower)) category = 'Parkir Stasiun';
    }
    let fundingSourceHint = '';
    if (/\b(bca)\b/i.test(cleaned)) fundingSourceHint = 'BCA';
    else if (/\b(mandiri|livin)\b/i.test(cleaned)) fundingSourceHint = 'Mandiri';
    else if (/\b(bri|brimo)\b/i.test(cleaned)) fundingSourceHint = 'BRI';
    else if (/\b(bni)\b/i.test(cleaned)) fundingSourceHint = 'BNI';
    else if (/\b(gopay)\b/i.test(cleaned)) fundingSourceHint = 'GoPay';
    else if (/\b(ovo)\b/i.test(cleaned)) fundingSourceHint = 'OVO';
    else if (/\b(dana)\b/i.test(cleaned)) fundingSourceHint = 'DANA';
    else if (/\b(qris|jago|seabank|bsi)\b/i.test(cleaned)) {
      const bm = cleaned.match(/\b(qris|jago|seabank|bsi)\b/i);
      if (bm) fundingSourceHint = bm[1];
    } else if (/\b(cash|tunai|dompet)\b/i.test(cleaned)) fundingSourceHint = 'Tunai';

    return {
      type: isIncome ? ('income' as const) : ('expense' as const),
      category,
      amount: Math.max(0, Math.min(100_000_000_000, amount)),
      transactionDate: dateHint,
      description: cleaned.slice(0, 140) || 'Catatan WhatsApp',
      fundingSourceHint,
    };
  }

  function serializeWaSession(uid: string) {
    const session = waUserSessions.get(uid);
    const hasSavedSession = hasSavedWaCreds(uid);
    if (!session) {
      return {
        status: 'disconnected' as WaWebConnStatus,
        qrDataUrl: null,
        phone: null,
        pushName: null,
        lastError: null,
        updatedAt: Date.now(),
        hasSavedSession,
      };
    }
    return {
      status: session.status,
      qrDataUrl: session.qrDataUrl,
      phone: session.phone,
        pushName: session.pushName,
        lastError: session.lastError,
        updatedAt: session.updatedAt,
        hasSavedSession,
        pendingIncomingCount: session.incomingQueue.length,
      };
    }

  async function connectWaSessionForUid(uid: string): Promise<void> {
    const session = getOrCreateWaSession(uid);
    if (session.status === 'connected' && session.sock) {
      return;
    }
    if (session.connectingPromise) {
      return session.connectingPromise;
    }

    const startTask = (async () => {
      if (session.reconnectTimer) {
        clearTimeout(session.reconnectTimer);
        session.reconnectTimer = null;
      }
      if (session.sock) {
        try {
          await session.sock.end(undefined);
        } catch {
          // ignore
        }
        session.sock = null;
      }

      session.manualDisconnect = false;
      session.status = 'connecting';
      session.lastError = null;
      session.updatedAt = Date.now();

      const sessionDir = resolveWaSessionDir(uid);
      fs.mkdirSync(sessionDir, { recursive: true });

      const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
      let version: [number, number, number] | undefined;
      try {
        const latest = await fetchLatestBaileysVersion();
        version = latest.version;
      } catch {
        version = undefined;
      }

      const sock = makeWASocket({
        auth: state,
        ...(version ? { version } : {}),
        browser: Browsers.macOS('Desktop'),
        logger: waSilentLogger,
        printQRInTerminal: false,
        markOnlineOnConnect: false,
        syncFullHistory: false,
      });

      session.sock = sock;

      sock.ev.on('creds.update', () => {
        void saveCreds().catch(() => {});
      });

      sock.ev.on('messages.upsert', ({ messages, type }) => {
        if (session.sock !== sock || type !== 'notify') return;
        for (const msg of messages) {
          const msgId = msg.key?.id || '';
          const remoteJid = msg.key?.remoteJid || '';
          if (!msgId || !remoteJid) continue;
          if (
            remoteJid.endsWith('@g.us') ||
            remoteJid === 'status@broadcast' ||
            remoteJid.endsWith('@newsletter')
          ) {
            continue;
          }
          if (session.sentMessageIds.has(msgId) || session.seenIncomingIds.has(msgId)) continue;

          const senderDigits = remoteJid.split(':')[0]?.split('@')[0]?.replace(/[^\d]/g, '') || '';
          const selfDigits = session.phone || '';
          const fromSelf = Boolean(msg.key?.fromMe);
          // For outgoing messages, only capture self-notes (Message Yourself) or explicit /catat commands
          const textRaw = extractWaMessageText(msg);
          const hasImage = Boolean(msg.message?.imageMessage);
          const isSelfChat = Boolean(selfDigits && senderDigits === selfDigits);
          const explicitCmd = /^\/catat\b/i.test(textRaw);

          if (fromSelf && !isSelfChat && !explicitCmd) continue;
          if (!hasImage && (!textRaw || !WA_NOMINAL_HINT_REGEX.test(textRaw))) continue;

          session.seenIncomingIds.add(msgId);
          if (session.seenIncomingIds.size > 500) {
            const first = session.seenIncomingIds.values().next().value;
            if (first) session.seenIncomingIds.delete(first);
          }

          const tsSec = Number(msg.messageTimestamp) || Math.floor(Date.now() / 1000);
          const dateHint = new Date(tsSec * 1000).toISOString().slice(0, 10);
          const candidate: WaIncomingCandidate = {
            id: msgId,
            senderJid: remoteJid,
            senderPhone: senderDigits,
            senderName: String(msg.pushName || (fromSelf ? 'Saya' : senderDigits || 'WhatsApp')).slice(0, 48),
            fromSelf,
            rawText: (textRaw || (hasImage ? 'Foto struk belanja via WhatsApp' : '')).slice(0, 320),
            dateHint,
            receivedAt: Date.now(),
            hasImage,
          };

          const enqueue = () => {
            session.incomingQueue.push(candidate);
            if (session.incomingQueue.length > WA_MAX_INCOMING_QUEUE) {
              session.incomingQueue.splice(0, session.incomingQueue.length - WA_MAX_INCOMING_QUEUE);
            }
            session.updatedAt = Date.now();
          };

          if (hasImage && msg.message?.imageMessage) {
            const mimeRaw = String(msg.message.imageMessage.mimetype || 'image/jpeg').split(';')[0].toLowerCase();
            if (ALLOWED_IMAGE_MIME.has(mimeRaw)) {
              void downloadMediaMessage(msg, 'buffer', {}, { logger: waSilentLogger as never, reuploadRequest: sock.updateMediaMessage })
                .then((buf) => {
                  if (Buffer.isBuffer(buf) && buf.length > 0 && buf.length <= WA_MAX_IMAGE_BYTES) {
                    candidate.imageBase64 = buf.toString('base64');
                    candidate.imageMime = mimeRaw === 'image/jpg' ? 'image/jpeg' : mimeRaw;
                  }
                })
                .catch(() => {})
                .finally(enqueue);
              continue;
            }
          }

          enqueue();
        }
      });

      sock.ev.on('connection.update', (update) => {
        if (session.sock !== sock) return;
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          void QRCode.toDataURL(qr, { width: 280, margin: 2 })
            .then((dataUrl) => {
              if (session.sock !== sock) return;
              session.qrDataUrl = dataUrl;
              session.status = 'qr_ready';
              session.lastError = null;
              session.updatedAt = Date.now();
            })
            .catch(() => {
              if (session.sock !== sock) return;
              session.lastError = 'Gagal membuat gambar QR WhatsApp Web.';
              session.updatedAt = Date.now();
            });
        }

        if (connection === 'open') {
          const rawId = sock.user?.id || '';
          const digits = rawId.split(':')[0]?.split('@')[0]?.replace(/[^\d]/g, '') || null;
          session.status = 'connected';
          session.qrDataUrl = null;
          session.phone = digits;
          session.pushName = sock.user?.name || null;
          session.lastError = null;
          session.reconnectAttempts = 0;
          session.updatedAt = Date.now();
        } else if (connection === 'close') {
          session.sock = null;
          if (session.manualDisconnect) {
            session.status = 'disconnected';
            session.qrDataUrl = null;
            session.phone = null;
            session.pushName = null;
            session.updatedAt = Date.now();
            return;
          }

          const statusCode = (
            lastDisconnect?.error as { output?: { statusCode?: number } } | undefined
          )?.output?.statusCode;

          if (statusCode === DisconnectReason.loggedOut) {
            clearSavedWaCreds(uid);
            session.status = 'disconnected';
            session.qrDataUrl = null;
            session.phone = null;
            session.pushName = null;
            session.reconnectAttempts = 0;
            session.lastError =
              'Sesi WhatsApp Web dikeluarkan dari perangkat. Silakan scan ulang kode QR.';
            session.updatedAt = Date.now();
            return;
          }

          if (statusCode === DisconnectReason.connectionReplaced) {
            session.status = 'disconnected';
            session.qrDataUrl = null;
            session.lastError = 'Sesi WhatsApp Web digantikan oleh koneksi perangkat lain.';
            session.updatedAt = Date.now();
            return;
          }

          const canAutoRetry =
            statusCode === DisconnectReason.restartRequired || session.reconnectAttempts < 3;

          if (canAutoRetry) {
            session.reconnectAttempts += 1;
            session.status = 'connecting';
            session.updatedAt = Date.now();
            const delayMs = statusCode === DisconnectReason.restartRequired ? 900 : 2000;
            session.reconnectTimer = setTimeout(() => {
              session.reconnectTimer = null;
              if (!session.manualDisconnect) {
                void connectWaSessionForUid(uid).catch(() => {});
              }
            }, delayMs);
          } else {
            session.status = 'error';
            session.qrDataUrl = null;
            session.lastError =
              'Koneksi WhatsApp Web terputus. Klik Mulai Login / Scan QR untuk menyambung ulang.';
            session.updatedAt = Date.now();
          }
        }
      });
    })()
      .catch((err) => {
        session.status = 'error';
        session.qrDataUrl = null;
        session.lastError =
          err instanceof Error
            ? err.message.slice(0, 140)
            : 'Gagal menginisialisasi sesi WhatsApp Web.';
        session.updatedAt = Date.now();
      })
      .finally(() => {
        session.connectingPromise = null;
      });

    session.connectingPromise = startTask;
    return startTask;
  }

  async function disconnectWaSessionForUid(uid: string): Promise<void> {
    const session = waUserSessions.get(uid);
    if (session) {
      session.manualDisconnect = true;
      if (session.reconnectTimer) {
        clearTimeout(session.reconnectTimer);
        session.reconnectTimer = null;
      }
      const activeSock = session.sock;
      session.sock = null;
      if (activeSock) {
        try {
          if (session.status === 'connected') {
            await activeSock.logout().catch(() => {});
          }
          await activeSock.end(undefined).catch(() => {});
        } catch {
          // ignore
        }
      }
      session.status = 'disconnected';
      session.qrDataUrl = null;
      session.phone = null;
      session.pushName = null;
      session.lastError = null;
      session.reconnectAttempts = 0;
      session.updatedAt = Date.now();
    }
    clearSavedWaCreds(uid);
  }

  app.get('/api/whatsapp-web/status', async (req, res) => {
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({ error: 'Sesi login tidak valid.' });
      return;
    }
    const userLimit = checkRateLimit(`wa_web_status:${authUser.uid}`, 45, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak pengecekan status WA Web. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    try {
      const existing = waUserSessions.get(authUser.uid);
      if (!existing && hasSavedWaCreds(authUser.uid)) {
        void connectWaSessionForUid(authUser.uid);
      }
      res.json(serializeWaSession(authUser.uid));
    } catch {
      res.status(500).json({ error: 'Gagal memeriksa status sesi WhatsApp Web.' });
    }
  });

  app.post('/api/whatsapp-web/connect', async (req, res) => {
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({ error: 'Sesi login tidak valid.' });
      return;
    }
    const userLimit = checkRateLimit(`wa_web_conn:${authUser.uid}`, 10, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu sering memulai login WA Web. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    try {
      const session = getOrCreateWaSession(authUser.uid);
      if (session.status === 'error') {
        session.reconnectAttempts = 0;
      }
      await connectWaSessionForUid(authUser.uid);
      res.json(serializeWaSession(authUser.uid));
    } catch {
      res.status(500).json({ error: 'Gagal memulai sesi login WhatsApp Web.' });
    }
  });

  app.post('/api/whatsapp-web/disconnect', async (req, res) => {
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({ error: 'Sesi login tidak valid.' });
      return;
    }
    const userLimit = checkRateLimit(`wa_web_disc:${authUser.uid}`, 10, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan putus sesi. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    try {
      await disconnectWaSessionForUid(authUser.uid);
      res.json({ ok: true, ...serializeWaSession(authUser.uid) });
    } catch {
      res.status(500).json({ error: 'Gagal memutus sesi WhatsApp Web.' });
    }
  });

  app.post('/api/whatsapp-web/send', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }

    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({ error: 'Sesi login tidak valid.' });
      return;
    }

    const userLimit = checkRateLimit(`wa_web_send:${authUser.uid}`, 20, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak pesan dikirim via WA Web. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const session = waUserSessions.get(authUser.uid);
    if (!session || session.status !== 'connected' || !session.sock) {
      res.status(409).json({
        error: 'WhatsApp Web belum terhubung. Silakan scan QR di menu Keluarga & Bot WA.',
      });
      return;
    }

    const body = req.body as { phone?: unknown; useSelf?: unknown; text?: unknown };
    const useSelf = Boolean(body?.useSelf);
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    const rawPhoneInput = typeof body?.phone === 'string' ? body.phone.replace(/[^\d]/g, '') : '';
    const normalizedInput = rawPhoneInput.startsWith('0')
      ? `62${rawPhoneInput.slice(1)}`
      : rawPhoneInput;

    const targetDigits = normalizedInput || (useSelf && session.phone ? session.phone : '');

    if (!/^\d{9,16}$/.test(targetDigits)) {
      res.status(400).json({
        error: 'Nomor WhatsApp tujuan tidak valid. Isi nomor (mis. 0812.../62812...) atau aktifkan kirim ke nomor sendiri.',
      });
      return;
    }

    if (!text || text.length > 4000) {
      res.status(400).json({ error: 'Panjang pesan harus antara 1 hingga 4.000 karakter.' });
      return;
    }

    try {
      let targetJid = `${targetDigits}@s.whatsapp.net`;
      try {
        const lookup = await session.sock.onWhatsApp(targetDigits);
        const match = Array.isArray(lookup) ? lookup.find((item) => item.exists && item.jid) : null;
        if (match?.jid) {
          targetJid = match.jid;
        }
      } catch {
        // Fallback to standard JID if onWhatsApp lookup is temporarily unavailable
      }

      const sent = await session.sock.sendMessage(targetJid, { text });
      rememberSentWaId(session, sent?.key?.id);
      res.json({
        ok: true,
        to: targetDigits,
        messageId: sent?.key?.id || null,
      });
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? `Gagal mengirim pesan WhatsApp Web: ${err.message.slice(0, 100)}`
            : 'Gagal mengirim pesan melalui WhatsApp Web.',
      });
    }
  });

  app.get('/api/whatsapp-web/incoming', async (req, res) => {
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({ error: 'Sesi login tidak valid.' });
      return;
    }
    const userLimit = checkRateLimit(`wa_web_in:${authUser.uid}`, 40, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak sinkronisasi pesan WA. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }
    const session = waUserSessions.get(authUser.uid);
    const items = (session?.incomingQueue || []).map((item) => ({
      id: item.id,
      senderPhone: item.senderPhone,
      senderName: item.senderName,
      fromSelf: item.fromSelf,
      rawText: item.rawText,
      dateHint: item.dateHint,
      receivedAt: item.receivedAt,
      hasImage: item.hasImage,
    }));
    res.json({
      connected: Boolean(session && session.status === 'connected'),
      items,
    });
  });

  app.post('/api/whatsapp-web/parse-incoming', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({ error: 'Sesi login tidak valid.' });
      return;
    }
    const userLimit = checkRateLimit(`wa_web_parse:${authUser.uid}`, 15, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu sering memproses pesan WA. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const body = req.body as {
      todayDate?: unknown;
      manualText?: unknown;
      sendConfirmReply?: unknown;
      expenseCategories?: unknown;
      incomeCategories?: unknown;
    };
    const todayDate =
      typeof body?.todayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayDate)
        ? body.todayDate
        : new Date().toISOString().slice(0, 10);
    const manualText = typeof body?.manualText === 'string' ? body.manualText.trim().slice(0, 320) : '';
    const sendConfirmReply = Boolean(body?.sendConfirmReply);
    const validExpenseCats = Array.isArray(body?.expenseCategories)
      ? body.expenseCategories
          .filter((c): c is string => typeof c === 'string' && c.trim().length > 0 && c.length <= 60)
          .slice(0, 40)
      : [...EXPENSE_CATEGORIES];
    const validIncomeCats = Array.isArray(body?.incomeCategories)
      ? body.incomeCategories
          .filter((c): c is string => typeof c === 'string' && c.trim().length > 0 && c.length <= 60)
          .slice(0, 40)
      : [...INCOME_CATEGORIES];

    const session = waUserSessions.get(authUser.uid);
    const targets: WaIncomingCandidate[] = manualText
      ? [
          {
            id: `manual-${Date.now()}`,
            senderJid: '',
            senderPhone: session?.phone || '',
            senderName: 'Simulasi WA',
            fromSelf: true,
            rawText: manualText,
            dateHint: todayDate,
            receivedAt: Date.now(),
            hasImage: false,
          },
        ]
      : [...(session?.incomingQueue || [])].slice(-12);

    if (targets.length === 0) {
      res.json({ drafts: [], mode: 'empty' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    const byId = new Map(targets.map((t) => [t.id, t]));
    const draftResults: Array<{
      id: string;
      senderPhone: string;
      senderName: string;
      rawText: string;
      type: 'income' | 'expense';
      category: string;
      amount: number;
      transactionDate: string;
      description: string;
      fundingSourceHint: string;
      hasImage: boolean;
    }> = [];

    try {
      if (apiKey) {
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });

        // Parse receipt image items individually for highest accuracy
        for (const item of targets.filter((t) => t.hasImage && t.imageBase64 && t.imageMime)) {
          try {
            const imgRes = await ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: [
                {
                  inlineData: {
                    data: item.imageBase64!,
                    mimeType: item.imageMime!,
                  },
                },
                `Baca total transaksi pada foto struk belanja/bukti transfer ini. Keterangan tambahan pengirim: "${item.rawText}". Tanggal acuan: ${item.dateHint}. Kategori pengeluaran valid: ${validExpenseCats.join(', ')}. Kategori pemasukan valid: ${validIncomeCats.join(', ')}. Kembalikan JSON object {type, category, amount, transactionDate, description, fundingSourceHint}.`,
              ],
              config: {
                responseMimeType: 'application/json',
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING },
                    category: { type: Type.STRING },
                    amount: { type: Type.INTEGER },
                    transactionDate: { type: Type.STRING },
                    description: { type: Type.STRING },
                    fundingSourceHint: { type: Type.STRING },
                  },
                  required: ['type', 'category', 'amount', 'transactionDate', 'description'],
                },
              },
            });
            const parsed = JSON.parse((imgRes.text ?? '{}').trim()) as Record<string, unknown>;
            const amount = Math.max(0, Math.min(100_000_000_000, Math.round(Number(parsed.amount) || 0)));
            if (amount > 0) {
              const txType = parsed.type === 'income' ? 'income' : 'expense';
              const cats = txType === 'income' ? validIncomeCats : validExpenseCats;
              const category = typeof parsed.category === 'string' && cats.includes(parsed.category)
                ? parsed.category
                : cats[0];
              draftResults.push({
                id: item.id,
                senderPhone: item.senderPhone,
                senderName: item.senderName,
                rawText: item.rawText,
                type: txType,
                category,
                amount,
                transactionDate:
                  typeof parsed.transactionDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.transactionDate)
                    ? parsed.transactionDate
                    : item.dateHint,
                description: String(parsed.description || item.rawText || 'Struk WhatsApp').slice(0, 140),
                fundingSourceHint: String(parsed.fundingSourceHint || '').slice(0, 40),
                hasImage: true,
              });
            }
          } catch {
            // Fall through to text fallback if image parse fails
          }
        }

        const textItems = targets.filter((t) => !draftResults.some((d) => d.id === t.id));
        if (textItems.length > 0) {
          try {
            const payloadList = textItems.map((t) => ({
              id: t.id,
              rawText: t.rawText.replace(/^\/catat\s*/i, '').trim(),
              dateHint: t.dateHint,
            }));
            const aiRes = await ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: [
                `Tanggal hari ini: ${todayDate}.`,
                'Ubah pesan catatan keuangan WhatsApp bahasa Indonesia berikut menjadi JSON array transaksi. Jika bukan transaksi/tidak ada nominal, set amount = 0.',
                'Ekstrak petunjuk sumber dana (mis. BCA, Mandiri, BRI, GoPay, OVO, DANA, QRIS, Tunai) ke fundingSourceHint.',
                `Kategori pengeluaran valid: ${validExpenseCats.join(', ')}.`,
                `Kategori pemasukan valid: ${validIncomeCats.join(', ')}.`,
                `Daftar pesan: ${JSON.stringify(payloadList)}`,
              ].join(' '),
              config: {
                responseMimeType: 'application/json',
                responseSchema: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      type: { type: Type.STRING },
                      category: { type: Type.STRING },
                      amount: { type: Type.INTEGER },
                      transactionDate: { type: Type.STRING },
                      description: { type: Type.STRING },
                      fundingSourceHint: { type: Type.STRING },
                    },
                    required: ['id', 'type', 'category', 'amount', 'transactionDate', 'description'],
                  },
                },
              },
            });
            const parsedArr = JSON.parse((aiRes.text ?? '[]').trim()) as Array<Record<string, unknown>>;
            if (Array.isArray(parsedArr)) {
              for (const row of parsedArr) {
                const orig = byId.get(String(row.id || ''));
                if (!orig) continue;
                const amount = Math.max(0, Math.min(100_000_000_000, Math.round(Number(row.amount) || 0)));
                if (amount <= 0) continue;
                const txType = row.type === 'income' ? 'income' : 'expense';
                const cats = txType === 'income' ? validIncomeCats : validExpenseCats;
                const category =
                  typeof row.category === 'string' && cats.includes(row.category)
                    ? row.category
                    : cats[0];
                draftResults.push({
                  id: orig.id,
                  senderPhone: orig.senderPhone,
                  senderName: orig.senderName,
                  rawText: orig.rawText,
                  type: txType,
                  category,
                  amount,
                  transactionDate:
                    typeof row.transactionDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.transactionDate)
                      ? row.transactionDate
                      : orig.dateHint,
                  description: String(row.description || orig.rawText).slice(0, 140),
                  fundingSourceHint: String(row.fundingSourceHint || '').slice(0, 40),
                  hasImage: orig.hasImage,
                });
              }
            }
          } catch {
            // Fall through to deterministic parser below
          }
        }
      }

      // Deterministic parser fallback for any remaining messages without parsed results
      for (const item of targets) {
        if (draftResults.some((d) => d.id === item.id)) continue;
        const fb = parseWaTxFallback(item.rawText, item.dateHint);
        if (fb.amount > 0) {
          draftResults.push({
            id: item.id,
            senderPhone: item.senderPhone,
            senderName: item.senderName,
            rawText: item.rawText,
            ...fb,
            hasImage: item.hasImage,
          });
        }
      }

      // Optional confirmation reply via connected WA Web socket
      if (sendConfirmReply && session?.sock && session.status === 'connected' && !manualText) {
        for (const d of draftResults.slice(0, 5)) {
          const orig = byId.get(d.id);
          if (!orig?.senderJid) continue;
          const replyText = `✅ *Catatan diterima Buku Kas*\n${d.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}: *Rp${d.amount.toLocaleString('id-ID')}*\nKategori: ${d.category}\nKet: ${d.description}`;
          try {
            const sent = await session.sock.sendMessage(orig.senderJid, { text: replyText });
            rememberSentWaId(session, sent?.key?.id);
          } catch {
            // ignore reply error
          }
        }
      }

      res.json({
        drafts: draftResults,
        mode: apiKey ? 'ai' : 'fallback',
      });
    } catch {
      res.status(500).json({ error: 'Gagal memproses pesan masuk WhatsApp Web.' });
    }
  });

  app.post('/api/whatsapp-web/incoming/ack', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({ error: 'Sesi login tidak valid.' });
      return;
    }
    const body = req.body as { ids?: unknown; clearAll?: unknown };
    const session = waUserSessions.get(authUser.uid);
    if (!session) {
      res.json({ ok: true, remaining: 0 });
      return;
    }
    if (body?.clearAll) {
      session.incomingQueue = [];
    } else if (Array.isArray(body?.ids)) {
      const dropSet = new Set(body.ids.filter((id): id is string => typeof id === 'string'));
      session.incomingQueue = session.incomingQueue.filter((item) => !dropSet.has(item.id));
    }
    res.json({ ok: true, remaining: session.incomingQueue.length });
  });

  app.post('/api/meal-advisor', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({ error: 'Sesi login tidak valid.' });
      return;
    }
    const userLimit = checkRateLimit(`meal_adv:${authUser.uid}`, 12, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan saran menu. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }
    const body = req.body as { ingredientsText?: unknown; weeklyBudget?: unknown };
    const ingredientsText =
      typeof body?.ingredientsText === 'string' ? body.ingredientsText.trim().slice(0, 300) : '';
    const weeklyBudget = Math.max(
      0,
      Math.min(50_000_000, Math.round(Number(body?.weeklyBudget) || 0)),
    );
    if (!ingredientsText) {
      res.status(400).json({ error: 'Tuliskan minimal satu bahan yang tersedia di kulkas/dapur.' });
      return;
    }
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.json({ suggestions: [], mode: 'local_only' });
      return;
    }
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const prompt = [
        `Bahan tersisa di kulkas/dapur keluarga Indonesia: "${ingredientsText}".`,
        weeklyBudget > 0
          ? `Sisa anggaran dapur minggu ini sekitar Rp${weeklyBudget.toLocaleString('id-ID')}.`
          : 'Buat menu hemat rumahan keluarga Indonesia.',
        'Sarankan tepat 3 ide masakan harian hemat Nusantara yang memaksimalkan bahan tersebut.',
        'Kembalikan JSON array dengan properti: dish (nama masakan), reason (alasan hemat singkat 1 kalimat), slotHint (sarapan|siang|malam), estimatedExtraCost (angka rupiah integer bahan tambahan), missingIngredients (array maksimal 4 objek {name, qtyLabel, estimatedPrice}).',
      ].join(' ');
      const aiRes = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                dish: { type: Type.STRING },
                reason: { type: Type.STRING },
                slotHint: { type: Type.STRING },
                estimatedExtraCost: { type: Type.INTEGER },
                missingIngredients: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      qtyLabel: { type: Type.STRING },
                      estimatedPrice: { type: Type.INTEGER },
                    },
                    required: ['name', 'qtyLabel', 'estimatedPrice'],
                  },
                },
              },
              required: ['dish', 'reason', 'slotHint', 'estimatedExtraCost', 'missingIngredients'],
            },
          },
        },
      });
      const parsed = JSON.parse((aiRes.text ?? '[]').trim()) as Array<Record<string, unknown>>;
      const suggestions = (Array.isArray(parsed) ? parsed : []).slice(0, 3).map((s, idx) => {
        const slotRaw = String(s.slotHint || 'siang').toLowerCase();
        const slotHint =
          slotRaw === 'sarapan' || slotRaw === 'malam' ? slotRaw : 'siang';
        const missing = Array.isArray(s.missingIngredients)
          ? s.missingIngredients.slice(0, 4).map((m) => {
              const row = m as Record<string, unknown>;
              return {
                name: String(row.name || 'Bumbu dapur').slice(0, 60),
                qtyLabel: String(row.qtyLabel || '1 paket').slice(0, 30),
                estimatedPrice: Math.max(0, Math.min(5_000_000, Math.round(Number(row.estimatedPrice) || 5000))),
              };
            })
          : [];
        return {
          id: `ai-meal-${Date.now()}-${idx}`,
          dish: String(s.dish || 'Menu Hemat Rumahan').slice(0, 80),
          reason: String(s.reason || 'Memanfaatkan bahan yang sudah tersedia di dapur.').slice(0, 180),
          slotHint,
          estimatedExtraCost: Math.max(
            0,
            Math.min(5_000_000, Math.round(Number(s.estimatedExtraCost) || 0)),
          ),
          missingIngredients: missing,
        };
      });
      res.json({ suggestions, mode: 'ai' });
    } catch {
      res.json({ suggestions: [], mode: 'local_only' });
    }
  });

  const GITHUB_OWNER_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;
  const GITHUB_REPO_REGEX = /^[a-zA-Z0-9._-]{1,100}$/;
  const GITHUB_BRANCH_REGEX = /^[a-zA-Z0-9._/-]{1,120}$/;
  const GITHUB_SHA_REGEX = /^[a-fA-F0-9]{7,40}$/;

  function buildGithubHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'kas-keluarga-sync-monitor',
      'X-GitHub-Api-Version': '2022-11-28',
    };
    const token = process.env.GITHUB_TOKEN?.trim();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }

  function validateGithubTarget(rawOwner: unknown, rawRepo: unknown, rawBranch?: unknown) {
    const owner = typeof rawOwner === 'string' ? rawOwner.trim() : '';
    const repo = typeof rawRepo === 'string' ? rawRepo.trim().replace(/\.git$/i, '') : '';
    const branch = typeof rawBranch === 'string' ? rawBranch.trim() : '';

    if (!GITHUB_OWNER_REGEX.test(owner)) {
      return { error: 'Nama pemilik repository GitHub tidak valid.' } as const;
    }
    if (!GITHUB_REPO_REGEX.test(repo) || repo === '.' || repo === '..') {
      return { error: 'Nama repository GitHub tidak valid.' } as const;
    }
    if (
      branch &&
      (!GITHUB_BRANCH_REGEX.test(branch) ||
        branch.includes('..') ||
        branch.startsWith('/') ||
        branch.endsWith('/') ||
        branch.includes('//'))
    ) {
      return { error: 'Nama branch GitHub tidak valid.' } as const;
    }

    return { owner, repo, branch } as const;
  }

  function sanitizeGithubWebUrl(rawUrl: unknown, fallbackPath: string): string {
    if (typeof rawUrl === 'string' && rawUrl.startsWith('https://github.com/')) {
      return rawUrl;
    }
    return `https://github.com/${fallbackPath}`;
  }

  app.get('/api/github/branches', async (req, res) => {
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({ error: 'Sesi login tidak valid. Silakan masuk kembali.' });
      return;
    }

    const userLimit = checkRateLimit(`github_uid:${authUser.uid}`, 30, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan pemeriksaan GitHub. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const target = validateGithubTarget(req.query.owner, req.query.repo);
    if ('error' in target) {
      res.status(400).json({ error: target.error });
      return;
    }

    try {
      const url = `https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/branches?per_page=30`;
      const ghRes = await fetch(url, {
        headers: buildGithubHeaders(),
        signal: AbortSignal.timeout(8000),
      });

      if (!ghRes.ok) {
        if (ghRes.status === 404) {
          res.status(404).json({
            error: 'Repository tidak ditemukan atau bersifat privat (tambahkan GITHUB_TOKEN di Secrets jika privat).',
          });
          return;
        }
        if (ghRes.status === 403 || ghRes.status === 429) {
          res.status(429).json({
            error: 'Batas permintaan GitHub API tercapai. Tambahkan GITHUB_TOKEN di Secrets atau coba lagi nanti.',
          });
          return;
        }
        res.status(502).json({ error: `GitHub API merespons status ${ghRes.status}.` });
        return;
      }

      const rawBranches = (await ghRes.json()) as Array<{ name?: string; commit?: { sha?: string } }>;
      const branches = (Array.isArray(rawBranches) ? rawBranches : [])
        .map((b) => ({
          name: typeof b.name === 'string' ? b.name : '',
          sha: typeof b.commit?.sha === 'string' ? b.commit.sha : '',
        }))
        .filter((b) => b.name.length > 0);

      res.json({ branches });
    } catch {
      res.status(502).json({ error: 'Gagal menghubungi GitHub API. Periksa koneksi server.' });
    }
  });

  app.get('/api/github/status', async (req, res) => {
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({ error: 'Sesi login tidak valid. Silakan masuk kembali.' });
      return;
    }

    const userLimit = checkRateLimit(`github_uid:${authUser.uid}`, 40, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan sinkronisasi GitHub. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const target = validateGithubTarget(req.query.owner, req.query.repo, req.query.branch);
    if ('error' in target) {
      res.status(400).json({ error: target.error });
      return;
    }

    const rawSince = typeof req.query.sinceSha === 'string' ? req.query.sinceSha.trim() : '';
    const sinceSha = rawSince && GITHUB_SHA_REGEX.test(rawSince) ? rawSince : '';

    try {
      const headers = buildGithubHeaders();
      const repoUrl = `https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}`;
      const repoRes = await fetch(repoUrl, {
        headers,
        signal: AbortSignal.timeout(8000),
      });

      if (!repoRes.ok) {
        if (repoRes.status === 404) {
          res.status(404).json({
            error: `Repository "${target.owner}/${target.repo}" tidak ditemukan atau bersifat privat.`,
          });
          return;
        }
        if (repoRes.status === 403 || repoRes.status === 429) {
          res.status(429).json({
            error: 'Batas permintaan GitHub API tercapai. Tambahkan GITHUB_TOKEN di Settings > Secrets untuk akses real-time.',
          });
          return;
        }
        res.status(502).json({ error: `Gagal memeriksa repository GitHub (${repoRes.status}).` });
        return;
      }

      const repoJson = (await repoRes.json()) as {
        full_name?: string;
        default_branch?: string;
        private?: boolean;
        html_url?: string;
        updated_at?: string;
        pushed_at?: string;
      };

      const resolvedBranch = target.branch || repoJson.default_branch || 'main';
      const commitsUrl = `https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/commits?sha=${encodeURIComponent(resolvedBranch)}&per_page=10`;
      const commitsRes = await fetch(commitsUrl, {
        headers,
        signal: AbortSignal.timeout(8000),
      });

      if (!commitsRes.ok) {
        if (commitsRes.status === 404 || commitsRes.status === 422) {
          res.status(404).json({
            error: `Branch "${resolvedBranch}" tidak ditemukan pada ${target.owner}/${target.repo}.`,
          });
          return;
        }
        res.status(502).json({ error: `Gagal membaca daftar commit GitHub (${commitsRes.status}).` });
        return;
      }

      const rawCommits = (await commitsRes.json()) as Array<{
        sha?: string;
        html_url?: string;
        commit?: {
          message?: string;
          author?: { name?: string; date?: string };
        };
        author?: { login?: string; avatar_url?: string } | null;
      }>;

      const commits = (Array.isArray(rawCommits) ? rawCommits : []).map((c) => {
        const sha = typeof c.sha === 'string' ? c.sha : '';
        const fullMessage = typeof c.commit?.message === 'string' ? c.commit.message : '';
        const firstLine = fullMessage.split('\n')[0]?.trim() || '(Tanpa pesan commit)';
        return {
          sha,
          shortSha: sha.slice(0, 7),
          title: firstLine.slice(0, 140),
          message: fullMessage.slice(0, 500),
          authorName: String(c.commit?.author?.name || c.author?.login || 'Kontributor').slice(0, 60),
          authorLogin: c.author?.login ? String(c.author.login).slice(0, 40) : undefined,
          date: typeof c.commit?.author?.date === 'string' ? c.commit.author.date : '',
          htmlUrl: sanitizeGithubWebUrl(
            c.html_url,
            `${target.owner}/${target.repo}/commit/${sha}`,
          ),
        };
      });

      const headSha = commits[0]?.sha || '';
      let comparison: {
        aheadBy: number;
        behindBy: number;
        status: string;
        filesChanged: number;
      } | null = null;

      if (sinceSha && headSha && sinceSha !== headSha) {
        try {
          const compareUrl = `https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/compare/${encodeURIComponent(sinceSha)}...${encodeURIComponent(resolvedBranch)}`;
          const cmpRes = await fetch(compareUrl, {
            headers,
            signal: AbortSignal.timeout(6000),
          });
          if (cmpRes.ok) {
            const cmpJson = (await cmpRes.json()) as {
              ahead_by?: number;
              behind_by?: number;
              status?: string;
              files?: Array<unknown>;
            };
            comparison = {
              aheadBy: Math.max(0, Number(cmpJson.ahead_by) || 0),
              behindBy: Math.max(0, Number(cmpJson.behind_by) || 0),
              status: typeof cmpJson.status === 'string' ? cmpJson.status : 'ahead',
              filesChanged: Array.isArray(cmpJson.files) ? cmpJson.files.length : 0,
            };
          }
        } catch {
          // Compare is optional; commit list still tells the user head SHA changed
        }
      }

      const remainingHeader = commitsRes.headers.get('x-ratelimit-remaining');
      const limitHeader = commitsRes.headers.get('x-ratelimit-limit');

      res.json({
        repo: {
          owner: target.owner,
          repo: target.repo,
          fullName: repoJson.full_name || `${target.owner}/${target.repo}`,
          defaultBranch: repoJson.default_branch || 'main',
          isPrivate: Boolean(repoJson.private),
          htmlUrl: sanitizeGithubWebUrl(repoJson.html_url, `${target.owner}/${target.repo}`),
          pushedAt: repoJson.pushed_at || '',
        },
        branch: resolvedBranch,
        headSha,
        shortSha: headSha.slice(0, 7),
        commits,
        comparison,
        rateLimit: {
          remaining: remainingHeader !== null ? Number(remainingHeader) : null,
          limit: limitHeader !== null ? Number(limitHeader) : null,
        },
        checkedAt: new Date().toISOString(),
      });
    } catch {
      res.status(502).json({ error: 'Gagal menghubungi GitHub API. Periksa koneksi internet server.' });
    }
  });

  const server = http.createServer(app);

  interface ChatWsClient {
    ws: WebSocket;
    uid: string;
    displayName: string;
    roomId: string;
    isAlive: boolean;
  }

  const chatRooms = new Map<string, Set<ChatWsClient>>();
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });

  function broadcastPresence(roomId: string) {
    const clients = chatRooms.get(roomId);
    if (!clients) return;
    const uniqueUsers = new Map<string, string>();
    for (const c of clients) {
      if (c.ws.readyState === WebSocket.OPEN) {
        uniqueUsers.set(c.uid, c.displayName);
      }
    }
    const payload = JSON.stringify({
      type: 'presence:state',
      roomId,
      members: Array.from(uniqueUsers.entries()).map(([uid, displayName]) => ({
        uid,
        displayName,
      })),
    });
    for (const c of clients) {
      if (c.ws.readyState === WebSocket.OPEN) {
        c.ws.send(payload);
      }
    }
  }

  function removeClientFromRoom(client: ChatWsClient | null) {
    if (!client || !client.roomId) return;
    const set = chatRooms.get(client.roomId);
    if (!set) return;
    set.delete(client);
    if (set.size === 0) {
      chatRooms.delete(client.roomId);
    } else {
      broadcastPresence(client.roomId);
    }
  }

  const heartbeatInterval = setInterval(() => {
    for (const set of chatRooms.values()) {
      for (const client of set) {
        if (!client.isAlive) {
          client.ws.terminate();
          continue;
        }
        client.isAlive = false;
        client.ws.ping();
      }
    }
  }, 30_000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  wss.on('connection', (ws) => {
    let session: ChatWsClient | null = null;

    ws.on('pong', () => {
      if (session) session.isAlive = true;
    });

    ws.on('message', async (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      if (msg.type === 'auth') {
        const idToken = typeof msg.idToken === 'string' ? msg.idToken.trim() : '';
        const roomId = typeof msg.roomId === 'string' ? msg.roomId.trim() : '';
        const rawName = typeof msg.displayName === 'string' ? msg.displayName.trim() : '';
        const displayName = rawName.replace(/[\r\n<>]/g, ' ').slice(0, 50) || 'Anggota Keluarga';

        if (!/^[a-zA-Z0-9_-]{4,64}$/.test(roomId)) {
          ws.send(JSON.stringify({ type: 'error', message: 'Kode ruang tidak valid.' }));
          return;
        }

        const verified = await verifyFirebaseIdToken(`Bearer ${idToken}`);
        if (!verified || !verified.emailVerified) {
          ws.send(JSON.stringify({ type: 'error', message: 'Sesi akun tidak valid.' }));
          ws.close(1008, 'Unauthorized');
          return;
        }

        if (session) {
          removeClientFromRoom(session);
        }

        session = {
          ws,
          uid: verified.uid,
          displayName,
          roomId,
          isAlive: true,
        };

        let set = chatRooms.get(roomId);
        if (!set) {
          set = new Set();
          chatRooms.set(roomId, set);
        }
        if (set.size >= 40) {
          ws.send(JSON.stringify({ type: 'error', message: 'Ruang sedang penuh.' }));
          return;
        }
        set.add(session);
        broadcastPresence(roomId);
        return;
      }

      if (!session) return;

      if (msg.type === 'typing') {
        const isTyping = Boolean(msg.isTyping);
        const set = chatRooms.get(session.roomId);
        if (!set) return;
        const payload = JSON.stringify({
          type: 'typing:update',
          roomId: session.roomId,
          uid: session.uid,
          displayName: session.displayName,
          isTyping,
        });
        for (const peer of set) {
          if (peer !== session && peer.ws.readyState === WebSocket.OPEN) {
            peer.ws.send(payload);
          }
        }
      } else if (msg.type === 'ping_message') {
        const set = chatRooms.get(session.roomId);
        if (!set) return;
        const payload = JSON.stringify({
          type: 'chat:ping',
          roomId: session.roomId,
          uid: session.uid,
          displayName: session.displayName,
        });
        for (const peer of set) {
          if (peer !== session && peer.ws.readyState === WebSocket.OPEN) {
            peer.ws.send(payload);
          }
        }
      }
    });

    ws.on('close', () => {
      removeClientFromRoom(session);
      session = null;
    });

    ws.on('error', () => {
      removeClientFromRoom(session);
      session = null;
    });
  });

  server.on('upgrade', (req, socket, head) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://localhost');
      if (reqUrl.pathname === '/ws/chat') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
      } else if (reqUrl.pathname === '/__vite_ws') {
        // Handled by Vite's attached WebSocket listener
        return;
      } else {
        socket.destroy();
      }
    } catch {
      socket.destroy();
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
        ws: {
          server,
          path: '/__vite_ws',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });

  const cleanupWaSessions = () => {
    for (const session of waUserSessions.values()) {
      session.manualDisconnect = true;
      if (session.reconnectTimer) {
        clearTimeout(session.reconnectTimer);
        session.reconnectTimer = null;
      }
      try {
        void session.sock?.end(undefined);
      } catch {
        // ignore shutdown cleanup errors
      }
    }
  };
  process.once('SIGTERM', cleanupWaSessions);
  process.once('SIGINT', cleanupWaSessions);
}

void startServer();
