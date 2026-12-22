import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  PieChart as PieChartIcon,
} from 'lucide-react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Sector,
  Tooltip,
} from 'recharts';
import { EXPENSE_CATEGORY_COLORS, formatRupiah } from '../lib/constants';
import { SUBTLE_HOVER_SPRING } from '../lib/motionPresets';
import { AnimatedRupiah } from './AnimatedRupiah';
import { AnimatedPercent, formatPercentId } from './DonutPrimitives';
import { MonthChartTransition } from './MonthChartTransition';

export interface CategorySlice {
  category: string;
  spent: number;
  share: number;
  count?: number;
  limit?: number;
}

interface ExpenseDonutChartProps {
  items: CategorySlice[];
  totalExpense: number;
  monthKey?: string;
  monthLabel?: string;
  monthDirection?: number;
  categoryColorMap?: Record<string, string>;
  onSelectCategory: (category: string) => void;
}

type ChartVariant = 'pie' | 'donut';

interface ChartSegment extends CategorySlice {
  color: string;
  isGroupedOthers?: boolean;
  groupedItems?: ChartSegment[];
}

interface TooltipPayloadItem {
  payload?: ChartSegment;
}

interface PieShapeProps {
  cx?: number;
  cy?: number;
  midAngle?: number;
  innerRadius?: number;
  outerRadius?: number;
  startAngle?: number;
  endAngle?: number;
  fill?: string;
  cornerRadius?: number;
  payload?: ChartSegment;
}

interface PieLabelProps {
  cx?: number;
  cy?: number;
  midAngle?: number;
  innerRadius?: number;
  outerRadius?: number;
  payload?: ChartSegment;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;
const RADIAN = Math.PI / 180;
const OTHERS_GROUP_KEY = '__others_under_5__';

const FALLBACK_PALETTE = [
  '#0F766E',
  '#0369A1',
  '#4338CA',
  '#B45309',
  '#0D9488',
  '#1D4ED8',
  '#475569',
];

function resolveCategoryColor(
  category: string,
  index: number,
  categoryColorMap?: Record<string, string>,
): string {
  return (
    categoryColorMap?.[category] ||
    EXPENSE_CATEGORY_COLORS[category] ||
    FALLBACK_PALETTE[index % FALLBACK_PALETTE.length]
  );
}

function renderPiePercentLabel({
  cx = 0,
  cy = 0,
  midAngle = 0,
  innerRadius = 0,
  outerRadius = 0,
  payload,
}: PieLabelProps) {
  if (!payload || payload.share < 6) return null;
  const isPie = innerRadius === 0;
  const radius = isPie
    ? outerRadius * 0.62
    : innerRadius + (outerRadius - innerRadius) * 0.56;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);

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

function CategoryPieTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<TooltipPayloadItem>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item || item.spent <= 0) return null;

  const hasBudget = !item.isGroupedOthers && typeof item.limit === 'number' && item.limit > 0;
  const overBudget = hasBudget && item.spent > (item.limit ?? 0);

  return (
    <div className="bg-surface border border-line rounded-lg px-3.5 py-2.5 shadow-sm text-xs space-y-1.5 min-w-[215px]">
      <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-1.5">
        <span className="inline-flex items-center gap-1.5 font-semibold text-ink min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-xs shrink-0"
            style={{ backgroundColor: item.color }}
            aria-hidden="true"
          />
          <span className="truncate max-w-[140px]">{item.category}</span>
        </span>
        <span className="font-mono font-semibold tabular-nums text-brand-ink shrink-0">
          {formatPercentId(item.share, 1)}
        </span>
      </div>

      <div className="flex items-center justify-between gap-4">
        <span className="text-ink-subtle">Total Keluar</span>
        <span className="font-mono font-bold tabular-nums text-ink">
          {formatRupiah(item.spent)}
        </span>
      </div>

      {typeof item.count === 'number' && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-ink-subtle">Frekuensi</span>
          <span className="font-mono tabular-nums text-ink-muted">
            {item.count} transaksi
          </span>
        </div>
      )}

      {hasBudget && item.limit !== undefined && (
        <div className="flex items-center justify-between gap-4 pt-1 border-t border-line-subtle">
          <span className="text-ink-subtle">Batas Anggaran</span>
          <span
            className={`font-mono font-medium tabular-nums ${
              overBudget ? 'text-red-600 dark:text-red-400' : 'text-ink-muted'
            }`}
          >
            {formatRupiah(item.limit)}
          </span>
        </div>
      )}

      <p className="text-[11px] text-ink-subtle pt-0.5">
        Klik irisan untuk sorot rincian di bawah
      </p>
    </div>
  );
}

export function ExpenseDonutChart({
  items,
  totalExpense,
  monthKey,
  monthLabel,
  monthDirection = 1,
  categoryColorMap,
  onSelectCategory,
}: ExpenseDonutChartProps) {
  const shouldReduceMotion = useReducedMotion();
  const [chartVariant, setChartVariant] = useState<ChartVariant>('pie');
  const [groupSmallSlices, setGroupSmallSlices] = useState(false);
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showAllLegend, setShowAllLegend] = useState(false);

  const rawSegments = useMemo<ChartSegment[]>(
    () =>
      items
        .filter((item) => item.spent > 0)
        .sort((a, b) => b.spent - a.spent)
        .map((item, idx) => ({
          ...item,
          color: resolveCategoryColor(item.category, idx, categoryColorMap),
        })),
    [items, categoryColorMap],
  );

  const hasSmallSlices = useMemo(
    () => rawSegments.filter((s) => s.share < 5).length >= 2,
    [rawSegments],
  );

  const chartSegments = useMemo<ChartSegment[]>(() => {
    if (!groupSmallSlices || !hasSmallSlices) {
      return rawSegments;
    }

    const major = rawSegments.filter((s) => s.share >= 5);
    const minor = rawSegments.filter((s) => s.share < 5);

    if (minor.length < 2) {
      return rawSegments;
    }

    const minorSpent = minor.reduce((sum, s) => sum + s.spent, 0);
    const minorShare = minor.reduce((sum, s) => sum + s.share, 0);
    const minorCount = minor.reduce((sum, s) => sum + (s.count ?? 0), 0);

    return [
      ...major,
      {
        category: `Pos Lainnya (${minor.length})`,
        spent: minorSpent,
        share: minorShare,
        count: minorCount,
        color: '#64748B',
        isGroupedOthers: true,
        groupedItems: minor,
      },
    ];
  }, [groupSmallSlices, hasSmallSlices, rawSegments]);

  useEffect(() => {
    if (chartSegments.length === 0) {
      setSelectedCategory(null);
      return;
    }
    if (
      selectedCategory &&
      !chartSegments.some((s) => s.category === selectedCategory)
    ) {
      setSelectedCategory(chartSegments[0].category);
    }
  }, [chartSegments, selectedCategory]);

  const activeCategoryName = hoveredCategory ?? selectedCategory;

  const activeSegment = useMemo(
    () => chartSegments.find((s) => s.category === activeCategoryName) ?? null,
    [activeCategoryName, chartSegments],
  );

  const pinnedSegment = useMemo(
    () =>
      chartSegments.find((s) => s.category === selectedCategory) ??
      chartSegments[0] ??
      null,
    [chartSegments, selectedCategory],
  );

  const pinnedIndex = useMemo(
    () =>
      pinnedSegment
        ? chartSegments.findIndex((s) => s.category === pinnedSegment.category)
        : -1,
    [chartSegments, pinnedSegment],
  );

  const handleStepSlice = (delta: -1 | 1) => {
    if (chartSegments.length === 0) return;
    const baseIdx = pinnedIndex >= 0 ? pinnedIndex : 0;
    const nextIdx =
      (baseIdx + delta + chartSegments.length) % chartSegments.length;
    setSelectedCategory(chartSegments[nextIdx].category);
  };

  const visibleLegend = showAllLegend ? chartSegments : chartSegments.slice(0, 6);
  const hasMoreLegend = chartSegments.length > 6;
  const topSegment = rawSegments[0] ?? null;

  return (
    <div className="space-y-4">
      {/* Top Bar: Chart Variant Switcher, Small-Slice Grouping & Active Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Pilih tampilan diagram persentase pengeluaran"
            className="inline-flex items-center gap-1 p-1 bg-surface-muted border border-line-subtle rounded-lg"
          >
            <button
              type="button"
              aria-pressed={chartVariant === 'pie'}
              onClick={() => setChartVariant('pie')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 min-h-[30px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                chartVariant === 'pie'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <PieChartIcon className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
              <span>Pie</span>
            </button>
            <button
              type="button"
              aria-pressed={chartVariant === 'donut'}
              onClick={() => setChartVariant('donut')}
              className={`px-3 py-1 min-h-[30px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                chartVariant === 'donut'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Donat
            </button>
          </div>

          {hasSmallSlices && (
            <button
              type="button"
              aria-pressed={groupSmallSlices}
              onClick={() => {
                setGroupSmallSlices((prev) => !prev);
                setSelectedCategory(null);
              }}
              className={`px-2.5 py-1.5 min-h-[32px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                groupSmallSlices
                  ? 'bg-brand-soft border-brand/30 text-brand-ink'
                  : 'bg-surface border-line-subtle text-ink-muted hover:text-ink'
              }`}
            >
              {groupSmallSlices ? 'Tampilkan Semua' : 'Gabung <5%'}
            </button>
          )}
        </div>

        {chartSegments.length > 0 && (
          <span className="text-xs text-ink-subtle tabular-nums truncate max-w-full">
            {activeSegment ? (
              <>
                <span className="font-medium text-ink">{activeSegment.category}</span>
                {' · '}
                <span className="font-mono font-semibold text-brand-ink">
                  {formatRupiah(activeSegment.spent)}
                </span>
                {' · '}
                <span className="font-mono">{formatPercentId(activeSegment.share, 1)}</span>
              </>
            ) : topSegment ? (
              <>
                Terbesar: <span className="font-medium text-ink">{topSegment.category}</span>{' '}
                <span className="font-mono font-semibold text-brand-ink">
                  ({formatPercentId(topSegment.share, 1)})
                </span>
              </>
            ) : (
              <>
                {chartSegments.length} pos aktif ·{' '}
                <span className="font-mono font-medium text-ink">{formatRupiah(totalExpense)}</span>
              </>
            )}
          </span>
        )}
      </div>

      <MonthChartTransition
        transitionKey={monthKey ?? monthLabel ?? 'curr'}
        direction={monthDirection}
        className="space-y-4"
      >
      {chartSegments.length === 0 ? (
        <div className="flex flex-col sm:flex-row items-center gap-5 py-3">
          <div className="relative w-[196px] h-[196px] shrink-0 flex items-center justify-center">
            <div className="w-[172px] h-[172px] rounded-full border-[22px] border-surface-muted flex flex-col items-center justify-center text-center px-4">
              <span className="text-[11px] font-medium text-ink-subtle">Total Keluar</span>
              <span className="text-sm font-bold font-mono tabular-nums text-ink mt-0.5">
                {formatRupiah(0)}
              </span>
              {monthLabel && (
                <span className="text-[10px] text-ink-subtle mt-0.5 truncate max-w-[100px]">
                  {monthLabel}
                </span>
              )}
            </div>
          </div>
          <p className="text-xs text-ink-subtle text-center sm:text-left leading-relaxed">
            Diagram pie persentase pengeluaran akan muncul otomatis setelah ada pengeluaran tercatat pada bulan {monthLabel ?? 'ini'}.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            {/* Interactive Recharts Pie / Donut Canvas */}
            <div
              className="relative w-[236px] h-[236px] shrink-0"
              role="img"
              aria-label={`Diagram ${chartVariant === 'pie' ? 'pie' : 'donat'} persentase pengeluaran per kategori`}
            >
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie
                    data={chartSegments}
                    dataKey="spent"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    startAngle={90}
                    endAngle={-270}
                    innerRadius={chartVariant === 'donut' ? 62 : 0}
                    outerRadius={94}
                    paddingAngle={
                      chartSegments.length > 1
                        ? chartVariant === 'donut'
                          ? 2
                          : 1.5
                        : 0
                    }
                    cornerRadius={chartVariant === 'donut' ? 3 : 2}
                    labelLine={false}
                    label={renderPiePercentLabel}
                    isAnimationActive={!shouldReduceMotion}
                    animationDuration={500}
                    animationEasing="ease-out"
                    shape={(rawProps: PieShapeProps) => {
                      const seg = rawProps.payload;
                      const category = seg?.category ?? '';
                      const isActive =
                        activeCategoryName !== null && activeCategoryName === category;
                      const isDimmed =
                        activeCategoryName !== null && activeCategoryName !== category;
                      const baseOuter = rawProps.outerRadius ?? 94;
                      const cx = rawProps.cx ?? 0;
                      const cy = rawProps.cy ?? 0;
                      const midAngle = rawProps.midAngle ?? 0;
                      const radialPull = isActive && !shouldReduceMotion ? 5.5 : 0;
                      const offsetX = radialPull * Math.cos(-midAngle * RADIAN);
                      const offsetY = radialPull * Math.sin(-midAngle * RADIAN);

                      return (
                        <motion.g
                          initial={false}
                          animate={{
                            x: offsetX,
                            y: offsetY,
                            scale: isActive && !shouldReduceMotion ? 1.04 : 1,
                            opacity: isDimmed ? 0.34 : 1,
                          }}
                          whileHover={
                            shouldReduceMotion
                              ? undefined
                              : {
                                  scale: 1.048,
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
                                  opacity: { duration: 0.16, ease: EASE_OUT },
                                }
                          }
                          style={{
                            transformOrigin: `${cx}px ${cy}px`,
                            cursor: 'pointer',
                            filter: isActive
                              ? 'drop-shadow(0 6px 14px rgba(15, 23, 42, 0.16))'
                              : 'none',
                          }}
                        >
                          <Sector
                            cx={cx}
                            cy={cy}
                            innerRadius={rawProps.innerRadius}
                            outerRadius={baseOuter}
                            startAngle={rawProps.startAngle}
                            endAngle={rawProps.endAngle}
                            cornerRadius={rawProps.cornerRadius}
                            fill={rawProps.fill}
                            stroke="var(--theme-surface)"
                            strokeWidth={isActive ? 2.5 : 1.5}
                          />
                        </motion.g>
                      );
                    }}
                    onMouseEnter={(_data, index) => {
                      const seg = chartSegments[index];
                      if (seg) setHoveredCategory(seg.category);
                    }}
                    onMouseLeave={() => setHoveredCategory(null)}
                    onClick={(_data, index) => {
                      const seg = chartSegments[index];
                      if (!seg) return;
                      setSelectedCategory((prev) =>
                        prev === seg.category ? null : seg.category,
                      );
                    }}
                  >
                    {chartSegments.map((seg) => (
                      <Cell
                        key={seg.isGroupedOthers ? OTHERS_GROUP_KEY : seg.category}
                        fill={seg.color}
                        aria-label={`${seg.category}: ${formatPercentId(seg.share, 1)}`}
                      />
                    ))}
                  </Pie>

                  <Tooltip
                    wrapperStyle={{ zIndex: 30, pointerEvents: 'none' }}
                    content={(tooltipProps) => (
                      <CategoryPieTooltip
                        active={tooltipProps.active}
                        payload={
                          tooltipProps.payload as ReadonlyArray<TooltipPayloadItem> | undefined
                        }
                      />
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>

              {/* Center KPI Readout in Donut Mode */}
              {chartVariant === 'donut' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-8 pointer-events-none">
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={activeSegment ? activeSegment.category : `total-${monthLabel ?? 'keluar'}`}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 2 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, y: -2 }}
                      transition={{ duration: 0.16, ease: EASE_OUT }}
                      className="text-[11px] font-medium text-ink-subtle truncate max-w-[112px]"
                    >
                      {activeSegment ? activeSegment.category : 'Total Keluar'}
                    </motion.span>
                  </AnimatePresence>
                  <span className="text-sm font-bold font-mono tabular-nums text-ink mt-0.5">
                    <AnimatedRupiah
                      value={activeSegment ? activeSegment.spent : totalExpense}
                      variant="roll"
                    />
                  </span>
                  {activeSegment ? (
                    <span className="text-[11px] font-mono tabular-nums text-brand-ink mt-0.5">
                      <AnimatedPercent value={activeSegment.share} decimals={1} />
                    </span>
                  ) : monthLabel ? (
                    <AnimatePresence mode="wait">
                      <motion.span
                        key={monthLabel}
                        initial={shouldReduceMotion ? false : { opacity: 0, y: 2 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={shouldReduceMotion ? undefined : { opacity: 0, y: -2 }}
                        transition={{ duration: 0.18, ease: EASE_OUT }}
                        className="text-[10px] font-medium text-ink-subtle mt-0.5 truncate max-w-[108px]"
                      >
                        {monthLabel}
                      </motion.span>
                    </AnimatePresence>
                  ) : null}
                </div>
              )}
            </div>

            {/* Interactive Synchronized Legend */}
            <LayoutGroup id="overview-recharts-pie-legend">
              <div className="w-full min-w-0 space-y-1.5">
                {visibleLegend.map((seg) => {
                  const isHighlighted = activeCategoryName === seg.category;
                  const isSelected = selectedCategory === seg.category;
                  const isDimmed = activeCategoryName !== null && !isHighlighted;

                  return (
                    <motion.button
                      layout
                      key={seg.category}
                      type="button"
                      transition={{ layout: { duration: 0.35, ease: EASE_OUT } }}
                      onMouseEnter={() => setHoveredCategory(seg.category)}
                      onMouseLeave={() => setHoveredCategory(null)}
                      onFocus={() => setHoveredCategory(seg.category)}
                      onBlur={() => setHoveredCategory(null)}
                      onClick={() =>
                        setSelectedCategory((prev) =>
                          prev === seg.category ? null : seg.category,
                        )
                      }
                      aria-pressed={isSelected}
                      className={`w-full px-2.5 py-2 min-h-[40px] rounded-lg text-left transition-all space-y-1.5 ${
                        isSelected
                          ? 'bg-brand-soft/60 ring-1 ring-brand/40'
                          : isHighlighted
                            ? 'bg-surface-muted ring-1 ring-line'
                            : isDimmed
                              ? 'opacity-55 hover:opacity-100 hover:bg-surface-hover'
                              : 'hover:bg-surface-hover'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: seg.color }}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-medium text-ink-muted truncate">
                            {seg.category}
                          </span>
                        </span>

                        <span className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums">
                          <span className="text-xs font-semibold text-ink hidden sm:inline">
                            {formatRupiah(seg.spent)}
                          </span>
                          <AnimatedPercent
                            value={seg.share}
                            decimals={1}
                            className="text-xs font-semibold text-ink w-12 text-right"
                          />
                        </span>
                      </div>

                      <div className="h-1 w-full bg-surface-muted rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(seg.share, 2)}%`,
                            backgroundColor: seg.color,
                          }}
                        />
                      </div>
                    </motion.button>
                  );
                })}

                {hasMoreLegend && (
                  <button
                    type="button"
                    onClick={() => setShowAllLegend((prev) => !prev)}
                    className="px-2.5 pt-1 text-[11px] font-medium text-brand-ink hover:underline text-left"
                  >
                    {showAllLegend
                      ? 'Ringkas legenda'
                      : `Lihat ${chartSegments.length - 6} pos lainnya di grafik`}
                  </button>
                )}
              </div>
            </LayoutGroup>
          </div>

          {/* Interactive Selected Slice Inspector Strip */}
          {pinnedSegment && (
            <div className="bg-surface-hover border border-line-subtle rounded-lg px-3.5 py-3 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  {chartSegments.length > 1 && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStepSlice(-1)}
                        aria-label="Irisan kategori sebelumnya"
                        className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-line-subtle bg-surface text-ink-muted hover:text-ink transition-colors"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStepSlice(1)}
                        aria-label="Irisan kategori berikutnya"
                        className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-line-subtle bg-surface text-ink-muted hover:text-ink transition-colors"
                      >
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: pinnedSegment.color }}
                    aria-hidden="true"
                  />

                  <span className="text-xs font-semibold text-ink truncate">
                    {pinnedSegment.category}
                  </span>

                  <span className="text-xs font-mono tabular-nums text-brand-ink font-semibold shrink-0">
                    {formatPercentId(pinnedSegment.share, 1)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-mono tabular-nums">
                  <span className="text-ink-muted">
                    Nominal:{' '}
                    <strong className="font-semibold text-ink">
                      {formatRupiah(pinnedSegment.spent)}
                    </strong>
                  </span>

                  {typeof pinnedSegment.count === 'number' && (
                    <span className="text-ink-subtle">
                      {pinnedSegment.count} transaksi
                    </span>
                  )}

                  {!pinnedSegment.isGroupedOthers ? (
                    <button
                      type="button"
                      onClick={() => onSelectCategory(pinnedSegment.category)}
                      className="inline-flex items-center gap-1 font-sans text-xs font-medium text-brand-ink hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>Lihat di Buku Kas</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setGroupSmallSlices(false);
                        setSelectedCategory(null);
                      }}
                      className="font-sans text-xs font-medium text-brand-ink hover:underline whitespace-nowrap shrink-0"
                    >
                      Uraikan semua pos
                    </button>
                  )}
                </div>
              </div>

              {pinnedSegment.isGroupedOthers && pinnedSegment.groupedItems && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-line-subtle">
                  {pinnedSegment.groupedItems.map((sub) => (
                    <button
                      key={sub.category}
                      type="button"
                      onClick={() => onSelectCategory(sub.category)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] bg-surface border border-line hover:bg-surface-muted rounded-md transition-colors"
                    >
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: sub.color }}
                        aria-hidden="true"
                      />
                      <span className="text-ink font-medium">{sub.category}</span>
                      <span className="font-mono text-ink-subtle tabular-nums">
                        {formatPercentId(sub.share, 1)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      </MonthChartTransition>
    </div>
  );
}
