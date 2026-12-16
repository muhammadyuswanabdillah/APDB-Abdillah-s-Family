import { useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Sector,
  Tooltip,
} from 'recharts';
import { EXPENSE_CATEGORY_COLORS, formatRupiah } from '../lib/constants';
import { AnimatedRupiah } from './AnimatedRupiah';
import { AnimatedPercent, formatPercentId } from './DonutPrimitives';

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
  monthLabel?: string;
  onSelectCategory: (category: string) => void;
}

type ChartVariant = 'donut' | 'pie';

interface ChartSegment extends CategorySlice {
  color: string;
}

interface TooltipPayloadItem {
  payload?: ChartSegment;
}

interface PieShapeProps {
  cx?: number;
  cy?: number;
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

const FALLBACK_PALETTE = [
  '#0F766E',
  '#0369A1',
  '#4338CA',
  '#B45309',
  '#0D9488',
  '#1D4ED8',
  '#475569',
];

function resolveCategoryColor(category: string, index: number): string {
  return EXPENSE_CATEGORY_COLORS[category] || FALLBACK_PALETTE[index % FALLBACK_PALETTE.length];
}

function renderPiePercentLabel({
  cx = 0,
  cy = 0,
  midAngle = 0,
  innerRadius = 0,
  outerRadius = 0,
  payload,
}: PieLabelProps) {
  if (!payload || payload.share < 8) return null;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.6;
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

  const hasBudget = typeof item.limit === 'number' && item.limit > 0;
  const overBudget = hasBudget && item.spent > (item.limit ?? 0);

  return (
    <div className="bg-surface border border-line rounded-lg px-3.5 py-2.5 shadow-sm text-xs space-y-1.5 min-w-[210px]">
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
        Klik irisan untuk buka rincian transaksi
      </p>
    </div>
  );
}

export function ExpenseDonutChart({
  items,
  totalExpense,
  monthLabel,
  onSelectCategory,
}: ExpenseDonutChartProps) {
  const shouldReduceMotion = useReducedMotion();
  const [chartVariant, setChartVariant] = useState<ChartVariant>('donut');
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);
  const [showAllLegend, setShowAllLegend] = useState(false);

  const legendSegments = useMemo<ChartSegment[]>(
    () =>
      items
        .filter((item) => item.spent > 0)
        .map((item, idx) => ({
          ...item,
          color: resolveCategoryColor(item.category, idx),
        })),
    [items],
  );

  const activeHover = useMemo(
    () => legendSegments.find((s) => s.category === hoveredCategory) ?? null,
    [hoveredCategory, legendSegments],
  );

  const visibleLegend = showAllLegend ? legendSegments : legendSegments.slice(0, 6);
  const hasMoreLegend = legendSegments.length > 6;

  return (
    <div className="space-y-4">
      {/* Top Bar: Chart Variant Switcher & Quick Active Category Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Pilih tampilan grafik proporsi pengeluaran"
          className="inline-flex items-center gap-1 p-1 bg-surface-muted border border-line-subtle rounded-lg"
        >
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
          <button
            type="button"
            aria-pressed={chartVariant === 'pie'}
            onClick={() => setChartVariant('pie')}
            className={`px-3 py-1 min-h-[30px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              chartVariant === 'pie'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Pie
          </button>
        </div>

        {legendSegments.length > 0 && (
          <span className="text-xs text-ink-subtle tabular-nums truncate max-w-full">
            {activeHover ? (
              <>
                <span className="font-medium text-ink">{activeHover.category}</span>
                {' · '}
                <span className="font-mono font-semibold text-brand-ink">
                  {formatRupiah(activeHover.spent)}
                </span>
                {' · '}
                <span className="font-mono">{formatPercentId(activeHover.share, 1)}</span>
              </>
            ) : (
              <>
                {legendSegments.length} pos aktif ·{' '}
                <span className="font-mono font-medium text-ink">{formatRupiah(totalExpense)}</span>
              </>
            )}
          </span>
        )}
      </div>

      {legendSegments.length === 0 ? (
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
            Grafik pie/donat proporsi pengeluaran akan muncul otomatis setelah ada pengeluaran tercatat pada bulan {monthLabel ?? 'ini'}.
          </p>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-6">
          {/* Interactive Recharts Pie / Donut Canvas */}
          <div
            className="relative w-[224px] h-[224px] shrink-0"
            role="img"
            aria-label={`Grafik ${chartVariant === 'donut' ? 'donat' : 'pie'} proporsi pengeluaran per kategori`}
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={legendSegments}
                  dataKey="spent"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  startAngle={90}
                  endAngle={-270}
                  innerRadius={chartVariant === 'donut' ? 62 : 0}
                  outerRadius={92}
                  paddingAngle={legendSegments.length > 1 ? (chartVariant === 'donut' ? 2 : 1.2) : 0}
                  cornerRadius={chartVariant === 'donut' ? 3 : 2}
                  labelLine={false}
                  label={chartVariant === 'pie' ? renderPiePercentLabel : false}
                  isAnimationActive={!shouldReduceMotion}
                  animationDuration={520}
                  animationEasing="ease-out"
                  shape={(rawProps: PieShapeProps) => {
                    const seg = rawProps.payload;
                    const category = seg?.category ?? '';
                    const isHovered = hoveredCategory !== null && hoveredCategory === category;
                    const isDimmed = hoveredCategory !== null && hoveredCategory !== category;
                    const baseOuter = rawProps.outerRadius ?? 92;

                    return (
                      <Sector
                        cx={rawProps.cx}
                        cy={rawProps.cy}
                        innerRadius={rawProps.innerRadius}
                        outerRadius={isHovered ? baseOuter + 6 : baseOuter}
                        startAngle={rawProps.startAngle}
                        endAngle={rawProps.endAngle}
                        cornerRadius={rawProps.cornerRadius}
                        fill={rawProps.fill}
                        fillOpacity={isDimmed ? 0.32 : 1}
                        stroke="var(--theme-surface)"
                        strokeWidth={isHovered ? 2.5 : 1.5}
                        style={{
                          cursor: 'pointer',
                          transition: shouldReduceMotion
                            ? 'none'
                            : 'fill-opacity 180ms ease-out, stroke-width 180ms ease-out',
                        }}
                      />
                    );
                  }}
                  onMouseEnter={(_data, index) => {
                    const seg = legendSegments[index];
                    if (seg) setHoveredCategory(seg.category);
                  }}
                  onMouseLeave={() => setHoveredCategory(null)}
                  onClick={(_data, index) => {
                    const seg = legendSegments[index];
                    if (seg) onSelectCategory(seg.category);
                  }}
                >
                  {legendSegments.map((seg) => (
                    <Cell
                      key={seg.category}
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
                      payload={tooltipProps.payload as ReadonlyArray<TooltipPayloadItem> | undefined}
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
                    key={activeHover ? activeHover.category : `total-${monthLabel ?? 'keluar'}`}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 2 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -2 }}
                    transition={{ duration: 0.16, ease: EASE_OUT }}
                    className="text-[11px] font-medium text-ink-subtle truncate max-w-[112px]"
                  >
                    {activeHover ? activeHover.category : 'Total Keluar'}
                  </motion.span>
                </AnimatePresence>
                <span className="text-sm font-bold font-mono tabular-nums text-ink mt-0.5">
                  <AnimatedRupiah
                    value={activeHover ? activeHover.spent : totalExpense}
                    variant="roll"
                  />
                </span>
                {activeHover ? (
                  <span className="text-[11px] font-mono tabular-nums text-brand-ink mt-0.5">
                    <AnimatedPercent value={activeHover.share} decimals={1} />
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
          <LayoutGroup id="overview-recharts-donut-legend">
            <div className="w-full min-w-0 space-y-1.5">
              {visibleLegend.map((seg) => {
                const isHovered = hoveredCategory === seg.category;
                const isDimmed = hoveredCategory !== null && !isHovered;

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
                    onClick={() => onSelectCategory(seg.category)}
                    className={`w-full px-2.5 py-2 min-h-[40px] rounded-lg text-left transition-all space-y-1.5 ${
                      isHovered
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
                    : `Lihat ${legendSegments.length - 6} pos lainnya di grafik`}
                </button>
              )}
            </div>
          </LayoutGroup>
        </div>
      )}
    </div>
  );
}
