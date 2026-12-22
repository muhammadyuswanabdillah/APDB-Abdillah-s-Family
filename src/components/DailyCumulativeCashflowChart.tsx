import { useMemo, useState } from 'react';
import { Activity, Plus } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatMonthLabel,
  formatRupiah,
  getCurrentMonthKey,
  isPrivacyMaskEnabled,
} from '../lib/constants';
import {
  STAT_STRIP_VIEWPORT,
  staggerListVariants,
} from '../lib/motionPresets';
import { TransactionItem, TransactionType } from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';
import { OverviewStatCardShell, OverviewStatTile } from './OverviewStatMotion';
import { MonthChartTransition, MonthLabelTransition } from './MonthChartTransition';

type SeriesFilter = 'all' | 'in_out' | 'net';

interface DailyCumulativePoint {
  day: number;
  dateStr: string;
  fullDateLabel: string;
  dailyIncome: number;
  dailyExpense: number;
  dailyTxCount: number;
  cumIncome: number | null;
  cumExpense: number | null;
  cumNet: number | null;
}

interface DailyTooltipItem {
  dataKey?: string;
  payload?: DailyCumulativePoint;
}

interface DailyCumulativeCashflowChartProps {
  monthKey: string;
  monthDirection?: number;
  monthTransactions: TransactionItem[];
  isCompact?: boolean;
  onOpenNewTransaction?: (type?: TransactionType) => void;
}

const SERIES_MODES: ReadonlyArray<{ key: SeriesFilter; label: string }> = [
  { key: 'all', label: 'Semua' },
  { key: 'in_out', label: 'Masuk vs Keluar' },
  { key: 'net', label: 'Kas Bersih' },
];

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

function DailyCashflowTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<DailyTooltipItem>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point || point.cumIncome === null || point.cumExpense === null || point.cumNet === null) {
    return null;
  }

  return (
    <div className="bg-surface border border-line rounded-lg px-3.5 py-2.5 shadow-sm text-xs space-y-2 min-w-[232px]">
      <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-1.5">
        <span className="font-semibold text-ink">{point.fullDateLabel}</span>
        <span className="font-mono tabular-nums text-ink-subtle">
          {point.dailyTxCount > 0 ? `${point.dailyTxCount} transaksi` : 'Tanpa transaksi'}
        </span>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-ink-muted">
            <span className="w-2 h-2 rounded-xs bg-emerald-600 shrink-0" aria-hidden="true" />
            <span>Masuk Kumulatif</span>
          </span>
          <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatRupiah(point.cumIncome)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-ink-muted">
            <span className="w-2 h-2 rounded-xs bg-red-600 shrink-0" aria-hidden="true" />
            <span>Keluar Kumulatif</span>
          </span>
          <span className="font-mono font-semibold tabular-nums text-red-600 dark:text-red-400">
            {formatRupiah(point.cumExpense)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4 pt-1 border-t border-line-subtle">
          <span className="inline-flex items-center gap-1.5 text-ink">
            <span className="w-2 h-2 rounded-xs bg-brand shrink-0" aria-hidden="true" />
            <span className="font-medium">Kas Bersih</span>
          </span>
          <span
            className={`font-mono font-bold tabular-nums ${
              point.cumNet >= 0 ? 'text-brand-ink' : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatRupiah(point.cumNet)}
          </span>
        </div>
      </div>

      {(point.dailyIncome > 0 || point.dailyExpense > 0) && (
        <div className="pt-1.5 border-t border-line-subtle space-y-0.5 text-[11px]">
          <p className="font-medium text-ink-subtle">Aktivitas hari ini:</p>
          {point.dailyIncome > 0 && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-ink-subtle">Pemasukan</span>
              <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                +{formatRupiah(point.dailyIncome)}
              </span>
            </div>
          )}
          {point.dailyExpense > 0 && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-ink-subtle">Pengeluaran</span>
              <span className="font-mono tabular-nums text-red-600 dark:text-red-400">
                -{formatRupiah(point.dailyExpense)}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function DailyCumulativeCashflowChart({
  monthKey,
  monthDirection = 1,
  monthTransactions,
  isCompact = false,
  onOpenNewTransaction,
}: DailyCumulativeCashflowChartProps) {
  const shouldReduceMotion = useReducedMotion();
  const [seriesFilter, setSeriesFilter] = useState<SeriesFilter>('all');

  const {
    daysInMonth,
    isCurrentMonth,
    todayDay,
    dailySeries,
    latestCumIncome,
    latestCumExpense,
    latestCumNet,
    avgDailyExpense,
    avgDailyIncome,
    peakExpenseDay,
    hasNegativeNet,
    activeElapsedDays,
  } = useMemo(() => {
    const [yearNum, monthNum] = monthKey.split('-').map(Number);
    const totalDays =
      Number.isFinite(yearNum) && Number.isFinite(monthNum)
        ? new Date(yearNum, monthNum, 0).getDate()
        : 30;

    const currentMonth = monthKey === getCurrentMonthKey();
    const currentDay = new Date().getDate();

    const perDay = new Map<number, { income: number; expense: number; count: number }>();
    let maxRecordedDay = 0;

    for (const tx of monthTransactions) {
      const dayPart = Number(tx.transactionDate.slice(8, 10));
      if (!Number.isFinite(dayPart) || dayPart < 1 || dayPart > totalDays) continue;
      if (dayPart > maxRecordedDay) maxRecordedDay = dayPart;

      const bucket = perDay.get(dayPart) ?? { income: 0, expense: 0, count: 0 };
      bucket.count += 1;
      if (tx.type === 'income') bucket.income += tx.amount;
      else if (tx.type === 'expense') bucket.expense += tx.amount;
      perDay.set(dayPart, bucket);
    }

    const cutoffDay = currentMonth ? Math.max(currentDay, maxRecordedDay) : totalDays;
    const elapsed = Math.max(1, currentMonth ? Math.min(currentDay, totalDays) : totalDays);

    let runningIncome = 0;
    let runningExpense = 0;
    let peakDay: { day: number; amount: number } | null = null;
    let sawNegative = false;

    const points: DailyCumulativePoint[] = [];

    for (let d = 1; d <= totalDays; d += 1) {
      const bucket = perDay.get(d) ?? { income: 0, expense: 0, count: 0 };
      runningIncome += bucket.income;
      runningExpense += bucket.expense;
      const runningNet = runningIncome - runningExpense;

      if (bucket.expense > 0 && (!peakDay || bucket.expense > peakDay.amount)) {
        peakDay = { day: d, amount: bucket.expense };
      }

      const withinCutoff = d <= cutoffDay;
      if (withinCutoff && runningNet < 0) sawNegative = true;

      const dateObj =
        Number.isFinite(yearNum) && Number.isFinite(monthNum)
          ? new Date(yearNum, monthNum - 1, d)
          : new Date();
      const fullDateLabel = new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(dateObj);

      points.push({
        day: d,
        dateStr: `${monthKey}-${String(d).padStart(2, '0')}`,
        fullDateLabel,
        dailyIncome: bucket.income,
        dailyExpense: bucket.expense,
        dailyTxCount: bucket.count,
        cumIncome: withinCutoff ? runningIncome : null,
        cumExpense: withinCutoff ? runningExpense : null,
        cumNet: withinCutoff ? runningNet : null,
      });
    }

    return {
      daysInMonth: totalDays,
      isCurrentMonth: currentMonth,
      todayDay: currentDay,
      dailySeries: points,
      latestCumIncome: runningIncome,
      latestCumExpense: runningExpense,
      latestCumNet: runningIncome - runningExpense,
      avgDailyExpense: Math.round(runningExpense / elapsed),
      avgDailyIncome: Math.round(runningIncome / elapsed),
      peakExpenseDay: peakDay,
      hasNegativeNet: sawNegative,
      activeElapsedDays: elapsed,
    };
  }, [monthKey, monthTransactions]);

  const xTicks = useMemo(() => {
    const base = [1, 5, 10, 15, 20, 25, daysInMonth];
    return Array.from(new Set(base.filter((d) => d >= 1 && d <= daysInMonth))).sort(
      (a, b) => a - b,
    );
  }, [daysInMonth]);

  const showIncome = seriesFilter === 'all' || seriesFilter === 'in_out';
  const showExpense = seriesFilter === 'all' || seriesFilter === 'in_out';
  const showNet = seriesFilter === 'all' || seriesFilter === 'net';

  const cardPadding = isCompact ? 'p-4 sm:p-5' : 'p-5 sm:p-6';

  return (
    <OverviewStatCardShell
      tone="brand"
      contentClassName={`${cardPadding} space-y-5`}
      ariaLabel="Grafik garis tren arus kas harian kumulatif"
    >
      {/* Header & Series Filter Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-line-subtle pb-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 min-w-0">
            <Activity className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink truncate">
              Tren Arus Kas Harian Kumulatif ·{' '}
              <MonthLabelTransition transitionKey={monthKey} direction={monthDirection}>
                {formatMonthLabel(monthKey)}
              </MonthLabelTransition>
            </h2>
          </div>
          <MonthLabelTransition
            transitionKey={`sub-${monthKey}`}
            direction={monthDirection}
            as="p"
            className="text-xs text-ink-subtle"
          >
            Akumulasi pemasukan, pengeluaran, dan kas bersih dari tanggal 1 hingga {daysInMonth}{' '}
            {formatMonthLabel(monthKey)}
          </MonthLabelTransition>
        </div>

        <div
          role="group"
          aria-label="Filter garis arus kas"
          className="flex flex-wrap items-center gap-1 p-1 bg-surface-muted border border-line-subtle rounded-lg shrink-0 self-start lg:self-auto"
        >
          {SERIES_MODES.map((mode) => {
            const active = seriesFilter === mode.key;
            return (
              <button
                key={mode.key}
                type="button"
                aria-pressed={active}
                onClick={() => setSeriesFilter(mode.key)}
                className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
      </div>

      <MonthChartTransition
        transitionKey={monthKey}
        direction={monthDirection}
        className="space-y-5"
      >
      {monthTransactions.length === 0 ? (
        <div className="py-10 text-center space-y-3">
          <p className="text-sm text-ink-subtle">
            Belum ada pemasukan maupun pengeluaran tercatat pada bulan {formatMonthLabel(monthKey)}.
          </p>
          {onOpenNewTransaction && (
            <button
              type="button"
              onClick={() => onOpenNewTransaction('expense')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Catat Transaksi</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* 3-Column Cumulative Summary Strip */}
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
              <p className="text-xs text-ink-subtle">Pemasukan Kumulatif</p>
              <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                <AnimatedRupiah value={latestCumIncome} />
              </p>
              <p className="text-xs text-ink-subtle font-mono tabular-nums">
                Rata-rata {formatRupiah(avgDailyIncome)} / hari ({activeElapsedDays} hr)
              </p>
            </OverviewStatTile>

            <OverviewStatTile
              tone="red"
              className="sm:px-5 pt-2 sm:pt-0 border-t sm:border-t-0 border-line-subtle"
              innerClassName="px-2 py-1.5 -mx-2 -my-1.5 space-y-0.5"
            >
              <p className="text-xs text-ink-subtle">Pengeluaran Kumulatif</p>
              <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
                <AnimatedRupiah value={latestCumExpense} />
              </p>
              <p className="text-xs text-ink-subtle font-mono tabular-nums">
                {peakExpenseDay
                  ? `Puncak tgl ${peakExpenseDay.day}: ${formatRupiah(peakExpenseDay.amount)}`
                  : `Rata-rata ${formatRupiah(avgDailyExpense)} / hari`}
              </p>
            </OverviewStatTile>

            <OverviewStatTile
              tone={latestCumNet >= 0 ? 'brand' : 'red'}
              className="sm:pl-5 pt-2 sm:pt-0 border-t sm:border-t-0 border-line-subtle"
              innerClassName="px-2 py-1.5 -mx-2 -my-1.5 space-y-0.5"
            >
              <p className="text-xs text-ink-subtle">Arus Kas Bersih Kumulatif</p>
              <p
                className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
                  latestCumNet >= 0 ? 'text-brand-ink' : 'text-red-600 dark:text-red-400'
                }`}
              >
                <AnimatedRupiah value={latestCumNet} />
              </p>
              <p className="text-xs text-ink-subtle">
                {latestCumNet >= 0 ? 'Posisi kas surplus' : 'Pengeluaran melampaui pemasukan'}
              </p>
            </OverviewStatTile>
          </motion.div>

          {/* Chart Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-subtle">
            <div className="flex flex-wrap items-center gap-4">
              {showIncome && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 shrink-0" aria-hidden="true" />
                  <span className="text-ink font-medium">Pemasukan Kumulatif</span>
                </span>
              )}
              {showExpense && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="w-2.5 h-2.5 rounded-xs bg-red-600 shrink-0" aria-hidden="true" />
                  <span className="text-ink font-medium">Pengeluaran Kumulatif</span>
                </span>
              )}
              {showNet && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="w-3 h-0.5 bg-brand shrink-0" aria-hidden="true" />
                  <span className="text-ink font-medium">Arus Kas Bersih</span>
                </span>
              )}
            </div>
            <span className="font-mono tabular-nums">
              {isCurrentMonth ? `Hari ke-${todayDay} dari ${daysInMonth}` : `${daysInMonth} hari`}
            </span>
          </div>

          {/* Recharts Cumulative Line Chart */}
          <div className="w-full h-72 sm:h-80">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart
                data={dailySeries}
                margin={{ top: 10, right: 12, left: 4, bottom: 4 }}
              >
                <CartesianGrid
                  stroke="var(--theme-line-subtle)"
                  strokeDasharray="4 4"
                  vertical={false}
                />

                <XAxis
                  dataKey="day"
                  type="number"
                  domain={[1, daysInMonth]}
                  ticks={xTicks}
                  tickFormatter={(val: number) => `Tgl ${val}`}
                  tick={{ fontSize: 11, fill: 'var(--theme-ink-subtle)' }}
                  axisLine={{ stroke: 'var(--theme-line)' }}
                  tickLine={false}
                  dy={6}
                />

                <YAxis
                  width={58}
                  tickFormatter={(val: number) => formatCompactAxisRupiah(val)}
                  tick={{ fontSize: 11, fill: 'var(--theme-ink-subtle)' }}
                  axisLine={false}
                  tickLine={false}
                />

                {hasNegativeNet && showNet && (
                  <ReferenceLine
                    y={0}
                    stroke="var(--theme-ink-subtle)"
                    strokeDasharray="3 3"
                  />
                )}

                {isCurrentMonth && todayDay >= 1 && todayDay <= daysInMonth && (
                  <ReferenceLine
                    x={todayDay}
                    stroke="var(--theme-ink-subtle)"
                    strokeDasharray="3 3"
                    label={{
                      value: 'Hari ini',
                      position: 'insideTopRight',
                      fill: 'var(--theme-ink-subtle)',
                      fontSize: 10,
                    }}
                  />
                )}

                <Tooltip
                  wrapperStyle={{ zIndex: 30, pointerEvents: 'none' }}
                  content={(props) => (
                    <DailyCashflowTooltip
                      active={props.active}
                      payload={props.payload as ReadonlyArray<DailyTooltipItem> | undefined}
                    />
                  )}
                />

                {showIncome && (
                  <Line
                    type="monotone"
                    dataKey="cumIncome"
                    name="Pemasukan Kumulatif"
                    stroke="#059669"
                    strokeWidth={2.25}
                    dot={false}
                    connectNulls={false}
                    activeDot={{
                      r: 5,
                      stroke: 'var(--theme-surface)',
                      strokeWidth: 2,
                      fill: '#059669',
                    }}
                    isAnimationActive={!shouldReduceMotion}
                    animationDuration={540}
                  />
                )}

                {showExpense && (
                  <Line
                    type="monotone"
                    dataKey="cumExpense"
                    name="Pengeluaran Kumulatif"
                    stroke="#DC2626"
                    strokeWidth={2.25}
                    dot={false}
                    connectNulls={false}
                    activeDot={{
                      r: 5,
                      stroke: 'var(--theme-surface)',
                      strokeWidth: 2,
                      fill: '#DC2626',
                    }}
                    isAnimationActive={!shouldReduceMotion}
                    animationDuration={580}
                  />
                )}

                {showNet && (
                  <Line
                    type="monotone"
                    dataKey="cumNet"
                    name="Arus Kas Bersih"
                    stroke="var(--theme-brand)"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    dot={false}
                    connectNulls={false}
                    activeDot={{
                      r: 5,
                      stroke: 'var(--theme-surface)',
                      strokeWidth: 2,
                      fill: 'var(--theme-brand)',
                    }}
                    isAnimationActive={!shouldReduceMotion}
                    animationDuration={620}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
      </MonthChartTransition>
    </OverviewStatCardShell>
  );
}
