import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, PieChart as PieChartIcon, Plus } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Sector, Tooltip } from 'recharts';
import { EXPENSE_CATEGORY_COLORS, formatMonthLabel, formatRupiah } from '../lib/constants';
import {
  cardEntranceVariants,
  monthChartReducedMotionVariants,
  monthChartTransitionVariants,
  MOTION_EASE_OUT,
  SUBTLE_HOVER_SPRING,
  SUMMARY_CARD_HOVER_CLASS,
  SUMMARY_VIEWPORT,
} from '../lib/motionPresets';
import { TransactionItem } from '../types/finance';
import { MonthChartTransition, MonthLabelTransition } from './MonthChartTransition';

interface CategoryComparisonPieChartProps {
  monthKey: string;
  prevMonthKey: string;
  monthDirection?: number;
  monthExpenseTx: TransactionItem[];
  prevMonthExpenseTx: TransactionItem[];
  categoryColorMap?: Record<string, string>;
  isCompact?: boolean;
  onNavigateLedgerCategory: (category: string) => void;
  onOpenNewTransaction: (defaultType?: 'income' | 'expense') => void;
}

type PieViewMode = 'single' | 'compare_mom';

interface ComparisonPieSlice {
  category: string;
  amount: number;
  prevAmount: number;
  share: number;
  prevShare: number;
  count: number;
  diffAmount: number;
  diffPct: number | null;
  color: string;
  isGrouped?: boolean;
}

interface TooltipPayloadItem {
  payload?: ComparisonPieSlice;
}

interface ActivePieShapeProps {
  cx?: number;
  cy?: number;
  midAngle?: number;
  innerRadius?: number;
  outerRadius?: number;
  startAngle?: number;
  endAngle?: number;
  fill?: string;
  cornerRadius?: number;
  payload?: ComparisonPieSlice;
}

interface PieLabelProps {
  cx?: number;
  cy?: number;
  midAngle?: number;
  outerRadius?: number;
  payload?: ComparisonPieSlice;
}

const RADIAN = Math.PI / 180;
const FALLBACK_COLORS = [
  '#0F766E',
  '#0369A1',
  '#B45309',
  '#4338CA',
  '#15803D',
  '#BE123C',
  '#475569',
];

function getCatColor(
  category: string,
  idx: number,
  categoryColorMap?: Record<string, string>,
): string {
  return (
    categoryColorMap?.[category] ||
    EXPENSE_CATEGORY_COLORS[category] ||
    FALLBACK_COLORS[idx % FALLBACK_COLORS.length]
  );
}

function renderPieLabel({ cx = 0, cy = 0, midAngle = 0, outerRadius = 0, payload }: PieLabelProps) {
  if (!payload || payload.share < 6) return null;
  const r = outerRadius * 0.66;
  const x = cx + r * Math.cos(-midAngle * RADIAN);
  const y = cy + r * Math.sin(-midAngle * RADIAN);
  return (
    <text
      x={x}
      y={y}
      fill="#ffffff"
      textAnchor="middle"
      dominantBaseline="central"
      className="font-mono text-[11px] font-semibold pointer-events-none select-none"
      style={{ textShadow: '0 1px 2px rgba(0, 0, 0, 0.45)' }}
    >
      {`${Math.round(payload.share)}%`}
    </text>
  );
}

function ComparisonPieTooltip({
  active,
  payload,
  periodLabel,
}: {
  active?: boolean;
  payload?: ReadonlyArray<TooltipPayloadItem>;
  periodLabel: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const slice = payload[0]?.payload;
  if (!slice) return null;

  return (
    <div className="bg-surface border border-line rounded-lg px-3.5 py-2.5 shadow-sm text-xs space-y-1.5 min-w-[220px]">
      <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-1.5">
        <span className="inline-flex items-center gap-1.5 font-semibold text-ink min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-xs shrink-0"
            style={{ backgroundColor: slice.color }}
            aria-hidden="true"
          />
          <span className="truncate max-w-[140px]">{slice.category}</span>
        </span>
        <span className="font-mono font-semibold tabular-nums text-brand-ink shrink-0">
          {slice.share.toFixed(1).replace('.', ',')}%
        </span>
      </div>

      <div className="flex items-center justify-between gap-4">
        <span className="text-ink-subtle">{periodLabel}</span>
        <span className="font-mono font-bold tabular-nums text-ink">
          {formatRupiah(slice.amount)}
        </span>
      </div>

      {slice.prevAmount > 0 && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-ink-subtle">Pembanding</span>
          <span className="font-mono tabular-nums text-ink-muted">
            {formatRupiah(slice.prevAmount)}
          </span>
        </div>
      )}

      <div className="flex items-center justify-between gap-4 pt-1 border-t border-line-subtle">
        <span className="text-ink-subtle">Frekuensi</span>
        <span className="font-mono tabular-nums text-ink-muted">{slice.count} transaksi</span>
      </div>
    </div>
  );
}

export function CategoryComparisonPieChart({
  monthKey,
  prevMonthKey,
  monthDirection = 1,
  monthExpenseTx,
  prevMonthExpenseTx,
  categoryColorMap,
  isCompact = false,
  onNavigateLedgerCategory,
  onOpenNewTransaction,
}: CategoryComparisonPieChartProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [viewMode, setViewMode] = useState<PieViewMode>('single');
  const [topOnly, setTopOnly] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const currLabel = formatMonthLabel(monthKey);
  const prevLabel = formatMonthLabel(prevMonthKey);

  const { currentSlices, prevSlices, currTotal, prevTotal, allCategoriesCount } = useMemo(() => {
    const currMap = new Map<string, { amount: number; count: number }>();
    const prevMap = new Map<string, { amount: number; count: number }>();

    for (const tx of monthExpenseTx) {
      const entry = currMap.get(tx.category) ?? { amount: 0, count: 0 };
      entry.amount += tx.amount;
      entry.count += 1;
      currMap.set(tx.category, entry);
    }

    for (const tx of prevMonthExpenseTx) {
      const entry = prevMap.get(tx.category) ?? { amount: 0, count: 0 };
      entry.amount += tx.amount;
      entry.count += 1;
      prevMap.set(tx.category, entry);
    }

    const currSum = monthExpenseTx.reduce((s, t) => s + t.amount, 0);
    const prevSum = prevMonthExpenseTx.reduce((s, t) => s + t.amount, 0);

    const sortedCurrKeys = Array.from(currMap.keys()).sort(
      (a, b) => (currMap.get(b)?.amount ?? 0) - (currMap.get(a)?.amount ?? 0),
    );

    const buildCurrList = (): ComparisonPieSlice[] => {
      if (!topOnly || sortedCurrKeys.length <= 5) {
        return sortedCurrKeys.map((cat, idx) => {
          const curr = currMap.get(cat) ?? { amount: 0, count: 0 };
          const prev = prevMap.get(cat)?.amount ?? 0;
          const diffAmount = curr.amount - prev;
          return {
            category: cat,
            amount: curr.amount,
            prevAmount: prev,
            share: currSum > 0 ? (curr.amount / currSum) * 100 : 0,
            prevShare: prevSum > 0 ? (prev / prevSum) * 100 : 0,
            count: curr.count,
            diffAmount,
            diffPct: prev > 0 ? (diffAmount / prev) * 100 : null,
            color: getCatColor(cat, idx, categoryColorMap),
          };
        });
      }

      const head = sortedCurrKeys.slice(0, 5);
      const tail = sortedCurrKeys.slice(5);
      const headSlices: ComparisonPieSlice[] = head.map((cat, idx) => {
        const curr = currMap.get(cat) ?? { amount: 0, count: 0 };
        const prev = prevMap.get(cat)?.amount ?? 0;
        const diffAmount = curr.amount - prev;
        return {
          category: cat,
          amount: curr.amount,
          prevAmount: prev,
          share: currSum > 0 ? (curr.amount / currSum) * 100 : 0,
          prevShare: prevSum > 0 ? (prev / prevSum) * 100 : 0,
          count: curr.count,
          diffAmount,
          diffPct: prev > 0 ? (diffAmount / prev) * 100 : null,
          color: getCatColor(cat, idx, categoryColorMap),
        };
      });

      const tailAmount = tail.reduce((s, cat) => s + (currMap.get(cat)?.amount ?? 0), 0);
      const tailPrev = tail.reduce((s, cat) => s + (prevMap.get(cat)?.amount ?? 0), 0);
      const tailCount = tail.reduce((s, cat) => s + (currMap.get(cat)?.count ?? 0), 0);
      const tailDiff = tailAmount - tailPrev;

      return [
        ...headSlices,
        {
          category: `Kategori Lainnya (${tail.length})`,
          amount: tailAmount,
          prevAmount: tailPrev,
          share: currSum > 0 ? (tailAmount / currSum) * 100 : 0,
          prevShare: prevSum > 0 ? (tailPrev / prevSum) * 100 : 0,
          count: tailCount,
          diffAmount: tailDiff,
          diffPct: tailPrev > 0 ? (tailDiff / tailPrev) * 100 : null,
          color: '#64748B',
          isGrouped: true,
        },
      ];
    };

    const sortedPrevKeys = Array.from(prevMap.keys()).sort(
      (a, b) => (prevMap.get(b)?.amount ?? 0) - (prevMap.get(a)?.amount ?? 0),
    );

    const prevList: ComparisonPieSlice[] = sortedPrevKeys.map((cat, idx) => {
      const prev = prevMap.get(cat) ?? { amount: 0, count: 0 };
      const currAmt = currMap.get(cat)?.amount ?? 0;
      return {
        category: cat,
        amount: prev.amount,
        prevAmount: currAmt,
        share: prevSum > 0 ? (prev.amount / prevSum) * 100 : 0,
        prevShare: currSum > 0 ? (currAmt / currSum) * 100 : 0,
        count: prev.count,
        diffAmount: currAmt - prev.amount,
        diffPct: prev.amount > 0 ? ((currAmt - prev.amount) / prev.amount) * 100 : null,
        color: getCatColor(cat, idx, categoryColorMap),
      };
    });

    return {
      currentSlices: buildCurrList(),
      prevSlices: prevList,
      currTotal: currSum,
      prevTotal: prevSum,
      allCategoriesCount: sortedCurrKeys.length,
    };
  }, [monthExpenseTx, prevMonthExpenseTx, topOnly, categoryColorMap]);

  const highlightedSlice = useMemo(() => {
    if (currentSlices.length === 0) return null;
    if (activeCategory) {
      const found = currentSlices.find((s) => s.category === activeCategory);
      if (found) return found;
    }
    return currentSlices[0];
  }, [currentSlices, activeCategory]);

  const renderInteractiveShape = (props: ActivePieShapeProps) => {
    const seg = props.payload;
    const isMatched = activeCategory !== null && seg?.category === activeCategory;
    const isDimmed = activeCategory !== null && seg?.category !== activeCategory;
    const baseOuter = props.outerRadius ?? 100;
    const cx = props.cx ?? 0;
    const cy = props.cy ?? 0;
    const midAngle = props.midAngle ?? 0;
    const radialPull = isMatched && !shouldReduceMotion ? 5.5 : 0;
    const offsetX = radialPull * Math.cos(-midAngle * RADIAN);
    const offsetY = radialPull * Math.sin(-midAngle * RADIAN);

    return (
      <motion.g
        initial={false}
        animate={{
          x: offsetX,
          y: offsetY,
          scale: isMatched && !shouldReduceMotion ? 1.038 : 1,
          opacity: isDimmed ? 0.34 : 1,
        }}
        whileHover={
          shouldReduceMotion
            ? undefined
            : {
                scale: 1.045,
                transition: SUBTLE_HOVER_SPRING,
              }
        }
        whileTap={
          shouldReduceMotion
            ? undefined
            : {
                scale: 0.985,
                transition: { duration: 0.1 },
              }
        }
        transition={
          shouldReduceMotion
            ? { duration: 0 }
            : {
                x: SUBTLE_HOVER_SPRING,
                y: SUBTLE_HOVER_SPRING,
                scale: SUBTLE_HOVER_SPRING,
                opacity: { duration: 0.16, ease: MOTION_EASE_OUT },
              }
        }
        style={{
          transformOrigin: `${cx}px ${cy}px`,
          cursor: 'pointer',
          filter: isMatched
            ? 'drop-shadow(0 6px 14px rgba(15, 23, 42, 0.16))'
            : 'none',
        }}
      >
        <Sector
          cx={cx}
          cy={cy}
          innerRadius={props.innerRadius ?? 0}
          outerRadius={baseOuter}
          startAngle={props.startAngle}
          endAngle={props.endAngle}
          cornerRadius={props.cornerRadius}
          fill={props.fill}
          stroke="var(--theme-surface)"
          strokeWidth={isMatched ? 2.5 : 1.5}
        />
      </motion.g>
    );
  };

  return (
    <motion.section
      variants={shouldReduceMotion ? undefined : cardEntranceVariants}
      initial={shouldReduceMotion ? false : 'hidden'}
      whileInView="visible"
      viewport={SUMMARY_VIEWPORT}
      custom={0.04}
      aria-labelledby="recharts-category-pie-title"
      className={`bg-surface border border-line ${SUMMARY_CARD_HOVER_CLASS} rounded-xl ${
        isCompact ? 'p-4 sm:p-5' : 'p-5 sm:p-6'
      } space-y-5`}
    >
      {/* Header & Interactive Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-line-subtle pb-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <PieChartIcon className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
            <h2 id="recharts-category-pie-title" className="text-base font-semibold text-ink">
              Grafik Pie Perbandingan Pengeluaran Antar Kategori
            </h2>
          </div>
          <MonthLabelTransition
            transitionKey={monthKey}
            direction={monthDirection}
            as="p"
            className="text-xs text-ink-subtle"
          >
            {currLabel} · {allCategoriesCount} kategori aktif · Total{' '}
            <span className="font-mono font-semibold text-ink tabular-nums">
              {formatRupiah(currTotal)}
            </span>
          </MonthLabelTransition>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="tablist"
            aria-label="Mode tampilan pie chart perbandingan kategori"
            className="inline-flex items-center gap-1 p-1 bg-surface-muted border border-line-subtle rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'single'}
              onClick={() => setViewMode('single')}
              className={`px-3 py-1.5 min-h-[32px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'single'
                  ? 'bg-surface text-ink shadow-xs font-semibold'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Proporsi Kategori
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'compare_mom'}
              onClick={() => setViewMode('compare_mom')}
              className={`px-3 py-1.5 min-h-[32px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'compare_mom'
                  ? 'bg-surface text-ink shadow-xs font-semibold'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Banding{' '}
              <MonthLabelTransition
                transitionKey={prevMonthKey}
                direction={monthDirection}
              >
                {prevLabel}
              </MonthLabelTransition>
            </button>
          </div>

          {allCategoriesCount > 5 && viewMode === 'single' && (
            <button
              type="button"
              aria-pressed={topOnly}
              onClick={() => {
                setTopOnly((prev) => !prev);
                setActiveCategory(null);
              }}
              className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                topOnly
                  ? 'bg-brand-soft border-brand/35 text-brand-ink font-semibold'
                  : 'bg-surface border-line text-ink-muted hover:text-ink hover:bg-surface-hover'
              }`}
            >
              {topOnly ? 'Semua Kategori' : 'Fokus Top 5'}
            </button>
          )}
        </div>
      </div>

      {/* Empty State & Animated Chart Body */}
      {currentSlices.length === 0 ? (
        <MonthChartTransition transitionKey={`empty-${monthKey}`} direction={monthDirection}>
          <div className="py-8 px-4 rounded-xl bg-surface-hover border border-line-subtle text-center space-y-3">
            <PieChartIcon className="w-8 h-8 text-ink-subtle mx-auto" aria-hidden="true" />
            <div className="space-y-1 max-w-md mx-auto">
              <p className="text-sm font-semibold text-ink">
                Belum ada pengeluaran pada {currLabel}
              </p>
              <p className="text-xs text-ink-subtle">
                Catat pengeluaran pertama Anda agar grafik pie perbandingan antar kategori otomatis muncul di sini.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenNewTransaction('expense')}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Catat Pengeluaran</span>
            </button>
          </div>
        </MonthChartTransition>
      ) : (
        <AnimatePresence mode="wait" initial={false} custom={monthDirection}>
          {viewMode === 'single' ? (
            <motion.div
              key={`single-${topOnly ? 'top5' : 'all'}-${monthKey}`}
              custom={monthDirection}
              variants={
                shouldReduceMotion
                  ? monthChartReducedMotionVariants
                  : monthChartTransitionVariants
              }
              initial="enter"
              animate="center"
              exit="exit"
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
            >
          {/* Left: Full Recharts Pie Chart */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div
              className="w-full max-w-[300px] h-[270px]"
              role="img"
              aria-label={`Grafik pie perbandingan pengeluaran antar kategori bulan ${currLabel}`}
            >
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie
                    data={currentSlices}
                    dataKey="amount"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    startAngle={90}
                    endAngle={-270}
                    innerRadius={0}
                    outerRadius={106}
                    paddingAngle={currentSlices.length > 1 ? 1.5 : 0}
                    cornerRadius={2}
                    labelLine={false}
                    label={renderPieLabel}
                    isAnimationActive={!shouldReduceMotion}
                    animationDuration={520}
                    animationEasing="ease-out"
                    shape={renderInteractiveShape}
                    onMouseEnter={(_data, idx) => {
                      const s = currentSlices[idx];
                      if (s) setActiveCategory(s.category);
                    }}
                    onMouseLeave={() => setActiveCategory(null)}
                    onClick={(_data, idx) => {
                      const s = currentSlices[idx];
                      if (!s) return;
                      if (!s.isGrouped) {
                        setActiveCategory((prev) => (prev === s.category ? null : s.category));
                      }
                    }}
                  >
                    {currentSlices.map((slice) => (
                      <Cell key={slice.category} fill={slice.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    wrapperStyle={{ zIndex: 30, pointerEvents: 'none' }}
                    content={(tooltipProps) => (
                      <ComparisonPieTooltip
                        active={tooltipProps.active}
                        payload={
                          tooltipProps.payload as ReadonlyArray<TooltipPayloadItem> | undefined
                        }
                        periodLabel={currLabel}
                      />
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <AnimatePresence mode="wait">
              {highlightedSlice && (
                <motion.div
                  key={highlightedSlice.category}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.16, ease: MOTION_EASE_OUT }}
                  className="w-full max-w-[300px] border-t border-line-subtle pt-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: highlightedSlice.color }}
                      aria-hidden="true"
                    />
                    <span className="font-semibold text-ink truncate">
                      {highlightedSlice.category}
                    </span>
                  </div>
                  <span className="font-mono font-bold tabular-nums text-brand-ink shrink-0">
                    {highlightedSlice.share.toFixed(1).replace('.', ',')}%
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right: Ranked Category Comparison Breakdown Table */}
          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex items-center justify-between text-xs text-ink-subtle px-2 pb-1 border-b border-line-subtle">
              <span>Kategori Pengeluaran</span>
              <span>Porsi · Nominal · vs Bulan Lalu</span>
            </div>

            <div className="divide-y divide-line-subtle max-h-[300px] overflow-y-auto pr-1">
              {currentSlices.map((slice) => {
                const isActive = activeCategory === slice.category;
                const isDimmed = activeCategory !== null && !isActive;
                return (
                  <motion.button
                    key={slice.category}
                    type="button"
                    whileHover={
                      shouldReduceMotion ? undefined : { x: 3, transition: SUBTLE_HOVER_SPRING }
                    }
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.99 }}
                    onMouseEnter={() => setActiveCategory(slice.category)}
                    onMouseLeave={() => setActiveCategory(null)}
                    onClick={() => {
                      if (!slice.isGrouped) onNavigateLedgerCategory(slice.category);
                    }}
                    className={`w-full text-left px-2.5 py-2.5 rounded-lg transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                      isActive
                        ? 'bg-brand-soft/60 ring-1 ring-brand/35'
                        : isDimmed
                          ? 'opacity-55 hover:opacity-100 hover:bg-surface-hover'
                          : 'hover:bg-surface-hover'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: slice.color }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-medium text-ink truncate">
                          {slice.category}
                        </p>
                        <p className="text-[11px] text-ink-subtle font-mono tabular-nums">
                          {slice.count} transaksi · {slice.share.toFixed(1).replace('.', ',')}%
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-0.5 font-mono tabular-nums">
                      <p className="text-xs sm:text-sm font-semibold text-ink">
                        {formatRupiah(slice.amount)}
                      </p>
                      <p
                        className={`text-[11px] inline-flex items-center justify-end gap-0.5 ${
                          slice.diffPct === null
                            ? 'text-ink-subtle'
                            : slice.diffAmount > 0
                              ? 'text-red-600 dark:text-red-400'
                              : slice.diffAmount < 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-ink-subtle'
                        }`}
                      >
                        {slice.diffPct === null ? (
                          <span>Baru bulan ini</span>
                        ) : (
                          <>
                            {slice.diffAmount > 0 ? (
                              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                            ) : slice.diffAmount < 0 ? (
                              <ArrowDownRight className="w-3 h-3" aria-hidden="true" />
                            ) : null}
                            <span>
                              {slice.diffPct > 0 ? '+' : ''}
                              {slice.diffPct.toFixed(0)}%
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {highlightedSlice && !highlightedSlice.isGrouped && (
              <div className="pt-2 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => onNavigateLedgerCategory(highlightedSlice.category)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-ink hover:underline cursor-pointer"
                >
                  <span>Filter {highlightedSlice.category} di Buku Kas</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
            </motion.div>
          ) : (
            /* Side-by-Side Month-over-Month Recharts Pie Comparison */
            <motion.div
              key={`mom-${monthKey}`}
              custom={monthDirection}
              variants={
                shouldReduceMotion
                  ? monthChartReducedMotionVariants
                  : monthChartTransitionVariants
              }
              initial="enter"
              animate="center"
              exit="exit"
              className="space-y-4"
            >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-0 md:divide-x divide-line-subtle items-start">
            {/* Current Month Pie */}
            <div className="md:pr-6 space-y-2">
              <div className="flex items-center justify-between text-xs border-b border-line-subtle pb-2">
                <span className="font-semibold text-ink">{currLabel} (Bulan Ini)</span>
                <span className="font-mono font-bold tabular-nums text-ink">
                  {formatRupiah(currTotal)}
                </span>
              </div>
              <div className="w-full h-[235px]">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <PieChart>
                    <Pie
                      data={currentSlices}
                      dataKey="amount"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      startAngle={90}
                      endAngle={-270}
                      innerRadius={0}
                      outerRadius={92}
                      paddingAngle={currentSlices.length > 1 ? 1.5 : 0}
                      labelLine={false}
                      label={renderPieLabel}
                      shape={renderInteractiveShape}
                      isAnimationActive={!shouldReduceMotion}
                      animationDuration={520}
                      onMouseEnter={(_d, idx) => {
                        const s = currentSlices[idx];
                        if (s) setActiveCategory(s.category);
                      }}
                      onMouseLeave={() => setActiveCategory(null)}
                    >
                      {currentSlices.map((slice) => (
                        <Cell key={`curr-${slice.category}`} fill={slice.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      wrapperStyle={{ zIndex: 30, pointerEvents: 'none' }}
                      content={(tooltipProps) => (
                        <ComparisonPieTooltip
                          active={tooltipProps.active}
                          payload={
                            tooltipProps.payload as ReadonlyArray<TooltipPayloadItem> | undefined
                          }
                          periodLabel={currLabel}
                        />
                      )}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Previous Month Pie */}
            <div className="md:pl-6 pt-4 md:pt-0 border-t md:border-t-0 border-line-subtle space-y-2">
              <div className="flex items-center justify-between text-xs border-b border-line-subtle pb-2">
                <span className="font-semibold text-ink">{prevLabel} (Bulan Lalu)</span>
                <span className="font-mono font-bold tabular-nums text-ink-muted">
                  {formatRupiah(prevTotal)}
                </span>
              </div>
              {prevSlices.length === 0 ? (
                <div className="h-[235px] flex items-center justify-center text-center px-4">
                  <p className="text-xs text-ink-subtle">
                    Belum ada catatan pengeluaran pada {prevLabel} sebagai pembanding.
                  </p>
                </div>
              ) : (
                <div className="w-full h-[235px]">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <PieChart>
                      <Pie
                        data={prevSlices}
                        dataKey="amount"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        startAngle={90}
                        endAngle={-270}
                        innerRadius={0}
                        outerRadius={92}
                        paddingAngle={prevSlices.length > 1 ? 1.5 : 0}
                        labelLine={false}
                        label={renderPieLabel}
                        shape={renderInteractiveShape}
                        isAnimationActive={!shouldReduceMotion}
                        animationDuration={520}
                        onMouseEnter={(_d, idx) => {
                          const s = prevSlices[idx];
                          if (s) setActiveCategory(s.category);
                        }}
                        onMouseLeave={() => setActiveCategory(null)}
                      >
                        {prevSlices.map((slice) => (
                          <Cell key={`prev-${slice.category}`} fill={slice.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        wrapperStyle={{ zIndex: 30, pointerEvents: 'none' }}
                        content={(tooltipProps) => (
                          <ComparisonPieTooltip
                            active={tooltipProps.active}
                            payload={
                              tooltipProps.payload as ReadonlyArray<TooltipPayloadItem> | undefined
                            }
                            periodLabel={prevLabel}
                          />
                        )}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <p className="text-xs text-ink-subtle text-center border-t border-line-subtle pt-3">
            Arahkan kursor ke salah satu kategori pada diagram mana pun untuk menyorot perbandingan porsi di kedua bulan secara bersamaan.
          </p>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </motion.section>
  );
}
