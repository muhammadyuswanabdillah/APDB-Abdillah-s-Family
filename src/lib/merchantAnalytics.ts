import { TransactionItem } from '../types/finance';

export interface MerchantStatRow {
  merchantKey: string;
  merchantName: string;
  primaryCategory: string;
  totalAmount: number;
  prevMonthAmount: number;
  diffAmount: number;
  diffPct: number | null;
  visitCount: number;
  avgTicket: number;
  sharePct: number;
  lastDate: string;
}

const KNOWN_MERCHANTS: ReadonlyArray<{ pattern: RegExp; label: string }> = [
  { pattern: /\bindomaret\b/i, label: 'Indomaret' },
  { pattern: /\balfamart\b/i, label: 'Alfamart' },
  { pattern: /\balfamidi\b/i, label: 'Alfamidi' },
  { pattern: /\bsuper\s?indo\b/i, label: 'Super Indo' },
  { pattern: /\bhypermart\b/i, label: 'Hypermart' },
  { pattern: /\btransmart\b/i, label: 'Transmart' },
  { pattern: /\bshopee\s?food\b/i, label: 'ShopeeFood' },
  { pattern: /\bshopee\b/i, label: 'Shopee' },
  { pattern: /\btokopedia\b/i, label: 'Tokopedia' },
  { pattern: /\blazada\b/i, label: 'Lazada' },
  { pattern: /\bblibli\b/i, label: 'Blibli' },
  { pattern: /\btiktok\s?shop\b/i, label: 'TikTok Shop' },
  { pattern: /\bgofood\b/i, label: 'GoFood' },
  { pattern: /\bgocar\b/i, label: 'GoCar' },
  { pattern: /\bgoride\b/i, label: 'GoRide' },
  { pattern: /\bgojek\b/i, label: 'Gojek' },
  { pattern: /\bgrab\s?food\b/i, label: 'GrabFood' },
  { pattern: /\bgrab\b/i, label: 'Grab' },
  { pattern: /\bpertamina|pertalite|pertamax|mypertamina|spbu\b/i, label: 'Pertamina / SPBU' },
  { pattern: /\bshell\b/i, label: 'Shell' },
  { pattern: /\bpln|token listrik|listrik\b/i, label: 'PLN' },
  { pattern: /\bindihome\b/i, label: 'IndiHome' },
  { pattern: /\bbiznet\b/i, label: 'Biznet' },
  { pattern: /\bmyrepublic\b/i, label: 'MyRepublic' },
  { pattern: /\btelkomsel\b/i, label: 'Telkomsel' },
  { pattern: /\bxl\s?axiata|myxl\b/i, label: 'XL' },
  { pattern: /\bby\.?u\b/i, label: 'by.U' },
  { pattern: /\bpdam\b/i, label: 'PDAM' },
  { pattern: /\bbpjs\b/i, label: 'BPJS' },
  { pattern: /\bkai|kereta api|commuter|krl\b/i, label: 'KAI / KRL' },
  { pattern: /\bmrt\b/i, label: 'MRT' },
  { pattern: /\blrt\b/i, label: 'LRT' },
  { pattern: /\bparkir\b/i, label: 'Parkir' },
  { pattern: /\bpasar\b/i, label: 'Pasar Tradisional' },
  { pattern: /\bapotek|kimia farma|century|k-?24\b/i, label: 'Apotek' },
  { pattern: /\bkopi kenangan|janji jiwa|fore|starbucks|kopi\b/i, label: 'Kedai Kopi' },
  { pattern: /\bwarung|warteg|rumah makan|rm\b/i, label: 'Warung / RM' },
  { pattern: /\bmcd|mcdonald|kfc|hokben|mie gacoan|mixue\b/i, label: 'Resto Cepat Saji' },
  { pattern: /\bnetflix|spotify|youtube premium|disney\+?\b/i, label: 'Langganan Hiburan' },
  { pattern: /\bbank|kpr|angsuran\b/i, label: 'Bank / Cicilan' },
];

const NOISE_PREFIXES =
  /^(?:beli|bayar|belanja|pembelian|pembayaran|top\s?up|isi|tagihan|setor|transfer|tf|qris|order|pesan|via|di|ke)\s+/i;

function titleCase(text: string): string {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

export function extractMerchantLabel(tx: TransactionItem): string {
  const haystack = `${tx.description} ${tx.subCategory || ''}`.trim();
  for (const known of KNOWN_MERCHANTS) {
    if (known.pattern.test(haystack)) {
      return known.label;
    }
  }

  let cleaned = tx.description
    .replace(/[#@]\S+/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/\b\d{1,3}(?:[.,]\d{3})+\b/g, '')
    .replace(/\b(?:rp|idr)\.?\s*\d+\b/gi, '')
    .replace(/[^\p{L}\p{N}\s&/-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  for (let i = 0; i < 2; i += 1) {
    cleaned = cleaned.replace(NOISE_PREFIXES, '').trim();
  }

  const tokens = cleaned.split(/\s+/).filter((t) => t.length >= 2);
  if (tokens.length === 0) {
    return tx.category || 'Lainnya';
  }
  const picked = tokens.slice(0, 2).join(' ');
  return titleCase(picked).slice(0, 32);
}

export function computeMerchantAnalytics(params: {
  transactions: TransactionItem[];
  monthKey: string;
  prevMonthKey: string;
  limit?: number;
}): {
  rows: MerchantStatRow[];
  totalSpent: number;
  uniqueMerchants: number;
  topMerchant: MerchantStatRow | null;
} {
  const { transactions, monthKey, prevMonthKey, limit = 12 } = params;
  const currentExpenses = transactions.filter(
    (t) => t.type === 'expense' && t.transactionDate.startsWith(monthKey),
  );
  const prevExpenses = transactions.filter(
    (t) => t.type === 'expense' && t.transactionDate.startsWith(prevMonthKey),
  );

  const prevTotals = new Map<string, number>();
  for (const tx of prevExpenses) {
    const label = extractMerchantLabel(tx);
    const key = label.toLowerCase();
    prevTotals.set(key, (prevTotals.get(key) || 0) + tx.amount);
  }

  interface Agg {
    name: string;
    total: number;
    count: number;
    lastDate: string;
    categoryCounts: Map<string, number>;
  }

  const currAgg = new Map<string, Agg>();
  let totalSpent = 0;

  for (const tx of currentExpenses) {
    totalSpent += tx.amount;
    const label = extractMerchantLabel(tx);
    const key = label.toLowerCase();
    const existing = currAgg.get(key) || {
      name: label,
      total: 0,
      count: 0,
      lastDate: tx.transactionDate,
      categoryCounts: new Map<string, number>(),
    };
    existing.total += tx.amount;
    existing.count += 1;
    if (tx.transactionDate > existing.lastDate) existing.lastDate = tx.transactionDate;
    existing.categoryCounts.set(
      tx.category,
      (existing.categoryCounts.get(tx.category) || 0) + tx.amount,
    );
    currAgg.set(key, existing);
  }

  const rows: MerchantStatRow[] = Array.from(currAgg.entries())
    .map(([key, agg]) => {
      let primaryCategory = 'Lainnya';
      let topCatAmt = -1;
      for (const [cat, amt] of agg.categoryCounts.entries()) {
        if (amt > topCatAmt) {
          topCatAmt = amt;
          primaryCategory = cat;
        }
      }
      const prevMonthAmount = prevTotals.get(key) || 0;
      const diffAmount = agg.total - prevMonthAmount;
      const diffPct = prevMonthAmount > 0 ? (diffAmount / prevMonthAmount) * 100 : null;
      return {
        merchantKey: key,
        merchantName: agg.name,
        primaryCategory,
        totalAmount: agg.total,
        prevMonthAmount,
        diffAmount,
        diffPct,
        visitCount: agg.count,
        avgTicket: Math.round(agg.total / Math.max(1, agg.count)),
        sharePct: totalSpent > 0 ? (agg.total / totalSpent) * 100 : 0,
        lastDate: agg.lastDate,
      };
    })
    .sort((a, b) => b.totalAmount - a.totalAmount);

  return {
    rows: rows.slice(0, limit),
    totalSpent,
    uniqueMerchants: rows.length,
    topMerchant: rows[0] || null,
  };
}
