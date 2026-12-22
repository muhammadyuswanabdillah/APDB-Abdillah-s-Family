import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Plus,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_COLORS,
  formatMonthLabel,
  formatRupiah,
  isPrivacyMaskEnabled,
  shiftMonthKey,
} from '../lib/constants';
import {
  STAT_STRIP_VIEWPORT,
  staggerListVariants,
} from '../lib/motionPresets';
import { OverviewStatCardShell, OverviewStatTile } from './OverviewStatMotion';
import {
  CategoryBudget,
  TransactionItem,
  TransactionType,
} from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';
import { MonthChartTransition, MonthLabelTransition } from './MonthChartTransition';

type CompareMode = 'actual' | 'budget' | 'mom';
type OrientationMode = 'vertical' | 'horizontal';
type SortMode = 'amount' | 'alpha';

interface CategoryBarPoint {
  category: string;
  shortLabel: string;
  spent: number;
  prevSpent: number;
  budgetLimit: number;
  count: number;
  share: number;
  momDiff: number;
  momPct: number | null;
  overBudget: boolean;
  budgetPct: number | null;
  color: string;
  transactions: TransactionItem[];
}

interface CategoryBarTooltipItem {
  payload?: CategoryBarPoint;
}

interface CategoryExpenseBarChartProps {
  monthKey: string;
  monthDirection?: number;
  transactions: TransactionItem[];
  monthTransactions: TransactionItem[];
  budgets: CategoryBudget[];
  expenseCategories?: readonly string[];
  categoryColorMap?: Record<string, string>;
  isCompact?: boolean;
  onNavigateLedgerCategory: (category: string) => void;
  onOpenNewTransaction?: (type?: TransactionType) => void;
  onEditTransaction?: (tx: TransactionItem) => void;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const FALLBACK_COLORS = [
  '#0F766E',
  '#0284C7',
  '#4338CA',
  '#B45309',
  '#059669',
  '#7C3AED',
];

const SHORT_CATEGORY_LABELS: Record<string, string> = {
  'Keperluan Rumah Tangga': 'Rumah Tangga',
  'Angsuran Rumah': 'Angsuran',
  'Kasih Orang Tua': 'Orang Tua',
  'Dana Liburan': 'Liburan',
  'Tagihan Internet': 'Internet',
  'Parkir Stasiun': 'Parkir',
  'Tiket Kereta': 'Kereta',
};

const COMPARE_MODES: ReadonlyArray<{ key: CompareMode; label: string }> = [
  { key: 'actual', label: 'Realisasi' },
  { key: 'budget', label: 'vs Anggaran' },
  { key: 'mom', label: 'vs Bulan Lalu' },
];

function getShortCategoryLabel(category: string): string {
  if (SHORT_CATEGORY_LABELS[category]) return SHORT_CATEGORY_LABELS[category];
  if (category.length <= 13) return category;
  return `${category.slice(0, 12).trimEnd()}…`;
}

function formatCompactAxisRupiah(value: number): string {
  if (isPrivacyMaskEnabled()) return '•••';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000_000) return `${sign}${(abs / 1_000_000_000_000).toFixed(1)}T`;
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1)}M`;
  if (abs >= 1_000_000) {
    const jt = abs / 1_000_000;
    return `${sign}${jt >= 100 ? Math.round(jt) : jt.toFixed(1)}Jt`;
  }
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}rb`;
  return `${sign}${Math.round(abs)}`;
}

function formatPercentId(value: number, decimals = 1): string {
  return `${new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)}%`;
}

function CategoryBarTooltip({
  active,
  payload,
  compareMode,
  prevMonthLabel,
}: {
  active?: boolean;
  payload?: ReadonlyArray<CategoryBarTooltipItem>;
  compareMode: CompareMode;
  prevMonthLabel: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="bg-surface border border-line rounded-lg px-3.5 py-2.5 shadow-sm text-xs space-y-2 min-w-[240px] max-w-[300px]">
      <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-1.5">
        <span className="inline-flex items-center gap-1.5 font-semibold text-ink min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-xs shrink-0"
            style={{ backgroundColor: point.color }}
            aria-hidden="true"
          />
          <span className="truncate">{point.category}</span>
        </span>
        <span className="font-mono tabular-nums text-ink-subtle shrink-0">
          {point.count > 0 ? `${point.count}x` : '0x'}
        </span>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="text-ink-muted">Pengeluaran</span>
          <span className="font-mono font-semibold tabular-nums text-ink">
            {formatRupiah(point.spent)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="text-ink-muted">Porsi dari total</span>
          <span className="font-mono font-medium tabular-nums text-ink-muted">
            {formatPercentId(point.share, 1)}
          </span>
        </div>

        {(compareMode === 'budget' || point.budgetLimit > 0) && (
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-line-subtle">
            <span className="text-ink-muted">Batas anggaran</span>
            <span className="font-mono tabular-nums text-ink-muted">
              {point.budgetLimit > 0 ? formatRupiah(point.budgetLimit) : 'Belum diatur'}
            </span>
          </div>
        )}

        {point.budgetLimit > 0 && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-ink-muted">
              {point.overBudget ? 'Melebihi' : 'Sisa anggaran'}
            </span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                point.overBudget
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {point.overBudget
                ? `+${formatRupiah(point.spent - point.budgetLimit)}`
                : formatRupiah(point.budgetLimit - point.spent)}
            </span>
          </div>
        )}

        {(compareMode === 'mom' || point.prevSpent > 0) && (
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-line-subtle">
            <span className="text-ink-muted truncate">{prevMonthLabel}</span>
            <span className="font-mono tabular-nums text-ink-muted shrink-0">
              {formatRupiah(point.prevSpent)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function CategoryExpenseBarChart({
  monthKey,
  monthDirection = 1,
  transactions,
  monthTransactions,
  budgets,
  expenseCategories,
  categoryColorMap,
  isCompact = false,
  onNavigateLedgerCategory,
  onOpenNewTransaction,
  onEditTransaction,
}: CategoryExpenseBarChartProps) {
  const shouldReduceMotion = useReducedMotion();
  const [compareMode, setCompareMode] = useState<CompareMode>('actual');
  const [orientation, setOrientation] = useState<OrientationMode>('vertical');
  const [sortMode, setSortMode] = useState<SortMode>('amount');
  const [showEmptyCategories, setShowEmptyCategories] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('');

  const prevMonthKey = useMemo(() => shiftMonthKey(monthKey, -1), [monthKey]);
  const prevMonthLabel = useMemo(() => formatMonthLabel(prevMonthKey), [prevMonthKey]);

  const {
    allItems,
    activeItems,
    totalExpense,
    totalTxCount,
    topCategory,
    overBudgetCount,
    budgetedCount,
    avgActiveSpend,
  } = useMemo(() => {
    const monthExpenses = monthTransactions.filter((t) => t.type === 'expense');
    const prevExpenses = transactions.filter(
      (t) => t.type === 'expense' && t.transactionDate.startsWith(prevMonthKey),
    );

    const budgetMap = new Map<string, number>();
    budgets.forEach((b) => budgetMap.set(b.category, b.monthlyLimit));

    const currentMap = new Map<string, { spent: number; txs: TransactionItem[] }>();
    for (const tx of monthExpenses) {
      const bucket = currentMap.get(tx.category) ?? { spent: 0, txs: [] };
      bucket.spent += tx.amount;
      bucket.txs.push(tx);
      currentMap.set(tx.category, bucket);
    }

    const prevMap = new Map<string, number>();
    for (const tx of prevExpenses) {
      prevMap.set(tx.category, (prevMap.get(tx.category) ?? 0) + tx.amount);
    }

    const baseCategories =
      expenseCategories && expenseCategories.length > 0
        ? expenseCategories
        : EXPENSE_CATEGORIES;

    const allCategoryKeys = Array.from(
      new Set<string>([
        ...baseCategories,
        ...currentMap.keys(),
        ...prevMap.keys(),
        ...budgetMap.keys(),
      ]),
    );

    const monthTotal = monthExpenses.reduce((sum, tx) => sum + tx.amount, 0);

    const rows: CategoryBarPoint[] = allCategoryKeys.map((category, idx) => {
      const bucket = currentMap.get(category) ?? { spent: 0, txs: [] };
      const prevSpent = prevMap.get(category) ?? 0;
      const budgetLimit = budgetMap.get(category) ?? 0;
      const spent = bucket.spent;
      const share = monthTotal > 0 ? (spent / monthTotal) * 100 : 0;
      const momDiff = spent - prevSpent;
      const momPct = prevSpent > 0 ? (momDiff / prevSpent) * 100 : null;
      const overBudget = budgetLimit > 0 && spent > budgetLimit;
      const budgetPct = budgetLimit > 0 ? (spent / budgetLimit) * 100 : null;
      const color =
        categoryColorMap?.[category] ||
        EXPENSE_CATEGORY_COLORS[category] ||
        FALLBACK_COLORS[idx % FALLBACK_COLORS.length];

      return {
        category,
        shortLabel: getShortCategoryLabel(category),
        spent,
        prevSpent,
        budgetLimit,
        count: bucket.txs.length,
        share,
        momDiff,
        momPct,
        overBudget,
        budgetPct,
        color,
        transactions: [...bucket.txs].sort((a, b) => b.amount - a.amount),
      };
    });

    const nonEmpty = rows.filter((r) => r.spent > 0);
    const byAmount = [...nonEmpty].sort((a, b) => b.spent - a.spent);
    const top = byAmount[0] ?? null;
    const overCount = rows.filter((r) => r.overBudget).length;
    const withBudget = rows.filter((r) => r.budgetLimit > 0).length;
    const avg = nonEmpty.length > 0 ? Math.round(monthTotal / nonEmpty.length) : 0;

    return {
      allItems: rows,
      activeItems: nonEmpty,
      totalExpense: monthTotal,
      totalTxCount: monthExpenses.length,
      topCategory: top,
      overBudgetCount: overCount,
      budgetedCount: withBudget,
      avgActiveSpend: avg,
    };
  }, [budgets, monthTransactions, prevMonthKey, transactions]);

  const visibleData = useMemo(() => {
    const filtered = showEmptyCategories
      ? allItems
      : allItems.filter((item) => {
          if (item.spent > 0) return true;
          if (compareMode === 'budget' && item.budgetLimit > 0) return true;
          if (compareMode === 'mom' && item.prevSpent > 0) return true;
          return false;
        });

    const list = filtered.length > 0 ? filtered : allItems;
    return [...list].sort((a, b) => {
      if (sortMode === 'alpha') {
        return a.category.localeCompare(b.category, 'id-ID');
      }
      if (b.spent !== a.spent) return b.spent - a.spent;
      if (compareMode === 'budget' && b.budgetLimit !== a.budgetLimit) {
        return b.budgetLimit - a.budgetLimit;
      }
      if (compareMode === 'mom' && b.prevSpent !== a.prevSpent) {
        return b.prevSpent - a.prevSpent;
      }
      return a.category.localeCompare(b.category, 'id-ID');
    });
  }, [allItems, compareMode, showEmptyCategories, sortMode]);

  useEffect(() => {
    if (visibleData.length === 0) return;
    if (!visibleData.some((item) => item.category === selectedCategory)) {
      setSelectedCategory(visibleData[0].category);
    }
  }, [selectedCategory, visibleData]);

  const activePoint = useMemo(
    () =>
      visibleData.find((item) => item.category === selectedCategory) ??
      visibleData[0] ??
      null,
    [selectedCategory, visibleData],
  );

  const selectedIndex = useMemo(
    () =>
      activePoint
        ? visibleData.findIndex((item) => item.category === activePoint.category)
        : -1,
    [activePoint, visibleData],
  );

  const handleStepCategory = (delta: -1 | 1) => {
    if (visibleData.length === 0) return;
    const baseIdx = selectedIndex >= 0 ? selectedIndex : 0;
    const nextIdx = Math.max(0, Math.min(visibleData.length - 1, baseIdx + delta));
    setSelectedCategory(visibleData[nextIdx].category);
  };

  const cardPadding = isCompact ? 'p-4 sm:p-5' : 'p-5 sm:p-6';
  const hasAnyExpense = activeItems.length > 0;
  const horizontalChartHeight = Math.max(260, visibleData.length * 42 + 36);

  return (
    <OverviewStatCardShell
      tone="brand"
      ariaLabel="Diagram batang rekapitulasi pengeluaran per kategori"
      contentClassName={`${cardPadding} space-y-5`}
    >
      {/* Header & Interactive Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-line-subtle pb-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 min-w-0">
            <BarChart3 className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink truncate">
              Rekapitulasi Pengeluaran per Kategori ·{' '}
              <MonthLabelTransition transitionKey={monthKey} direction={monthDirection}>
                {formatMonthLabel(monthKey)}
              </MonthLabelTransition>
            </h2>
          </div>
          <p className="text-xs text-ink-subtle">
            Perbandingan nominal pengeluaran tiap pos belanja — klik batang untuk rincian &amp; buka Buku Kas
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Comparison Mode */}
          <div
            role="group"
            aria-label="Mode perbandingan batang kategori"
            className="flex flex-wrap items-center gap-1 p-1 bg-surface-muted border border-line-subtle rounded-lg"
          >
            {COMPARE_MODES.map((mode) => {
              const active = compareMode === mode.key;
              return (
                <button
                  key={mode.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCompareMode(mode.key)}
                  className={`px-2.5 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>

          {/* Orientation */}
          <div
            role="group"
            aria-label="Orientasi diagram batang"
            className="flex items-center gap-1 p-1 bg-surface-muted border border-line-subtle rounded-lg"
          >
            <button
              type="button"
              aria-pressed={orientation === 'vertical'}
              onClick={() => setOrientation('vertical')}
              className={`px-2.5 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                orientation === 'vertical'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Tegak
            </button>
            <button
              type="button"
              aria-pressed={orientation === 'horizontal'}
              onClick={() => setOrientation('horizontal')}
              className={`px-2.5 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                orientation === 'horizontal'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Mendatar
            </button>
          </div>

          {/* Sort & Filter Toggle */}
          <div className="flex items-center gap-1 p-1 bg-surface-muted border border-line-subtle rounded-lg">
            <button
              type="button"
              aria-pressed={sortMode === 'amount'}
              onClick={() => setSortMode(sortMode === 'amount' ? 'alpha' : 'amount')}
              className="px-2.5 py-1.5 min-h-[34px] text-xs font-medium rounded-md bg-surface text-ink shadow-xs transition-colors whitespace-nowrap shrink-0"
              title="Ubah urutan kategori"
            >
              {sortMode === 'amount' ? 'Urut: Terbesar' : 'Urut: A–Z'}
            </button>
            <button
              type="button"
              aria-pressed={showEmptyCategories}
              onClick={() => setShowEmptyCategories((prev) => !prev)}
              className={`px-2.5 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                showEmptyCategories
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {showEmptyCategories ? 'Semua Pos' : 'Pos Aktif'}
            </button>
          </div>
        </div>
      </div>

      <MonthChartTransition
        transitionKey={monthKey}
        direction={monthDirection}
        className="space-y-5"
      >
      {!hasAnyExpense && compareMode === 'actual' ? (
        <div className="py-10 text-center space-y-3">
          <p className="text-sm text-ink-subtle">
            Belum ada pengeluaran per kategori yang tercatat pada {formatMonthLabel(monthKey)}.
          </p>
          {onOpenNewTransaction && (
            <button
              type="button"
              onClick={() => onOpenNewTransaction('expense')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Catat Pengeluaran</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* 3-Column Category Summary Strip */}
          <motion.div
            variants={shouldReduceMotion ? undefined : staggerListVariants}
            initial={shouldReduceMotion ? false : 'hidden'}
            whileInView="visible"
            viewport={STAT_STRIP_VIEWPORT}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-0 sm:divide-x divide-line-subtle pb-4 border-b border-line-subtle"
          >
            <OverviewStatTile
              tone="brand"
              className="sm:pr-4"
              innerClassName="p-2.5 -m-1.5"
            >
              <div className="space-y-0.5">
                <p className="text-xs text-ink-subtle">Pos Pengeluaran Terbesar</p>
                <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-ink truncate">
                  {topCategory ? topCategory.category : 'Belum ada data'}
                </p>
                <p className="text-xs text-ink-subtle font-mono tabular-nums">
                  {topCategory
                    ? `${formatRupiah(topCategory.spent)} · ${formatPercentId(topCategory.share, 1)} total`
                    : 'Catat pengeluaran untuk melihat pos terbesar'}
                </p>
              </div>
            </OverviewStatTile>

            <OverviewStatTile
              tone="red"
              className="sm:px-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-line-subtle"
              innerClassName="p-2.5 -m-1.5"
            >
              <div className="space-y-0.5">
                <p className="text-xs text-ink-subtle">Total Pengeluaran Kategori</p>
                <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
                  <AnimatedRupiah value={totalExpense} />
                </p>
                <p className="text-xs text-ink-subtle font-mono tabular-nums">
                  {activeItems.length} kategori aktif · {totalTxCount} transaksi
                </p>
              </div>
            </OverviewStatTile>

            <OverviewStatTile
              tone={overBudgetCount > 0 ? 'amber' : 'emerald'}
              className="sm:pl-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-line-subtle"
              innerClassName="p-2.5 -m-1.5"
            >
              <div className="space-y-0.5">
                <p className="text-xs text-ink-subtle">Rata-rata per Pos Aktif</p>
                <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-ink">
                  <AnimatedRupiah value={avgActiveSpend} />
                </p>
                <p className="text-xs text-ink-subtle font-mono tabular-nums">
                  {budgetedCount > 0
                    ? overBudgetCount > 0
                      ? `${overBudgetCount} pos melebihi anggaran`
                      : `${budgetedCount} pos anggaran aman`
                    : 'Belum ada batas anggaran aktif'}
                </p>
              </div>
            </OverviewStatTile>
          </motion.div>

          {/* Chart Legend & Count */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-subtle">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="w-2.5 h-2.5 rounded-xs bg-brand shrink-0"
                  aria-hidden="true"
                />
                <span className="text-ink font-medium">
                  Realisasi {formatMonthLabel(monthKey)}
                </span>
              </span>

              {compareMode === 'budget' && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className="w-2.5 h-2.5 rounded-xs bg-slate-400 dark:bg-slate-500 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-ink font-medium">Batas Anggaran</span>
                </span>
              )}

              {compareMode === 'mom' && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className="w-2.5 h-2.5 rounded-xs bg-slate-400 dark:bg-slate-500 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-ink font-medium">{prevMonthLabel}</span>
                </span>
              )}

              {overBudgetCount > 0 && compareMode === 'actual' && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className="w-2.5 h-2.5 rounded-xs bg-red-600 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-ink-muted">Melebihi anggaran</span>
                </span>
              )}
            </div>

            <span className="font-mono tabular-nums">
              Menampilkan {visibleData.length} kategori
            </span>
          </div>

          {/* Interactive Recharts Category Bar Chart */}
          <div
            className={orientation === 'vertical' ? 'w-full h-72 sm:h-80' : 'w-full'}
            style={
              orientation === 'horizontal'
                ? { height: `${horizontalChartHeight}px` }
                : undefined
            }
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              {orientation === 'vertical' ? (
                <BarChart
                  data={visibleData}
                  margin={{ top: 12, right: 12, left: 4, bottom: 20 }}
                  barCategoryGap={compareMode === 'actual' ? '26%' : '20%'}
                  barGap={4}
                  onClick={(state) => {
                    const label = state?.activeLabel;
                    if (typeof label === 'string' && label) {
                      setSelectedCategory(label);
                    }
                  }}
                >
                  <CartesianGrid
                    stroke="var(--theme-line-subtle)"
                    strokeDasharray="4 4"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="category"
                    interval={0}
                    angle={visibleData.length > 5 ? -22 : 0}
                    textAnchor={visibleData.length > 5 ? 'end' : 'middle'}
                    height={visibleData.length > 5 ? 64 : 36}
                    tickFormatter={(val: string) => getShortCategoryLabel(val)}
                    tick={{ fontSize: 11, fill: 'var(--theme-ink-subtle)' }}
                    axisLine={{ stroke: 'var(--theme-line)' }}
                    tickLine={false}
                  />

                  <YAxis
                    width={58}
                    tickFormatter={(val: number) => formatCompactAxisRupiah(val)}
                    tick={{ fontSize: 11, fill: 'var(--theme-ink-subtle)' }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <Tooltip
                    cursor={{ fill: 'var(--theme-surface-hover)', opacity: 0.55 }}
                    wrapperStyle={{ zIndex: 30, pointerEvents: 'none' }}
                    content={(props) => (
                      <CategoryBarTooltip
                        active={props.active}
                        payload={props.payload as ReadonlyArray<CategoryBarTooltipItem> | undefined}
                        compareMode={compareMode}
                        prevMonthLabel={prevMonthLabel}
                      />
                    )}
                  />

                  <Bar
                    dataKey="spent"
                    name="Realisasi"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={compareMode === 'actual' ? 42 : 24}
                    cursor="pointer"
                    isAnimationActive={!shouldReduceMotion}
                    animationDuration={460}
                  >
                    {visibleData.map((entry) => {
                      const isSelected = activePoint?.category === entry.category;
                      const barFill =
                        compareMode === 'actual' && entry.overBudget
                          ? '#DC2626'
                          : compareMode === 'actual'
                            ? entry.color
                            : 'var(--theme-brand)';
                      return (
                        <Cell
                          key={`spent-v-${entry.category}`}
                          fill={barFill}
                          fillOpacity={isSelected ? 1 : 0.78}
                          stroke={isSelected ? 'var(--theme-ink)' : 'none'}
                          strokeWidth={isSelected ? 1.25 : 0}
                        />
                      );
                    })}
                  </Bar>

                  {compareMode === 'budget' && (
                    <Bar
                      dataKey="budgetLimit"
                      name="Batas Anggaran"
                      fill="#94A3B8"
                      fillOpacity={0.65}
                      radius={[5, 5, 0, 0]}
                      maxBarSize={24}
                      cursor="pointer"
                      isAnimationActive={!shouldReduceMotion}
                      animationDuration={500}
                    />
                  )}

                  {compareMode === 'mom' && (
                    <Bar
                      dataKey="prevSpent"
                      name={prevMonthLabel}
                      fill="#94A3B8"
                      fillOpacity={0.65}
                      radius={[5, 5, 0, 0]}
                      maxBarSize={24}
                      cursor="pointer"
                      isAnimationActive={!shouldReduceMotion}
                      animationDuration={500}
                    />
                  )}
                </BarChart>
              ) : (
                <BarChart
                  data={visibleData}
                  layout="vertical"
                  margin={{ top: 8, right: 16, left: 6, bottom: 8 }}
                  barCategoryGap={compareMode === 'actual' ? '22%' : '18%'}
                  barGap={3}
                  onClick={(state) => {
                    const label = state?.activeLabel;
                    if (typeof label === 'string' && label) {
                      setSelectedCategory(label);
                    }
                  }}
                >
                  <CartesianGrid
                    stroke="var(--theme-line-subtle)"
                    strokeDasharray="4 4"
                    horizontal={false}
                  />

                  <XAxis
                    type="number"
                    tickFormatter={(val: number) => formatCompactAxisRupiah(val)}
                    tick={{ fontSize: 11, fill: 'var(--theme-ink-subtle)' }}
                    axisLine={{ stroke: 'var(--theme-line)' }}
                    tickLine={false}
                  />

                  <YAxis
                    type="category"
                    dataKey="category"
                    width={132}
                    tickFormatter={(val: string) =>
                      val.length > 18 ? `${val.slice(0, 17).trimEnd()}…` : val
                    }
                    tick={{ fontSize: 11, fill: 'var(--theme-ink-muted)' }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <Tooltip
                    cursor={{ fill: 'var(--theme-surface-hover)', opacity: 0.55 }}
                    wrapperStyle={{ zIndex: 30, pointerEvents: 'none' }}
                    content={(props) => (
                      <CategoryBarTooltip
                        active={props.active}
                        payload={props.payload as ReadonlyArray<CategoryBarTooltipItem> | undefined}
                        compareMode={compareMode}
                        prevMonthLabel={prevMonthLabel}
                      />
                    )}
                  />

                  <Bar
                    dataKey="spent"
                    name="Realisasi"
                    radius={[0, 5, 5, 0]}
                    maxBarSize={compareMode === 'actual' ? 22 : 14}
                    cursor="pointer"
                    isAnimationActive={!shouldReduceMotion}
                    animationDuration={460}
                  >
                    {visibleData.map((entry) => {
                      const isSelected = activePoint?.category === entry.category;
                      const barFill =
                        compareMode === 'actual' && entry.overBudget
                          ? '#DC2626'
                          : compareMode === 'actual'
                            ? entry.color
                            : 'var(--theme-brand)';
                      return (
                        <Cell
                          key={`spent-h-${entry.category}`}
                          fill={barFill}
                          fillOpacity={isSelected ? 1 : 0.78}
                          stroke={isSelected ? 'var(--theme-ink)' : 'none'}
                          strokeWidth={isSelected ? 1.25 : 0}
                        />
                      );
                    })}
                  </Bar>

                  {compareMode === 'budget' && (
                    <Bar
                      dataKey="budgetLimit"
                      name="Batas Anggaran"
                      fill="#94A3B8"
                      fillOpacity={0.65}
                      radius={[0, 5, 5, 0]}
                      maxBarSize={14}
                      cursor="pointer"
                      isAnimationActive={!shouldReduceMotion}
                      animationDuration={500}
                    />
                  )}

                  {compareMode === 'mom' && (
                    <Bar
                      dataKey="prevSpent"
                      name={prevMonthLabel}
                      fill="#94A3B8"
                      fillOpacity={0.65}
                      radius={[0, 5, 5, 0]}
                      maxBarSize={14}
                      cursor="pointer"
                      isAnimationActive={!shouldReduceMotion}
                      animationDuration={500}
                    />
                  )}
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>

          {/* Interactive Selected Category Detail Strip */}
          {activePoint && (
            <div className="bg-surface-hover border border-line-subtle rounded-lg px-4 py-3 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStepCategory(-1)}
                      disabled={selectedIndex <= 0}
                      aria-label="Kategori sebelumnya"
                      className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-line-subtle bg-surface text-ink-muted hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStepCategory(1)}
                      disabled={
                        selectedIndex < 0 || selectedIndex >= visibleData.length - 1
                      }
                      aria-label="Kategori berikutnya"
                      className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-line-subtle bg-surface text-ink-muted hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: activePoint.color }}
                    aria-hidden="true"
                  />

                  <AnimatePresence mode="wait">
                    <motion.span
                      key={activePoint.category}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 2 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, y: -2 }}
                      transition={{ duration: shouldReduceMotion ? 0 : 0.16, ease: EASE_OUT }}
                      className="text-xs font-semibold text-ink truncate"
                    >
                      {activePoint.category}
                    </motion.span>
                  </AnimatePresence>

                  <span className="text-xs text-ink-subtle tabular-nums whitespace-nowrap">
                    · {activePoint.count} transaksi ({formatPercentId(activePoint.share, 1)})
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1.5 text-ink-muted">
                    <span>Realisasi:</span>
                    <strong className="font-semibold text-ink">
                      <AnimatedRupiah value={activePoint.spent} />
                    </strong>
                  </span>

                  {activePoint.budgetLimit > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-ink-muted">
                      <span>Anggaran:</span>
                      <strong
                        className={`font-semibold ${
                          activePoint.overBudget
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {formatRupiah(activePoint.budgetLimit)}
                      </strong>
                    </span>
                  )}

                  {activePoint.prevSpent > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-ink-muted">
                      <span>Bulan lalu:</span>
                      <strong className="font-semibold text-ink-muted">
                        {formatRupiah(activePoint.prevSpent)}
                      </strong>
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => onNavigateLedgerCategory(activePoint.category)}
                    className="inline-flex items-center gap-1 font-sans text-xs font-medium text-brand-ink hover:underline whitespace-nowrap shrink-0 min-h-[32px]"
                  >
                    <span>Lihat di Buku Kas</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {activePoint.transactions.length > 0 && (
                <div className="pt-2 border-t border-line-subtle divide-y divide-line-subtle">
                  {activePoint.transactions.slice(0, 3).map((tx) => {
                    const label = tx.description?.trim() || tx.category;
                    const rowContent = (
                      <>
                        <div className="min-w-0 flex items-center gap-2">
                          <span className="text-xs font-medium text-ink truncate">{label}</span>
                          <span className="text-[11px] font-mono tabular-nums text-ink-subtle shrink-0">
                            · {tx.transactionDate.slice(8, 10)}/{tx.transactionDate.slice(5, 7)}
                          </span>
                          {tx.memberName && (
                            <span className="text-[11px] text-ink-subtle hidden sm:inline truncate">
                              · {tx.memberName}
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-xs font-semibold tabular-nums text-red-600 dark:text-red-400 shrink-0">
                          -{formatRupiah(tx.amount)}
                        </span>
                      </>
                    );

                    return onEditTransaction ? (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        className="w-full flex items-center justify-between gap-3 py-2 px-1.5 min-h-[38px] hover:bg-surface/60 rounded-md text-left transition-colors"
                      >
                        {rowContent}
                      </button>
                    ) : (
                      <div
                        key={tx.id}
                        className="w-full flex items-center justify-between gap-3 py-2 px-1.5 min-h-[38px]"
                      >
                        {rowContent}
                      </div>
                    );
                  })}
                  {activePoint.transactions.length > 3 && (
                    <p className="pt-2 text-[11px] text-ink-subtle">
                      +{activePoint.transactions.length - 3} transaksi lainnya di kategori {activePoint.category}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
      </MonthChartTransition>
    </OverviewStatCardShell>
  );
}
