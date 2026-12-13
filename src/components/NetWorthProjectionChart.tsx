import { useEffect, useId, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RotateCcw, TrendingUp } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import {
  formatMonthLabel,
  formatRupiah,
  getCurrentMonthKey,
  isPrivacyMaskEnabled,
  shiftMonthKey,
} from '../lib/constants';
import { TransactionItem } from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';

type GrowthPresetKey = 'conservative' | 'moderate' | 'aggressive';

interface GrowthPreset {
  key: GrowthPresetKey;
  label: string;
  annualRatePct: number;
  summary: string;
}

const GROWTH_PRESETS: ReadonlyArray<GrowthPreset> = [
  {
    key: 'conservative',
    label: 'Konservatif · 5%',
    annualRatePct: 5,
    summary: 'Deposito, emas, & obligasi negara',
  },
  {
    key: 'moderate',
    label: 'Moderat · 8%',
    annualRatePct: 8,
    summary: 'Campuran reksa dana & emas',
  },
  {
    key: 'aggressive',
    label: 'Agresif · 12%',
    annualRatePct: 12,
    summary: 'Portofolio ekuitas / bisnis',
  },
];

interface ProjectionPoint {
  monthIndex: number;
  monthKey: string;
  shortLabel: string;
  fullLabel: string;
  projected: number;
  baseline: number;
  compoundGain: number;
  isYearMarker: boolean;
}

interface ProjectionTooltipItem {
  dataKey?: string;
  value?: number;
  payload?: ProjectionPoint;
}

interface NetWorthProjectionChartProps {
  currentNetWorth: number;
  totalDebts: number;
  transactions: TransactionItem[];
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

function ProjectionTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<ProjectionTooltipItem>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="bg-surface border border-line rounded-lg px-3.5 py-2.5 shadow-sm text-xs space-y-1.5 min-w-[220px]">
      <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-1.5">
        <span className="font-semibold text-ink">{point.fullLabel}</span>
        <span className="font-mono tabular-nums text-ink-subtle">
          {point.monthIndex === 0 ? 'Saat Ini' : `Bulan ke-${point.monthIndex}`}
        </span>
      </div>

      <div className="flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-1.5 text-ink-muted">
          <span className="w-2 h-2 rounded-xs bg-brand shrink-0" aria-hidden="true" />
          <span>Proyeksi Bersih</span>
        </span>
        <span className="font-mono font-bold tabular-nums text-ink">
          {formatRupiah(point.projected)}
        </span>
      </div>

      <div className="flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-1.5 text-ink-subtle">
          <span
            className="w-2 h-0.5 bg-slate-400 dark:bg-slate-500 shrink-0"
            aria-hidden="true"
          />
          <span>Tanpa Imbal Hasil</span>
        </span>
        <span className="font-mono tabular-nums text-ink-muted">
          {formatRupiah(point.baseline)}
        </span>
      </div>

      {point.monthIndex > 0 && (
        <div className="flex items-center justify-between gap-4 pt-1 border-t border-line-subtle">
          <span className="text-ink-subtle">Efek Majemuk</span>
          <span
            className={`font-mono font-semibold tabular-nums ${
              point.compoundGain >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {point.compoundGain >= 0 ? '+' : ''}
            {formatRupiah(point.compoundGain)}
          </span>
        </div>
      )}
    </div>
  );
}

export function NetWorthProjectionChart({
  currentNetWorth,
  totalDebts,
  transactions,
}: NetWorthProjectionChartProps) {
  const shouldReduceMotion = useReducedMotion();
  const gradientId = useId().replace(/:/g, '');

  const historicalSurplus = useMemo(() => {
    const monthlyTotals = new Map<string, { income: number; expense: number }>();
    for (const tx of transactions) {
      const mk = tx.transactionDate.slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(mk)) continue;
      const entry = monthlyTotals.get(mk) ?? { income: 0, expense: 0 };
      if (tx.type === 'income') entry.income += tx.amount;
      else if (tx.type === 'expense') entry.expense += tx.amount;
      monthlyTotals.set(mk, entry);
    }

    const recentMonths = Array.from(monthlyTotals.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 6);

    if (recentMonths.length === 0) {
      return { monthsCount: 0, avgMonthlySurplus: 0, suggestedContribution: 1_500_000 };
    }

    const sumNet = recentMonths.reduce(
      (sum, [, val]) => sum + (val.income - val.expense),
      0,
    );
    const avg = Math.round(sumNet / recentMonths.length);
    const roundedPositive = avg > 0 ? Math.round(avg / 100_000) * 100_000 : 1_000_000;

    return {
      monthsCount: recentMonths.length,
      avgMonthlySurplus: avg,
      suggestedContribution: Math.min(50_000_000, Math.max(0, roundedPositive)),
    };
  }, [transactions]);

  const [presetKey, setPresetKey] = useState<GrowthPresetKey>('moderate');
  const [monthlyContribution, setMonthlyContribution] = useState<number>(
    historicalSurplus.suggestedContribution,
  );
  const [hasCustomizedContribution, setHasCustomizedContribution] = useState(false);

  useEffect(() => {
    if (!hasCustomizedContribution) {
      setMonthlyContribution(historicalSurplus.suggestedContribution);
    }
  }, [historicalSurplus.suggestedContribution, hasCustomizedContribution]);

  const activePreset = useMemo(
    () => GROWTH_PRESETS.find((p) => p.key === presetKey) ?? GROWTH_PRESETS[1],
    [presetKey],
  );

  const sliderMax = useMemo(() => {
    const base = Math.max(10_000_000, historicalSurplus.suggestedContribution * 2.5);
    return Math.ceil(base / 5_000_000) * 5_000_000;
  }, [historicalSurplus.suggestedContribution]);

  const projectionSeries = useMemo<ProjectionPoint[]>(() => {
    const startMonthKey = getCurrentMonthKey();
    const annualRate = activePreset.annualRatePct / 100;
    const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;

    const points: ProjectionPoint[] = [];
    let projectedBalance = currentNetWorth;
    let baselineBalance = currentNetWorth;

    for (let m = 0; m <= 60; m += 1) {
      const mk = shiftMonthKey(startMonthKey, m);
      if (m > 0) {
        if (projectedBalance >= 0) {
          projectedBalance = projectedBalance * (1 + monthlyRate) + monthlyContribution;
        } else {
          // Saat posisi awal masih defisit bersih, kontribusi bulanan melunasi liabilitas dulu
          const next = projectedBalance + monthlyContribution;
          projectedBalance = next > 0 ? next * (1 + monthlyRate) : next;
        }
        baselineBalance += monthlyContribution;
      }

      const projectedRounded = Math.round(projectedBalance);
      const baselineRounded = Math.round(baselineBalance);
      const yearNum = m / 12;
      const isYearMarker = m % 12 === 0;

      points.push({
        monthIndex: m,
        monthKey: mk,
        shortLabel: m === 0 ? 'Saat Ini' : isYearMarker ? `Thn ${yearNum}` : `Bln ${m}`,
        fullLabel: formatMonthLabel(mk),
        projected: projectedRounded,
        baseline: baselineRounded,
        compoundGain: projectedRounded - baselineRounded,
        isYearMarker,
      });
    }

    return points;
  }, [activePreset.annualRatePct, currentNetWorth, monthlyContribution]);

  const yearMarkers = useMemo(
    () => projectionSeries.filter((pt) => pt.monthIndex > 0 && pt.monthIndex % 12 === 0),
    [projectionSeries],
  );

  const finalPoint = projectionSeries[projectionSeries.length - 1];
  const fiveYearDelta = finalPoint ? finalPoint.projected - currentNetWorth : 0;
  const fiveYearGrowthPct =
    currentNetWorth > 0 && finalPoint
      ? ((finalPoint.projected - currentNetWorth) / currentNetWorth) * 100
      : null;

  const hasNegativeValues = useMemo(
    () => projectionSeries.some((pt) => pt.projected < 0 || pt.baseline < 0),
    [projectionSeries],
  );

  return (
    <section
      className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5"
      aria-label="Proyeksi pertumbuhan kekayaan bersih 5 tahun ke depan"
    >
      {/* Header + Growth Preset Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-line-subtle pb-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 min-w-0">
            <TrendingUp className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
            <h3 className="text-base font-semibold text-ink truncate">
              Proyeksi Pertumbuhan Kekayaan Bersih (5 Tahun)
            </h3>
          </div>
          <p className="text-xs text-ink-subtle">
            Asumsi imbal hasil {activePreset.annualRatePct}% per tahun ({activePreset.summary}) ·{' '}
            {totalDebts > 0
              ? `Sudah memperhitungkan sisa hutang ${formatRupiah(totalDebts)}`
              : 'Berbasis posisi kas, aset, & piutang terkini'}
          </p>
        </div>

        <div
          role="group"
          aria-label="Pilih skenario imbal hasil tahunan"
          className="flex flex-wrap items-center gap-1 p-1 bg-surface-muted border border-line-subtle rounded-lg shrink-0"
        >
          {GROWTH_PRESETS.map((preset) => {
            const active = preset.key === presetKey;
            return (
              <button
                key={preset.key}
                type="button"
                aria-pressed={active}
                onClick={() => setPresetKey(preset.key)}
                className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3-Column Summary Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-0 sm:divide-x divide-line-subtle pb-4 border-b border-line-subtle">
        <div className="space-y-0.5 sm:pr-5">
          <p className="text-xs text-ink-subtle">Kekayaan Bersih Saat Ini</p>
          <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-ink">
            <AnimatedRupiah value={currentNetWorth} />
          </p>
          <p className="text-xs text-ink-subtle">Posisi dasar bulan berjalan</p>
        </div>

        <div className="space-y-0.5 sm:px-5 pt-2 sm:pt-0 border-t sm:border-t-0 border-line-subtle">
          <p className="text-xs text-ink-subtle">Estimasi Tahun ke-5 ({finalPoint?.fullLabel})</p>
          <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-brand-ink">
            <AnimatedRupiah value={finalPoint?.projected ?? currentNetWorth} />
          </p>
          <p className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {fiveYearDelta >= 0 ? '+' : ''}
            {formatRupiah(fiveYearDelta)}
            {fiveYearGrowthPct !== null ? ` (+${Math.round(fiveYearGrowthPct)}%)` : ''}
          </p>
        </div>

        <div className="space-y-0.5 sm:pl-5 pt-2 sm:pt-0 border-t sm:border-t-0 border-line-subtle">
          <p className="text-xs text-ink-subtle">Keuntungan Efek Majemuk</p>
          <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            +<AnimatedRupiah value={Math.max(0, finalPoint?.compoundGain ?? 0)} />
          </p>
          <p className="text-xs text-ink-subtle">Dibanding simpanan tanpa imbal hasil</p>
        </div>
      </div>

      {/* Monthly Savings / Investment Contribution Interactive Control */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface-hover border border-line-subtle rounded-lg px-4 py-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="net-worth-monthly-contribution"
              className="text-xs font-semibold text-ink"
            >
              Simulasi Tambahan Tabungan / Investasi Rutin
            </label>
            {hasCustomizedContribution && (
              <button
                type="button"
                onClick={() => {
                  setHasCustomizedContribution(false);
                  setMonthlyContribution(historicalSurplus.suggestedContribution);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-ink hover:underline whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reset ke acuan</span>
              </button>
            )}
          </div>
          <p className="text-xs text-ink-subtle">
            {historicalSurplus.monthsCount > 0
              ? `Rata-rata selisih kas ${historicalSurplus.monthsCount} bulan aktif: ${formatRupiah(historicalSurplus.avgMonthlySurplus)} / bulan`
              : 'Geser simulasi nominal yang rutin ditabung atau diinvestasikan setiap bulan'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 w-full md:w-auto">
          <input
            id="net-worth-monthly-contribution"
            type="range"
            min={0}
            max={sliderMax}
            step={100_000}
            value={Math.min(sliderMax, monthlyContribution)}
            onChange={(e) => {
              setHasCustomizedContribution(true);
              setMonthlyContribution(Number(e.target.value));
            }}
            className="flex-1 md:w-48 accent-[var(--theme-brand)] cursor-pointer"
          />
          <div className="relative shrink-0">
            <span className="text-xs text-ink-subtle mr-1.5 font-mono">
              {formatRupiah(monthlyContribution)}
            </span>
            <span className="text-xs text-ink-subtle">/bln</span>
          </div>
        </div>
      </div>

      {/* Recharts 5-Year Area Projection Chart */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-subtle">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-2.5 h-2.5 rounded-xs bg-brand shrink-0" aria-hidden="true" />
              <span className="text-ink font-medium">Proyeksi Kekayaan Bersih</span>
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="w-3 h-0.5 bg-slate-400 dark:bg-slate-500 shrink-0"
                aria-hidden="true"
              />
              <span>Simpanan Tanpa Bunga (0%)</span>
            </span>
          </div>
          <span className="font-mono tabular-nums">Horizon 60 bulan</span>
        </div>

        <div className="w-full h-72 sm:h-80">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart
              data={projectionSeries}
              margin={{ top: 10, right: 12, left: 4, bottom: 4 }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--theme-brand)" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="var(--theme-brand)" stopOpacity={0.02} />
                </linearGradient>
              </defs>

              <CartesianGrid
                stroke="var(--theme-line-subtle)"
                strokeDasharray="4 4"
                vertical={false}
              />

              <XAxis
                dataKey="monthIndex"
                ticks={[0, 12, 24, 36, 48, 60]}
                tickFormatter={(val: number) => (val === 0 ? 'Saat Ini' : `Thn ${val / 12}`)}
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

              {hasNegativeValues && (
                <ReferenceLine
                  y={0}
                  stroke="var(--theme-ink-subtle)"
                  strokeDasharray="3 3"
                />
              )}

              <Tooltip
                content={(props) => (
                  <ProjectionTooltip
                    active={props.active}
                    payload={props.payload as ReadonlyArray<ProjectionTooltipItem> | undefined}
                  />
                )}
              />

              <Area
                type="monotone"
                dataKey="baseline"
                name="Tanpa Imbal Hasil"
                stroke="#64748b"
                strokeWidth={1.75}
                strokeDasharray="5 4"
                fill="none"
                isAnimationActive={!shouldReduceMotion}
                animationDuration={500}
              />

              <Area
                type="monotone"
                dataKey="projected"
                name="Proyeksi Kekayaan Bersih"
                stroke="var(--theme-brand)"
                strokeWidth={2.5}
                fillOpacity={1}
                fill={`url(#${gradientId})`}
                activeDot={{
                  r: 5,
                  stroke: 'var(--theme-surface)',
                  strokeWidth: 2,
                  fill: 'var(--theme-brand)',
                }}
                isAnimationActive={!shouldReduceMotion}
                animationDuration={650}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Year-by-Year Milestone Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-0 sm:divide-x divide-line-subtle pt-4 border-t border-line-subtle">
        {yearMarkers.map((pt, idx) => (
          <div
            key={pt.monthIndex}
            className={`space-y-0.5 ${idx > 0 ? 'sm:pl-4' : ''} ${
              idx < yearMarkers.length - 1 ? 'sm:pr-4' : ''
            }`}
          >
            <p className="text-xs text-ink-subtle">
              Tahun {pt.monthIndex / 12} · {pt.fullLabel}
            </p>
            <p className="text-sm font-bold font-mono tabular-nums text-ink truncate">
              {formatRupiah(pt.projected)}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
