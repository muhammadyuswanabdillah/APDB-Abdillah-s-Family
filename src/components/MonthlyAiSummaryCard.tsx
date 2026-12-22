import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Lightbulb,
  RefreshCw,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import { formatMonthLabel, getCurrentMonthKey } from '../lib/constants';
import { TransactionItem } from '../types/finance';

export type MonthlySummaryTone = 'hemat' | 'seimbang' | 'waspada' | 'defisit';

export interface MonthlyAiSummaryData {
  headline: string;
  statusTone: MonthlySummaryTone;
  narrative: string;
  keyFindings: string[];
  actionTips: string[];
  generatedAt: string;
}

interface CachedMonthlySummary {
  fingerprint: string;
  data: MonthlyAiSummaryData;
}

interface CategorySummaryInput {
  category: string;
  spent: number;
  count: number;
  share: number;
  limit: number;
}

interface MonthlyAiSummaryCardProps {
  monthKey: string;
  monthTransactions: TransactionItem[];
  monthIncomeTotal: number;
  monthExpenseTotal: number;
  prevMonthExpenseTotal: number;
  totalBalance: number;
  unpaidRemindersTotal: number;
  categoryTotals: CategorySummaryInput[];
  isCompact?: boolean;
}

const CACHE_PREFIX = 'apdb_monthly_ai_summary_v1_';

const TONE_META: Record<
  MonthlySummaryTone,
  { label: string; badgeClass: string; icon: 'up' | 'down' | 'neutral' }
> = {
  hemat: {
    label: 'Hemat',
    badgeClass:
      'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70',
    icon: 'up',
  },
  seimbang: {
    label: 'Seimbang',
    badgeClass:
      'text-brand-ink bg-brand-soft border-brand/25',
    icon: 'neutral',
  },
  waspada: {
    label: 'Perlu Waspada',
    badgeClass:
      'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/70',
    icon: 'down',
  },
  defisit: {
    label: 'Defisit',
    badgeClass:
      'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800/70',
    icon: 'down',
  },
};

function getCacheKey(uid: string, monthKey: string): string {
  return `${CACHE_PREFIX}${uid || 'default'}_${monthKey}`;
}

function readCachedSummary(uid: string, monthKey: string): CachedMonthlySummary | null {
  try {
    const raw = window.localStorage.getItem(getCacheKey(uid, monthKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedMonthlySummary;
    if (
      parsed &&
      typeof parsed.fingerprint === 'string' &&
      parsed.data &&
      typeof parsed.data.narrative === 'string'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedSummary(
  uid: string,
  monthKey: string,
  entry: CachedMonthlySummary,
): void {
  try {
    window.localStorage.setItem(getCacheKey(uid, monthKey), JSON.stringify(entry));
  } catch {
    // ignore storage quota errors
  }
}

function formatTimeLabel(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return '';
  }
}

export function MonthlyAiSummaryCard({
  monthKey,
  monthTransactions,
  monthIncomeTotal,
  monthExpenseTotal,
  prevMonthExpenseTotal,
  totalBalance,
  unpaidRemindersTotal,
  categoryTotals,
  isCompact = false,
}: MonthlyAiSummaryCardProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const uid = auth.currentUser?.uid || '';
  const monthLabel = formatMonthLabel(monthKey);
  const isCurrentMonth = monthKey === getCurrentMonthKey();

  const daysRemaining = useMemo(() => {
    if (!isCurrentMonth) return 0;
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return Math.max(0, daysInMonth - now.getDate());
  }, [isCurrentMonth]);

  const topExpenseCategories = useMemo(
    () =>
      [...categoryTotals]
        .filter((c) => c.spent > 0)
        .sort((a, b) => b.spent - a.spent)
        .slice(0, 6)
        .map((c) => ({
          category: c.category,
          spent: Math.round(c.spent),
          count: c.count,
          sharePct: Number(c.share.toFixed(1)),
          budgetLimit: Math.round(c.limit || 0),
        })),
    [categoryTotals],
  );

  const topExpenses = useMemo(
    () =>
      monthTransactions
        .filter((t) => t.type === 'expense')
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5)
        .map((t) => ({
          description: t.description || t.category,
          category: t.category,
          amount: Math.round(t.amount),
          date: t.transactionDate,
        })),
    [monthTransactions],
  );

  const memberBreakdown = useMemo(() => {
    const map = new Map<string, { income: number; expense: number }>();
    for (const tx of monthTransactions) {
      const name = tx.memberName?.trim() || 'Bersama';
      const entry = map.get(name) ?? { income: 0, expense: 0 };
      if (tx.type === 'income') entry.income += tx.amount;
      else entry.expense += tx.amount;
      map.set(name, entry);
    }
    return Array.from(map.entries())
      .map(([member, vals]) => ({
        member,
        income: Math.round(vals.income),
        expense: Math.round(vals.expense),
      }))
      .sort((a, b) => b.expense - a.expense)
      .slice(0, 5);
  }, [monthTransactions]);

  const fingerprint = useMemo(() => {
    const topKey = topExpenseCategories
      .slice(0, 3)
      .map((c) => `${c.category}:${c.spent}`)
      .join(',');
    return [
      monthKey,
      monthTransactions.length,
      Math.round(monthIncomeTotal),
      Math.round(monthExpenseTotal),
      Math.round(prevMonthExpenseTotal),
      Math.round(unpaidRemindersTotal),
      topKey,
    ].join('|');
  }, [
    monthExpenseTotal,
    monthIncomeTotal,
    monthKey,
    monthTransactions.length,
    prevMonthExpenseTotal,
    topExpenseCategories,
    unpaidRemindersTotal,
  ]);

  const [summary, setSummary] = useState<MonthlyAiSummaryData | null>(null);
  const [summaryFp, setSummaryFp] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(true);
  const [copied, setCopied] = useState(false);

  const lastAttemptedFpRef = useRef<string>('');
  const abortRef = useRef<AbortController | null>(null);

  // Hydrate cached summary whenever uid or monthKey changes
  useEffect(() => {
    const cached = uid ? readCachedSummary(uid, monthKey) : null;
    if (cached) {
      setSummary(cached.data);
      setSummaryFp(cached.fingerprint);
    } else {
      setSummary(null);
      setSummaryFp('');
    }
    setError(null);
    lastAttemptedFpRef.current = '';
  }, [uid, monthKey]);

  const generateSummary = useCallback(
    async (opts?: { force?: boolean }) => {
      if (monthTransactions.length === 0) return;
      const user = auth.currentUser;
      if (!user) return;
      if (!opts?.force && lastAttemptedFpRef.current === fingerprint) return;

      lastAttemptedFpRef.current = fingerprint;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/monthly-ai-summary', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            monthKey,
            monthLabel,
            isCurrentMonth,
            daysRemaining,
            totalBalanceNow: Math.round(totalBalance),
            monthIncome: Math.round(monthIncomeTotal),
            monthExpense: Math.round(monthExpenseTotal),
            prevMonthExpense: Math.round(prevMonthExpenseTotal),
            incomeTxCount: monthTransactions.filter((t) => t.type === 'income').length,
            expenseTxCount: monthTransactions.filter((t) => t.type === 'expense').length,
            unpaidRemindersTotal: Math.round(unpaidRemindersTotal),
            topExpenseCategories,
            topExpenses,
            memberBreakdown,
          }),
        });

        const data = (await res.json()) as MonthlyAiSummaryData & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Gagal memuat ringkasan AI bulanan.');
        }

        if (controller.signal.aborted) return;
        setSummary(data);
        setSummaryFp(fingerprint);
        if (uid) {
          writeCachedSummary(uid, monthKey, { fingerprint, data });
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(
          err instanceof Error
            ? err.message
            : 'Tidak dapat menghubungi layanan ringkasan AI saat ini.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [
      daysRemaining,
      fingerprint,
      isCurrentMonth,
      memberBreakdown,
      monthExpenseTotal,
      monthIncomeTotal,
      monthKey,
      monthLabel,
      monthTransactions,
      prevMonthExpenseTotal,
      topExpenseCategories,
      topExpenses,
      totalBalance,
      uid,
      unpaidRemindersTotal,
    ],
  );

  // Automatically generate or refresh when the month has transactions and cache is missing/stale
  useEffect(() => {
    if (!uid || monthTransactions.length === 0) return;
    if (summary && summaryFp === fingerprint) return;
    if (lastAttemptedFpRef.current === fingerprint) return;

    const timer = window.setTimeout(() => {
      void generateSummary({ force: false });
    }, 850);
    return () => {
      window.clearTimeout(timer);
    };
  }, [uid, monthTransactions.length, summary, summaryFp, fingerprint, generateSummary]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function handleCopySummary() {
    if (!summary) return;
    const lines = [
      `Ringkasan AI Keuangan — ${monthLabel}`,
      `${summary.headline} (${TONE_META[summary.statusTone].label})`,
      '',
      summary.narrative,
      ...(summary.keyFindings.length > 0
        ? ['', 'Temuan Utama:', ...summary.keyFindings.map((f) => `• ${f}`)]
        : []),
      ...(summary.actionTips.length > 0
        ? ['', 'Saran Praktis:', ...summary.actionTips.map((t) => `• ${t}`)]
        : []),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  if (monthTransactions.length === 0) {
    return null;
  }

  const toneMeta = summary ? TONE_META[summary.statusTone] : null;
  const updatedTime = summary ? formatTimeLabel(summary.generatedAt) : '';
  const isStale = Boolean(summary && summaryFp && summaryFp !== fingerprint);

  return (
    <motion.section
      initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      aria-label={`Ringkasan Bulanan AI ${monthLabel}`}
      className="bg-surface border border-line rounded-2xl sm:rounded-xl overflow-hidden"
    >
      <div
        className={`${isCompact ? 'px-4 py-3' : 'px-4 sm:px-5 py-3.5'} flex items-center justify-between gap-3 border-b border-line-subtle bg-gradient-to-r from-brand-soft/60 via-surface to-surface`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-brand/10 text-brand flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-semibold text-ink truncate">
                Ringkasan Bulanan AI · {monthLabel}
              </h2>
              {toneMeta && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium border rounded-md ${toneMeta.badgeClass}`}
                >
                  {toneMeta.icon === 'up' && <TrendingUp className="w-3 h-3" />}
                  {toneMeta.icon === 'down' && <TrendingDown className="w-3 h-3" />}
                  <span>{toneMeta.label}</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-ink-subtle truncate">
              {loading
                ? 'Menyusun analisis otomatis dari transaksi bulan ini...'
                : summary
                  ? `Analisis otomatis${updatedTime ? ` · diperbarui ${updatedTime}` : ''}${isStale ? ' · ada perubahan data baru' : ''}`
                  : 'Analisis teks otomatis berdasarkan transaksi bulan ini'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {summary && (
            <button
              type="button"
              onClick={handleCopySummary}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg hover:bg-surface-hover transition-colors"
              aria-label="Salin ringkasan AI"
              title="Salin ringkasan"
            >
              {copied ? (
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => void generateSummary({ force: true })}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center text-ink-subtle hover:text-brand rounded-lg hover:bg-surface-hover transition-colors disabled:opacity-50"
            aria-label="Perbarui ringkasan AI"
            title="Perbarui analisis AI"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg hover:bg-surface-hover transition-colors"
            aria-label={expanded ? 'Lipat ringkasan AI' : 'Buka ringkasan AI'}
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className={isCompact ? 'p-4 space-y-3' : 'p-4 sm:p-5 space-y-4'}>
              {loading && !summary && (
                <div className="space-y-2.5 animate-pulse" aria-busy="true">
                  <div className="h-4 w-3/5 bg-surface-muted rounded" />
                  <div className="h-3.5 w-full bg-surface-muted rounded" />
                  <div className="h-3.5 w-11/12 bg-surface-muted rounded" />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    <div className="h-20 bg-surface-muted rounded-lg" />
                    <div className="h-20 bg-surface-muted rounded-lg" />
                  </div>
                </div>
              )}

              {error && !loading && (
                <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-red-50/70 dark:bg-red-950/30 border border-red-200/80 dark:border-red-900/60 text-xs">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                    <p className="text-red-800 dark:text-red-200 leading-relaxed">{error}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void generateSummary({ force: true })}
                    className="px-3 min-h-[36px] text-xs font-semibold text-red-800 dark:text-red-100 bg-white dark:bg-red-900/50 border border-red-200 dark:border-red-800 rounded-lg hover:bg-red-50 transition-colors shrink-0"
                  >
                    Coba Lagi
                  </button>
                </div>
              )}

              {summary && (
                <div className={`space-y-3.5 ${loading ? 'opacity-70 transition-opacity' : ''}`}>
                  <div className="space-y-1">
                    <p className="text-sm sm:text-[15px] font-semibold text-ink leading-snug">
                      {summary.headline}
                    </p>
                    <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                      {summary.narrative}
                    </p>
                  </div>

                  {(summary.keyFindings.length > 0 || summary.actionTips.length > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                      {summary.keyFindings.length > 0 && (
                        <div className="p-3.5 rounded-xl bg-surface-hover/70 border border-line-subtle space-y-2">
                          <p className="text-xs font-semibold text-ink">Temuan Utama</p>
                          <ul className="space-y-1.5 text-xs text-ink-muted leading-relaxed">
                            {summary.keyFindings.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-brand shrink-0" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {summary.actionTips.length > 0 && (
                        <div className="p-3.5 rounded-xl bg-brand-soft/40 border border-brand/15 space-y-2">
                          <p className="text-xs font-semibold text-brand-ink flex items-center gap-1.5">
                            <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                            <span>Saran Praktis</span>
                          </p>
                          <ul className="space-y-1.5 text-xs text-ink-muted leading-relaxed">
                            {summary.actionTips.map((tip, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 shrink-0" />
                                <span>{tip}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
