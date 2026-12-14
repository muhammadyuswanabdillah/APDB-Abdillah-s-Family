import { useMemo } from 'react';
import { useReducedMotion } from 'motion/react';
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
import { formatMonthLabel, formatRupiah, isPrivacyMaskEnabled, shiftMonthKey } from '../lib/constants';

function formatCompactRupiahAxis(value: number): string {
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

export interface EducationChartRow {
  year: number;
  inflatedCost: number;
  projectedBalance: number;
  principalPaid: number;
}

interface EducationProjectionChartProps {
  rows: EducationChartRow[];
  initialSaved: number;
  presentCost: number;
  futureCost: number;
  returnPct: string;
  inflationPct: string;
}

interface EduTooltipPayload {
  payload?: EducationChartRow & { label: string };
}

function EducationChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<EduTooltipPayload>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div className="bg-surface border border-line rounded-lg px-3.5 py-2.5 shadow-sm text-xs space-y-1.5 min-w-[218px]">
      <p className="font-semibold text-ink border-b border-line-subtle pb-1">{pt.label}</p>
      <div className="flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-1.5 text-ink-muted">
          <span className="w-2 h-2 rounded-xs bg-brand shrink-0" aria-hidden="true" />
          <span>Proyeksi Investasi</span>
        </span>
        <span className="font-mono font-semibold tabular-nums text-brand-ink">
          {formatRupiah(pt.projectedBalance)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-1.5 text-ink-muted">
          <span className="w-2 h-2 rounded-xs bg-amber-500 shrink-0" aria-hidden="true" />
          <span>Estimasi Biaya Naik</span>
        </span>
        <span className="font-mono font-medium tabular-nums text-amber-700 dark:text-amber-300">
          {formatRupiah(pt.inflatedCost)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-1.5 text-ink-muted">
          <span className="w-2 h-2 rounded-xs bg-slate-400 shrink-0" aria-hidden="true" />
          <span>Total Setoran Pokok</span>
        </span>
        <span className="font-mono tabular-nums text-ink-subtle">
          {formatRupiah(pt.principalPaid)}
        </span>
      </div>
    </div>
  );
}

export function EducationProjectionChart({
  rows,
  initialSaved,
  presentCost,
  futureCost,
  returnPct,
  inflationPct,
}: EducationProjectionChartProps) {
  const prefersReducedMotion = useReducedMotion();

  const data = useMemo(() => {
    const base = {
      year: 0,
      label: 'Sekarang',
      inflatedCost: presentCost,
      projectedBalance: initialSaved,
      principalPaid: initialSaved,
    };
    return [
      base,
      ...rows.map((r) => ({
        ...r,
        label: `Thn ${r.year}`,
      })),
    ];
  }, [rows, initialSaved, presentCost]);

  if (rows.length === 0) return null;

  return (
    <div className="bg-surface-hover/50 border border-line rounded-xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs sm:text-sm font-semibold text-ink">
            Grafik Pertumbuhan Dana vs Inflasi Biaya Sekolah
          </h4>
          <p className="text-[11px] text-ink-subtle mt-0.5 tabular-nums">
            Imbal hasil {returnPct}%/thn dibandingkan kenaikan biaya pendidikan {inflationPct}%/thn
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink-subtle">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2 rounded-xs bg-brand" aria-hidden="true" />
            <span>Proyeksi Investasi</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-amber-500" aria-hidden="true" />
            <span>Kenaikan Biaya</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-slate-400" aria-hidden="true" />
            <span>Pokok Disetor</span>
          </span>
        </div>
      </div>

      <div className="h-[220px] sm:h-[250px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="eduBalanceGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--brand)" stopOpacity={0.28} />
                <stop offset="95%" stopColor="var(--brand)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: 'var(--ink-subtle)' }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              tickFormatter={formatCompactRupiahAxis}
              tick={{ fontSize: 11, fill: 'var(--ink-subtle)' }}
              tickLine={false}
              axisLine={false}
              width={56}
            />
            <Tooltip content={(props) => <EducationChartTooltip active={props.active} payload={props.payload as ReadonlyArray<EduTooltipPayload>} />} />
            <ReferenceLine
              y={futureCost}
              stroke="#d97706"
              strokeDasharray="4 4"
              strokeOpacity={0.65}
            />
            <Area
              type="monotone"
              dataKey="projectedBalance"
              name="Proyeksi Investasi"
              stroke="var(--brand)"
              strokeWidth={2.5}
              fill="url(#eduBalanceGrad)"
              isAnimationActive={!prefersReducedMotion}
              animationDuration={450}
            />
            <Area
              type="monotone"
              dataKey="inflatedCost"
              name="Estimasi Biaya Naik"
              stroke="#d97706"
              strokeWidth={1.8}
              strokeDasharray="5 4"
              fill="none"
              isAnimationActive={!prefersReducedMotion}
              animationDuration={450}
            />
            <Area
              type="monotone"
              dataKey="principalPaid"
              name="Total Setoran Pokok"
              stroke="#94a3b8"
              strokeWidth={1.5}
              strokeDasharray="3 3"
              fill="none"
              isAnimationActive={!prefersReducedMotion}
              animationDuration={450}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

interface EmergencyChartPoint {
  monthIndex: number;
  label: string;
  monthLabel: string;
  balance: number;
  target: number;
}

interface EmergencyTooltipPayload {
  payload?: EmergencyChartPoint;
}

function EmergencyChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<EmergencyTooltipPayload>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;
  const pct = pt.target > 0 ? Math.min(100, Math.round((pt.balance / pt.target) * 100)) : 100;

  return (
    <div className="bg-surface border border-line rounded-lg px-3.5 py-2.5 shadow-sm text-xs space-y-1.5 min-w-[208px]">
      <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-1">
        <span className="font-semibold text-ink">{pt.monthLabel}</span>
        <span className="font-mono tabular-nums text-brand-ink font-semibold">{pct}%</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-ink-muted">Saldo Terkumpul</span>
        <span className="font-mono font-semibold tabular-nums text-ink">
          {formatRupiah(pt.balance)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-ink-muted">Target Ideal</span>
        <span className="font-mono tabular-nums text-ink-subtle">{formatRupiah(pt.target)}</span>
      </div>
    </div>
  );
}

interface EmergencyBuildupChartProps {
  currentCashBalance: number;
  targetAmount: number;
  monthlySave: number;
  multiplier: 6 | 9 | 12;
  startMonthKey: string;
}

export function EmergencyBuildupChart({
  currentCashBalance,
  targetAmount,
  monthlySave,
  multiplier,
  startMonthKey,
}: EmergencyBuildupChartProps) {
  const prefersReducedMotion = useReducedMotion();

  const points = useMemo<EmergencyChartPoint[]>(() => {
    const gap = Math.max(0, targetAmount - currentCashBalance);
    const monthsNeeded =
      gap === 0 ? 6 : monthlySave > 0 ? Math.min(36, Math.max(6, Math.ceil(gap / monthlySave))) : 12;

    const list: EmergencyChartPoint[] = [];
    for (let m = 0; m <= monthsNeeded; m += 1) {
      const mk = shiftMonthKey(startMonthKey, m);
      const projected =
        monthlySave > 0 ? Math.min(targetAmount * 1.05, currentCashBalance + monthlySave * m) : currentCashBalance;
      list.push({
        monthIndex: m,
        label: m === 0 ? 'Skrg' : `Bln ${m}`,
        monthLabel: formatMonthLabel(mk),
        balance: Math.round(projected),
        target: targetAmount,
      });
    }
    return list;
  }, [currentCashBalance, targetAmount, monthlySave, startMonthKey]);

  if (targetAmount <= 0) return null;

  return (
    <div className="bg-surface-hover/50 border border-line rounded-xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs sm:text-sm font-semibold text-ink">
            Simulasi Akumulasi Dana Darurat ({multiplier} Bulan Pengeluaran)
          </h4>
          <p className="text-[11px] text-ink-subtle mt-0.5 tabular-nums">
            {monthlySave > 0
              ? `Dengan sisihan ${formatRupiah(monthlySave)}/bulan menuju target ${formatRupiah(targetAmount)}`
              : 'Masukkan rencana sisihan bulanan untuk melihat kurva pencapaian'}
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-ink-subtle">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2 rounded-xs bg-emerald-600" aria-hidden="true" />
            <span>Proyeksi Saldo</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-amber-500" aria-hidden="true" />
            <span>Batas Aman Ideal</span>
          </span>
        </div>
      </div>

      <div className="h-[210px] sm:h-[235px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="emgFundGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#059669" stopOpacity={0.26} />
                <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: 'var(--ink-subtle)' }}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tickFormatter={formatCompactRupiahAxis}
              tick={{ fontSize: 11, fill: 'var(--ink-subtle)' }}
              tickLine={false}
              axisLine={false}
              width={56}
            />
            <Tooltip content={(props) => <EmergencyChartTooltip active={props.active} payload={props.payload as ReadonlyArray<EmergencyTooltipPayload>} />} />
            <ReferenceLine
              y={targetAmount}
              stroke="#d97706"
              strokeDasharray="5 4"
              strokeWidth={1.5}
            />
            <Area
              type="monotone"
              dataKey="balance"
              name="Saldo Terkumpul"
              stroke="#059669"
              strokeWidth={2.5}
              fill="url(#emgFundGrad)"
              isAnimationActive={!prefersReducedMotion}
              animationDuration={450}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export interface RetirementChartRow {
  age: number;
  phase: 'akumulasi' | 'pensiun';
  projectedBalance: number;
  principalPaid: number;
  annualWithdrawal: number;
}

interface RetirementProjectionChartProps {
  rows: RetirementChartRow[];
  currentAge: number;
  retirementAge: number;
  initialSaved: number;
  preReturnPct: string;
  postReturnPct: string;
  inflationPct: string;
}

interface RetTooltipPayload {
  payload?: RetirementChartRow & { label: string };
}

function RetirementChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<RetTooltipPayload>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div className="bg-surface border border-line rounded-lg px-3.5 py-2.5 shadow-sm text-xs space-y-1.5 min-w-[232px]">
      <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-1">
        <span className="font-semibold text-ink">{pt.label}</span>
        <span className="text-[11px] font-medium text-brand-ink">
          {pt.phase === 'akumulasi' ? 'Fase Akumulasi' : 'Masa Pensiun'}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-1.5 text-ink-muted">
          <span className="w-2 h-2 rounded-xs bg-brand shrink-0" aria-hidden="true" />
          <span>Proyeksi Dana Pensiun</span>
        </span>
        <span className="font-mono font-semibold tabular-nums text-brand-ink">
          {formatRupiah(pt.projectedBalance)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-1.5 text-ink-muted">
          <span className="w-2 h-2 rounded-xs bg-slate-400 shrink-0" aria-hidden="true" />
          <span>Total Setoran Pokok</span>
        </span>
        <span className="font-mono tabular-nums text-ink-subtle">
          {formatRupiah(pt.principalPaid)}
        </span>
      </div>
      {pt.annualWithdrawal > 0 && (
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-ink-muted">
            <span className="w-2 h-2 rounded-xs bg-amber-500 shrink-0" aria-hidden="true" />
            <span>Penarikan / Tahun</span>
          </span>
          <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300">
            {formatRupiah(pt.annualWithdrawal)}
          </span>
        </div>
      )}
    </div>
  );
}

export function RetirementProjectionChart({
  rows,
  currentAge,
  retirementAge,
  initialSaved,
  preReturnPct,
  postReturnPct,
  inflationPct,
}: RetirementProjectionChartProps) {
  const prefersReducedMotion = useReducedMotion();

  const data = useMemo(() => {
    const base: RetirementChartRow & { label: string } = {
      age: currentAge,
      label: `Usia ${currentAge}`,
      phase: 'akumulasi',
      projectedBalance: initialSaved,
      principalPaid: initialSaved,
      annualWithdrawal: 0,
    };
    return [
      base,
      ...rows.map((r) => ({
        ...r,
        label: `Usia ${r.age}`,
      })),
    ];
  }, [rows, currentAge, initialSaved]);

  if (rows.length === 0) return null;

  return (
    <div className="bg-surface-hover/50 border border-line rounded-xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs sm:text-sm font-semibold text-ink">
            Grafik Akumulasi &amp; Penarikan Dana Pensiun (Usia {currentAge}–{rows[rows.length - 1]?.age})
          </h4>
          <p className="text-[11px] text-ink-subtle mt-0.5 tabular-nums">
            Imbal hasil {preReturnPct}%/thn sebelum pensiun · {postReturnPct}%/thn saat pensiun · inflasi {inflationPct}%/thn
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink-subtle">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2 rounded-xs bg-brand" aria-hidden="true" />
            <span>Saldo Dana Pensiun</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-slate-400" aria-hidden="true" />
            <span>Pokok Disetor</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-amber-500" aria-hidden="true" />
            <span>Usia Pensiun ({retirementAge} thn)</span>
          </span>
        </div>
      </div>

      <div className="h-[230px] sm:h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="retBalanceGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--brand)" stopOpacity={0.28} />
                <stop offset="95%" stopColor="var(--brand)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: 'var(--ink-subtle)' }}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tickFormatter={formatCompactRupiahAxis}
              tick={{ fontSize: 11, fill: 'var(--ink-subtle)' }}
              tickLine={false}
              axisLine={false}
              width={60}
            />
            <Tooltip
              content={(props) => (
                <RetirementChartTooltip
                  active={props.active}
                  payload={props.payload as ReadonlyArray<RetTooltipPayload>}
                />
              )}
            />
            <ReferenceLine
              x={`Usia ${retirementAge}`}
              stroke="#d97706"
              strokeDasharray="4 4"
              strokeWidth={1.5}
            />
            <Area
              type="monotone"
              dataKey="projectedBalance"
              name="Proyeksi Dana Pensiun"
              stroke="var(--brand)"
              strokeWidth={2.5}
              fill="url(#retBalanceGrad)"
              isAnimationActive={!prefersReducedMotion}
              animationDuration={450}
            />
            <Area
              type="monotone"
              dataKey="principalPaid"
              name="Total Setoran Pokok"
              stroke="#94a3b8"
              strokeWidth={1.5}
              strokeDasharray="3 3"
              fill="none"
              isAnimationActive={!prefersReducedMotion}
              animationDuration={450}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
