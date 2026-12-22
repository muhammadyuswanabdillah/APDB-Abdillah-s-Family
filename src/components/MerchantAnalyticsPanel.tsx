import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, Store } from 'lucide-react';
import { formatMonthLabel, formatRupiah, shiftMonthKey } from '../lib/constants';
import { computeMerchantAnalytics } from '../lib/merchantAnalytics';
import { TransactionItem } from '../types/finance';

interface MerchantAnalyticsPanelProps {
  monthKey: string;
  transactions: TransactionItem[];
}

const BAR_COLORS = [
  '#0F766E',
  '#0284C7',
  '#D97706',
  '#4F46E5',
  '#E11D48',
  '#059669',
  '#64748B',
  '#9333EA',
];

function compactRp(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}Jt`;
  if (val >= 1_000) return `${Math.round(val / 1_000)}rb`;
  return String(Math.round(val));
}

export function MerchantAnalyticsPanel({
  monthKey,
  transactions,
}: MerchantAnalyticsPanelProps) {
  const prevMonthKey = useMemo(() => shiftMonthKey(monthKey, -1), [monthKey]);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const stats = useMemo(
    () =>
      computeMerchantAnalytics({
        transactions,
        monthKey,
        prevMonthKey,
        limit: 12,
      }),
    [transactions, monthKey, prevMonthKey],
  );

  const chartData = useMemo(
    () =>
      stats.rows.slice(0, 8).map((row) => ({
        name: row.merchantName,
        key: row.merchantKey,
        total: row.totalAmount,
        visits: row.visitCount,
        avg: row.avgTicket,
        share: row.sharePct,
      })),
    [stats.rows],
  );

  return (
    <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-line-subtle pb-4">
        <div className="space-y-0.5">
          <h3 className="text-base font-semibold text-ink">
            Analitik Toko &amp; Merchant Favorit
          </h3>
          <p className="text-xs text-ink-subtle">
            {formatMonthLabel(monthKey)} · {stats.uniqueMerchants} toko/tujuan terdeteksi otomatis dari catatan transaksi.
          </p>
        </div>
        {stats.topMerchant && (
          <div className="text-left sm:text-right">
            <p className="text-[11px] text-ink-subtle">Paling Besar Bulan Ini</p>
            <p className="text-sm font-semibold text-ink font-mono tabular-nums">
              {stats.topMerchant.merchantName} · {formatRupiah(stats.topMerchant.totalAmount)}
            </p>
          </div>
        )}
      </div>

      {stats.rows.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <Store className="w-8 h-8 mx-auto text-ink-subtle opacity-60" />
          <p className="text-sm font-medium text-ink">Belum ada transaksi pengeluaran bulan ini</p>
          <p className="text-xs text-ink-subtle max-w-md mx-auto">
            Catat transaksi seperti &quot;Belanja Indomaret&quot;, &quot;Token PLN&quot;, atau &quot;Pertamina&quot; agar sistem mengelompokkan pengeluaran per toko secara otomatis.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Bar Chart */}
          <div className="lg:col-span-6 h-[290px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
              >
                <XAxis
                  type="number"
                  tickFormatter={compactRp}
                  tick={{ fontSize: 11, fill: 'var(--color-ink-subtle, #64748b)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={106}
                  tick={{ fontSize: 11, fill: 'var(--color-ink-muted, #475569)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(15, 118, 110, 0.08)' }}
                  formatter={(value: unknown) => [formatRupiah(Number(value) || 0), 'Total']}
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid var(--color-line, #e2e8f0)',
                    backgroundColor: 'var(--color-surface, #ffffff)',
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey="total"
                  radius={[0, 6, 6, 0]}
                  barSize={22}
                  onMouseEnter={(entry) => setHoveredKey(String((entry as { key?: string })?.key || ''))}
                  onMouseLeave={() => setHoveredKey(null)}
                >
                  {chartData.map((item, idx) => (
                    <Cell
                      key={item.key}
                      fill={BAR_COLORS[idx % BAR_COLORS.length]}
                      fillOpacity={hoveredKey && hoveredKey !== item.key ? 0.4 : 1}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Ranked Table */}
          <div className="lg:col-span-6 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-line-subtle text-ink-subtle">
                  <th className="py-2 text-left font-medium">Toko / Merchant</th>
                  <th className="py-2 text-right font-medium">Kunjungan</th>
                  <th className="py-2 text-right font-medium">Rata-rata</th>
                  <th className="py-2 text-right font-medium">Total &amp; Tren</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {stats.rows.map((row) => {
                  const active = hoveredKey === row.merchantKey;
                  return (
                    <tr
                      key={row.merchantKey}
                      onMouseEnter={() => setHoveredKey(row.merchantKey)}
                      onMouseLeave={() => setHoveredKey(null)}
                      className={`transition-colors ${active ? 'bg-brand-soft/45' : 'hover:bg-surface-hover'}`}
                    >
                      <td className="py-2.5 pr-2">
                        <p className="font-semibold text-ink">{row.merchantName}</p>
                        <p className="text-[11px] text-ink-subtle">
                          {row.primaryCategory} · {row.sharePct.toFixed(1).replace('.', ',')}%
                        </p>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-ink-muted">
                        {row.visitCount}x
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-ink-muted whitespace-nowrap">
                        {formatRupiah(row.avgTicket)}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono tabular-nums whitespace-nowrap">
                        <p className="font-semibold text-ink">{formatRupiah(row.totalAmount)}</p>
                        <p
                          className={`text-[11px] inline-flex items-center justify-end gap-0.5 ${
                            row.diffPct === null
                              ? 'text-ink-subtle'
                              : row.diffAmount > 0
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {row.diffPct === null ? (
                            'Baru'
                          ) : (
                            <>
                              {row.diffAmount > 0 ? (
                                <ArrowUpRight className="w-3 h-3" />
                              ) : (
                                <ArrowDownRight className="w-3 h-3" />
                              )}
                              <span>
                                {row.diffPct > 0 ? '+' : ''}
                                {row.diffPct.toFixed(0)}%
                              </span>
                            </>
                          )}
                        </p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
