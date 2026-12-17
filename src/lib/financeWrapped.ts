import { formatMonthLabel, formatRupiah, shiftMonthKey } from './constants';
import {
  SavingsGoal,
  SinkingFundEnvelope,
  TransactionItem,
} from '../types/finance';

export interface WrappedCategoryStat {
  category: string;
  count: number;
  amount: number;
}

export interface MonthlyWrappedData {
  monthKey: string;
  monthLabel: string;
  prevMonthLabel: string;
  familyName: string;
  txCount: number;
  incomeTotal: number;
  expenseTotal: number;
  netCashflow: number;
  savingRatePct: number;
  topFrequencyCategories: WrappedCategoryStat[];
  topAmountCategory: WrappedCategoryStat | null;
  quietestWeekday: { label: string; total: number; avgPerTxDay: number } | null;
  busiestWeekday: { label: string; total: number } | null;
  peakHourWindow: string | null;
  noSpendDayCount: number;
  prevExpenseTotal: number;
  expenseDeltaAmount: number;
  expenseDeltaPct: number | null;
  biggestSavingCategory: { category: string; savedAmount: number } | null;
  biggestIncreaseCategory: { category: string; addedAmount: number } | null;
  totalGoalSaved: number;
  totalGoalTarget: number;
  totalSinkingSaved: number;
  topGoalTitle: string | null;
  appreciationHeadline: string;
  appreciationNote: string;
}

const WEEKDAY_NAMES_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

function getWeekdayIdx(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return 0;
  return new Date(y, m - 1, d).getDay();
}

export function buildMonthlyWrappedData(params: {
  monthKey: string;
  familyName: string;
  transactions: TransactionItem[];
  goals?: SavingsGoal[];
  sinkingFunds?: SinkingFundEnvelope[];
}): MonthlyWrappedData {
  const prevMonthKey = shiftMonthKey(params.monthKey, -1);
  const monthTxs = params.transactions.filter((t) =>
    t.transactionDate.startsWith(params.monthKey),
  );
  const prevMonthTxs = params.transactions.filter((t) =>
    t.transactionDate.startsWith(prevMonthKey),
  );

  const monthExpenses = monthTxs.filter((t) => t.type === 'expense');
  const monthIncomes = monthTxs.filter((t) => t.type === 'income');

  const incomeTotal = monthIncomes.reduce((s, t) => s + t.amount, 0);
  const expenseTotal = monthExpenses.reduce((s, t) => s + t.amount, 0);
  const netCashflow = incomeTotal - expenseTotal;
  const savingRatePct =
    incomeTotal > 0 ? Math.max(-100, Math.round((netCashflow / incomeTotal) * 100)) : 0;

  // Category frequency & spend totals
  const catMap = new Map<string, { count: number; amount: number }>();
  for (const tx of monthExpenses) {
    const cur = catMap.get(tx.category) || { count: 0, amount: 0 };
    cur.count += 1;
    cur.amount += tx.amount;
    catMap.set(tx.category, cur);
  }
  const catStats: WrappedCategoryStat[] = Array.from(catMap.entries()).map(
    ([category, v]) => ({ category, count: v.count, amount: v.amount }),
  );
  const topFrequencyCategories = [...catStats]
    .sort((a, b) => b.count - a.count || b.amount - a.amount)
    .slice(0, 3);
  const topAmountCategory =
    [...catStats].sort((a, b) => b.amount - a.amount)[0] || null;

  // Weekday spending analysis
  const weekdayBuckets = Array.from({ length: 7 }, (_, i) => ({
    label: WEEKDAY_NAMES_ID[i],
    total: 0,
    txDates: new Set<string>(),
  }));
  const activeDatesWithSpend = new Set<string>();
  const hourCounts = new Map<number, number>();

  for (const tx of monthExpenses) {
    const wd = getWeekdayIdx(tx.transactionDate);
    weekdayBuckets[wd].total += tx.amount;
    weekdayBuckets[wd].txDates.add(tx.transactionDate);
    activeDatesWithSpend.add(tx.transactionDate);

    const createdDate = tx.createdAt?.toDate?.();
    if (createdDate && !Number.isNaN(createdDate.getTime())) {
      const hr = createdDate.getHours();
      hourCounts.set(hr, (hourCounts.get(hr) || 0) + 1);
    }
  }

  const activeWeekdays = weekdayBuckets.filter((b) => b.total > 0);
  const quietestBucket =
    weekdayBuckets.find((b) => b.total === 0) ||
    [...activeWeekdays].sort((a, b) => a.total - b.total)[0] ||
    null;
  const busiestBucket =
    [...activeWeekdays].sort((a, b) => b.total - a.total)[0] || null;

  let peakHourWindow: string | null = null;
  if (hourCounts.size > 0) {
    const topHour = Array.from(hourCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (typeof topHour === 'number') {
      const nextHour = (topHour + 1) % 24;
      peakHourWindow = `${String(topHour).padStart(2, '0')}:00–${String(nextHour).padStart(2, '0')}:00`;
    }
  }

  // Days in month without expenses (up to today if current month)
  const y = Number(params.monthKey.slice(0, 4));
  const m = Number(params.monthKey.slice(5, 7));
  const today = new Date();
  const isThisMonth =
    today.getFullYear() === y && today.getMonth() + 1 === m;
  const daysElapsed = isThisMonth
    ? today.getDate()
    : new Date(y, m, 0).getDate();
  const noSpendDayCount = Math.max(0, daysElapsed - activeDatesWithSpend.size);

  // Previous month comparison
  const prevExpenses = prevMonthTxs.filter((t) => t.type === 'expense');
  const prevExpenseTotal = prevExpenses.reduce((s, t) => s + t.amount, 0);
  const expenseDeltaAmount = expenseTotal - prevExpenseTotal;
  const expenseDeltaPct =
    prevExpenseTotal > 0
      ? Math.round(((expenseTotal - prevExpenseTotal) / prevExpenseTotal) * 100)
      : null;

  const prevCatMap = new Map<string, number>();
  for (const tx of prevExpenses) {
    prevCatMap.set(tx.category, (prevCatMap.get(tx.category) || 0) + tx.amount);
  }
  const allCats = new Set([...catMap.keys(), ...prevCatMap.keys()]);
  let biggestSavingCategory: { category: string; savedAmount: number } | null = null;
  let biggestIncreaseCategory: { category: string; addedAmount: number } | null = null;
  for (const cat of allCats) {
    const curAmt = catMap.get(cat)?.amount || 0;
    const prevAmt = prevCatMap.get(cat) || 0;
    const diff = curAmt - prevAmt;
    if (diff < 0 && (!biggestSavingCategory || Math.abs(diff) > biggestSavingCategory.savedAmount)) {
      biggestSavingCategory = { category: cat, savedAmount: Math.abs(diff) };
    }
    if (diff > 0 && (!biggestIncreaseCategory || diff > biggestIncreaseCategory.addedAmount)) {
      biggestIncreaseCategory = { category: cat, addedAmount: diff };
    }
  }

  // Savings goals & sinking funds appreciation
  const goals = params.goals || [];
  const sinkingFunds = params.sinkingFunds || [];
  const totalGoalSaved = goals.reduce((s, g) => s + g.savedAmount, 0);
  const totalGoalTarget = goals.reduce((s, g) => s + g.targetAmount, 0);
  const totalSinkingSaved = sinkingFunds.reduce((s, sf) => s + sf.savedAmount, 0);
  const topGoal = [...goals].sort((a, b) => b.savedAmount - a.savedAmount)[0] || null;

  let appreciationHeadline = 'Terus Jaga Konsistensi Keuangan Keluarga!';
  let appreciationNote =
    'Setiap catatan kecil yang rapi membantu keluarga mengambil keputusan lebih tenang.';
  if (monthTxs.length === 0) {
    appreciationHeadline = `Bulan ${formatMonthLabel(params.monthKey)} Masih Kosong`;
    appreciationNote =
      'Mulai catat pemasukan dan pengeluaran harian untuk membuka analisis Keuangan Wrapped keluarga Anda.';
  } else if (netCashflow > 0 && savingRatePct >= 20) {
    appreciationHeadline = `Luar Biasa! Saving Rate ${savingRatePct}% Tercapai`;
    appreciationNote = `${params.familyName} berhasil menyisihkan ${formatRupiah(netCashflow)} bersih bulan ini. Pertahankan ritme sehat ini!`;
  } else if (expenseDeltaPct !== null && expenseDeltaPct < 0) {
    appreciationHeadline = `Pengeluaran Turun ${Math.abs(expenseDeltaPct)}% vs Bulan Lalu`;
    appreciationNote = `Keluarga berhasil menekan pengeluaran sebesar ${formatRupiah(Math.abs(expenseDeltaAmount))} dibanding ${formatMonthLabel(prevMonthKey)}.`;
  } else if (noSpendDayCount >= 10) {
    appreciationHeadline = `Hebat! ${noSpendDayCount} Hari Bebas Pengeluaran`;
    appreciationNote = `Kebiasaan menahan belanja impulsif membuat arus kas ${params.familyName} jauh lebih terkendali.`;
  }

  return {
    monthKey: params.monthKey,
    monthLabel: formatMonthLabel(params.monthKey),
    prevMonthLabel: formatMonthLabel(prevMonthKey),
    familyName: params.familyName,
    txCount: monthTxs.length,
    incomeTotal,
    expenseTotal,
    netCashflow,
    savingRatePct,
    topFrequencyCategories,
    topAmountCategory,
    quietestWeekday: quietestBucket
      ? {
          label: quietestBucket.label,
          total: quietestBucket.total,
          avgPerTxDay:
            quietestBucket.txDates.size > 0
              ? Math.round(quietestBucket.total / quietestBucket.txDates.size)
              : 0,
        }
      : null,
    busiestWeekday: busiestBucket
      ? { label: busiestBucket.label, total: busiestBucket.total }
      : null,
    peakHourWindow,
    noSpendDayCount,
    prevExpenseTotal,
    expenseDeltaAmount,
    expenseDeltaPct,
    biggestSavingCategory,
    biggestIncreaseCategory,
    totalGoalSaved,
    totalGoalTarget,
    totalSinkingSaved,
    topGoalTitle: topGoal ? topGoal.title : null,
    appreciationHeadline,
    appreciationNote,
  };
}

export function buildWrappedShareText(data: MonthlyWrappedData): string {
  const topFreq = data.topFrequencyCategories[0]
    ? `${data.topFrequencyCategories[0].category} (${data.topFrequencyCategories[0].count}x)`
    : '-';
  const deltaLine =
    data.expenseDeltaPct !== null
      ? `• Perbandingan ${data.prevMonthLabel}: ${data.expenseDeltaPct >= 0 ? '+' : ''}${data.expenseDeltaPct}% (${formatRupiah(data.expenseDeltaAmount)})`
      : `• Perbandingan ${data.prevMonthLabel}: Belum ada pembanding`;

  return [
    `*Keuangan Wrapped — ${data.familyName} (${data.monthLabel})*`,
    `• Total Transaksi: ${data.txCount} catatan`,
    `• Pemasukan: ${formatRupiah(data.incomeTotal)}`,
    `• Pengeluaran: ${formatRupiah(data.expenseTotal)}`,
    `• Arus Kas Bersih: *${formatRupiah(data.netCashflow)}* (${data.savingRatePct}% saving rate)`,
    `• Kategori Tersering: ${topFreq}`,
    `• Hari Paling Hemat: ${data.quietestWeekday?.label || '-'} (${data.noSpendDayCount} hari tanpa pengeluaran)`,
    deltaLine,
    `• Total Tabungan & Dana Cadangan: ${formatRupiah(data.totalGoalSaved + data.totalSinkingSaved)}`,
    '',
    `_${data.appreciationHeadline}_`,
  ].join('\n');
}
