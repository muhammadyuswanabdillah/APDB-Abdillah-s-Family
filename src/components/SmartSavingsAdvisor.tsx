import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Loader2,
  PiggyBank,
  Plus,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import { formatMonthLabel, formatRupiah, shiftMonthKey } from '../lib/constants';
import {
  STAT_STRIP_VIEWPORT,
  staggerListVariants,
} from '../lib/motionPresets';
import { OverviewStatCardShell, OverviewStatTile } from './OverviewStatMotion';
import { CategoryBudget, TransactionItem, TransactionType } from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';

type SavingGoalFocus = 'seimbang' | 'agresif' | 'dana_darurat' | 'pendidikan';

interface SmartSavingsRecommendation {
  title: string;
  category: string;
  priority: 'tinggi' | 'sedang' | 'cepat';
  currentMonthlySpend: number;
  targetMonthlySpend: number;
  potentialMonthlySavings: number;
  suggestedBudgetLimit: number;
  actionStep: string;
}

interface SmartSavingsResponse {
  goalFocus: SavingGoalFocus;
  headline: string;
  healthStatus: 'sehat' | 'waspada' | 'boros';
  estimatedMonthlySavings: number;
  estimatedAnnualSavings: number;
  patternObservations: string[];
  recommendations: SmartSavingsRecommendation[];
  thirtyDayChallenge: string;
}

interface SmartSavingsAdvisorProps {
  monthKey: string;
  familyName?: string;
  transactions: TransactionItem[];
  monthTransactions: TransactionItem[];
  budgets: CategoryBudget[];
  isCompact?: boolean;
  onApplyBudgetSuggestion?: (
    category: string,
    monthlyLimit: number,
    existingId?: string,
  ) => Promise<void>;
  onOpenNewTransaction?: (type?: TransactionType) => void;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const FOCUS_OPTIONS: Array<{ id: SavingGoalFocus; label: string }> = [
  { id: 'seimbang', label: 'Seimbang' },
  { id: 'agresif', label: 'Hemat Ketat' },
  { id: 'dana_darurat', label: 'Dana Darurat' },
  { id: 'pendidikan', label: 'Pendidikan Anak' },
];

const PRIORITY_LABEL: Record<SmartSavingsRecommendation['priority'], string> = {
  tinggi: 'Prioritas Tinggi',
  cepat: 'Hemat Cepat',
  sedang: 'Prioritas Sedang',
};

const HEALTH_META: Record<
  SmartSavingsResponse['healthStatus'],
  { label: string; tone: string }
> = {
  sehat: {
    label: 'Pola Terkendali',
    tone: 'text-emerald-700 dark:text-emerald-400',
  },
  waspada: {
    label: 'Perlu Penyesuaian',
    tone: 'text-amber-600 dark:text-amber-400',
  },
  boros: {
    label: 'Perlu Penghematan Segera',
    tone: 'text-red-600 dark:text-red-400',
  },
};

export function SmartSavingsAdvisor({
  monthKey,
  familyName = 'Keluarga Saya',
  transactions,
  monthTransactions,
  budgets,
  isCompact = false,
  onApplyBudgetSuggestion,
  onOpenNewTransaction,
}: SmartSavingsAdvisorProps) {
  const shouldReduceMotion = useReducedMotion();
  const [goalFocus, setGoalFocus] = useState<SavingGoalFocus>('seimbang');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SmartSavingsResponse | null>(null);
  const [appliedCategories, setAppliedCategories] = useState<Record<string, number>>({});
  const [applyingCat, setApplyingCat] = useState<string | null>(null);

  // Clear stale analysis when user switches month so numbers stay aligned with the active period
  useEffect(() => {
    setResult(null);
    setError(null);
    setAppliedCategories({});
  }, [monthKey]);

  const prevMonthKey = useMemo(() => shiftMonthKey(monthKey, -1), [monthKey]);

  const patternSummary = useMemo(() => {
    const monthIncomeTx = monthTransactions.filter((t) => t.type === 'income');
    const monthExpenseTx = monthTransactions.filter((t) => t.type === 'expense');
    const prevMonthExpenseTx = transactions.filter(
      (t) => t.type === 'expense' && t.transactionDate.startsWith(prevMonthKey),
    );

    const monthIncome = monthIncomeTx.reduce((s, t) => s + t.amount, 0);
    const monthExpense = monthExpenseTx.reduce((s, t) => s + t.amount, 0);
    const prevMonthExpense = prevMonthExpenseTx.reduce((s, t) => s + t.amount, 0);
    const savingRatePct =
      monthIncome > 0 ? ((monthIncome - monthExpense) / monthIncome) * 100 : null;

    const budgetMap = new Map<string, { id: string; limit: number }>();
    budgets.forEach((b) => budgetMap.set(b.category, { id: b.id, limit: b.monthlyLimit }));

    const currCatMap = new Map<
      string,
      { spent: number; count: number; items: Array<{ desc: string; amount: number }> }
    >();
    let weekdaySpent = 0;
    let weekdayCount = 0;
    let weekendSpent = 0;
    let weekendCount = 0;

    const subCatMap = new Map<
      string,
      { subCategory: string; category: string; spent: number; count: number }
    >();

    monthExpenseTx.forEach((tx) => {
      const entry = currCatMap.get(tx.category) ?? { spent: 0, count: 0, items: [] };
      entry.spent += tx.amount;
      entry.count += 1;
      entry.items.push({ desc: tx.description, amount: tx.amount });
      currCatMap.set(tx.category, entry);

      // Parse YYYY-MM-DD in local calendar to determine weekend vs weekday accurately
      if (/^\d{4}-\d{2}-\d{2}$/.test(tx.transactionDate)) {
        const [y, m, d] = tx.transactionDate.split('-').map(Number);
        const dayOfWeek = new Date(y, m - 1, d).getDay();
        if (dayOfWeek === 0 || dayOfWeek === 6) {
          weekendSpent += tx.amount;
          weekendCount += 1;
        } else {
          weekdaySpent += tx.amount;
          weekdayCount += 1;
        }
      }

      if (tx.subCategory?.trim()) {
        const key = `${tx.category}::${tx.subCategory.trim()}`;
        const sub = subCatMap.get(key) ?? {
          subCategory: tx.subCategory.trim(),
          category: tx.category,
          spent: 0,
          count: 0,
        };
        sub.spent += tx.amount;
        sub.count += 1;
        subCatMap.set(key, sub);
      }
    });

    const prevCatMap = new Map<string, number>();
    prevMonthExpenseTx.forEach((tx) => {
      prevCatMap.set(tx.category, (prevCatMap.get(tx.category) ?? 0) + tx.amount);
    });

    const topCategories = Array.from(currCatMap.entries())
      .map(([category, info]) => {
        const prevSpent = prevCatMap.get(category) ?? 0;
        const momDeltaPct =
          prevSpent > 0 ? Math.round(((info.spent - prevSpent) / prevSpent) * 100) : null;
        const shareOfExpensePct =
          monthExpense > 0 ? Number(((info.spent / monthExpense) * 100).toFixed(1)) : 0;
        const topDescriptions = [...info.items]
          .sort((a, b) => b.amount - a.amount)
          .slice(0, 3)
          .map((it) => `${it.desc.slice(0, 35)} (${formatRupiah(it.amount)})`);

        return {
          category,
          spent: info.spent,
          prevSpent,
          momDeltaPct,
          shareOfExpensePct,
          count: info.count,
          budgetLimit: budgetMap.get(category)?.limit ?? 0,
          topDescriptions,
        };
      })
      .sort((a, b) => b.spent - a.spent);

    const subCategoryHotspots = Array.from(subCatMap.values())
      .sort((a, b) => b.spent - a.spent)
      .slice(0, 6);

    const frequencyHotspots = topCategories
      .filter((c) => c.count >= 3)
      .sort((a, b) => b.count - a.count)
      .slice(0, 4)
      .map((c) => ({
        category: c.category,
        count: c.count,
        totalSpent: c.spent,
        avgAmount: Math.round(c.spent / c.count),
      }));

    const biggestSurgeCategory =
      topCategories
        .filter((c) => c.prevSpent > 0 && c.spent > c.prevSpent)
        .sort((a, b) => b.spent - b.prevSpent - (a.spent - a.prevSpent))[0] ?? null;

    const highestFreqCategory = frequencyHotspots[0] ?? null;
    const weekendSharePct = monthExpense > 0 ? (weekendSpent / monthExpense) * 100 : 0;

    return {
      monthExpenseCount: monthExpenseTx.length,
      monthIncome,
      monthExpense,
      prevMonthExpense,
      savingRatePct,
      topCategories,
      subCategoryHotspots,
      frequencyHotspots,
      weekendVsWeekday: {
        weekdaySpent,
        weekdayCount,
        weekendSpent,
        weekendCount,
        weekendSharePct,
      },
      biggestSurgeCategory,
      highestFreqCategory,
      budgetMap,
    };
  }, [budgets, monthTransactions, prevMonthKey, transactions]);

  async function handleRunAnalysis(focusOverride?: SavingGoalFocus) {
    if (patternSummary.monthExpense === 0) return;
    const activeFocus = focusOverride ?? goalFocus;

    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      setError('Sesi login tidak valid. Silakan masuk ulang terlebih dahulu.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/smart-savings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          goalFocus: activeFocus,
          spendingContext: {
            familyName,
            monthLabel: formatMonthLabel(monthKey),
            prevMonthLabel: formatMonthLabel(prevMonthKey),
            monthIncome: patternSummary.monthIncome,
            monthExpense: patternSummary.monthExpense,
            prevMonthExpense: patternSummary.prevMonthExpense,
            savingRatePct:
              patternSummary.savingRatePct !== null
                ? Number(patternSummary.savingRatePct.toFixed(1))
                : null,
            weekendVsWeekday: {
              weekdaySpent: patternSummary.weekendVsWeekday.weekdaySpent,
              weekdayCount: patternSummary.weekendVsWeekday.weekdayCount,
              weekendSpent: patternSummary.weekendVsWeekday.weekendSpent,
              weekendCount: patternSummary.weekendVsWeekday.weekendCount,
              weekendSharePct: Number(
                patternSummary.weekendVsWeekday.weekendSharePct.toFixed(1),
              ),
            },
            topCategories: patternSummary.topCategories.slice(0, 9),
            subCategoryHotspots: patternSummary.subCategoryHotspots,
            frequencyHotspots: patternSummary.frequencyHotspots,
          },
        }),
      });

      const payload = (await res.json()) as SmartSavingsResponse & { error?: string };
      if (!res.ok) {
        throw new Error(payload.error || 'Gagal membuat saran penghematan AI.');
      }

      setResult(payload);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal menganalisis pola pengeluaran keluarga.',
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleApplyBudget(rec: SmartSavingsRecommendation) {
    if (!onApplyBudgetSuggestion || rec.suggestedBudgetLimit <= 0) return;
    setApplyingCat(rec.category);
    try {
      const existing = patternSummary.budgetMap.get(rec.category);
      await onApplyBudgetSuggestion(
        rec.category,
        rec.suggestedBudgetLimit,
        existing?.id,
      );
      setAppliedCategories((prev) => ({
        ...prev,
        [rec.category]: rec.suggestedBudgetLimit,
      }));
    } catch {
      setError(`Gagal menyimpan batas anggaran untuk ${rec.category}.`);
    } finally {
      setApplyingCat(null);
    }
  }

  const cardPadding = isCompact ? 'p-4 sm:p-5' : 'p-5 sm:p-6';

  return (
    <OverviewStatCardShell
      tone="brand"
      ariaLabelledBy="smart-savings-advisor-title"
      contentClassName={`${cardPadding} space-y-5`}
    >
      {/* Header + Focus Selector + Primary Trigger */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-line-subtle pb-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <PiggyBank className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
            <h2 id="smart-savings-advisor-title" className="text-base font-semibold text-ink">
              Saran Penghematan Cerdas (AI)
            </h2>
          </div>
          <p className="text-xs text-ink-subtle">
            Analisis pola belanja {formatMonthLabel(monthKey)} untuk menemukan potensi penghematan bulanan keluarga
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div
            className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg overflow-x-auto no-scrollbar max-w-full"
            role="group"
            aria-label="Fokus strategi penghematan"
          >
            {FOCUS_OPTIONS.map((opt) => {
              const active = goalFocus === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={loading}
                  aria-pressed={active}
                  onClick={() => {
                    setGoalFocus(opt.id);
                    if (result) void handleRunAnalysis(opt.id);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[32px] ${
                    active
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={loading || patternSummary.monthExpense === 0}
            onClick={() => void handleRunAnalysis()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>Menganalisis Pola...</span>
              </>
            ) : result ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                <span>Analisis Ulang</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Analisis Pola Pengeluaran (AI)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {patternSummary.monthExpense === 0 ? (
        <div className="py-6 text-center space-y-3">
          <p className="text-sm text-ink-subtle max-w-lg mx-auto">
            Belum ada catatan pengeluaran pada {formatMonthLabel(monthKey)} untuk dianalisis pola penghematannya oleh AI.
          </p>
          {onOpenNewTransaction && (
            <button
              type="button"
              onClick={() => onOpenNewTransaction('expense')}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Catat Pengeluaran</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Real-Time Spending Pattern Signals (Pre-AI Telemetry Strip) */}
          <motion.div
            variants={shouldReduceMotion ? undefined : staggerListVariants}
            initial={shouldReduceMotion ? false : 'hidden'}
            whileInView="visible"
            viewport={STAT_STRIP_VIEWPORT}
            className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-0 md:divide-x divide-line-subtle pb-4 border-b border-line-subtle"
          >
            <OverviewStatTile
              tone="brand"
              className="md:pr-4"
              innerClassName="p-2.5 -m-1.5"
            >
              <div className="space-y-1">
                <p className="text-xs font-medium text-ink-subtle">
                  Pola Belanja Akhir Pekan
                </p>
                <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-ink">
                  {patternSummary.weekendVsWeekday.weekendSharePct.toFixed(1)}%
                  <span className="text-xs font-normal text-ink-subtle ml-1.5">
                    ({formatRupiah(patternSummary.weekendVsWeekday.weekendSpent)})
                  </span>
                </p>
                <p className="text-xs text-ink-subtle tabular-nums">
                  {patternSummary.weekendVsWeekday.weekendCount} trx Sabtu–Minggu ·{' '}
                  {patternSummary.weekendVsWeekday.weekdayCount} trx hari kerja
                </p>
              </div>
            </OverviewStatTile>

            <OverviewStatTile
              tone={patternSummary.biggestSurgeCategory ? 'red' : 'emerald'}
              className="md:px-4 pt-3 md:pt-0 border-t md:border-t-0 border-line-subtle"
              innerClassName="p-2.5 -m-1.5"
            >
              <div className="space-y-1">
                <p className="text-xs font-medium text-ink-subtle">
                  Kenaikan Tertinggi vs {formatMonthLabel(prevMonthKey)}
                </p>
                {patternSummary.biggestSurgeCategory ? (
                  <>
                    <p className="text-sm sm:text-base font-bold text-ink truncate">
                      {patternSummary.biggestSurgeCategory.category}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-red-600 dark:text-red-400">
                      +
                      {formatRupiah(
                        patternSummary.biggestSurgeCategory.spent -
                          patternSummary.biggestSurgeCategory.prevSpent,
                      )}{' '}
                      ({patternSummary.biggestSurgeCategory.momDeltaPct !== null
                        ? `+${patternSummary.biggestSurgeCategory.momDeltaPct}%`
                        : 'naik'}
                      )
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-sm sm:text-base font-bold text-emerald-700 dark:text-emerald-400">
                      Tidak ada lonjakan
                    </p>
                    <p className="text-xs text-ink-subtle">
                      Pengeluaran kategori terkendali dibanding bulan lalu
                    </p>
                  </>
                )}
              </div>
            </OverviewStatTile>

            <OverviewStatTile
              tone="amber"
              className="md:pl-4 pt-3 md:pt-0 border-t md:border-t-0 border-line-subtle"
              innerClassName="p-2.5 -m-1.5"
            >
              <div className="space-y-1">
                <p className="text-xs font-medium text-ink-subtle">
                  Frekuensi Transaksi Terpadat
                </p>
                {patternSummary.highestFreqCategory ? (
                  <>
                    <p className="text-sm sm:text-base font-bold text-ink truncate">
                      {patternSummary.highestFreqCategory.category}
                    </p>
                    <p className="text-xs text-ink-subtle tabular-nums">
                      {patternSummary.highestFreqCategory.count}x belanja · Rata-rata{' '}
                      <span className="font-mono font-medium text-ink">
                        {formatRupiah(patternSummary.highestFreqCategory.avgAmount)}
                      </span>
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-sm sm:text-base font-bold text-ink">
                      {patternSummary.monthExpenseCount} transaksi
                    </p>
                    <p className="text-xs text-ink-subtle">
                      Klik Analisis AI untuk bedah rincian peluang hemat
                    </p>
                  </>
                )}
              </div>
            </OverviewStatTile>
          </motion.div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-xs font-medium text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          {loading && !result && (
            <div className="py-6 space-y-3" aria-live="polite">
              <div className="h-5 w-64 bg-surface-muted rounded animate-pulse" />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="h-20 bg-surface-muted rounded-lg animate-pulse" />
                <div className="h-20 bg-surface-muted rounded-lg animate-pulse" />
                <div className="h-20 bg-surface-muted rounded-lg animate-pulse" />
              </div>
            </div>
          )}

          {result && (
            <div className="space-y-5">
              {/* Verdict & Savings Potential Strip */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-0 md:divide-x divide-line-subtle pb-4 border-b border-line-subtle">
                <div className="md:col-span-6 md:pr-6 space-y-1">
                  <p className={`text-xs font-semibold ${HEALTH_META[result.healthStatus].tone}`}>
                    {HEALTH_META[result.healthStatus].label}
                  </p>
                  <h3 className="text-sm sm:text-base font-semibold text-ink leading-snug">
                    {result.headline}
                  </h3>
                </div>

                <div className="md:col-span-3 md:px-6 pt-3 md:pt-0 border-t md:border-t-0 border-line-subtle space-y-1">
                  <p className="text-xs text-ink-subtle">Potensi Hemat / Bulan</p>
                  <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    <AnimatedRupiah value={result.estimatedMonthlySavings} />
                  </p>
                </div>

                <div className="md:col-span-3 md:pl-6 pt-3 md:pt-0 border-t md:border-t-0 border-line-subtle space-y-1">
                  <p className="text-xs text-ink-subtle">Proyeksi Hemat 1 Tahun</p>
                  <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-brand-ink">
                    <AnimatedRupiah value={result.estimatedAnnualSavings} />
                  </p>
                </div>
              </div>

              {/* Pattern Observations */}
              {result.patternObservations.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-3.5 h-3.5 text-brand-ink shrink-0" aria-hidden="true" />
                    <h4 className="text-xs font-semibold text-ink">
                      Temuan Pola Pengeluaran Bulan Ini
                    </h4>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">
                    {result.patternObservations.map((obs, idx) => (
                      <p key={idx} className="text-xs text-ink-muted leading-relaxed flex gap-2">
                        <span className="font-mono text-brand-ink font-semibold shrink-0 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span>{obs}</span>
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {/* Concrete Actionable Recommendations */}
              {result.recommendations.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-line-subtle">
                  <h4 className="text-xs font-semibold text-ink pt-2">
                    Rekomendasi Penghematan Terukur
                  </h4>
                  <div className="divide-y divide-line-subtle">
                    {result.recommendations.map((rec, idx) => {
                      const appliedLimit = appliedCategories[rec.category];
                      const isApplied = appliedLimit === rec.suggestedBudgetLimit;
                      const isApplying = applyingCat === rec.category;

                      return (
                        <div
                          key={`${rec.category}-${idx}`}
                          className="py-3.5 first:pt-1.5 last:pb-1 space-y-2"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-sm font-semibold text-ink">{rec.title}</p>
                              <p className="text-xs text-ink-subtle tabular-nums">
                                <span>{rec.category}</span>
                                <span aria-hidden="true"> · </span>
                                <span
                                  className={
                                    rec.priority === 'tinggi'
                                      ? 'text-red-600 dark:text-red-400 font-medium'
                                      : rec.priority === 'cepat'
                                        ? 'text-brand-ink font-medium'
                                        : 'text-ink-muted'
                                  }
                                >
                                  {PRIORITY_LABEL[rec.priority]}
                                </span>
                                {rec.currentMonthlySpend > 0 && (
                                  <>
                                    <span aria-hidden="true"> · </span>
                                    <span>
                                      Saat ini {formatRupiah(rec.currentMonthlySpend)} → Target{' '}
                                      {formatRupiah(rec.targetMonthlySpend)}
                                    </span>
                                  </>
                                )}
                              </p>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <div className="sm:text-right">
                                <p className="text-[11px] text-ink-subtle">Hemat / bln</p>
                                <p className="font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                                  +{formatRupiah(rec.potentialMonthlySavings)}
                                </p>
                              </div>

                              {onApplyBudgetSuggestion && rec.suggestedBudgetLimit > 0 && (
                                <button
                                  type="button"
                                  disabled={isApplying || isApplied}
                                  onClick={() => void handleApplyBudget(rec)}
                                  className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                                    isApplied
                                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60'
                                      : 'bg-brand-soft text-brand-ink hover:opacity-90'
                                  }`}
                                >
                                  {isApplying ? (
                                    'Menyimpan...'
                                  ) : isApplied ? (
                                    <span className="inline-flex items-center gap-1">
                                      <Check className="w-3.5 h-3.5" />
                                      Anggaran Diterapkan
                                    </span>
                                  ) : (
                                    `Set Batas ${formatRupiah(rec.suggestedBudgetLimit)}`
                                  )}
                                </button>
                              )}
                            </div>
                          </div>

                          <p className="text-xs text-ink-muted leading-relaxed">
                            {rec.actionStep}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 30-Day Challenge */}
              {result.thirtyDayChallenge && (
                <div className="pt-3 border-t border-line-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <p className="text-ink-muted">
                    <strong className="font-semibold text-ink">Tantangan 30 Hari: </strong>
                    {result.thirtyDayChallenge}
                  </p>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </OverviewStatCardShell>
  );
}
