import type { Express, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { checkSharedRateLimit } from '../utils.ts';

export type MonthlySummaryTone = 'hemat' | 'seimbang' | 'waspada' | 'defisit';

export interface MonthlyAiSummaryResponse {
  headline: string;
  statusTone: MonthlySummaryTone;
  narrative: string;
  keyFindings: string[];
  actionTips: string[];
  generatedAt: string;
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\r\n`]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function clampNumber(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n);
}

function sanitizeCategoryList(raw: unknown, maxItems = 8) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, maxItems)
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const category = clampString(obj.category, 60);
      if (!category) return null;
      return {
        category,
        spent: Math.max(0, clampNumber(obj.spent)),
        count: Math.max(0, clampNumber(obj.count)),
        sharePct: Number.isFinite(Number(obj.sharePct))
          ? Math.round(Number(obj.sharePct) * 10) / 10
          : 0,
        budgetLimit: Math.max(0, clampNumber(obj.budgetLimit)),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
}

function sanitizeHighlights(raw: unknown, maxItems = 6) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, maxItems)
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const description = clampString(obj.description, 80);
      if (!description) return null;
      return {
        description,
        category: clampString(obj.category, 50),
        amount: Math.max(0, clampNumber(obj.amount)),
        date: clampString(obj.date, 20),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
}

function sanitizeMembers(raw: unknown, maxItems = 6) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, maxItems)
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const member = clampString(obj.member, 40);
      if (!member) return null;
      return {
        member,
        expense: Math.max(0, clampNumber(obj.expense)),
        income: Math.max(0, clampNumber(obj.income)),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
}

function normalizeTone(raw: unknown, fallbackNet: number): MonthlySummaryTone {
  if (raw === 'hemat' || raw === 'seimbang' || raw === 'waspada' || raw === 'defisit') {
    return raw;
  }
  return fallbackNet < 0 ? 'defisit' : 'seimbang';
}

export function registerMonthlyAiSummaryRoute(
  app: Express,
  verifyAuth: (
    authHeader: string | undefined,
  ) => Promise<{ uid: string; emailVerified: boolean } | null>,
): void {
  app.post('/api/monthly-ai-summary', async (req: Request, res: Response) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }

    const authUser = await verifyAuth(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({
        error: 'Sesi login tidak valid. Silakan masuk ulang terlebih dahulu.',
      });
      return;
    }

    const rate = checkSharedRateLimit(`monthly_ai_uid:${authUser.uid}`, 12, 60_000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan ringkasan AI. Tunggu ${rate.retryAfterSec} detik.`,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Ringkasan AI belum aktif karena GEMINI_API_KEY belum tersedia di Settings > Secrets.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const monthLabel = clampString(body.monthLabel, 40) || 'bulan berjalan';
    const monthKey = clampString(body.monthKey, 10);
    const totalIncome = Math.max(0, clampNumber(body.monthIncome));
    const totalExpense = Math.max(0, clampNumber(body.monthExpense));
    const netCashflow = totalIncome - totalExpense;
    const prevMonthExpense = Math.max(0, clampNumber(body.prevMonthExpense));
    const totalBalanceNow = clampNumber(body.totalBalanceNow);
    const unpaidRemindersTotal = Math.max(0, clampNumber(body.unpaidRemindersTotal));
    const incomeTxCount = Math.max(0, clampNumber(body.incomeTxCount));
    const expenseTxCount = Math.max(0, clampNumber(body.expenseTxCount));
    const isCurrentMonth = Boolean(body.isCurrentMonth);
    const daysRemaining = Math.max(0, Math.min(31, clampNumber(body.daysRemaining)));

    const payload = {
      monthKey,
      monthLabel,
      isCurrentMonth,
      daysRemaining,
      totalBalanceNow,
      totalIncome,
      totalExpense,
      netCashflow,
      prevMonthExpense,
      incomeTxCount,
      expenseTxCount,
      unpaidRemindersTotal,
      savingsRatePct:
        totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 1000) / 10 : 0,
      topExpenseCategories: sanitizeCategoryList(body.topExpenseCategories, 8),
      topExpenses: sanitizeHighlights(body.topExpenses, 6),
      memberBreakdown: sanitizeMembers(body.memberBreakdown, 6),
    };

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'Anda adalah analis keuangan keluarga Indonesia yang hangat, lugas, dan akurat terhadap angka. ' +
          'Selalu gunakan format Rupiah Indonesia (contoh: Rp 1.500.000) dan bahasa Indonesia natural yang mudah dipahami keluarga. ' +
          'Jangan mengarang angka yang tidak ada pada data. Berikan analisis singkat yang langsung bisa ditindaklanjuti.',
        input:
          `Buatkan ringkasan analisis keuangan bulanan untuk periode ${monthLabel} berdasarkan data transaksi nyata berikut:\n` +
          JSON.stringify(payload) +
          '\n\nTuliskan:\n' +
          '1. headline: 1 kalimat pendek (maks 12 kata) merangkum kondisi kas bulan ini.\n' +
          '2. statusTone: pilih salah satu dari "hemat", "seimbang", "waspada", atau "defisit".\n' +
          '3. narrative: 2–3 kalimat analisis utama yang menyebut rasio tabungan/surplus atau defisit, perbandingan dengan bulan lalu (jika prevMonthExpense > 0), dan kategori pengeluaran terbesar.\n' +
          '4. keyFindings: tepat 3 temuan singkat (masing-masing maks 18 kata) berbasis angka data.\n' +
          '5. actionTips: tepat 3 langkah praktis yang bisa dilakukan bulan ini/berikutnya (masing-masing maks 18 kata).',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              headline: { type: 'string' },
              statusTone: {
                type: 'string',
                enum: ['hemat', 'seimbang', 'waspada', 'defisit'],
              },
              narrative: { type: 'string' },
              keyFindings: {
                type: 'array',
                items: { type: 'string' },
              },
              actionTips: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: ['headline', 'statusTone', 'narrative', 'keyFindings', 'actionTips'],
          },
        },
      });

      const rawText = (interaction.output_text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Layanan AI tidak mengembalikan teks analisis. Coba perbarui kembali.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        headline?: unknown;
        statusTone?: unknown;
        narrative?: unknown;
        keyFindings?: unknown;
        actionTips?: unknown;
      };

      const result: MonthlyAiSummaryResponse = {
        headline:
          clampString(parsed.headline, 120) || `Ringkasan Keuangan ${monthLabel}`,
        statusTone: normalizeTone(parsed.statusTone, netCashflow),
        narrative: clampString(parsed.narrative, 900),
        keyFindings: Array.isArray(parsed.keyFindings)
          ? parsed.keyFindings
              .slice(0, 4)
              .map((x) => clampString(x, 180))
              .filter(Boolean)
          : [],
        actionTips: Array.isArray(parsed.actionTips)
          ? parsed.actionTips
              .slice(0, 4)
              .map((x) => clampString(x, 180))
              .filter(Boolean)
          : [],
        generatedAt: new Date().toISOString(),
      };

      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const lower = msg.toLowerCase();
      if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
        res.status(429).json({
          error: 'Kuota layanan AI sedang penuh. Coba lagi beberapa saat lagi.',
        });
        return;
      }
      if (lower.includes('api_key_invalid') || lower.includes('403') || lower.includes('permission_denied')) {
        res.status(403).json({
          error: 'Kunci API Gemini perlu diperiksa di Settings > Secrets.',
        });
        return;
      }
      res.status(500).json({
        error: 'Gagal menghasilkan ringkasan AI bulanan saat ini. Silakan coba lagi.',
      });
    }
  });
}
