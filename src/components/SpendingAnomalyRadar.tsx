import { useMemo, useState } from 'react';
import { Flame, Radar, Repeat, TrendingUp } from 'lucide-react';
import {
  EXPENSE_CATEGORY_COLORS,
  formatMonthLabel,
  formatRupiah,
  formatShortDate,
  getCurrentMonthKey,
} from '../lib/constants';
import { CategoryBudget, TransactionItem } from '../types/finance';

interface SpendingAnomalyRadarProps {
  monthKey: string;
  rangeMonths: 6 | 12;
  transactions: TransactionItem[];
  budgets: CategoryBudget[];
  onNavigateTab?: (tab: 'budgets' | 'ledger') => void;
}

type RadarTab = 'velocity' | 'merchants' | 'spikes';

export function SpendingAnomalyRadar({
  monthKey,
  rangeMonths,
  transactions,
  budgets,
  onNavigateTab,
}: SpendingAnomalyRadarProps) {
  const [activeSubTab, setActiveSubTab] = useState<RadarTab>('velocity');

  // 1. Budget Burn-Rate Velocity (Month Pace vs Budget Usage)
  const burnRateData = useMemo(() => {
    const [y, m] = monthKey.split('-').map(Number);
    const daysInMonth = y && m ? new Date(y, m, 0).getDate() : 30;
    const isCurrentMonth = monthKey === getCurrentMonthKey();
    const elapsedDays = isCurrentMonth ? Math.max(1, new Date().getDate()) : daysInMonth;
    const monthPacePct = Math.min(100, (elapsedDays / daysInMonth) * 100);
    const daysLeft = Math.max(0, daysInMonth - elapsedDays);

    const monthExpenses = transactions.filter(
      (t) => t.type === 'expense' && t.transactionDate.startsWith(monthKey),
    );

    const rows = budgets
      .filter((b) => b.monthlyLimit > 0)
      .map((b) => {
        const spent = monthExpenses
          .filter((t) => t.category === b.category)
          .reduce((s, t) => s + t.amount, 0);
        const usedPct = (spent / b.monthlyLimit) * 100;
        const paceDiffPct = usedPct - monthPacePct;
        const dailyRate = elapsedDays > 0 ? spent / elapsedDays : 0;
        const projectedMonthTotal = Math.round(dailyRate * daysInMonth);
        const remaining = b.monthlyLimit - spent;
        const safeDailyLeft =
          daysLeft > 0 ? Math.max(0, Math.round(remaining / daysLeft)) : Math.max(0, remaining);

        let status: 'over' | 'fast' | 'watch' | 'safe' = 'safe';
        if (usedPct >= 100) status = 'over';
        else if (isCurrentMonth && paceDiffPct >= 15) status = 'fast';
        else if (isCurrentMonth && paceDiffPct >= 5) status = 'watch';

        return {
          category: b.category,
          limit: b.monthlyLimit,
          spent,
          usedPct,
          paceDiffPct,
          projectedMonthTotal,
          safeDailyLeft,
          remaining,
          status,
          color: EXPENSE_CATEGORY_COLORS[b.category] || '#059669',
        };
      })
      .sort((a, b) => b.paceDiffPct - a.paceDiffPct);

    const fastCount = rows.filter((r) => r.status === 'over' || r.status === 'fast').length;

    return {
      elapsedDays,
      daysInMonth,
      daysLeft,
      monthPacePct,
      isCurrentMonth,
      rows,
      fastCount,
    };
  }, [budgets, monthKey, transactions]);

  // 2. Top Payees / Frequent Descriptions Leaderboard
  const topMerchants = useMemo(() => {
    const map = new Map<
      string,
      {
        label: string;
        category: string;
        total: number;
        count: number;
        lastDate: string;
      }
    >();

    const cutoffDate = (() => {
      const [y, m] = monthKey.split('-').map(Number);
      const dt = new Date(y, (m || 1) - rangeMonths, 1);
      return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-01`;
    })();

    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      if (tx.transactionDate < cutoffDate) continue;
      const rawDesc = tx.description.trim();
      if (!rawDesc) continue;
      // Group normalized description (strip trailing dates/order numbers if long)
      const normKey = rawDesc.toLowerCase().replace(/\s+/g, ' ');
      const existing = map.get(normKey);
      if (existing) {
        existing.total += tx.amount;
        existing.count += 1;
        if (tx.transactionDate > existing.lastDate) {
          existing.lastDate = tx.transactionDate;
        }
      } else {
        map.set(normKey, {
          label: rawDesc,
          category: tx.category,
          total: tx.amount,
          count: 1,
          lastDate: tx.transactionDate,
        });
      }
    }

    return Array.from(map.values())
      .filter((item) => item.count >= 2 || item.total >= 500_000)
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [monthKey, rangeMonths, transactions]);

  // 3. Outlier Spike Detector (Transactions >= 2.0x category historical average)
  const outlierSpikes = useMemo(() => {
    const catTotals = new Map<string, { sum: number; count: number }>();
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      const cur = catTotals.get(tx.category) ?? { sum: 0, count: 0 };
      cur.sum += tx.amount;
      cur.count += 1;
      catTotals.set(tx.category, cur);
    }

    const spikes: Array<{
      tx: TransactionItem;
      catAvg: number;
      ratio: number;
    }> = [];

    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      if (!tx.transactionDate.startsWith(monthKey)) continue;
      const stats = catTotals.get(tx.category);
      if (!stats || stats.count < 3) continue;
      const avg = stats.sum / stats.count;
      if (avg <= 0) continue;
      const ratio = tx.amount / avg;
      if (ratio >= 2.0 && tx.amount >= 100_000) {
        spikes.push({ tx, catAvg: Math.round(avg), ratio });
      }
    }

    return spikes.sort((a, b) => b.ratio - a.ratio).slice(0, 6);
  }, [monthKey, transactions]);

  return (
    <section
      aria-labelledby="spending-anomaly-radar-title"
      className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5 print:hidden"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-line-subtle pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Radar className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
            <h3 id="spending-anomaly-radar-title" className="text-base font-semibold text-ink">
              Radar Kecepatan Anggaran, Kebiasaan &amp; Lonjakan Belanja
            </h3>
          </div>
          <p className="text-xs text-ink-subtle">
            Pemantauan otomatis kecepatan pemakaian anggaran {formatMonthLabel(monthKey)}, pos belanja paling sering, dan transaksi bernilai di atas rata-rata.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-surface-hover border border-line rounded-lg self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setActiveSubTab('velocity')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeSubTab === 'velocity'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
            <span>
              Kecepatan Anggaran{burnRateData.fastCount > 0 ? ` (${burnRateData.fastCount})` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('merchants')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeSubTab === 'merchants'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Repeat className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
            <span>Kebiasaan Teratas ({topMerchants.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('spikes')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeSubTab === 'spikes'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
            <span>Lonjakan ({outlierSpikes.length})</span>
          </button>
        </div>
      </div>

      {/* SubTab 1: Budget Burn-Rate Velocity */}
      {activeSubTab === 'velocity' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-hover border border-line-subtle rounded-lg px-4 py-2.5 text-xs">
            <span className="text-ink-muted">
              Ritme waktu bulan {formatMonthLabel(monthKey)}: hari ke-
              <strong className="font-mono text-ink">
                {burnRateData.elapsedDays}/{burnRateData.daysInMonth}
              </strong>{' '}
              (<strong className="font-mono text-brand-ink">{burnRateData.monthPacePct.toFixed(0)}%</strong>{' '}
              bulan berjalan)
            </span>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('budgets')}
                className="font-medium text-brand-ink hover:underline whitespace-nowrap"
              >
                Kelola Batas Anggaran
              </button>
            )}
          </div>

          {burnRateData.rows.length === 0 ? (
            <p className="text-xs sm:text-sm text-ink-subtle py-4">
              Belum ada anggaran bulanan yang diatur. Tambahkan batas anggaran pada menu Anggaran untuk memantau kecepatan belanja tiap pos.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {burnRateData.rows.map((row) => {
                const statusText =
                  row.status === 'over'
                    ? 'Melebihi Batas'
                    : row.status === 'fast'
                      ? `+${row.paceDiffPct.toFixed(0)}% lebih cepat`
                      : row.status === 'watch'
                        ? 'Mendekati ritme'
                        : 'Ritme aman';

                const statusClass =
                  row.status === 'over'
                    ? 'text-red-600 dark:text-red-400'
                    : row.status === 'fast'
                      ? 'text-amber-600 dark:text-amber-400'
                      : row.status === 'watch'
                        ? 'text-brand-ink'
                        : 'text-emerald-700 dark:text-emerald-400';

                const barColorClass =
                  row.status === 'over'
                    ? 'bg-red-600'
                    : row.status === 'fast'
                      ? 'bg-amber-500'
                      : 'bg-brand';

                return (
                  <div
                    key={row.category}
                    className="p-4 rounded-xl bg-surface-hover/60 border border-line-subtle space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: row.color }}
                        />
                        <span className="text-sm font-semibold text-ink truncate">
                          {row.category}
                        </span>
                      </div>
                      <span className={`text-xs font-semibold shrink-0 ${statusClass}`}>
                        {statusText}
                      </span>
                    </div>

                    {/* Progress bar with elapsed-month pace marker */}
                    <div className="relative h-2 w-full bg-surface-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barColorClass}`}
                        style={{ width: `${Math.min(100, Math.max(2, row.usedPct))}%` }}
                      />
                      {burnRateData.isCurrentMonth && (
                        <div
                          title={`Ritme hari berjalan: ${burnRateData.monthPacePct.toFixed(0)}%`}
                          className="absolute top-0 bottom-0 w-0.5 bg-slate-900/65 dark:bg-white/80"
                          style={{ left: `${burnRateData.monthPacePct}%` }}
                        />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-ink-subtle">
                      <span>
                        Terpakai <strong className="text-ink">{formatRupiah(row.spent)}</strong> /{' '}
                        {formatRupiah(row.limit)} ({row.usedPct.toFixed(0)}%)
                      </span>
                      {burnRateData.isCurrentMonth && burnRateData.daysLeft > 0 ? (
                        <span>
                          Jatah aman:{' '}
                          <strong className="text-ink">{formatRupiah(row.safeDailyLeft)}</strong>/hr
                        </span>
                      ) : (
                        <span>
                          Proyeksi:{' '}
                          <strong className="text-ink">
                            {formatRupiah(row.projectedMonthTotal)}
                          </strong>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SubTab 2: Frequent Payees / Habits */}
      {activeSubTab === 'merchants' && (
        <div className="space-y-3">
          {topMerchants.length === 0 ? (
            <p className="text-xs sm:text-sm text-ink-subtle py-4">
              Belum cukup transaksi berulang dalam {rangeMonths} bulan terakhir untuk merangkum kebiasaan belanja.
            </p>
          ) : (
            <div className="divide-y divide-line-subtle">
              {topMerchants.map((item, idx) => (
                <div
                  key={`${item.label}-${idx}`}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-medium text-ink truncate">
                      <span className="font-mono text-xs text-ink-subtle mr-2">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      {item.label}
                    </p>
                    <p className="text-xs text-ink-subtle">
                      {item.category} · <span className="font-mono tabular-nums">{item.count}x</span>{' '}
                      transaksi · Terakhir {formatShortDate(item.lastDate)}
                    </p>
                  </div>
                  <div className="flex items-baseline gap-3 sm:text-right font-mono tabular-nums shrink-0">
                    <span className="font-semibold text-ink">{formatRupiah(item.total)}</span>
                    <span className="text-xs text-ink-subtle">
                      ~{formatRupiah(Math.round(item.total / item.count))}/x
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SubTab 3: Outlier Spikes */}
      {activeSubTab === 'spikes' && (
        <div className="space-y-3">
          {outlierSpikes.length === 0 ? (
            <p className="text-xs sm:text-sm text-ink-subtle py-4">
              Tidak ditemukan lonjakan pengeluaran ekstrem (&ge; 2× rata-rata kategori) pada{' '}
              {formatMonthLabel(monthKey)}. Pengeluaran bulan ini masih dalam rentang normal.
            </p>
          ) : (
            <div className="divide-y divide-line-subtle">
              {outlierSpikes.map(({ tx, catAvg, ratio }) => (
                <div
                  key={tx.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-medium text-ink truncate">{tx.description}</p>
                    <p className="text-xs text-ink-subtle">
                      {formatShortDate(tx.transactionDate)} · {tx.category} · Rata-rata pos{' '}
                      <span className="font-mono tabular-nums">{formatRupiah(catAvg)}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                    <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                      {ratio.toFixed(1)}× normal
                    </span>
                    <span className="font-bold text-red-600 dark:text-red-400">
                      {formatRupiah(tx.amount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
