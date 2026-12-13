import { useMemo, useState } from 'react';
import { Gauge, RotateCcw, ShieldAlert, TrendingUp } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatMonthLabel,
  formatRupiah,
  isPrivacyMaskEnabled,
  shiftMonthKey,
} from '../lib/constants';
import { TransactionItem } from '../types/finance';

interface CashflowRunwaySimulatorProps {
  monthKey: string;
  totalBalanceNow: number;
  transactions: TransactionItem[];
  monthlyBillTotal?: number;
}

interface ProjectionPoint {
  step: number;
  monthKey: string;
  shortLabel: string;
  fullLabel: string;
  baselineBalance: number;
  scenarioBalance: number;
  scenarioMonthlyNet: number;
  bonusApplied: number;
}

interface SimTooltipItem {
  payload?: ProjectionPoint;
}

type ScenarioPresetKey = 'baseline' | 'frugal' | 'crisis' | 'expansion';

const SCENARIO_PRESETS: ReadonlyArray<{
  key: ScenarioPresetKey;
  label: string;
  incomeDeltaPct: number;
  expenseDeltaPct: number;
  extraMonthlyCost: number;
  bonusAmount: number;
}> = [
  {
    key: 'baseline',
    label: 'Normal (Baseline)',
    incomeDeltaPct: 0,
    expenseDeltaPct: 0,
    extraMonthlyCost: 0,
    bonusAmount: 0,
  },
  {
    key: 'frugal',
    label: 'Mode Hemat (-15% Keluar)',
    incomeDeltaPct: 0,
    expenseDeltaPct: -15,
    extraMonthlyCost: 0,
    bonusAmount: 0,
  },
  {
    key: 'crisis',
    label: 'Uji Krisis (-30% Masuk)',
    incomeDeltaPct: -30,
    expenseDeltaPct: -10,
    extraMonthlyCost: 0,
    bonusAmount: 0,
  },
  {
    key: 'expansion',
    label: 'Cicilan Baru + Bonus',
    incomeDeltaPct: 5,
    expenseDeltaPct: 0,
    extraMonthlyCost: 2_500_000,
    bonusAmount: 10_000_000,
  },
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

function RunwayChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<SimTooltipItem>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;
  const diff = pt.scenarioBalance - pt.baselineBalance;

  return (
    <div className="bg-surface border border-line rounded-lg px-3.5 py-2.5 shadow-sm text-xs space-y-1.5 min-w-[238px]">
      <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-1">
        <span className="font-semibold text-ink">{pt.fullLabel}</span>
        {pt.step === 0 ? (
          <span className="text-[11px] font-mono text-ink-subtle">Saldo Awal</span>
        ) : (
          <span className="text-[11px] font-mono text-ink-subtle">Bulan +{pt.step}</span>
        )}
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-1.5 text-ink-muted">
          <span className="w-2 h-2 rounded-xs bg-brand shrink-0" aria-hidden="true" />
          <span>Saldo Skenario</span>
        </span>
        <span
          className={`font-mono font-bold tabular-nums ${
            pt.scenarioBalance >= 0 ? 'text-brand-ink' : 'text-red-600 dark:text-red-400'
          }`}
        >
          {formatRupiah(pt.scenarioBalance)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-1.5 text-ink-muted">
          <span className="w-2 h-2 rounded-xs bg-slate-400 shrink-0" aria-hidden="true" />
          <span>Baseline Normal</span>
        </span>
        <span className="font-mono tabular-nums text-ink-subtle">
          {formatRupiah(pt.baselineBalance)}
        </span>
      </div>
      {pt.step > 0 && (
        <div className="flex items-center justify-between gap-4 pt-1 border-t border-line-subtle">
          <span className="text-ink-subtle">Selisih vs Baseline</span>
          <span
            className={`font-mono font-semibold tabular-nums ${
              diff > 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : diff < 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-ink-subtle'
            }`}
          >
            {diff > 0 ? '+' : ''}
            {formatRupiah(diff)}
          </span>
        </div>
      )}
      {pt.bonusApplied > 0 && (
        <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
          Termasuk dana tambahan +{formatRupiah(pt.bonusApplied)}
        </p>
      )}
    </div>
  );
}

export function CashflowRunwaySimulator({
  monthKey,
  totalBalanceNow,
  transactions,
  monthlyBillTotal = 0,
}: CashflowRunwaySimulatorProps) {
  const prefersReducedMotion = useReducedMotion();

  // Compute baseline monthly averages from up to 3 most recent active months
  const baselineAverages = useMemo(() => {
    const monthBuckets = new Map<string, { income: number; expense: number }>();
    for (const tx of transactions) {
      const mk = tx.transactionDate.slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(mk)) continue;
      const cur = monthBuckets.get(mk) ?? { income: 0, expense: 0 };
      if (tx.type === 'income') cur.income += tx.amount;
      else cur.expense += tx.amount;
      monthBuckets.set(mk, cur);
    }

    const recentKeys: string[] = [];
    for (let i = 0; i < 6; i += 1) {
      const mk = shiftMonthKey(monthKey, -i);
      const b = monthBuckets.get(mk);
      if (b && (b.income > 0 || b.expense > 0)) {
        recentKeys.push(mk);
      }
      if (recentKeys.length >= 3) break;
    }

    if (recentKeys.length === 0) {
      return {
        avgIncome: 8_000_000,
        avgExpense: Math.max(5_500_000, monthlyBillTotal),
        sampleMonths: 0,
      };
    }

    let sumIn = 0;
    let sumOut = 0;
    for (const mk of recentKeys) {
      const b = monthBuckets.get(mk)!;
      sumIn += b.income;
      sumOut += b.expense;
    }

    return {
      avgIncome: Math.round(sumIn / recentKeys.length),
      avgExpense: Math.round(Math.max(sumOut / recentKeys.length, monthlyBillTotal)),
      sampleMonths: recentKeys.length,
    };
  }, [monthKey, monthlyBillTotal, transactions]);

  const [activePreset, setActivePreset] = useState<ScenarioPresetKey>('baseline');
  const [incomeDeltaPct, setIncomeDeltaPct] = useState(0);
  const [expenseDeltaPct, setExpenseDeltaPct] = useState(0);
  const [extraMonthlyCost, setExtraMonthlyCost] = useState(0);
  const [bonusAmount, setBonusAmount] = useState(0);
  const [bonusStep, setBonusStep] = useState(4);

  function applyPreset(presetKey: ScenarioPresetKey) {
    const found = SCENARIO_PRESETS.find((p) => p.key === presetKey);
    if (!found) return;
    setActivePreset(found.key);
    setIncomeDeltaPct(found.incomeDeltaPct);
    setExpenseDeltaPct(found.expenseDeltaPct);
    setExtraMonthlyCost(found.extraMonthlyCost);
    setBonusAmount(found.bonusAmount);
  }

  function handleReset() {
    applyPreset('baseline');
    setBonusStep(4);
  }

  const simulation = useMemo(() => {
    const baseIn = baselineAverages.avgIncome;
    const baseOut = baselineAverages.avgExpense;
    const baseNet = baseIn - baseOut;

    const scenIn = Math.max(0, Math.round(baseIn * (1 + incomeDeltaPct / 100)));
    const scenOut = Math.max(
      0,
      Math.round(baseOut * (1 + expenseDeltaPct / 100) + extraMonthlyCost),
    );
    const scenNet = scenIn - scenOut;

    const points: ProjectionPoint[] = [
      {
        step: 0,
        monthKey,
        shortLabel: 'Kini',
        fullLabel: `Saldo Saat Ini (${formatMonthLabel(monthKey)})`,
        baselineBalance: totalBalanceNow,
        scenarioBalance: totalBalanceNow,
        scenarioMonthlyNet: scenNet,
        bonusApplied: 0,
      },
    ];

    let curBase = totalBalanceNow;
    let curScen = totalBalanceNow;
    let firstNegativeStep: number | null = totalBalanceNow < 0 ? 0 : null;
    let minBalance = totalBalanceNow;
    let minLabel = 'Kini';

    for (let step = 1; step <= 12; step += 1) {
      const mk = shiftMonthKey(monthKey, step);
      const [y, m] = mk.split('-').map(Number);
      const shortLabel = new Intl.DateTimeFormat('id-ID', {
        month: 'short',
        year: '2-digit',
      }).format(new Date(y, m - 1, 1));

      const bonusHere = bonusAmount > 0 && step === bonusStep ? bonusAmount : 0;
      curBase += baseNet;
      curScen += scenNet + bonusHere;

      if (firstNegativeStep === null && curScen < 0) {
        firstNegativeStep = step;
      }
      if (curScen < minBalance) {
        minBalance = curScen;
        minLabel = formatMonthLabel(mk);
      }

      points.push({
        step,
        monthKey: mk,
        shortLabel,
        fullLabel: formatMonthLabel(mk),
        baselineBalance: curBase,
        scenarioBalance: curScen,
        scenarioMonthlyNet: scenNet,
        bonusApplied: bonusHere,
      });
    }

    const endPoint = points[points.length - 1];
    const emergencyZeroIncomeMonths =
      scenOut > 0 ? Math.max(0, totalBalanceNow / scenOut) : totalBalanceNow > 0 ? 99 : 0;

    return {
      baseIn,
      baseOut,
      baseNet,
      scenIn,
      scenOut,
      scenNet,
      points,
      endScenarioBalance: endPoint.scenarioBalance,
      endBaselineBalance: endPoint.baselineBalance,
      endDiff: endPoint.scenarioBalance - endPoint.baselineBalance,
      firstNegativeStep,
      minBalance,
      minLabel,
      emergencyZeroIncomeMonths,
    };
  }, [
    baselineAverages,
    bonusAmount,
    bonusStep,
    expenseDeltaPct,
    extraMonthlyCost,
    incomeDeltaPct,
    monthKey,
    totalBalanceNow,
  ]);

  const isScenarioDeficit = simulation.endScenarioBalance < 0 || simulation.firstNegativeStep !== null;

  return (
    <section
      aria-labelledby="cashflow-runway-title"
      className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5 print:hidden"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-line-subtle pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Gauge className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
            <h3 id="cashflow-runway-title" className="text-base font-semibold text-ink">
              Simulator Ketahanan Kas &amp; Uji Skenario 12 Bulan (&ldquo;What-If&rdquo;)
            </h3>
          </div>
          <p className="text-xs text-ink-subtle">
            {baselineAverages.sampleMonths > 0
              ? `Dihitung otomatis dari saldo aktif dan rata-rata ${baselineAverages.sampleMonths} bulan terakhir (Masuk ${formatRupiah(simulation.baseIn)}/bln · Keluar ${formatRupiah(simulation.baseOut)}/bln).`
              : 'Menggunakan proyeksi awal rumah tangga hingga catatan transaksi bulanan terisi.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 self-start lg:self-auto px-3 py-1.5 min-h-[36px] text-xs font-medium text-ink-muted hover:text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset Skenario</span>
        </button>
      </div>

      {/* Scenario Preset Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        {SCENARIO_PRESETS.map((preset) => {
          const isCurrent =
            activePreset === preset.key &&
            incomeDeltaPct === preset.incomeDeltaPct &&
            expenseDeltaPct === preset.expenseDeltaPct &&
            extraMonthlyCost === preset.extraMonthlyCost &&
            bonusAmount === preset.bonusAmount;
          return (
            <button
              key={preset.key}
              type="button"
              onClick={() => applyPreset(preset.key)}
              aria-pressed={isCurrent}
              className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                isCurrent
                  ? 'bg-brand-soft text-brand-ink border-brand/40'
                  : 'bg-surface-hover text-ink-muted border-line hover:text-ink'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* 4 Live KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
          <p className="text-[11px] text-ink-subtle">Proyeksi Saldo (+12 Bln)</p>
          <p
            className={`text-sm sm:text-base font-bold font-mono tabular-nums truncate ${
              simulation.endScenarioBalance >= 0
                ? 'text-brand-ink'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatRupiah(simulation.endScenarioBalance)}
          </p>
          <p
            className={`text-[11px] font-mono tabular-nums truncate ${
              simulation.endDiff >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {simulation.endDiff >= 0 ? '+' : ''}
            {formatRupiah(simulation.endDiff)} vs normal
          </p>
        </div>

        <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
          <p className="text-[11px] text-ink-subtle">Arus Kas Bersih Skenario</p>
          <p
            className={`text-sm sm:text-base font-bold font-mono tabular-nums truncate ${
              simulation.scenNet >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {simulation.scenNet >= 0 ? '+' : ''}
            {formatRupiah(simulation.scenNet)}
            <span className="text-[11px] font-normal text-ink-subtle"> / bln</span>
          </p>
          <p className="text-[11px] font-mono tabular-nums text-ink-subtle truncate">
            Masuk {formatRupiah(simulation.scenIn)} · Keluar {formatRupiah(simulation.scenOut)}
          </p>
        </div>

        <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
          <p className="text-[11px] text-ink-subtle">Daya Tahan Tanpa Gaji</p>
          <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-ink truncate">
            {simulation.emergencyZeroIncomeMonths >= 99
              ? '99+ Bulan'
              : `${simulation.emergencyZeroIncomeMonths.toFixed(1)} Bulan`}
          </p>
          <p className="text-[11px] text-ink-subtle truncate">
            Jika pemasukan nol ({formatRupiah(simulation.scenOut)}/bln)
          </p>
        </div>

        <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
          <p className="text-[11px] text-ink-subtle">Status Ketahanan 12 Bln</p>
          <p
            className={`text-sm sm:text-base font-bold font-mono tabular-nums truncate ${
              simulation.firstNegativeStep === null
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {simulation.firstNegativeStep === null
              ? 'Aman · Tanpa Defisit'
              : `Defisit Bln +${simulation.firstNegativeStep}`}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-ink-subtle truncate">
            Titik terendah: {formatRupiah(simulation.minBalance)} ({simulation.minLabel})
          </p>
        </div>
      </div>

      {/* Interactive Sliders + Recharts Area/Line Projection */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 space-y-3.5 bg-surface-hover/70 border border-line-subtle rounded-xl p-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sim-income-delta" className="font-medium text-ink">
                Perubahan Pemasukan
              </label>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  incomeDeltaPct >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {incomeDeltaPct > 0 ? '+' : ''}
                {incomeDeltaPct}% ({formatRupiah(simulation.scenIn)}/bln)
              </span>
            </div>
            <input
              id="sim-income-delta"
              type="range"
              min={-50}
              max={50}
              step={5}
              value={incomeDeltaPct}
              onChange={(e) => {
                setIncomeDeltaPct(Number(e.target.value));
              }}
              className="w-full accent-brand cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sim-expense-delta" className="font-medium text-ink">
                Efisiensi / Kenaikan Belanja
              </label>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  expenseDeltaPct <= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {expenseDeltaPct > 0 ? '+' : ''}
                {expenseDeltaPct}%
              </span>
            </div>
            <input
              id="sim-expense-delta"
              type="range"
              min={-40}
              max={40}
              step={5}
              value={expenseDeltaPct}
              onChange={(e) => setExpenseDeltaPct(Number(e.target.value))}
              className="w-full accent-brand cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sim-extra-cost" className="font-medium text-ink">
                Cicilan / Komitmen Baru per Bulan
              </label>
              <span className="font-mono font-semibold tabular-nums text-ink">
                {formatRupiah(extraMonthlyCost)}
              </span>
            </div>
            <input
              id="sim-extra-cost"
              type="range"
              min={0}
              max={15_000_000}
              step={250_000}
              value={extraMonthlyCost}
              onChange={(e) => setExtraMonthlyCost(Number(e.target.value))}
              className="w-full accent-brand cursor-pointer"
            />
          </div>

          <div className="space-y-1.5 pt-1 border-t border-line-subtle">
            <div className="flex items-center justify-between text-xs gap-2">
              <label htmlFor="sim-bonus-amount" className="font-medium text-ink">
                Bonus / THR Sekali Masuk
              </label>
              <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                +{formatRupiah(bonusAmount)}
              </span>
            </div>
            <input
              id="sim-bonus-amount"
              type="range"
              min={0}
              max={50_000_000}
              step={1_000_000}
              value={bonusAmount}
              onChange={(e) => setBonusAmount(Number(e.target.value))}
              className="w-full accent-brand cursor-pointer"
            />
            {bonusAmount > 0 && (
              <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                <span className="text-ink-subtle">Masuk pada bulan ke:</span>
                <select
                  aria-label="Bulan masuk bonus atau THR"
                  value={bonusStep}
                  onChange={(e) => setBonusStep(Number(e.target.value))}
                  className="px-2.5 py-1 text-xs font-mono text-ink bg-surface border border-line rounded-md"
                >
                  {simulation.points.slice(1).map((pt) => (
                    <option key={pt.step} value={pt.step}>
                      Bulan +{pt.step} ({pt.shortLabel})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-subtle">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`w-2.5 h-2.5 rounded-xs shrink-0 ${
                    isScenarioDeficit ? 'bg-red-500' : 'bg-brand'
                  }`}
                />
                <span>Saldo Skenario</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t-2 border-dashed border-slate-400 shrink-0" />
                <span>Baseline Normal</span>
              </span>
            </div>
            {isScenarioDeficit ? (
              <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-medium">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>Kas berisiko minus pada skenario ini</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                <span>Kurva kas tetap positif 12 bulan</span>
              </span>
            )}
          </div>

          <div className="w-full h-64 sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={simulation.points}
                margin={{ top: 10, right: 12, left: 4, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="runwayScenarioFill" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor={isScenarioDeficit ? '#dc2626' : 'var(--color-brand, #059669)'}
                      stopOpacity={0.22}
                    />
                    <stop
                      offset="95%"
                      stopColor={isScenarioDeficit ? '#dc2626' : 'var(--color-brand, #059669)'}
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="currentColor"
                  className="text-line-subtle"
                />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fontSize: 10, fill: 'currentColor' }}
                  className="text-ink-subtle font-mono"
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tickFormatter={formatCompactAxisRupiah}
                  tick={{ fontSize: 10, fill: 'currentColor' }}
                  className="text-ink-subtle font-mono"
                  tickLine={false}
                  axisLine={false}
                  width={52}
                />
                <ReferenceLine y={0} stroke="#dc2626" strokeDasharray="3 3" strokeOpacity={0.55} />
                <Tooltip content={<RunwayChartTooltip />} />
                <Line
                  type="monotone"
                  dataKey="baselineBalance"
                  name="Baseline"
                  stroke="#94a3b8"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                  isAnimationActive={!prefersReducedMotion}
                />
                <Area
                  type="monotone"
                  dataKey="scenarioBalance"
                  name="Skenario"
                  stroke={isScenarioDeficit ? '#dc2626' : 'var(--color-brand, #059669)'}
                  strokeWidth={2.5}
                  fill="url(#runwayScenarioFill)"
                  dot={{ r: 3, strokeWidth: 1.5 }}
                  activeDot={{ r: 5 }}
                  isAnimationActive={!prefersReducedMotion}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}
