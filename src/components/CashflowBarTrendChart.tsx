import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { BarChart3, Filter, Plus, RotateCcw } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_COLORS,
  formatMonthLabel,
  formatRupiah,
  shiftMonthKey,
} from '../lib/constants';
import {
  STAT_STRIP_VIEWPORT,
  staggerListVariants,
} from '../lib/motionPresets';
import { TransactionItem, TransactionType } from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';
import { AnimatedPercent } from './DonutPrimitives';
import { OverviewStatCardShell, OverviewStatTile } from './OverviewStatMotion';
import { MonthLabelTransition } from './MonthChartTransition';

interface CashflowBarTrendChartProps {
  monthKey: string;
  monthDirection?: number;
  transactions: TransactionItem[];
  rangeMonths?: 6 | 12;
  title?: string;
  subtitle?: string;
  isCompact?: boolean;
  embedded?: boolean;
  expenseCategories?: readonly string[];
  selectedCategory?: string;
  onSelectCategory?: (category: string) => void;
  onOpenReports?: () => void;
  onOpenNewTransaction?: (type?: TransactionType) => void;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

function formatCompactRupiahAxis(val: number): string {
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}M`;
  if (val >= 1_000_000) {
    const jt = val / 1_000_000;
    return `${jt >= 10 ? Math.round(jt) : jt.toFixed(1)}Jt`;
  }
  if (val >= 1_000) return `${Math.round(val / 1_000)}rb`;
  return String(Math.round(val));
}

export function CashflowBarTrendChart({
  monthKey,
  monthDirection = 1,
  transactions,
  rangeMonths = 6,
  title,
  subtitle,
  isCompact = false,
  embedded = false,
  expenseCategories,
  selectedCategory,
  onSelectCategory,
  onOpenReports,
  onOpenNewTransaction,
}: CashflowBarTrendChartProps) {
  const shouldReduceMotion = useReducedMotion();
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(monthKey);
  const [internalCategory, setInternalCategory] = useState<string>('');
  const [focusCategoryOnly, setFocusCategoryOnly] = useState<boolean>(false);

  const activeCategory =
    selectedCategory !== undefined ? selectedCategory : internalCategory;

  const setActiveCategory = (nextCat: string) => {
    if (onSelectCategory) {
      onSelectCategory(nextCat);
    } else {
      setInternalCategory(nextCat);
    }
    if (!nextCat) {
      setFocusCategoryOnly(false);
    }
  };

  useEffect(() => {
    setSelectedMonthKey(monthKey);
  }, [monthKey, rangeMonths]);

  const rangeKeys = useMemo(() => {
    const keys: string[] = [];
    for (let i = rangeMonths - 1; i >= 0; i -= 1) {
      keys.push(shiftMonthKey(monthKey, -i));
    }
    return keys;
  }, [monthKey, rangeMonths]);

  const categoryOptions = useMemo(() => {
    const keySet = new Set(rangeKeys);
    const totalsByCat = new Map<string, number>();

    const baseCats =
      expenseCategories && expenseCategories.length > 0
        ? expenseCategories
        : EXPENSE_CATEGORIES;

    baseCats.forEach((cat) => totalsByCat.set(cat, 0));

    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      const mk = tx.transactionDate.slice(0, 7);
      if (!keySet.has(mk)) continue;
      totalsByCat.set(tx.category, (totalsByCat.get(tx.category) ?? 0) + tx.amount);
    }

    return Array.from(totalsByCat.entries())
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => {
        if (b.total !== a.total) return b.total - a.total;
        return a.category.localeCompare(b.category, 'id-ID');
      });
  }, [expenseCategories, rangeKeys, transactions]);

  const monthSeries = useMemo(() => {
    return rangeKeys.map((mk) => {
      let income = 0;
      let totalExpense = 0;
      let filteredExpense = 0;
      let count = 0;
      let filteredExpenseCount = 0;

      for (const tx of transactions) {
        if (!tx.transactionDate.startsWith(mk)) continue;
        count += 1;
        if (tx.type === 'income') {
          income += tx.amount;
        } else if (tx.type === 'expense') {
          totalExpense += tx.amount;
          if (!activeCategory || tx.category === activeCategory) {
            filteredExpense += tx.amount;
            filteredExpenseCount += 1;
          }
        }
      }

      const [y, m] = mk.split('-').map(Number);
      const shortLabel = new Intl.DateTimeFormat('id-ID', {
        month: 'short',
        year: '2-digit',
      }).format(new Date(y, m - 1, 1));

      const shareOfTotal =
        totalExpense > 0 ? (filteredExpense / totalExpense) * 100 : 0;

      return {
        monthKey: mk,
        label: formatMonthLabel(mk),
        shortLabel,
        income,
        expense: filteredExpense,
        totalExpense,
        shareOfTotal,
        net: income - totalExpense,
        count: activeCategory ? filteredExpenseCount : count,
      };
    });
  }, [activeCategory, rangeKeys, transactions]);

  const maxBarValue = useMemo(() => {
    let maxVal = 0;
    for (const m of monthSeries) {
      if (!(activeCategory && focusCategoryOnly) && m.income > maxVal) {
        maxVal = m.income;
      }
      if (m.expense > maxVal) maxVal = m.expense;
    }
    return maxVal > 0 ? maxVal : 1;
  }, [activeCategory, focusCategoryOnly, monthSeries]);

  const hasAnyData = useMemo(
    () =>
      monthSeries.some((m) =>
        activeCategory && focusCategoryOnly
          ? m.expense > 0
          : m.income > 0 || m.expense > 0 || m.totalExpense > 0,
      ),
    [activeCategory, focusCategoryOnly, monthSeries],
  );

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    let totalAllExpense = 0;
    for (const m of monthSeries) {
      income += m.income;
      expense += m.expense;
      totalAllExpense += m.totalExpense;
    }
    const net = income - totalAllExpense;
    const savingRate = income > 0 ? (net / income) * 100 : 0;
    const categoryShare =
      totalAllExpense > 0 ? (expense / totalAllExpense) * 100 : 0;
    const avgCategoryPerMonth =
      monthSeries.length > 0 ? expense / monthSeries.length : 0;
    return {
      income,
      expense,
      totalAllExpense,
      net,
      savingRate,
      categoryShare,
      avgCategoryPerMonth,
    };
  }, [monthSeries]);

  const activePoint = useMemo(
    () =>
      monthSeries.find((m) => m.monthKey === selectedMonthKey) ??
      monthSeries[monthSeries.length - 1],
    [monthSeries, selectedMonthKey],
  );

  const activeCategoryColor = activeCategory
    ? EXPENSE_CATEGORY_COLORS[activeCategory] || '#DC2626'
    : undefined;

  const quickTopCategories = useMemo(
    () => categoryOptions.filter((c) => c.total > 0).slice(0, 4),
    [categoryOptions],
  );

  const yTicks = [1, 0.75, 0.5, 0.25, 0];
  const cardPadding = isCompact ? 'p-4 sm:p-5' : 'p-5 sm:p-6';
  const resolvedTitle =
    title ?? `Tren Pemasukan & Pengeluaran ${rangeMonths} Bulan Terakhir`;
  const resolvedSubtitle =
    subtitle ??
    `Perbandingan arus kas periode ${monthSeries[0]?.label ?? ''} – ${monthSeries[monthSeries.length - 1]?.label ?? ''}`;
  const showIncomeBars = !(activeCategory && focusCategoryOnly);

  const chartBody = (
    <div className="space-y-5">
      {!embedded && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 min-w-0">
              <BarChart3 className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
              <h2 className="text-base font-semibold text-ink truncate">{resolvedTitle}</h2>
            </div>
            <MonthLabelTransition
              transitionKey={`${monthKey}-${rangeMonths}`}
              direction={monthDirection}
              as="p"
              className="text-xs text-ink-subtle truncate"
            >
              {resolvedSubtitle}
            </MonthLabelTransition>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <div className="flex items-center gap-4 text-xs text-ink-subtle">
              {showIncomeBars && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className="w-2.5 h-2.5 rounded-xs bg-emerald-600 dark:bg-emerald-500 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Pemasukan</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className={`w-2.5 h-2.5 rounded-xs shrink-0 ${
                    activeCategory ? '' : 'bg-red-500 dark:bg-red-400'
                  }`}
                  style={
                    activeCategory && activeCategoryColor
                      ? { backgroundColor: activeCategoryColor }
                      : undefined
                  }
                  aria-hidden="true"
                />
                <span>{activeCategory ? `Keluar: ${activeCategory}` : 'Pengeluaran'}</span>
              </span>
            </div>

            {onOpenReports && (
              <button
                type="button"
                onClick={onOpenReports}
                className="text-xs font-medium text-brand-ink hover:underline whitespace-nowrap min-h-[36px] px-1"
              >
                Buka Laporan
              </button>
            )}
          </div>
        </div>
      )}

      {/* Interactive Expense Category Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 bg-surface-hover/60 border border-line-subtle rounded-lg p-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted shrink-0">
            <Filter className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
            <label htmlFor={`cashflow-cat-filter-${embedded ? 'rep' : 'ovr'}`}>
              Filter Kategori Pengeluaran:
            </label>
          </div>

          <select
            id={`cashflow-cat-filter-${embedded ? 'rep' : 'ovr'}`}
            value={activeCategory}
            onChange={(e) => setActiveCategory(e.target.value)}
            className="px-3 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface border border-line rounded-md focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
          >
            <option value="">Semua Kategori Pengeluaran</option>
            {categoryOptions.map((opt) => (
              <option key={opt.category} value={opt.category}>
                {opt.category} ({formatRupiah(opt.total)})
              </option>
            ))}
          </select>

          {activeCategory && (
            <button
              type="button"
              onClick={() => setActiveCategory('')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] text-xs font-medium text-ink-muted hover:text-ink bg-surface border border-line rounded-md transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={activeCategory === ''}
            onClick={() => setActiveCategory('')}
            className={`px-2.5 py-1 min-h-[30px] text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
              activeCategory === ''
                ? 'bg-brand text-white border-brand'
                : 'bg-surface text-ink-muted border-line hover:text-ink'
            }`}
          >
            Semua
          </button>

          {quickTopCategories.map((item) => {
            const isActive = activeCategory === item.category;
            return (
              <button
                key={item.category}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveCategory(isActive ? '' : item.category)}
                className={`px-2.5 py-1 min-h-[30px] text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-brand text-white border-brand'
                    : 'bg-surface text-ink-muted border-line hover:text-ink'
                }`}
              >
                {item.category}
              </button>
            );
          })}

          {activeCategory && (
            <button
              type="button"
              aria-pressed={focusCategoryOnly}
              onClick={() => setFocusCategoryOnly((prev) => !prev)}
              className={`px-2.5 py-1 min-h-[30px] text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
                focusCategoryOnly
                  ? 'bg-brand-soft border-brand/40 text-brand-ink'
                  : 'bg-surface border-line text-ink-muted hover:text-ink'
              }`}
            >
              {focusCategoryOnly ? 'Fokus Kategori' : 'Tampilkan Pemasukan'}
            </button>
          )}
        </div>
      </div>

      {!hasAnyData ? (
        <div className="py-8 text-center space-y-3">
          <p className="text-sm text-ink-subtle max-w-md mx-auto">
            {activeCategory
              ? `Belum ada catatan pengeluaran kategori "${activeCategory}" dalam ${rangeMonths} bulan terakhir.`
              : `Belum ada catatan pemasukan atau pengeluaran dalam ${rangeMonths} bulan terakhir untuk divisualisasikan.`}
          </p>
          {activeCategory ? (
            <button
              type="button"
              onClick={() => setActiveCategory('')}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[38px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tampilkan Semua Pengeluaran</span>
            </button>
          ) : (
            onOpenNewTransaction && (
              <button
                type="button"
                onClick={() => onOpenNewTransaction('expense')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Catat Transaksi</span>
              </button>
            )
          )}
        </div>
      ) : (
        <>
          {/* 3-Column Range Summary Strip (shown on Overview for immediate context) */}
          {!embedded && (
            <motion.div
              variants={shouldReduceMotion ? undefined : staggerListVariants}
              initial={shouldReduceMotion ? false : 'hidden'}
              whileInView="visible"
              viewport={STAT_STRIP_VIEWPORT}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-0 sm:divide-x divide-line-subtle pb-4 border-b border-line-subtle"
            >
              <OverviewStatTile
                tone="emerald"
                className="sm:pr-5"
                innerClassName="px-2 py-1.5 -mx-2 -my-1.5 space-y-0.5"
              >
                <p className="text-xs text-ink-subtle">Total Pemasukan ({rangeMonths} bln)</p>
                <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  <AnimatedRupiah value={totals.income} />
                </p>
              </OverviewStatTile>
              <OverviewStatTile
                tone="red"
                className="sm:px-5 pt-2 sm:pt-0 border-t sm:border-t-0 border-line-subtle"
                innerClassName="px-2 py-1.5 -mx-2 -my-1.5 space-y-0.5"
              >
                <p className="text-xs text-ink-subtle truncate">
                  {activeCategory
                    ? `Total ${activeCategory} (${rangeMonths} bln)`
                    : `Total Pengeluaran (${rangeMonths} bln)`}
                </p>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
                    <AnimatedRupiah value={totals.expense} />
                  </p>
                  {activeCategory && (
                    <AnimatedPercent
                      value={totals.categoryShare}
                      decimals={1}
                      className="text-xs font-mono font-semibold text-ink-subtle shrink-0"
                    />
                  )}
                </div>
              </OverviewStatTile>
              <OverviewStatTile
                tone={activeCategory ? 'neutral' : totals.net >= 0 ? 'brand' : 'red'}
                className="sm:pl-5 pt-2 sm:pt-0 border-t sm:border-t-0 border-line-subtle"
                innerClassName="px-2 py-1.5 -mx-2 -my-1.5 space-y-0.5"
              >
                <p className="text-xs text-ink-subtle">
                  {activeCategory
                    ? `Rata-rata/bln (${activeCategory})`
                    : 'Selisih Bersih & Tabungan'}
                </p>
                {activeCategory ? (
                  <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-ink">
                    <AnimatedRupiah value={totals.avgCategoryPerMonth} />
                  </p>
                ) : (
                  <div className="flex items-baseline justify-between gap-2">
                    <p
                      className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
                        totals.net >= 0
                          ? 'text-brand-ink'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      <AnimatedRupiah value={totals.net} />
                    </p>
                    <AnimatedPercent
                      value={totals.savingRate}
                      decimals={1}
                      className={`text-xs font-mono font-semibold shrink-0 ${
                        totals.savingRate >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    />
                  </div>
                )}
              </OverviewStatTile>
            </motion.div>
          )}

          {/* Animated Grouped Bar Plot with Y-Axis Gridlines */}
          <div className="overflow-x-auto">
            <div className={rangeMonths > 6 ? 'min-w-[660px]' : 'min-w-[480px]'}>
              <div className="relative flex gap-3 pt-2">
                {/* Y-Axis Labels */}
                <div
                  className="w-11 shrink-0 h-48 flex flex-col justify-between text-right pr-1 select-none"
                  aria-hidden="true"
                >
                  {yTicks.map((ratio) => (
                    <span
                      key={ratio}
                      className="text-[10px] leading-none font-mono tabular-nums text-ink-subtle"
                    >
                      {ratio === 0 ? '0' : formatCompactRupiahAxis(maxBarValue * ratio)}
                    </span>
                  ))}
                </div>

                {/* Bars Area */}
                <div className="relative flex-1">
                  {/* Horizontal Dashed Reference Lines */}
                  <div
                    className="absolute inset-x-0 top-0 h-48 flex flex-col justify-between pointer-events-none"
                    aria-hidden="true"
                  >
                    {yTicks.map((ratio) => (
                      <div
                        key={ratio}
                        className={`w-full border-t ${
                          ratio === 0
                            ? 'border-line'
                            : 'border-dashed border-line-subtle'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Interactive Month Bar Columns */}
                  <LayoutGroup id={`cashflow-bars-${rangeMonths}-${embedded ? 'rep' : 'ovr'}`}>
                    <div className="relative z-10 flex items-end justify-between gap-1.5 sm:gap-2.5">
                      {monthSeries.map((m, idx) => {
                        const incScale =
                          m.income > 0 ? Math.max(m.income / maxBarValue, 0.03) : 0.012;
                        const expScale =
                          m.expense > 0 ? Math.max(m.expense / maxBarValue, 0.03) : 0.012;
                        const isSelected = activePoint?.monthKey === m.monthKey;
                        const isCurrentTarget = m.monthKey === monthKey;

                        return (
                          <motion.button
                            layout
                            key={m.monthKey}
                            type="button"
                            onMouseEnter={() => setSelectedMonthKey(m.monthKey)}
                            onFocus={() => setSelectedMonthKey(m.monthKey)}
                            onClick={() => setSelectedMonthKey(m.monthKey)}
                            aria-pressed={isSelected}
                            aria-label={`${m.label}: Pemasukan ${formatRupiah(m.income)}, ${
                              activeCategory ? `Pengeluaran ${activeCategory}` : 'Pengeluaran'
                            } ${formatRupiah(m.expense)}`}
                            className={`flex-1 flex flex-col items-center rounded-lg pt-0 pb-1.5 px-1 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                              isSelected
                                ? 'bg-surface-hover/85'
                                : 'hover:bg-surface-hover/50'
                            }`}
                          >
                            {/* Paired Vertical Bars (Compositor-only scaleY animation from bottom) */}
                            <div className="w-full h-48 flex items-end justify-center gap-1 sm:gap-1.5">
                              {showIncomeBars && (
                                <div className="w-3.5 sm:w-5 h-full flex items-end">
                                  <motion.div
                                    initial={{ scaleY: 0, opacity: 0.35 }}
                                    animate={{
                                      scaleY: incScale,
                                      opacity: m.income > 0 ? (isSelected ? 1 : 0.88) : 0.3,
                                    }}
                                    transition={{
                                      duration: shouldReduceMotion ? 0 : 0.56,
                                      delay: shouldReduceMotion ? 0 : idx * 0.045,
                                      ease: EASE_OUT,
                                    }}
                                    className="w-full h-full origin-bottom rounded-t-md bg-emerald-600 dark:bg-emerald-500 will-change-transform"
                                  />
                                </div>
                              )}
                              <div
                                className={`${
                                  showIncomeBars ? 'w-3.5 sm:w-5' : 'w-6 sm:w-8'
                                } h-full flex items-end`}
                              >
                                <motion.div
                                  initial={{ scaleY: 0, opacity: 0.35 }}
                                  animate={{
                                    scaleY: expScale,
                                    opacity: m.expense > 0 ? (isSelected ? 1 : 0.88) : 0.3,
                                  }}
                                  transition={{
                                    duration: shouldReduceMotion ? 0 : 0.56,
                                    delay: shouldReduceMotion ? 0 : idx * 0.045 + 0.05,
                                    ease: EASE_OUT,
                                  }}
                                  className={`w-full h-full origin-bottom rounded-t-md will-change-transform ${
                                    activeCategory ? '' : 'bg-red-500 dark:bg-red-400'
                                  }`}
                                  style={
                                    activeCategory && activeCategoryColor
                                      ? { backgroundColor: activeCategoryColor }
                                      : undefined
                                  }
                                />
                              </div>
                            </div>

                            {/* Month Label */}
                            <span
                              className={`mt-2 text-[11px] font-mono tabular-nums whitespace-nowrap ${
                                isSelected
                                  ? 'text-brand-ink font-semibold'
                                  : isCurrentTarget
                                    ? 'text-ink font-medium'
                                    : 'text-ink-subtle'
                              }`}
                            >
                              {m.shortLabel}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </LayoutGroup>
                </div>
              </div>
            </div>
          </div>

          {/* Selected / Hovered Month Interactive Detail Strip */}
          {activePoint && (
            <div className="bg-surface-hover border border-line-subtle rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={`${activePoint.monthKey}-${activeCategory || 'all'}`}
                    initial={{ opacity: 0, y: 2 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -2 }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.16, ease: EASE_OUT }}
                    className="text-xs font-semibold text-ink truncate"
                  >
                    {activePoint.label}
                    {activeCategory ? ` · ${activeCategory}` : ''}
                  </motion.span>
                </AnimatePresence>
                <span className="text-xs text-ink-subtle tabular-nums whitespace-nowrap">
                  · {activePoint.count} transaksi
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono tabular-nums">
                {!focusCategoryOnly && (
                  <span className="inline-flex items-center gap-1.5 text-ink-muted">
                    <span
                      className="w-2 h-2 rounded-xs bg-emerald-600 dark:bg-emerald-500 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Masuk:</span>
                    <strong className="font-semibold text-emerald-700 dark:text-emerald-400">
                      <AnimatedRupiah value={activePoint.income} />
                    </strong>
                  </span>
                )}

                <span className="inline-flex items-center gap-1.5 text-ink-muted">
                  <span
                    className={`w-2 h-2 rounded-xs shrink-0 ${
                      activeCategory ? '' : 'bg-red-500 dark:bg-red-400'
                    }`}
                    style={
                      activeCategory && activeCategoryColor
                        ? { backgroundColor: activeCategoryColor }
                        : undefined
                    }
                    aria-hidden="true"
                  />
                  <span>{activeCategory ? `${activeCategory}:` : 'Keluar:'}</span>
                  <strong className="font-semibold text-red-600 dark:text-red-400">
                    <AnimatedRupiah value={activePoint.expense} />
                  </strong>
                </span>

                {activeCategory ? (
                  <span className="inline-flex items-center gap-1.5 text-ink-muted">
                    <span>Porsi bulan ini:</span>
                    <strong className="font-semibold text-brand-ink">
                      <AnimatedPercent value={activePoint.shareOfTotal} decimals={1} />
                    </strong>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-ink-muted">
                    <span>{activePoint.net >= 0 ? 'Surplus:' : 'Defisit:'}</span>
                    <strong
                      className={`font-semibold ${
                        activePoint.net >= 0
                          ? 'text-brand-ink'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      <AnimatedRupiah value={activePoint.net} />
                    </strong>
                  </span>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );

  if (embedded) {
    return chartBody;
  }

  return (
    <OverviewStatCardShell
      tone="brand"
      contentClassName={cardPadding}
      ariaLabel={resolvedTitle}
    >
      {chartBody}
    </OverviewStatCardShell>
  );
}
