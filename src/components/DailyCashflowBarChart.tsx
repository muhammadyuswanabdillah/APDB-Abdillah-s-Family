import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BarChart3, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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

type DailyWindowFilter = 'all' | 'first_half' | 'second_half' | 'active_only';
type DailySeriesFilter = 'both' | 'income' | 'expense';

interface DailyBarPoint {
  day: number;
  dayLabel: string;
  dateStr: string;
  fullDateLabel: string;
  income: number;
  expense: number;
  net: number;
  txCount: number;
  incomeCount: number;
  expenseCount: number;
  transactions: TransactionItem[];
}

interface DailyBarTooltipItem {
  payload?: DailyBarPoint;
}

interface DailyCashflowBarChartProps {
  monthKey: string;
  monthDirection?: number;
  monthTransactions: TransactionItem[];
  isCompact?: boolean;
  onOpenNewTransaction?: (type?: TransactionType) => void;
  onEditTransaction?: (tx: TransactionItem) => void;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const WINDOW_MODES: ReadonlyArray<{ key: DailyWindowFilter; label: string }> = [
  { key: 'all', label: '1 Bulan' },
  { key: 'first_half', label: 'Tgl 1–15' },
  { key: 'second_half', label: 'Tgl 16–Akhir' },
  { key: 'active_only', label: 'Hari Aktif' },
];

const SERIES_MODES: ReadonlyArray<{ key: DailySeriesFilter; label: string }> = [
  { key: 'both', label: 'Masuk & Keluar' },
  { key: 'income', label: 'Pemasukan' },
  { key: 'expense', label: 'Pengeluaran' },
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

function DailyBarTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<DailyBarTooltipItem>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="bg-surface border border-line rounded-lg px-3.5 py-2.5 shadow-sm text-xs space-y-2 min-w-[236px] max-w-[290px]">
      <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-1.5">
        <span className="font-semibold text-ink">{point.fullDateLabel}</span>
        <span className="font-mono tabular-nums text-ink-subtle">
          {point.txCount > 0 ? `${point.txCount} transaksi` : 'Tanpa transaksi'}
        </span>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-ink-muted">
            <span
              className="w-2 h-2 rounded-xs bg-emerald-600 dark:bg-emerald-500 shrink-0"
              aria-hidden="true"
            />
            <span>Pemasukan</span>
          </span>
          <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatRupiah(point.income)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-ink-muted">
            <span
              className="w-2 h-2 rounded-xs bg-red-500 dark:bg-red-400 shrink-0"
              aria-hidden="true"
            />
            <span>Pengeluaran</span>
          </span>
          <span className="font-mono font-semibold tabular-nums text-red-600 dark:text-red-400">
            {formatRupiah(point.expense)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4 pt-1 border-t border-line-subtle">
          <span className="text-ink font-medium">
            {point.net >= 0 ? 'Surplus Harian' : 'Defisit Harian'}
          </span>
          <span
            className={`font-mono font-bold tabular-nums ${
              point.net > 0
                ? 'text-brand-ink'
                : point.net < 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-ink-subtle'
            }`}
          >
            {formatRupiah(point.net)}
          </span>
        </div>
      </div>

      {point.transactions.length > 0 && (
        <div className="pt-1.5 border-t border-line-subtle space-y-1 text-[11px]">
          {point.transactions.slice(0, 2).map((tx) => (
            <div key={tx.id} className="flex items-center justify-between gap-2">
              <span className="text-ink-subtle truncate">
                {tx.description?.trim() || tx.category}
              </span>
              <span
                className={`font-mono tabular-nums shrink-0 ${
                  tx.type === 'income'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {tx.type === 'income' ? '+' : '-'}
                {formatRupiah(tx.amount)}
              </span>
            </div>
          ))}
          {point.transactions.length > 2 && (
            <p className="text-ink-subtle">+{point.transactions.length - 2} transaksi lainnya (klik batang)</p>
          )}
        </div>
      )}
    </div>
  );
}

export function DailyCashflowBarChart({
  monthKey,
  monthDirection = 1,
  monthTransactions,
  isCompact = false,
  onOpenNewTransaction,
  onEditTransaction,
}: DailyCashflowBarChartProps) {
  const shouldReduceMotion = useReducedMotion();
  const [windowFilter, setWindowFilter] = useState<DailyWindowFilter>('all');
  const [seriesFilter, setSeriesFilter] = useState<DailySeriesFilter>('both');
  const [selectedDay, setSelectedDay] = useState<number>(1);

  const {
    daysInMonth,
    isCurrentMonth,
    todayDay,
    allDays,
    activeDays,
    peakIncomeDay,
    peakExpenseDay,
    incomeDaysCount,
    expenseDaysCount,
    surplusActiveDays,
    deficitActiveDays,
    avgActiveExpense,
    defaultSelectedDay,
  } = useMemo(() => {
    const [yearNum, monthNum] = monthKey.split('-').map(Number);
    const totalDays =
      Number.isFinite(yearNum) && Number.isFinite(monthNum)
        ? new Date(yearNum, monthNum, 0).getDate()
        : 30;

    const currentMonth = monthKey === getCurrentMonthKey();
    const currentDay = new Date().getDate();

    const perDay = new Map<
      number,
      {
        income: number;
        expense: number;
        incomeCount: number;
        expenseCount: number;
        transactions: TransactionItem[];
      }
    >();

    for (const tx of monthTransactions) {
      const dayPart = Number(tx.transactionDate.slice(8, 10));
      if (!Number.isFinite(dayPart) || dayPart < 1 || dayPart > totalDays) continue;

      const bucket = perDay.get(dayPart) ?? {
        income: 0,
        expense: 0,
        incomeCount: 0,
        expenseCount: 0,
        transactions: [],
      };
      if (tx.type === 'income') {
        bucket.income += tx.amount;
        bucket.incomeCount += 1;
      } else if (tx.type === 'expense') {
        bucket.expense += tx.amount;
        bucket.expenseCount += 1;
      }
      bucket.transactions.push(tx);
      perDay.set(dayPart, bucket);
    }

    const days: DailyBarPoint[] = [];
    let bestIncome: { day: number; amount: number } | null = null;
    let bestExpense: { day: number; amount: number } | null = null;
    let inDays = 0;
    let outDays = 0;
    let surplusCount = 0;
    let deficitCount = 0;
    let totalActiveExpense = 0;
    let latestActive = 0;

    for (let d = 1; d <= totalDays; d += 1) {
      const bucket = perDay.get(d) ?? {
        income: 0,
        expense: 0,
        incomeCount: 0,
        expenseCount: 0,
        transactions: [],
      };
      const sortedTxs = [...bucket.transactions].sort((a, b) => b.amount - a.amount);
      const net = bucket.income - bucket.expense;
      const txCount = sortedTxs.length;

      if (txCount > 0) latestActive = d;
      if (bucket.income > 0) {
        inDays += 1;
        if (!bestIncome || bucket.income > bestIncome.amount) {
          bestIncome = { day: d, amount: bucket.income };
        }
      }
      if (bucket.expense > 0) {
        outDays += 1;
        totalActiveExpense += bucket.expense;
        if (!bestExpense || bucket.expense > bestExpense.amount) {
          bestExpense = { day: d, amount: bucket.expense };
        }
      }
      if (txCount > 0) {
        if (net >= 0) surplusCount += 1;
        else deficitCount += 1;
      }

      const dateObj =
        Number.isFinite(yearNum) && Number.isFinite(monthNum)
          ? new Date(yearNum, monthNum - 1, d)
          : new Date();
      const fullDateLabel = new Intl.DateTimeFormat('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(dateObj);

      days.push({
        day: d,
        dayLabel: String(d),
        dateStr: `${monthKey}-${String(d).padStart(2, '0')}`,
        fullDateLabel,
        income: bucket.income,
        expense: bucket.expense,
        net,
        txCount,
        incomeCount: bucket.incomeCount,
        expenseCount: bucket.expenseCount,
        transactions: sortedTxs,
      });
    }

    const active = days.filter((pt) => pt.txCount > 0);
    const todayHasTx = currentMonth && (perDay.get(currentDay)?.transactions.length ?? 0) > 0;
    const preferredDay = todayHasTx
      ? currentDay
      : latestActive > 0
        ? latestActive
        : currentMonth
          ? Math.min(currentDay, totalDays)
          : 1;

    return {
      daysInMonth: totalDays,
      isCurrentMonth: currentMonth,
      todayDay: currentDay,
      allDays: days,
      activeDays: active,
      peakIncomeDay: bestIncome,
      peakExpenseDay: bestExpense,
      incomeDaysCount: inDays,
      expenseDaysCount: outDays,
      surplusActiveDays: surplusCount,
      deficitActiveDays: deficitCount,
      avgActiveExpense: outDays > 0 ? Math.round(totalActiveExpense / outDays) : 0,
      defaultSelectedDay: preferredDay,
    };
  }, [monthKey, monthTransactions]);

  useEffect(() => {
    setSelectedDay(defaultSelectedDay);
  }, [defaultSelectedDay]);

  const visibleSeries = useMemo(() => {
    if (windowFilter === 'first_half') return allDays.filter((d) => d.day <= 15);
    if (windowFilter === 'second_half') return allDays.filter((d) => d.day >= 16);
    if (windowFilter === 'active_only') return activeDays.length > 0 ? activeDays : allDays;
    return allDays;
  }, [activeDays, allDays, windowFilter]);

  useEffect(() => {
    if (visibleSeries.length === 0) return;
    if (!visibleSeries.some((d) => d.day === selectedDay)) {
      const firstActive = visibleSeries.find((d) => d.txCount > 0) ?? visibleSeries[0];
      if (firstActive) setSelectedDay(firstActive.day);
    }
  }, [selectedDay, visibleSeries]);

  const activePoint = useMemo(
    () =>
      visibleSeries.find((d) => d.day === selectedDay) ??
      allDays.find((d) => d.day === selectedDay) ??
      visibleSeries[0],
    [allDays, selectedDay, visibleSeries],
  );

  const selectedVisibleIdx = useMemo(
    () => visibleSeries.findIndex((d) => d.day === activePoint?.day),
    [activePoint?.day, visibleSeries],
  );

  const showIncome = seriesFilter === 'both' || seriesFilter === 'income';
  const showExpense = seriesFilter === 'both' || seriesFilter === 'expense';

  const cardPadding = isCompact ? 'p-4 sm:p-5' : 'p-5 sm:p-6';

  const handleStepDay = (delta: -1 | 1) => {
    if (visibleSeries.length === 0) return;
    const currentIndex = selectedVisibleIdx >= 0 ? selectedVisibleIdx : 0;
    const nextIndex = Math.max(0, Math.min(visibleSeries.length - 1, currentIndex + delta));
    setSelectedDay(visibleSeries[nextIndex].day);
  };

  return (
    <OverviewStatCardShell
      tone="brand"
      contentClassName={`${cardPadding} space-y-5`}
      ariaLabel="Grafik batang perbandingan pemasukan dan pengeluaran harian"
    >
      {/* Header & Interactive Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-line-subtle pb-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 min-w-0">
            <BarChart3 className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink truncate">
              Perbandingan Pemasukan &amp; Pengeluaran Harian ·{' '}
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
            Aktivitas kas per tanggal dari 1 hingga {daysInMonth} {formatMonthLabel(monthKey)} — klik batang untuk rincian harian
          </MonthLabelTransition>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Date Window Filter */}
          <div
            role="group"
            aria-label="Rentang tanggal grafik harian"
            className="flex flex-wrap items-center gap-1 p-1 bg-surface-muted border border-line-subtle rounded-lg"
          >
            {WINDOW_MODES.map((mode) => {
              const active = windowFilter === mode.key;
              return (
                <button
                  key={mode.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setWindowFilter(mode.key)}
                  className={`px-2.5 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>

          {/* Series Filter */}
          <div
            role="group"
            aria-label="Filter jenis arus kas harian"
            className="flex flex-wrap items-center gap-1 p-1 bg-surface-muted border border-line-subtle rounded-lg"
          >
            {SERIES_MODES.map((mode) => {
              const active = seriesFilter === mode.key;
              return (
                <button
                  key={mode.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSeriesFilter(mode.key)}
                  className={`px-2.5 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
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
            Belum ada pemasukan maupun pengeluaran harian pada {formatMonthLabel(monthKey)}.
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
          {/* 3-Column Daily Extremes & Rhythm Summary Strip */}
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
              <p className="text-xs text-ink-subtle">Puncak Pemasukan Harian</p>
              <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                <AnimatedRupiah value={peakIncomeDay?.amount ?? 0} />
              </p>
              <p className="text-xs text-ink-subtle font-mono tabular-nums">
                {peakIncomeDay
                  ? `Tgl ${peakIncomeDay.day} · ${incomeDaysCount} hari ada pemasukan`
                  : 'Belum ada pemasukan tercatat'}
              </p>
            </OverviewStatTile>

            <OverviewStatTile
              tone="red"
              className="sm:px-5 pt-2 sm:pt-0 border-t sm:border-t-0 border-line-subtle"
              innerClassName="px-2 py-1.5 -mx-2 -my-1.5 space-y-0.5"
            >
              <p className="text-xs text-ink-subtle">Puncak Pengeluaran Harian</p>
              <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
                <AnimatedRupiah value={peakExpenseDay?.amount ?? 0} />
              </p>
              <p className="text-xs text-ink-subtle font-mono tabular-nums">
                {peakExpenseDay
                  ? `Tgl ${peakExpenseDay.day} · Rata-rata aktif ${formatRupiah(avgActiveExpense)}`
                  : 'Belum ada pengeluaran tercatat'}
              </p>
            </OverviewStatTile>

            <OverviewStatTile
              tone="brand"
              className="sm:pl-5 pt-2 sm:pt-0 border-t sm:border-t-0 border-line-subtle"
              innerClassName="px-2 py-1.5 -mx-2 -my-1.5 space-y-0.5"
            >
              <p className="text-xs text-ink-subtle">Keseimbangan Hari Aktif</p>
              <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-ink">
                {activeDays.length}/{daysInMonth} hari aktif
              </p>
              <p className="text-xs text-ink-subtle font-mono tabular-nums">
                {surplusActiveDays} hari surplus · {deficitActiveDays} hari defisit
              </p>
            </OverviewStatTile>
          </motion.div>

          {/* Chart Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-subtle">
            <div className="flex flex-wrap items-center gap-4">
              {showIncome && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className="w-2.5 h-2.5 rounded-xs bg-emerald-600 dark:bg-emerald-500 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-ink font-medium">Pemasukan Harian</span>
                </span>
              )}
              {showExpense && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className="w-2.5 h-2.5 rounded-xs bg-red-500 dark:bg-red-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-ink font-medium">Pengeluaran Harian</span>
                </span>
              )}
            </div>
            <span className="font-mono tabular-nums">
              {windowFilter === 'active_only'
                ? `${visibleSeries.length} hari tercatat`
                : `Menampilkan ${visibleSeries.length} tanggal`}
            </span>
          </div>

          {/* Interactive Recharts Daily Grouped Bar Chart */}
          <div className="w-full h-72 sm:h-80">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={visibleSeries}
                margin={{ top: 12, right: 12, left: 4, bottom: 4 }}
                barCategoryGap={windowFilter === 'all' ? '18%' : '26%'}
                barGap={2}
                onClick={(state) => {
                  const clickedDay = Number(state?.activeLabel);
                  if (Number.isFinite(clickedDay) && clickedDay >= 1) {
                    setSelectedDay(clickedDay);
                  }
                }}
              >
                <CartesianGrid
                  stroke="var(--theme-line-subtle)"
                  strokeDasharray="4 4"
                  vertical={false}
                />

                <XAxis
                  dataKey="day"
                  interval={windowFilter === 'all' ? 1 : 0}
                  tickFormatter={(val: number) => String(val)}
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

                {isCurrentMonth &&
                  visibleSeries.some((pt) => pt.day === todayDay) && (
                    <ReferenceLine
                      x={todayDay}
                      stroke="var(--theme-brand)"
                      strokeDasharray="3 3"
                      label={{
                        value: 'Hari ini',
                        position: 'insideTopRight',
                        fill: 'var(--theme-brand-ink)',
                        fontSize: 10,
                      }}
                    />
                  )}

                <Tooltip
                  cursor={{ fill: 'var(--theme-surface-hover)', opacity: 0.55 }}
                  wrapperStyle={{ zIndex: 30, pointerEvents: 'none' }}
                  content={(props) => (
                    <DailyBarTooltip
                      active={props.active}
                      payload={props.payload as ReadonlyArray<DailyBarTooltipItem> | undefined}
                    />
                  )}
                />

                {showIncome && (
                  <Bar
                    dataKey="income"
                    name="Pemasukan"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={22}
                    cursor="pointer"
                    isAnimationActive={!shouldReduceMotion}
                    animationDuration={460}
                  >
                    {visibleSeries.map((entry) => {
                      const isSelected = activePoint?.day === entry.day;
                      return (
                        <Cell
                          key={`in-${entry.day}`}
                          fill="#059669"
                          fillOpacity={isSelected ? 1 : 0.72}
                          stroke={isSelected ? 'var(--theme-ink)' : 'none'}
                          strokeWidth={isSelected ? 1 : 0}
                        />
                      );
                    })}
                  </Bar>
                )}

                {showExpense && (
                  <Bar
                    dataKey="expense"
                    name="Pengeluaran"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={22}
                    cursor="pointer"
                    isAnimationActive={!shouldReduceMotion}
                    animationDuration={500}
                  >
                    {visibleSeries.map((entry) => {
                      const isSelected = activePoint?.day === entry.day;
                      return (
                        <Cell
                          key={`out-${entry.day}`}
                          fill="#DC2626"
                          fillOpacity={isSelected ? 1 : 0.72}
                          stroke={isSelected ? 'var(--theme-ink)' : 'none'}
                          strokeWidth={isSelected ? 1 : 0}
                        />
                      );
                    })}
                  </Bar>
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Interactive Selected Day Breakdown Strip */}
          {activePoint && (
            <div className="bg-surface-hover border border-line-subtle rounded-lg px-4 py-3 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStepDay(-1)}
                      disabled={selectedVisibleIdx <= 0}
                      aria-label="Tanggal sebelumnya"
                      className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-line-subtle bg-surface text-ink-muted hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStepDay(1)}
                      disabled={
                        selectedVisibleIdx < 0 ||
                        selectedVisibleIdx >= visibleSeries.length - 1
                      }
                      aria-label="Tanggal berikutnya"
                      className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-line-subtle bg-surface text-ink-muted hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.span
                      key={activePoint.dateStr}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 2 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, y: -2 }}
                      transition={{ duration: shouldReduceMotion ? 0 : 0.16, ease: EASE_OUT }}
                      className="text-xs font-semibold text-ink truncate"
                    >
                      {activePoint.fullDateLabel}
                    </motion.span>
                  </AnimatePresence>
                  <span className="text-xs text-ink-subtle tabular-nums whitespace-nowrap">
                    · {activePoint.txCount} transaksi
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono tabular-nums">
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

                  <span className="inline-flex items-center gap-1.5 text-ink-muted">
                    <span
                      className="w-2 h-2 rounded-xs bg-red-500 dark:bg-red-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Keluar:</span>
                    <strong className="font-semibold text-red-600 dark:text-red-400">
                      <AnimatedRupiah value={activePoint.expense} />
                    </strong>
                  </span>

                  <span className="inline-flex items-center gap-1.5 text-ink-muted">
                    <span>{activePoint.net >= 0 ? 'Surplus:' : 'Defisit:'}</span>
                    <strong
                      className={`font-semibold ${
                        activePoint.net > 0
                          ? 'text-brand-ink'
                          : activePoint.net < 0
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-ink-subtle'
                      }`}
                    >
                      <AnimatedRupiah value={activePoint.net} />
                    </strong>
                  </span>
                </div>
              </div>

              {/* Quick Transactions List for Selected Day */}
              {activePoint.transactions.length > 0 && (
                <div className="pt-2 border-t border-line-subtle divide-y divide-line-subtle">
                  {activePoint.transactions.slice(0, 4).map((tx) => {
                    const label = tx.description?.trim() || tx.category;
                    const rowContent = (
                      <>
                        <div className="min-w-0 flex items-center gap-2">
                          <span className="text-xs font-medium text-ink truncate">{label}</span>
                          <span className="text-[11px] text-ink-subtle truncate">
                            · {tx.category}
                          </span>
                          <span className="text-[11px] text-ink-subtle hidden sm:inline whitespace-nowrap">
                            · {tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                          </span>
                        </div>
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                            tx.type === 'income'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '-'}
                          {formatRupiah(tx.amount)}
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
                  {activePoint.transactions.length > 4 && (
                    <p className="pt-2 text-[11px] text-ink-subtle">
                      +{activePoint.transactions.length - 4} transaksi lainnya pada tanggal {activePoint.day}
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
