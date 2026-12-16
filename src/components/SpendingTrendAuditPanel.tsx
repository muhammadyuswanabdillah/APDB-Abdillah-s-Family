import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Loader2,
  Plus,
  RefreshCw,
  Scissors,
  ShieldCheck,
  TrendingDown,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import { formatMonthLabel, formatRupiah, shiftMonthKey } from '../lib/constants';
import {
  STAT_STRIP_VIEWPORT,
  staggerListVariants,
} from '../lib/motionPresets';
import { CategoryBudget, TransactionItem, TransactionType } from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';
import { OverviewStatCardShell, OverviewStatTile } from './OverviewStatMotion';

type TrendHorizon = 3 | 6 | 12;
type CutIntensity = 'ringan' | 'moderat' | 'ketat';

interface CutCandidate {
  itemName: string;
  category: string;
  essentiality: 'non_esensial' | 'semi_esensial';
  trendDirection: 'naik_tajam' | 'naik_perlahan' | 'stabil_tinggi';
  trendNote: string;
  currentAvgMonthly: number;
  recommendedCutAmount: number;
  newMonthlyTarget: number;
  cutReason: string;
  practicalAlternative: string;
}

interface TrendAuditResponse {
  horizonMonths: TrendHorizon;
  cutIntensity: CutIntensity;
  headline: string;
  trendVerdict: 'terkendali' | 'waspada_inflasi_gaya_hidup' | 'perlu_pemangkasan';
  trendSummary: string;
  essentialRatioNote: string;
  totalNonEssentialMonthly: number;
  totalRecommendedCut: number;
  annualImpact: number;
  protectedEssentials: string[];
  cutCandidates: CutCandidate[];
}

interface SpendingTrendAuditPanelProps {
  monthKey: string;
  familyName?: string;
  transactions: TransactionItem[];
  budgets: CategoryBudget[];
  defaultHorizon?: TrendHorizon;
  isCompact?: boolean;
  onApplyBudgetSuggestion?: (
    category: string,
    monthlyLimit: number,
    existingId?: string,
  ) => Promise<void>;
  onOpenNewTransaction?: (type?: TransactionType) => void;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const HORIZON_OPTIONS: ReadonlyArray<{ value: TrendHorizon; label: string }> = [
  { value: 3, label: '3 Bln' },
  { value: 6, label: '6 Bln' },
  { value: 12, label: '12 Bln' },
];

const INTENSITY_OPTIONS: ReadonlyArray<{ id: CutIntensity; label: string }> = [
  { id: 'ringan', label: 'Ringan' },
  { id: 'moderat', label: 'Moderat' },
  { id: 'ketat', label: 'Ketat' },
];

const VERDICT_META: Record<
  TrendAuditResponse['trendVerdict'],
  { label: string; tone: string }
> = {
  terkendali: {
    label: 'Tren Stabil & Terkendali',
    tone: 'text-emerald-700 dark:text-emerald-400',
  },
  waspada_inflasi_gaya_hidup: {
    label: 'Waspada Kenaikan Gaya Hidup',
    tone: 'text-amber-600 dark:text-amber-400',
  },
  perlu_pemangkasan: {
    label: 'Perlu Pemangkasan Pos Non-Esensial',
    tone: 'text-red-600 dark:text-red-400',
  },
};

const TREND_DIR_META: Record<
  CutCandidate['trendDirection'],
  { label: string; tone: string }
> = {
  naik_tajam: { label: 'Naik Tajam', tone: 'text-red-600 dark:text-red-400' },
  naik_perlahan: { label: 'Naik Perlahan', tone: 'text-amber-600 dark:text-amber-400' },
  stabil_tinggi: { label: 'Tinggi Konsisten', tone: 'text-ink-muted' },
};

export function SpendingTrendAuditPanel({
  monthKey,
  familyName = 'Keluarga Saya',
  transactions,
  budgets,
  defaultHorizon = 6,
  isCompact = false,
  onApplyBudgetSuggestion,
  onOpenNewTransaction,
}: SpendingTrendAuditPanelProps) {
  const shouldReduceMotion = useReducedMotion();
  const [horizonMonths, setHorizonMonths] = useState<TrendHorizon>(defaultHorizon);
  const [cutIntensity, setCutIntensity] = useState<CutIntensity>('moderat');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrendAuditResponse | null>(null);
  const [selectedIndices, setSelectedIndices] = useState<Record<number, boolean>>({});
  const [appliedCategories, setAppliedCategories] = useState<Record<string, number>>({});
  const [applyingCat, setApplyingCat] = useState<string | null>(null);

  useEffect(() => {
    setHorizonMonths(defaultHorizon);
  }, [defaultHorizon]);

  useEffect(() => {
    setResult(null);
    setError(null);
    setSelectedIndices({});
    setAppliedCategories({});
  }, [monthKey, horizonMonths]);

  const trendTelemetry = useMemo(() => {
    const keys: string[] = [];
    for (let i = horizonMonths - 1; i >= 0; i -= 1) {
      keys.push(shiftMonthKey(monthKey, -i));
    }

    const monthlySeries = keys.map((mk) => {
      let income = 0;
      let expense = 0;
      let expenseCount = 0;
      for (const tx of transactions) {
        if (!tx.transactionDate.startsWith(mk)) continue;
        if (tx.type === 'income') income += tx.amount;
        else if (tx.type === 'expense') {
          expense += tx.amount;
          expenseCount += 1;
        }
      }
      return {
        monthKey: mk,
        label: formatMonthLabel(mk),
        income,
        expense,
        expenseCount,
      };
    });

    const activeExpenseMonths = monthlySeries.filter((m) => m.expense > 0);
    const totalExpense = activeExpenseMonths.reduce((s, m) => s + m.expense, 0);
    const totalIncome = monthlySeries.reduce((s, m) => s + m.income, 0);
    const avgMonthlyExpense =
      activeExpenseMonths.length > 0
        ? Math.round(totalExpense / activeExpenseMonths.length)
        : 0;

    // Compare recent month vs average of preceding active months in horizon
    const latestActive = activeExpenseMonths[activeExpenseMonths.length - 1] ?? null;
    const earlierActive = activeExpenseMonths.slice(0, -1);
    const earlierAvg =
      earlierActive.length > 0
        ? earlierActive.reduce((s, m) => s + m.expense, 0) / earlierActive.length
        : 0;
    const trendDeltaPct =
      latestActive && earlierAvg > 0
        ? ((latestActive.expense - earlierAvg) / earlierAvg) * 100
        : null;

    // Build per-category multi-month series + sub-category / item hotspots
    const horizonSet = new Set(keys);
    const budgetMap = new Map<string, { id: string; limit: number }>();
    budgets.forEach((b) => budgetMap.set(b.category, { id: b.id, limit: b.monthlyLimit }));

    const catByMonth = new Map<string, Map<string, number>>();
    const catMeta = new Map<
      string,
      {
        total: number;
        count: number;
        subCategories: Map<string, { spent: number; count: number }>;
        sampleItems: Map<string, { spent: number; count: number }>;
      }
    >();

    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      const mk = tx.transactionDate.slice(0, 7);
      if (!horizonSet.has(mk)) continue;

      if (!catByMonth.has(tx.category)) catByMonth.set(tx.category, new Map());
      const mMap = catByMonth.get(tx.category)!;
      mMap.set(mk, (mMap.get(mk) ?? 0) + tx.amount);

      const meta = catMeta.get(tx.category) ?? {
        total: 0,
        count: 0,
        subCategories: new Map(),
        sampleItems: new Map(),
      };
      meta.total += tx.amount;
      meta.count += 1;

      const sub = tx.subCategory?.trim();
      if (sub) {
        const curSub = meta.subCategories.get(sub) ?? { spent: 0, count: 0 };
        curSub.spent += tx.amount;
        curSub.count += 1;
        meta.subCategories.set(sub, curSub);
      }

      const desc = tx.description?.trim();
      if (desc) {
        const curDesc = meta.sampleItems.get(desc) ?? { spent: 0, count: 0 };
        curDesc.spent += tx.amount;
        curDesc.count += 1;
        meta.sampleItems.set(desc, curDesc);
      }

      catMeta.set(tx.category, meta);
    }

    const activeMonthDivisor = Math.max(1, activeExpenseMonths.length);
    const categoryTrends = Array.from(catMeta.entries())
      .map(([category, meta]) => {
        const mMap = catByMonth.get(category) ?? new Map<string, number>();
        const monthlyAmounts = keys.map((mk) => ({
          monthKey: mk,
          amount: mMap.get(mk) ?? 0,
        }));
        const avgMonthly = Math.round(meta.total / activeMonthDivisor);

        const latestMonthVal = monthlyAmounts[monthlyAmounts.length - 1]?.amount ?? 0;
        const earlierNonZero = monthlyAmounts
          .slice(0, -1)
          .filter((p) => p.amount > 0);
        const earlierCatAvg =
          earlierNonZero.length > 0
            ? earlierNonZero.reduce((s, p) => s + p.amount, 0) / earlierNonZero.length
            : 0;
        const climbAmount = earlierCatAvg > 0 ? Math.round(latestMonthVal - earlierCatAvg) : 0;
        const climbPct =
          earlierCatAvg > 0 ? ((latestMonthVal - earlierCatAvg) / earlierCatAvg) * 100 : null;

        const topSubCategories = Array.from(meta.subCategories.entries())
          .sort((a, b) => b[1].spent - a[1].spent)
          .slice(0, 4)
          .map(([name, info]) => ({
            name,
            total: info.spent,
            avgMonthly: Math.round(info.spent / activeMonthDivisor),
            count: info.count,
          }));

        const topDescriptions = Array.from(meta.sampleItems.entries())
          .sort((a, b) => b[1].spent - a[1].spent)
          .slice(0, 4)
          .map(([desc, info]) => ({
            desc: desc.slice(0, 60),
            total: info.spent,
            count: info.count,
          }));

        return {
          category,
          totalHorizon: meta.total,
          avgMonthly,
          latestMonthAmount: latestMonthVal,
          climbAmount,
          climbPct: climbPct !== null ? Math.round(climbPct) : null,
          txCount: meta.count,
          currentBudgetLimit: budgetMap.get(category)?.limit ?? null,
          monthlySeries: monthlyAmounts,
          topSubCategories,
          topDescriptions,
        };
      })
      .sort((a, b) => b.totalHorizon - a.totalHorizon);

    const fastestRisingCategory =
      [...categoryTrends]
        .filter((c) => c.climbAmount > 0)
        .sort((a, b) => b.climbAmount - a.climbAmount)[0] ?? null;

    return {
      keys,
      monthlySeries,
      activeMonthsCount: activeExpenseMonths.length,
      totalIncome,
      totalExpense,
      avgMonthlyExpense,
      trendDeltaPct,
      categoryTrends,
      fastestRisingCategory,
      budgetMap,
    };
  }, [budgets, horizonMonths, monthKey, transactions]);

  const budgetIdMap = useMemo(() => {
    const map = new Map<string, string>();
    budgets.forEach((b) => map.set(b.category, b.id));
    return map;
  }, [budgets]);

  async function runTrendAudit(nextIntensity: CutIntensity = cutIntensity) {
    if (trendTelemetry.totalExpense <= 0 || loading) return;
    setLoading(true);
    setError(null);

    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error('Sesi masuk tidak ditemukan. Silakan masuk ulang terlebih dahulu.');
      }

      const payload = {
        horizonMonths,
        cutIntensity: nextIntensity,
        trendContext: {
          familyName,
          periodEndMonth: formatMonthLabel(monthKey),
          activeMonthsCount: trendTelemetry.activeMonthsCount,
          avgMonthlyExpense: trendTelemetry.avgMonthlyExpense,
          totalIncomeHorizon: trendTelemetry.totalIncome,
          totalExpenseHorizon: trendTelemetry.totalExpense,
          trendDeltaPct:
            trendTelemetry.trendDeltaPct !== null
              ? Math.round(trendTelemetry.trendDeltaPct * 10) / 10
              : null,
          monthlyTotals: trendTelemetry.monthlySeries.map((m) => ({
            month: m.monthKey,
            income: m.income,
            expense: m.expense,
            txCount: m.expenseCount,
          })),
          categories: trendTelemetry.categoryTrends.slice(0, 12),
        },
      };

      const res = await fetch('/api/spending-trend-audit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as TrendAuditResponse & { error?: string };
      if (!res.ok) {
        throw new Error(
          data.error || 'Gagal menjalankan analisis tren pengeluaran bulanan dengan Gemini.',
        );
      }

      setResult(data);
      const initialSelection: Record<number, boolean> = {};
      data.cutCandidates.forEach((_, idx) => {
        initialSelection[idx] = true;
      });
      setSelectedIndices(initialSelection);
      setAppliedCategories({});
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Terjadi kendala saat menganalisis tren pengeluaran.',
      );
    } finally {
      setLoading(false);
    }
  }

  function handleIntensityChange(next: CutIntensity) {
    setCutIntensity(next);
    if (result) {
      void runTrendAudit(next);
    }
  }

  function toggleCandidate(idx: number) {
    setSelectedIndices((prev) => ({ ...prev, [idx]: !prev[idx] }));
  }

  async function handleApplyCutBudget(candidate: CutCandidate) {
    if (!onApplyBudgetSuggestion || candidate.newMonthlyTarget < 0) return;
    setApplyingCat(candidate.category);
    try {
      const existingId = budgetIdMap.get(candidate.category);
      await onApplyBudgetSuggestion(
        candidate.category,
        candidate.newMonthlyTarget,
        existingId,
      );
      setAppliedCategories((prev) => ({
        ...prev,
        [candidate.category]: candidate.newMonthlyTarget,
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan batas anggaran baru.');
    } finally {
      setApplyingCat(null);
    }
  }

  const selectedTotals = useMemo(() => {
    if (!result) return { monthlyCut: 0, annualCut: 0, selectedCount: 0 };
    let monthlyCut = 0;
    let selectedCount = 0;
    result.cutCandidates.forEach((item, idx) => {
      if (selectedIndices[idx]) {
        monthlyCut += item.recommendedCutAmount;
        selectedCount += 1;
      }
    });
    return {
      monthlyCut,
      annualCut: monthlyCut * 12,
      selectedCount,
    };
  }, [result, selectedIndices]);

  const cardPadding = isCompact ? 'p-4 sm:p-5' : 'p-5 sm:p-6';

  return (
    <OverviewStatCardShell
      tone="brand"
      contentClassName={`${cardPadding} space-y-5`}
      ariaLabelledBy="spending-trend-audit-title"
    >
      {/* Header + Horizon & Intensity Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-line-subtle pb-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 min-w-0">
            <Scissors className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
            <h2 id="spending-trend-audit-title" className="text-base font-semibold text-ink">
              Audit Tren Pengeluaran &amp; Pemangkasan Pos Non-Esensial
            </h2>
          </div>
          <p className="text-xs text-ink-subtle">
            Analisis tren {horizonMonths} bulan berakhir {formatMonthLabel(monthKey)} untuk mendeteksi pos tidak esensial yang layak dipotong.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Horizon Selector */}
          <div
            className="inline-flex items-center p-1 bg-surface-muted rounded-lg"
            role="group"
            aria-label="Pilih rentang bulan analisis tren"
          >
            {HORIZON_OPTIONS.map((opt) => {
              const active = horizonMonths === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={loading}
                  aria-pressed={active}
                  onClick={() => setHorizonMonths(opt.value)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap min-h-[34px] ${
                    active ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Cut Intensity Selector */}
          <div
            className="inline-flex items-center p-1 bg-surface-muted rounded-lg"
            role="group"
            aria-label="Pilih tingkat pengetatan pemotongan"
          >
            {INTENSITY_OPTIONS.map((opt) => {
              const active = cutIntensity === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={loading}
                  aria-pressed={active}
                  onClick={() => handleIntensityChange(opt.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap min-h-[34px] ${
                    active ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={loading || trendTelemetry.totalExpense <= 0}
            onClick={() => void runTrendAudit()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                <span>Mengaudit Tren...</span>
              </>
            ) : result ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Audit Ulang</span>
              </>
            ) : (
              <>
                <TrendingDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Cari Pos untuk Dipotong</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Empty State */}
      {trendTelemetry.totalExpense <= 0 ? (
        <div className="py-6 text-center space-y-3">
          <p className="text-sm text-ink-subtle max-w-lg mx-auto">
            Belum ada catatan pengeluaran dalam {horizonMonths} bulan terakhir hingga{' '}
            {formatMonthLabel(monthKey)} untuk dianalisis tren dan pos non-esensialnya.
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
          {/* Pre-AI 3-Column Multi-Month Trend Snapshot */}
          <motion.div
            variants={shouldReduceMotion ? undefined : staggerListVariants}
            initial={shouldReduceMotion ? false : 'hidden'}
            whileInView="visible"
            viewport={STAT_STRIP_VIEWPORT}
            className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-0 md:divide-x divide-line-subtle pb-4 border-b border-line-subtle"
          >
            <OverviewStatTile
              tone="neutral"
              className="md:pr-5"
              innerClassName="px-2 py-1.5 -mx-2 -my-1.5 space-y-0.5"
            >
              <p className="text-xs text-ink-subtle">
                Rata-Rata Keluar ({trendTelemetry.activeMonthsCount} bln aktif)
              </p>
              <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-ink">
                <AnimatedRupiah value={trendTelemetry.avgMonthlyExpense} />
              </p>
              <p className="text-xs text-ink-subtle tabular-nums">
                Total {formatRupiah(trendTelemetry.totalExpense)} dlm {horizonMonths} bulan
              </p>
            </OverviewStatTile>

            <OverviewStatTile
              tone={
                trendTelemetry.trendDeltaPct !== null && trendTelemetry.trendDeltaPct > 5
                  ? 'red'
                  : trendTelemetry.trendDeltaPct !== null && trendTelemetry.trendDeltaPct < -5
                    ? 'emerald'
                    : 'brand'
              }
              className="md:px-5 pt-2 md:pt-0 border-t md:border-t-0 border-line-subtle"
              innerClassName="px-2 py-1.5 -mx-2 -my-1.5 space-y-0.5"
            >
              <p className="text-xs text-ink-subtle">Arah Tren Bulan Terkini</p>
              <p
                className={`text-base sm:text-lg font-bold font-mono tabular-nums inline-flex items-center gap-1 ${
                  trendTelemetry.trendDeltaPct === null
                    ? 'text-ink'
                    : trendTelemetry.trendDeltaPct > 5
                      ? 'text-red-600 dark:text-red-400'
                      : trendTelemetry.trendDeltaPct < -5
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-ink'
                }`}
              >
                {trendTelemetry.trendDeltaPct === null ? (
                  'Data Tunggal'
                ) : (
                  <>
                    {trendTelemetry.trendDeltaPct > 0 ? (
                      <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <ArrowDownRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {trendTelemetry.trendDeltaPct > 0 ? '+' : ''}
                      {trendTelemetry.trendDeltaPct.toFixed(1)}% vs rata-rata lalu
                    </span>
                  </>
                )}
              </p>
              <p className="text-xs text-ink-subtle">
                {trendTelemetry.categoryTrends.length} kategori pengeluaran tercatat
              </p>
            </OverviewStatTile>

            <OverviewStatTile
              tone={trendTelemetry.fastestRisingCategory ? 'amber' : 'neutral'}
              className="md:pl-5 pt-2 md:pt-0 border-t md:border-t-0 border-line-subtle"
              innerClassName="px-2 py-1.5 -mx-2 -my-1.5 space-y-0.5"
            >
              <p className="text-xs text-ink-subtle">Kenaikan Tercepat</p>
              <p className="text-base sm:text-lg font-bold text-ink truncate">
                {trendTelemetry.fastestRisingCategory
                  ? trendTelemetry.fastestRisingCategory.category
                  : 'Tidak ada lonjakan'}
              </p>
              <p className="text-xs font-mono tabular-nums text-ink-subtle">
                {trendTelemetry.fastestRisingCategory
                  ? `+${formatRupiah(trendTelemetry.fastestRisingCategory.climbAmount)}/bln dari rata-rata`
                  : 'Semua pos cenderung stabil'}
              </p>
            </OverviewStatTile>
          </motion.div>

          {/* Error Feedback */}
          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          {/* Loading Skeleton */}
          {loading && !result && (
            <div className="space-y-3 py-2 animate-pulse" aria-busy="true">
              <div className="h-5 w-72 bg-surface-muted rounded" />
              <div className="h-14 w-full bg-surface-muted rounded-lg" />
              <div className="h-20 w-full bg-surface-muted rounded-lg" />
              <div className="h-20 w-full bg-surface-muted rounded-lg" />
            </div>
          )}

          {/* Prompt before first run */}
          {!result && !loading && !error && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
              <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                Tekan <strong className="font-semibold text-ink">Cari Pos untuk Dipotong</strong> agar AI membaca tren kenaikan antarbulan, memilah kebutuhan pokok vs pos non-esensial, dan menghitung simulasi penghematan yang bisa langsung diterapkan ke anggaran.
              </p>
            </div>
          )}

          {/* AI Audit Results */}
          {result && (
            <div className="space-y-5">
              {/* Verdict + Interactive Savings Simulation Totals */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-0 lg:divide-x divide-line-subtle bg-surface-hover border border-line-subtle rounded-xl p-4 sm:p-5">
                <div className="lg:col-span-7 lg:pr-5 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`font-semibold ${VERDICT_META[result.trendVerdict].tone}`}>
                      {VERDICT_META[result.trendVerdict].label}
                    </span>
                    <span className="text-ink-subtle" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-ink-subtle">
                      Tren {result.horizonMonths} bulan · Mode {result.cutIntensity}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-semibold text-ink">
                    {result.headline}
                  </h3>
                  <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                    {result.trendSummary}
                  </p>
                  {result.essentialRatioNote && (
                    <p className="text-xs text-ink-subtle pt-1">{result.essentialRatioNote}</p>
                  )}
                </div>

                <div className="lg:col-span-5 lg:pl-5 pt-3 lg:pt-0 border-t lg:border-t-0 border-line-subtle flex flex-col justify-center space-y-2.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-xs text-ink-subtle">
                      Potongan Terpilih ({selectedTotals.selectedCount}/{result.cutCandidates.length} pos)
                    </span>
                    <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      <AnimatedRupiah value={selectedTotals.monthlyCut} />
                      <span className="text-xs font-normal text-ink-subtle">/bln</span>
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="text-ink-subtle">Dampak Akumulasi 12 Bulan</span>
                    <span className="font-mono font-semibold tabular-nums text-brand-ink">
                      <AnimatedRupiah value={selectedTotals.annualCut} />
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="text-ink-subtle">Total Belanja Non-Esensial Terdeteksi</span>
                    <span className="font-mono tabular-nums text-ink-muted">
                      {formatRupiah(result.totalNonEssentialMonthly)}/bln
                    </span>
                  </div>
                </div>
              </div>

              {/* Actionable Cut Candidates List */}
              {result.cutCandidates.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold text-ink">
                      Rekomendasi Pos Belanja untuk Dipotong ({result.cutCandidates.length})
                    </h4>
                    <span className="text-xs text-ink-subtle">
                      Centang pos yang ingin dipangkas lalu terapkan ke batas anggaran
                    </span>
                  </div>

                  <div className="border border-line rounded-xl divide-y divide-line-subtle">
                    {result.cutCandidates.map((item, idx) => {
                      const isChecked = Boolean(selectedIndices[idx]);
                      const trendMeta = TREND_DIR_META[item.trendDirection];
                      const appliedTarget = appliedCategories[item.category];
                      const isApplying = applyingCat === item.category;

                      return (
                        <div
                          key={`${item.category}-${idx}`}
                          className={`p-4 sm:p-5 space-y-3 transition-colors ${
                            isChecked ? 'bg-surface' : 'bg-surface-hover/50 opacity-75'
                          }`}
                        >
                          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleCandidate(idx)}
                                aria-label={`Sertakan pemotongan ${item.itemName}`}
                                className="mt-1 h-4 w-4 rounded border-line accent-[var(--theme-brand)] cursor-pointer shrink-0"
                              />
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="font-medium text-ink-muted">
                                    {item.category}
                                  </span>
                                  <span className="text-ink-subtle" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="text-ink-subtle">
                                    {item.essentiality === 'non_esensial'
                                      ? 'Non-Esensial'
                                      : 'Semi-Esensial'}
                                  </span>
                                  <span className="text-ink-subtle" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className={`font-medium ${trendMeta.tone}`}>
                                    {trendMeta.label}
                                  </span>
                                </div>

                                <h5 className="text-sm font-semibold text-ink">
                                  {item.itemName}
                                </h5>
                                {item.trendNote && (
                                  <p className="text-xs font-mono tabular-nums text-ink-subtle">
                                    {item.trendNote}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Quantitative Cut Summary + 1-Click Budget Apply */}
                            <div className="flex flex-wrap lg:flex-col lg:items-end justify-between gap-2 shrink-0 pl-7 lg:pl-0">
                              <div className="text-left lg:text-right space-y-0.5">
                                <p className="text-sm font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                                  Potong -{formatRupiah(item.recommendedCutAmount)}/bln
                                </p>
                                <p className="text-xs font-mono tabular-nums text-ink-subtle">
                                  Rata-rata {formatRupiah(item.currentAvgMonthly)} → Target{' '}
                                  <strong className="text-ink">
                                    {formatRupiah(item.newMonthlyTarget)}
                                  </strong>
                                </p>
                              </div>

                              {onApplyBudgetSuggestion && (
                                <button
                                  type="button"
                                  disabled={isApplying}
                                  onClick={() => void handleApplyCutBudget(item)}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                                    appliedTarget === item.newMonthlyTarget
                                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                      : 'bg-brand-soft text-brand-ink hover:opacity-90'
                                  }`}
                                >
                                  {isApplying ? (
                                    <>
                                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                      <span>Menyimpan...</span>
                                    </>
                                  ) : appliedTarget === item.newMonthlyTarget ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 shrink-0" />
                                      <span>Batas {formatRupiah(item.newMonthlyTarget)} Aktif</span>
                                    </>
                                  ) : (
                                    <span>
                                      Set Batas {formatRupiah(item.newMonthlyTarget)}
                                    </span>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="pl-7 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                            <p className="text-ink-muted leading-relaxed">
                              <span className="font-semibold text-ink">Alasan Pemotongan: </span>
                              {item.cutReason}
                            </p>
                            <p className="text-ink-muted leading-relaxed">
                              <span className="font-semibold text-brand-ink">Alternatif Praktis: </span>
                              {item.practicalAlternative}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Protected Essential Categories Footnote */}
              {result.protectedEssentials.length > 0 && (
                <div className="flex flex-wrap items-start gap-2 pt-1 text-xs text-ink-subtle">
                  <ShieldCheck
                    className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <p>
                    <strong className="font-medium text-ink">
                      Pos Esensial Tetap Dipertahankan:
                    </strong>{' '}
                    {result.protectedEssentials.join(' · ')}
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
