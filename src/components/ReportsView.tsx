import { FormEvent, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  Lock,
  MessageCircle,
  Printer,
  Send,
  Sparkles,
  TrendingUp,
  Unlock,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_COLORS,
  formatMonthLabel,
  formatRupiah,
  formatShortDate,
  shiftMonthKey,
} from '../lib/constants';
import { calculateFinancialHealth } from '../lib/financialHealth';
import { MonthlyBookCloseRecord } from '../lib/monthlyClosingStorage';
import { computeFundingSourceStats } from '../lib/transfersStorage';
import {
  ActiveTab,
  BillReminder,
  CategoryBudget,
  DebtReceivableItem,
  FundingSource,
  SavingsGoal,
  SinkingFundEnvelope,
  TransactionItem,
  TransferRecord,
} from '../types/finance';
import { CashflowBarTrendChart } from './CashflowBarTrendChart';
import { CashflowRunwaySimulator } from './CashflowRunwaySimulator';
import { SmartSavingsAdvisor } from './SmartSavingsAdvisor';
import { SpendingAnomalyRadar } from './SpendingAnomalyRadar';
import { SpendingTrendAuditPanel } from './SpendingTrendAuditPanel';
import { MerchantAnalyticsPanel } from './MerchantAnalyticsPanel';

const FALLBACK_TREND_COLORS = [
  '#0F766E',
  '#0369A1',
  '#B45309',
  '#4338CA',
  '#BE123C',
  '#15803D',
  '#475569',
];

function formatCompactRupiahAxis(val: number): string {
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}M`;
  if (val >= 1_000_000) {
    const jt = val / 1_000_000;
    return `${jt >= 10 ? Math.round(jt) : jt.toFixed(1)}Jt`;
  }
  if (val >= 1_000) return `${Math.round(val / 1_000)}rb`;
  return String(Math.round(val));
}

interface ReportsViewProps {
  appName: string;
  familyName: string;
  displayName?: string;
  monthKey: string;
  transactions: TransactionItem[];
  fundingSources: FundingSource[];
  budgets?: CategoryBudget[];
  goals?: SavingsGoal[];
  transfers?: TransferRecord[];
  reminders?: BillReminder[];
  debts?: DebtReceivableItem[];
  sinkingFunds?: SinkingFundEnvelope[];
  expenseCategories?: string[];
  categoryColorMap?: Record<string, string>;
  closedMonths?: MonthlyBookCloseRecord[];
  onCloseMonth?: (record: MonthlyBookCloseRecord) => void;
  onReopenMonth?: (monthKey: string) => void;
  onNavigateTab?: (tab: ActiveTab) => void;
  onOpenMonthlyPdfReport?: () => void;
  onOpenWrapped?: () => void;
  onApplyBudgetSuggestion?: (
    category: string,
    monthlyLimit: number,
    existingId?: string,
  ) => Promise<void>;
}

interface AiInsightResult {
  headline: string;
  answer: string;
  highlights: string[];
  recommendations: string[];
}

export function ReportsView({
  appName,
  familyName,
  displayName,
  monthKey,
  transactions,
  fundingSources,
  budgets = [],
  goals = [],
  transfers = [],
  reminders = [],
  debts = [],
  sinkingFunds = [],
  expenseCategories,
  categoryColorMap,
  closedMonths = [],
  onCloseMonth,
  onReopenMonth,
  onNavigateTab,
  onOpenMonthlyPdfReport,
  onOpenWrapped,
  onApplyBudgetSuggestion,
}: ReportsViewProps) {
  const [rangeMonths, setRangeMonths] = useState<6 | 12>(6);
  const [selectedYear, setSelectedYear] = useState<string>(() => monthKey.slice(0, 4));
  const [compareYearInput, setCompareYearInput] = useState<string>(() =>
    String(Number(monthKey.slice(0, 4)) - 1),
  );
  const [closingNotes, setClosingNotes] = useState('');
  const [questionInput, setQuestionInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AiInsightResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [showWaPreview, setShowWaPreview] = useState(false);
  const [customTrendCats, setCustomTrendCats] = useState<string[] | null>(null);
  const [cashflowCategoryFilter, setCashflowCategoryFilter] = useState<string>('');
  const [inspectedMonthIdx, setInspectedMonthIdx] = useState<number | null>(null);

  const effectiveExpenseCategories = useMemo(
    () =>
      expenseCategories && expenseCategories.length > 0
        ? expenseCategories
        : [...EXPENSE_CATEGORIES],
    [expenseCategories],
  );

  const availableYears = useMemo(() => {
    const yearSet = new Set<string>([
      monthKey.slice(0, 4),
      String(Number(monthKey.slice(0, 4)) - 1),
    ]);
    for (const t of transactions) {
      const y = t.transactionDate.slice(0, 4);
      if (/^\d{4}$/.test(y)) yearSet.add(y);
    }
    return Array.from(yearSet).sort((a, b) => b.localeCompare(a));
  }, [monthKey, transactions]);

  const activeYear = availableYears.includes(selectedYear)
    ? selectedYear
    : availableYears[0] || monthKey.slice(0, 4);

  const effectiveCompareYear = useMemo(() => {
    if (compareYearInput && compareYearInput !== activeYear) {
      return compareYearInput;
    }
    const fallbackPrev = String(Number(activeYear) - 1);
    return fallbackPrev !== activeYear
      ? fallbackPrev
      : availableYears.find((y) => y !== activeYear) || fallbackPrev;
  }, [activeYear, availableYears, compareYearInput]);

  const compareYearOptions = useMemo(() => {
    const set = new Set<string>([...availableYears, String(Number(activeYear) - 1)]);
    set.delete(activeYear);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [activeYear, availableYears]);

  const monthSeries = useMemo(() => {
    const keys: string[] = [];
    for (let i = rangeMonths - 1; i >= 0; i -= 1) {
      keys.push(shiftMonthKey(monthKey, -i));
    }

    return keys.map((mk) => {
      const txs = transactions.filter((t) => t.transactionDate.startsWith(mk));
      const income = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const expense = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      const net = income - expense;
      const [y, m] = mk.split('-').map(Number);
      const shortLabel = new Intl.DateTimeFormat('id-ID', {
        month: 'short',
        year: '2-digit',
      }).format(new Date(y, m - 1, 1));
      return {
        monthKey: mk,
        label: formatMonthLabel(mk),
        shortLabel,
        income,
        expense,
        net,
        count: txs.length,
      };
    });
  }, [monthKey, rangeMonths, transactions]);

  const totalIncomeRange = monthSeries.reduce((s, m) => s + m.income, 0);
  const totalExpenseRange = monthSeries.reduce((s, m) => s + m.expense, 0);
  const netRange = totalIncomeRange - totalExpenseRange;
  const savingsRate = totalIncomeRange > 0 ? (netRange / totalIncomeRange) * 100 : 0;

  const activeMonths = monthSeries.filter((m) => m.income > 0 || m.expense > 0);
  const avgMonthlyExpense =
    activeMonths.length > 0 ? totalExpenseRange / activeMonths.length : 0;

  const topCategories = useMemo(() => {
    const monthSet = new Set(monthSeries.map((m) => m.monthKey));
    const rangeTx = transactions.filter(
      (t) => t.type === 'expense' && monthSet.has(t.transactionDate.slice(0, 7)),
    );
    const catSet = new Set<string>([...effectiveExpenseCategories]);
    rangeTx.forEach((t) => {
      if (t.category) catSet.add(t.category);
    });
    return Array.from(catSet)
      .map((cat) => {
        const total = rangeTx
          .filter((t) => t.category === cat)
          .reduce((s, t) => s + t.amount, 0);
        return {
          category: cat,
          total,
          share: totalExpenseRange > 0 ? (total / totalExpenseRange) * 100 : 0,
        };
      })
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total);
  }, [effectiveExpenseCategories, monthSeries, transactions, totalExpenseRange]);

  const categoryTrendSeries = useMemo(() => {
    const monthKeys = monthSeries.map((m) => m.monthKey);
    return topCategories.map((catItem, idx) => {
      const values = monthKeys.map((mk) =>
        transactions
          .filter(
            (t) =>
              t.type === 'expense' &&
              t.category === catItem.category &&
              t.transactionDate.startsWith(mk),
          )
          .reduce((s, t) => s + t.amount, 0),
      );
      const nonZeroCount = values.filter((v) => v > 0).length;
      const avgMonthly = values.length > 0 ? catItem.total / values.length : 0;
      const peakVal = Math.max(...values, 0);
      const peakIdx = values.indexOf(peakVal);
      const peakLabel = peakIdx >= 0 ? monthSeries[peakIdx]?.shortLabel || '' : '';
      const lastVal = values[values.length - 1] ?? 0;
      const prevVal = values.length >= 2 ? values[values.length - 2] : 0;
      const momDeltaPct =
        prevVal > 0 ? ((lastVal - prevVal) / prevVal) * 100 : lastVal > 0 ? 100 : 0;

      return {
        category: catItem.category,
        color:
          categoryColorMap?.[catItem.category] ||
          EXPENSE_CATEGORY_COLORS[catItem.category] ||
          FALLBACK_TREND_COLORS[idx % FALLBACK_TREND_COLORS.length],
        total: catItem.total,
        values,
        nonZeroCount,
        avgMonthly,
        peakVal,
        peakLabel,
        lastVal,
        momDeltaPct,
      };
    });
  }, [categoryColorMap, monthSeries, topCategories, transactions]);

  const selectedTrendCats = useMemo(() => {
    const validNames = new Set(categoryTrendSeries.map((c) => c.category));
    if (customTrendCats !== null) {
      const filtered = customTrendCats.filter((c) => validNames.has(c)).slice(0, 5);
      if (filtered.length > 0) return filtered;
    }
    return categoryTrendSeries.slice(0, 4).map((c) => c.category);
  }, [categoryTrendSeries, customTrendCats]);

  const activeTrendSeries = useMemo(
    () => categoryTrendSeries.filter((c) => selectedTrendCats.includes(c.category)),
    [categoryTrendSeries, selectedTrendCats],
  );

  const maxTrendValue = useMemo(() => {
    let maxVal = 0;
    for (const s of activeTrendSeries) {
      for (const v of s.values) {
        if (v > maxVal) maxVal = v;
      }
    }
    return maxVal > 0 ? maxVal : 1;
  }, [activeTrendSeries]);

  const safeInspectedIdx =
    inspectedMonthIdx !== null && inspectedMonthIdx >= 0 && inspectedMonthIdx < monthSeries.length
      ? inspectedMonthIdx
      : monthSeries.length - 1;

  function toggleTrendCategory(cat: string) {
    setCustomTrendCats((prev) => {
      const current =
        prev !== null
          ? prev.filter((c) => categoryTrendSeries.some((s) => s.category === c))
          : categoryTrendSeries.slice(0, 4).map((c) => c.category);
      if (current.includes(cat)) {
        if (current.length <= 1) return current;
        return current.filter((c) => c !== cat);
      }
      if (current.length >= 5) {
        return [...current.slice(1), cat];
      }
      return [...current, cat];
    });
  }

  const totalBalanceNow = useMemo(() => {
    return fundingSources.reduce(
      (sum, src) => sum + computeFundingSourceStats(src, transactions, transfers).currentBalance,
      0,
    );
  }, [fundingSources, transactions, transfers]);

  const yearlySummary = useMemo(() => {
    const yearTxs = transactions.filter((t) => t.transactionDate.startsWith(`${activeYear}-`));
    const months = Array.from({ length: 12 }, (_, idx) => {
      const mk = `${activeYear}-${String(idx + 1).padStart(2, '0')}`;
      const mTxs = yearTxs.filter((t) => t.transactionDate.startsWith(mk));
      const income = mTxs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const expense = mTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      return {
        monthKey: mk,
        label: new Intl.DateTimeFormat('id-ID', { month: 'long' }).format(
          new Date(Number(activeYear), idx, 1),
        ),
        income,
        expense,
        net: income - expense,
        count: mTxs.length,
      };
    });

    const totalIncome = months.reduce((s, m) => s + m.income, 0);
    const totalExpense = months.reduce((s, m) => s + m.expense, 0);
    const totalNet = totalIncome - totalExpense;
    const savingsRatePct = totalIncome > 0 ? (totalNet / totalIncome) * 100 : 0;
    const activeMonthCount = months.filter((m) => m.income > 0 || m.expense > 0).length;

    const catSet = new Set<string>(effectiveExpenseCategories);
    yearTxs.forEach((t) => {
      if (t.type === 'expense' && t.category) catSet.add(t.category);
    });
    const topCats = Array.from(catSet)
      .map((cat) => {
        const total = yearTxs
          .filter((t) => t.type === 'expense' && t.category === cat)
          .reduce((s, t) => s + t.amount, 0);
        return {
          category: cat,
          total,
          share: totalExpense > 0 ? (total / totalExpense) * 100 : 0,
        };
      })
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);

    return {
      yearTxs,
      months,
      totalIncome,
      totalExpense,
      totalNet,
      savingsRatePct,
      activeMonthCount,
      topCats,
    };
  }, [activeYear, effectiveExpenseCategories, transactions]);

  const compareYearSummary = useMemo(() => {
    const yearTxs = transactions.filter((t) =>
      t.transactionDate.startsWith(`${effectiveCompareYear}-`),
    );
    const months = Array.from({ length: 12 }, (_, idx) => {
      const mk = `${effectiveCompareYear}-${String(idx + 1).padStart(2, '0')}`;
      const mTxs = yearTxs.filter((t) => t.transactionDate.startsWith(mk));
      const income = mTxs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const expense = mTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      return {
        monthKey: mk,
        income,
        expense,
        net: income - expense,
        count: mTxs.length,
      };
    });

    const totalIncome = months.reduce((s, m) => s + m.income, 0);
    const totalExpense = months.reduce((s, m) => s + m.expense, 0);
    const totalNet = totalIncome - totalExpense;
    const savingsRatePct = totalIncome > 0 ? (totalNet / totalIncome) * 100 : 0;

    return {
      months,
      totalIncome,
      totalExpense,
      totalNet,
      savingsRatePct,
      txCount: yearTxs.length,
    };
  }, [effectiveCompareYear, transactions]);

  const yoyRows = useMemo(() => {
    const rows = yearlySummary.months.map((m, idx) => {
      const prev = compareYearSummary.months[idx];
      return {
        label: m.label,
        currIncome: m.income,
        currExpense: m.expense,
        currNet: m.net,
        prevIncome: prev?.income ?? 0,
        prevExpense: prev?.expense ?? 0,
        prevNet: prev?.net ?? 0,
        expenseDelta: m.expense - (prev?.expense ?? 0),
      };
    });
    const maxScale = Math.max(
      ...rows.flatMap((r) => [r.currExpense, r.prevExpense, r.currIncome, r.prevIncome]),
      1,
    );
    return { rows, maxScale };
  }, [compareYearSummary, yearlySummary]);

  function escapeCsvCell(value: string | number): string {
    const str = String(value ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function handleDownloadYearlyCsv() {
    const lines: string[] = [];
    lines.push(
      [
        `REKAP TAHUNAN ${activeYear}`,
        familyName,
        `Total Pemasukan: ${yearlySummary.totalIncome}`,
        `Total Pengeluaran: ${yearlySummary.totalExpense}`,
        `Selisih Bersih: ${yearlySummary.totalNet}`,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
    lines.push('');
    lines.push(['Bulan', 'Pemasukan (Rp)', 'Pengeluaran (Rp)', 'Selisih Bersih (Rp)', 'Jumlah Transaksi'].join(','));
    for (const m of yearlySummary.months) {
      lines.push(
        [m.label, m.income, m.expense, m.net, m.count].map(escapeCsvCell).join(','),
      );
    }
    lines.push(
      [
        `TOTAL ${activeYear}`,
        yearlySummary.totalIncome,
        yearlySummary.totalExpense,
        yearlySummary.totalNet,
        yearlySummary.yearTxs.length,
      ]
        .map(escapeCsvCell)
        .join(','),
    );

    if (yearlySummary.yearTxs.length > 0) {
      lines.push('');
      lines.push(
        ['Tanggal', 'Jenis', 'Kategori', 'Nominal (Rp)', 'Sumber Dana', 'Anggota', 'Keterangan'].join(','),
      );
      const sorted = [...yearlySummary.yearTxs].sort((a, b) =>
        a.transactionDate.localeCompare(b.transactionDate),
      );
      for (const tx of sorted) {
        lines.push(
          [
            tx.transactionDate,
            tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
            tx.category,
            tx.amount,
            tx.fundingSourceName || '-',
            tx.memberName || '-',
            tx.description || '',
          ]
            .map(escapeCsvCell)
            .join(','),
        );
      }
    }

    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `kas-keluarga-tahunan-${activeYear}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }

  function handlePrintPdf() {
    window.print();
  }

  const monthTransactions = useMemo(
    () => transactions.filter((t) => t.transactionDate.startsWith(monthKey)),
    [monthKey, transactions],
  );

  const healthSummary = useMemo(
    () =>
      calculateFinancialHealth({
        monthKey,
        transactions,
        monthTransactions,
        fundingSources,
        transfers,
        budgets,
        reminders,
        goals,
        debts,
        sinkingFunds,
      }),
    [
      budgets,
      debts,
      fundingSources,
      goals,
      monthKey,
      monthTransactions,
      reminders,
      sinkingFunds,
      transactions,
      transfers,
    ],
  );

  const currentMonthReport = useMemo(() => {
    const txs = transactions.filter((t) => t.transactionDate.startsWith(monthKey));
    const income = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const net = income - expense;
    const rate = income > 0 ? (net / income) * 100 : 0;
    const catSet = new Set<string>(effectiveExpenseCategories);
    txs.forEach((t) => {
      if (t.type === 'expense' && t.category) catSet.add(t.category);
    });
    const topCats = Array.from(catSet)
      .map((cat) => ({
        category: cat,
        total: txs
          .filter((t) => t.type === 'expense' && t.category === cat)
          .reduce((s, t) => s + t.amount, 0),
      }))
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 3);

    return { income, expense, net, rate, count: txs.length, topCats };
  }, [effectiveExpenseCategories, monthKey, transactions]);

  const activeClosedRecord = useMemo(
    () => closedMonths.find((c) => c.monthKey === monthKey) ?? null,
    [closedMonths, monthKey],
  );
  const prevClosedRecord = useMemo(() => {
    const prevKey = shiftMonthKey(monthKey, -1);
    return closedMonths.find((c) => c.monthKey === prevKey) ?? null;
  }, [closedMonths, monthKey]);

  const waSummaryText = useMemo(() => {
    const lines: string[] = [
      `*RINGKASAN KEUANGAN · ${appName.toUpperCase()}*`,
      `Keluarga: ${familyName}`,
      `Periode: ${formatMonthLabel(monthKey)} (${currentMonthReport.count} transaksi)`,
      '',
      `*Pemasukan:* ${formatRupiah(currentMonthReport.income)}`,
      `*Pengeluaran:* ${formatRupiah(currentMonthReport.expense)}`,
      `*Arus Kas Bersih:* ${formatRupiah(currentMonthReport.net)} (${currentMonthReport.rate.toFixed(1)}%)`,
      `*Total Saldo Rekening:* ${formatRupiah(totalBalanceNow)}`,
    ];

    if (currentMonthReport.topCats.length > 0) {
      lines.push('', '*3 Pos Pengeluaran Terbesar:*');
      currentMonthReport.topCats.forEach((c, idx) => {
        lines.push(`${idx + 1}. ${c.category}: ${formatRupiah(c.total)}`);
      });
    }

    if (aiResult?.headline) {
      lines.push('', `*Catatan AI:* ${aiResult.headline}`);
    }

    lines.push('', `_Dikirim dari ${appName}_`);
    return lines.join('\n');
  }, [aiResult, appName, currentMonthReport, familyName, monthKey, totalBalanceNow]);

  async function handleCopySummary() {
    try {
      await navigator.clipboard.writeText(waSummaryText);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2200);
    } catch {
      // fallback: open preview card so user can select manually
      setShowWaPreview(true);
    }
  }

  async function requestAiInsight(customQuestion?: string) {
    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      setAiError('Sesi login tidak valid. Silakan masuk ulang.');
      return;
    }

    const currentMonthTxs = transactions.filter((t) => t.transactionDate.startsWith(monthKey));
    const prevMonthKey = shiftMonthKey(monthKey, -1);
    const prevMonthTxs = transactions.filter((t) => t.transactionDate.startsWith(prevMonthKey));

    const monthIncome = currentMonthTxs
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const monthExpense = currentMonthTxs
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const prevMonthExpense = prevMonthTxs
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);

    const catSet = new Set<string>(effectiveExpenseCategories);
    currentMonthTxs.forEach((t) => {
      if (t.type === 'expense' && t.category) catSet.add(t.category);
    });
    const monthCategoryBreakdown = Array.from(catSet)
      .map((cat) => ({
        category: cat,
        spent: currentMonthTxs
          .filter((t) => t.type === 'expense' && t.category === cat)
          .reduce((s, t) => s + t.amount, 0),
      }))
      .filter((c) => c.spent > 0);

    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai-insights', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          question: customQuestion || '',
          summaryContext: {
            monthLabel: formatMonthLabel(monthKey),
            totalBalanceNow,
            monthIncome,
            monthExpense,
            prevMonthExpense,
            monthCategoryBreakdown,
            rangeMonths,
            totalIncomeRange,
            totalExpenseRange,
            savingsRatePct: Number(savingsRate.toFixed(1)),
            budgetsCount: budgets.filter((b) => b.monthlyLimit > 0).length,
            goalsCount: goals.length,
          },
        }),
      });
      const data = (await res.json()) as AiInsightResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mendapatkan analisis AI.');
      }
      setAiResult(data);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal menghubungi layanan analisis AI.');
    } finally {
      setAiLoading(false);
    }
  }

  function handleAskSubmit(e: FormEvent) {
    e.preventDefault();
    if (!questionInput.trim()) return;
    void requestAiInsight(questionInput.trim());
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-brand shrink-0" />
            <h2 className="text-base font-semibold text-ink">
              Grafik Tren {rangeMonths} Bulan, AI Insight & Ekspor PDF
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted">
            Bandingkan arus kas antarbulan, tanyakan kondisi kas ke AI, serta cetak laporan keuangan keluarga dalam format PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg">
            {([6, 12] as const).map((len) => (
              <button
                key={len}
                type="button"
                onClick={() => setRangeMonths(len)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  rangeMonths === len
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {len} Bulan
              </button>
            ))}
          </div>

          <a
            href={`https://wa.me/?text=${encodeURIComponent(waSummaryText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[42px] text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>Kirim ke WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 min-h-[42px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
          >
            {copiedSummary ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Salin Ringkasan</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowWaPreview((prev) => !prev)}
            className="px-3 py-2.5 min-h-[42px] text-xs font-medium text-ink-muted hover:text-ink border border-line rounded-lg transition-colors whitespace-nowrap"
          >
            {showWaPreview ? 'Tutup Struk WA' : 'Preview Kartu'}
          </button>

          {onOpenWrapped && (
            <button
              type="button"
              onClick={onOpenWrapped}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Keuangan Wrapped</span>
            </button>
          )}

          {onOpenMonthlyPdfReport && (
            <button
              type="button"
              onClick={onOpenMonthlyPdfReport}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>Laporan Bulanan PDF (TTD)</span>
            </button>
          )}

          <button
            type="button"
            onClick={handlePrintPdf}
            className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              onOpenMonthlyPdfReport
                ? 'text-ink bg-surface border border-line hover:bg-surface-hover'
                : 'text-white bg-brand hover:bg-brand-hover'
            }`}
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Tren {rangeMonths} Bln</span>
          </button>
        </div>
      </section>

      {showWaPreview && (
        <section className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-2.5 print:hidden">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-ink">
              Format Kartu Ringkasan Bulanan ({formatMonthLabel(monthKey)})
            </h3>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(waSummaryText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-brand-ink hover:underline whitespace-nowrap"
            >
              Buka WhatsApp Sekarang
            </a>
          </div>
          <pre className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle text-xs font-mono text-ink whitespace-pre-wrap leading-relaxed select-all">
            {waSummaryText}
          </pre>
        </section>
      )}

      {/* AI Financial Insights & Q&A */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4 print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-5 h-5 text-brand shrink-0 mt-0.5" />
            <div>
              <h3 className="text-base font-semibold text-ink">
                Asisten Analisis Keuangan Keluarga (AI)
              </h3>
              <p className="text-xs text-ink-subtle">
                Dapatkan evaluasi kesehatan arus kas bulan {formatMonthLabel(monthKey)} atau ajukan pertanyaan langsung.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={aiLoading}
            onClick={() => void requestAiInsight()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap disabled:opacity-60"
          >
            {aiLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Menganalisis...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Analisis Bulan Ini (AI)</span>
              </>
            )}
          </button>
        </div>

        <form onSubmit={handleAskSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            maxLength={300}
            placeholder="Tanya AI, mis: Pos mana yang paling boros bulan ini? Berapa idealnya untuk tabungan?"
            className="flex-1 px-3.5 py-2.5 min-h-[42px] text-xs sm:text-sm text-ink bg-surface border border-line rounded-lg"
          />
          <button
            type="submit"
            disabled={aiLoading || !questionInput.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg disabled:opacity-50 whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Tanya AI</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {[
            'Evaluasi rasio tabungan keluarga saat ini',
            'Pos pengeluaran mana yang perlu ditekan bulan ini?',
            'Saran alokasi sisa saldo untuk Target Tabungan',
          ].map((preset) => (
            <button
              key={preset}
              type="button"
              disabled={aiLoading}
              onClick={() => {
                setQuestionInput(preset);
                void requestAiInsight(preset);
              }}
              className="px-3 py-1.5 text-[11px] font-medium text-ink-muted bg-surface-hover border border-line rounded-lg hover:text-ink transition-colors"
            >
              {preset}
            </button>
          ))}
        </div>

        {aiError && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
            {aiError}
          </p>
        )}

        {aiResult && (
          <div className="p-4 sm:p-5 rounded-xl bg-surface-hover border border-line space-y-3">
            <h4 className="text-sm font-semibold text-ink">{aiResult.headline}</h4>
            <p className="text-xs sm:text-sm text-ink-muted leading-relaxed whitespace-pre-line">
              {aiResult.answer}
            </p>
            {aiResult.highlights.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-ink">Sorotan Utama</p>
                <ul className="list-disc pl-4 space-y-1 text-xs text-ink-muted">
                  {aiResult.highlights.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </div>
            )}
            {aiResult.recommendations.length > 0 && (
              <div className="space-y-1 pt-1">
                <p className="text-xs font-semibold text-brand-ink">Saran Praktis</p>
                <ul className="list-disc pl-4 space-y-1 text-xs text-ink-muted">
                  {aiResult.recommendations.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* AI Smart Savings Recommendations based on Monthly Spending Patterns */}
      <div className="print:hidden">
        <SmartSavingsAdvisor
          monthKey={monthKey}
          familyName={familyName}
          transactions={transactions}
          monthTransactions={monthTransactions}
          budgets={budgets}
          onApplyBudgetSuggestion={onApplyBudgetSuggestion}
        />
      </div>

      {/* Print-only Header */}
      <div className="hidden print:block border-b border-slate-300 pb-4 mb-4">
        <h1 className="text-xl font-bold text-slate-900">
          {appName} — Laporan Keuangan {rangeMonths} Bulan
        </h1>
        <p className="text-xs text-slate-600">
          {familyName} · Periode berakhir {formatMonthLabel(monthKey)} · Dicetak{' '}
          {new Date().toLocaleDateString('id-ID')}
        </p>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-1">
          <p className="text-xs text-ink-subtle">Total Pemasukan ({rangeMonths} bln)</p>
          <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 truncate">
            {formatRupiah(totalIncomeRange)}
          </p>
        </div>
        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-1">
          <p className="text-xs text-ink-subtle">Total Pengeluaran ({rangeMonths} bln)</p>
          <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400 truncate">
            {formatRupiah(totalExpenseRange)}
          </p>
        </div>
        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-1">
          <p className="text-xs text-ink-subtle">Rata-rata Keluar / Bln</p>
          <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-ink truncate">
            {formatRupiah(avgMonthlyExpense)}
          </p>
        </div>
        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-1">
          <p className="text-xs text-ink-subtle">Rasio Tabungan</p>
          <p
            className={`text-lg sm:text-xl font-bold font-mono tabular-nums ${
              savingsRate >= 0 ? 'text-brand-ink' : 'text-red-600 dark:text-red-400'
            }`}
          >
            {savingsRate.toFixed(1)}%
          </p>
        </div>
      </section>

      {/* Financial Health Score & Cash Ratios Summary */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center shrink-0 font-mono tabular-nums border ${
                healthSummary.totalScore >= 80
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                  : healthSummary.totalScore >= 65
                    ? 'bg-brand-soft border-brand/25 text-brand-ink'
                    : healthSummary.totalScore >= 45
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400'
                      : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-600 dark:text-red-400'
              }`}
            >
              <span className="text-base font-bold leading-none">{healthSummary.totalScore}</span>
              <span className="text-[9px] opacity-75">/100</span>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-ink">
                  Ringkasan Kesehatan Keuangan &amp; Rasio Kas
                </h3>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-ink">
                  <Activity className="w-3.5 h-3.5" />
                  <span>{healthSummary.gradeLabel}</span>
                </span>
              </div>
              <p className="text-xs text-ink-subtle mt-0.5">
                Evaluasi rasio tabungan, ketahanan dana darurat, dan rasio beban hutang bulan {formatMonthLabel(monthKey)}
                {healthSummary.metrics.pendingReimburseTotal > 0 &&
                  ` · Talangan reimburse ${formatRupiah(healthSummary.metrics.pendingReimburseTotal)} dikecualikan dari beban bersih`}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
            <p className="text-[11px] text-ink-subtle">Rasio Tabungan Bulan Ini</p>
            <p
              className={`text-base font-bold font-mono tabular-nums ${
                healthSummary.metrics.savingsRatePct === null
                  ? 'text-ink-subtle'
                  : healthSummary.metrics.savingsRatePct >= 20
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : healthSummary.metrics.savingsRatePct >= 0
                      ? 'text-ink'
                      : 'text-red-600 dark:text-red-400'
              }`}
            >
              {healthSummary.metrics.savingsRatePct === null
                ? '—'
                : `${healthSummary.metrics.savingsRatePct.toFixed(1)}%`}
            </p>
            <p className="text-[11px] text-ink-subtle tabular-nums">
              Surplus bersih {formatRupiah(healthSummary.metrics.monthIncome - healthSummary.metrics.netMonthExpense)}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
            <p className="text-[11px] text-ink-subtle">Ketahanan Dana Darurat</p>
            <p className="text-base font-bold font-mono tabular-nums text-ink">
              {healthSummary.metrics.emergencyCoverageMonths === null
                ? '—'
                : healthSummary.metrics.emergencyCoverageMonths >= 99
                  ? '12+ bln'
                  : `${healthSummary.metrics.emergencyCoverageMonths.toFixed(1)} bln`}
            </p>
            <p className="text-[11px] text-ink-subtle tabular-nums">
              Likuid: {formatRupiah(healthSummary.metrics.totalLiquid)}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
            <p className="text-[11px] text-ink-subtle">Beban Hutang / Pemasukan Bln</p>
            <p className="text-base font-bold font-mono tabular-nums text-ink">
              {healthSummary.metrics.debtToIncomeRatioPct === null
                ? '—'
                : `${healthSummary.metrics.debtToIncomeRatioPct.toFixed(0)}%`}
            </p>
            <p className="text-[11px] text-ink-subtle tabular-nums">
              Total sisa hutang: {formatRupiah(healthSummary.metrics.openDebtsTotal)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {healthSummary.pillars.map((p) => (
            <div key={p.id} className="text-xs border-t border-line-subtle pt-2 space-y-0.5">
              <div className="flex items-center justify-between gap-1">
                <span className="font-medium text-ink truncate">{p.label}</span>
                <span className="font-mono font-semibold tabular-nums text-brand-ink">
                  {p.score}/{p.maxScore}
                </span>
              </div>
              <p className="text-[11px] text-ink-subtle truncate">{p.statusText}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Monthly Book Closing & Carry-Over */}
      {onCloseMonth && (
        <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                {activeClosedRecord ? (
                  <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <Unlock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                )}
                <h3 className="text-base font-semibold text-ink">
                  Tutup Buku Bulanan &amp; Saldo Carry-Over · {formatMonthLabel(monthKey)}
                </h3>
                <span
                  className={`text-xs font-semibold ${
                    activeClosedRecord
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {activeClosedRecord ? 'Sudah Ditutup' : 'Terbuka'}
                </span>
              </div>
              <p className="text-xs text-ink-subtle">
                {prevClosedRecord
                  ? `Saldo carry-over dari tutup buku ${formatMonthLabel(prevClosedRecord.monthKey)}: ${formatRupiah(prevClosedRecord.endingBalance)}`
                  : `Saldo total rekening saat ini: ${formatRupiah(totalBalanceNow)} (belum ada tutup buku bulan sebelumnya)`}
              </p>
            </div>

            {activeClosedRecord && onReopenMonth && (
              <button
                type="button"
                onClick={() => onReopenMonth(monthKey)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap print:hidden"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Buka Kembali Bulan Ini</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-surface-hover border border-line-subtle">
              <p className="text-ink-subtle">Pemasukan {formatMonthLabel(monthKey)}</p>
              <p className="text-sm font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                {formatRupiah(currentMonthReport.income)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-surface-hover border border-line-subtle">
              <p className="text-ink-subtle">Pengeluaran {formatMonthLabel(monthKey)}</p>
              <p className="text-sm font-bold font-mono tabular-nums text-red-600 dark:text-red-400 mt-0.5">
                {formatRupiah(currentMonthReport.expense)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-surface-hover border border-line-subtle">
              <p className="text-ink-subtle">Surplus / Defisit Bulan</p>
              <p
                className={`text-sm font-bold font-mono tabular-nums mt-0.5 ${
                  currentMonthReport.net >= 0 ? 'text-ink' : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatRupiah(currentMonthReport.net)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-surface-hover border border-line-subtle">
              <p className="text-ink-subtle">
                {activeClosedRecord ? 'Saldo Akhir Terkunci' : 'Saldo Carry-Over Saat Ini'}
              </p>
              <p className="text-sm font-bold font-mono tabular-nums text-brand-ink mt-0.5">
                {formatRupiah(activeClosedRecord ? activeClosedRecord.endingBalance : totalBalanceNow)}
              </p>
            </div>
          </div>

          {activeClosedRecord ? (
            <p className="text-xs text-ink-muted">
              Ditutup pada{' '}
              <span className="font-mono">
                {formatShortDate(activeClosedRecord.closedAt.slice(0, 10))}
              </span>{' '}
              oleh <strong>{activeClosedRecord.closedBy}</strong> ({activeClosedRecord.transactionCount} transaksi).
              {activeClosedRecord.notes ? ` Catatan: "${activeClosedRecord.notes}"` : ''}
            </p>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2.5 print:hidden">
              <input
                type="text"
                value={closingNotes}
                onChange={(e) => setClosingNotes(e.target.value)}
                maxLength={140}
                placeholder="Catatan tutup buku (opsional, mis. Rekonsiliasi BCA & tunai cocok)"
                className="flex-1 px-3.5 py-2 min-h-[40px] text-xs sm:text-sm text-ink bg-surface border border-line rounded-lg"
              />
              <button
                type="button"
                onClick={() => {
                  onCloseMonth({
                    monthKey,
                    closedAt: new Date().toISOString(),
                    closedBy: displayName || familyName,
                    incomeTotal: currentMonthReport.income,
                    expenseTotal: currentMonthReport.expense,
                    netCashflow: currentMonthReport.net,
                    endingBalance: totalBalanceNow,
                    transactionCount: currentMonthReport.count,
                    notes: closingNotes.trim(),
                  });
                  setClosingNotes('');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Tutup Buku {formatMonthLabel(monthKey)}</span>
              </button>
            </div>
          )}

          {closedMonths.length > 0 && (
            <div className="border-t border-line-subtle pt-3 space-y-2">
              <p className="text-xs font-semibold text-ink">
                Arsip Tutup Buku ({closedMonths.length} bulan)
              </p>
              <div className="divide-y divide-line-subtle text-xs">
                {closedMonths.slice(0, 6).map((rec) => (
                  <div
                    key={rec.monthKey}
                    className="py-2 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-ink">
                        {formatMonthLabel(rec.monthKey)}
                      </span>
                      <span className="text-ink-subtle font-mono ml-2">
                        ({rec.transactionCount} trx)
                      </span>
                      {rec.notes && (
                        <span className="text-ink-subtle ml-2 truncate">· {rec.notes}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-4 font-mono tabular-nums">
                      <span className="text-ink-subtle">
                        Surplus: <strong className="text-ink">{formatRupiah(rec.netCashflow)}</strong>
                      </span>
                      <span className="text-brand-ink">
                        Saldo Akhir: <strong>{formatRupiah(rec.endingBalance)}</strong>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Interactive 12-Month What-If Cashflow Runway Simulator */}
      <CashflowRunwaySimulator
        monthKey={monthKey}
        totalBalanceNow={totalBalanceNow}
        transactions={transactions}
        monthlyBillTotal={reminders
          .filter((r) => r.isActive)
          .reduce((s, r) => s + r.amount, 0)}
      />

      {/* Budget Burn-Rate Velocity, Frequent Habits & Outlier Spikes Radar */}
      <SpendingAnomalyRadar
        monthKey={monthKey}
        rangeMonths={rangeMonths}
        transactions={transactions}
        budgets={budgets}
        onNavigateTab={onNavigateTab ? (tab) => onNavigateTab(tab) : undefined}
      />

      {/* Bar Trend Visualization */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle pb-4">
          <div>
            <h3 className="text-base font-semibold text-ink">
              Perbandingan Arus Kas Bulanan ({rangeMonths} Bulan)
              {cashflowCategoryFilter ? ` · ${cashflowCategoryFilter}` : ''}
            </h3>
            <p className="text-xs text-ink-subtle mt-0.5">
              Saldo total saat ini: {formatRupiah(totalBalanceNow)} · Filter kategori pengeluaran atau ketuk batang bulan untuk rincian
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-ink-subtle shrink-0">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="w-2.5 h-2.5 rounded-xs bg-emerald-600 dark:bg-emerald-500 shrink-0"
                aria-hidden="true"
              />
              <span>Pemasukan</span>
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className={`w-2.5 h-2.5 rounded-xs shrink-0 ${
                  cashflowCategoryFilter ? '' : 'bg-red-500 dark:bg-red-400'
                }`}
                style={
                  cashflowCategoryFilter
                    ? {
                        backgroundColor:
                          categoryColorMap?.[cashflowCategoryFilter] ||
                          EXPENSE_CATEGORY_COLORS[cashflowCategoryFilter] ||
                          '#DC2626',
                      }
                    : undefined
                }
                aria-hidden="true"
              />
              <span>
                {cashflowCategoryFilter
                  ? `Keluar (${cashflowCategoryFilter})`
                  : 'Pengeluaran'}
              </span>
            </span>
          </div>
        </div>

        <CashflowBarTrendChart
          embedded
          monthKey={monthKey}
          transactions={transactions}
          rangeMonths={rangeMonths}
          expenseCategories={effectiveExpenseCategories}
          selectedCategory={cashflowCategoryFilter}
          onSelectCategory={setCashflowCategoryFilter}
        />

        {/* Monthly Breakdown Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-line bg-surface-hover text-xs font-medium text-ink-subtle">
                <th className="py-2.5 px-3">Bulan</th>
                <th className="py-2.5 px-3 text-right">Pemasukan</th>
                <th className="py-2.5 px-3 text-right">
                  {cashflowCategoryFilter
                    ? `Keluar (${cashflowCategoryFilter})`
                    : 'Pengeluaran'}
                </th>
                {cashflowCategoryFilter && (
                  <th className="py-2.5 px-3 text-right">Porsi dari Keluar</th>
                )}
                <th className="py-2.5 px-3 text-right">Selisih Bersih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {monthSeries.map((m) => {
                const catSpent = cashflowCategoryFilter
                  ? transactions
                      .filter(
                        (t) =>
                          t.type === 'expense' &&
                          t.category === cashflowCategoryFilter &&
                          t.transactionDate.startsWith(m.monthKey),
                      )
                      .reduce((s, t) => s + t.amount, 0)
                  : m.expense;
                const catShare = m.expense > 0 ? (catSpent / m.expense) * 100 : 0;

                return (
                  <tr key={m.monthKey}>
                    <td className="py-2.5 px-3 font-medium text-ink whitespace-nowrap">
                      {m.label}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {formatRupiah(m.income)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-red-600 dark:text-red-400 whitespace-nowrap">
                      {formatRupiah(catSpent)}
                    </td>
                    {cashflowCategoryFilter && (
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-ink-muted whitespace-nowrap">
                        {catShare.toFixed(1)}%
                      </td>
                    )}
                    <td
                      className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        m.net >= 0 ? 'text-ink' : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {formatRupiah(m.net)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Multi-Category 6/12-Month Trend Comparison Chart */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-brand shrink-0" />
              <h3 className="text-base font-semibold text-ink">
                Grafik Tren Kategori Lintas {rangeMonths} Bulan
              </h3>
            </div>
            <p className="text-xs text-ink-subtle">
              Pilih hingga 5 kategori untuk membandingkan pola kenaikan/penurunan belanja antarbulan.
            </p>
          </div>

          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('goals')}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap print:hidden"
            >
              <span>Simulasi Pendidikan &amp; Darurat</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {categoryTrendSeries.length === 0 ? (
          <p className="text-xs text-ink-subtle py-4">
            Belum ada catatan pengeluaran pada rentang {rangeMonths} bulan terakhir untuk dibuat grafik tren kategori.
          </p>
        ) : (
          <>
            {/* Interactive Category Filter Toolbar & Toggles (max 5 active) */}
            <div className="space-y-3 print:hidden">
              <div className="flex flex-wrap items-center justify-between gap-2.5 bg-surface-hover/60 border border-line-subtle rounded-lg p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Fokus satu kategori pada grafik tren"
                    value={selectedTrendCats.length === 1 ? selectedTrendCats[0] : ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) {
                        setCustomTrendCats(null);
                      } else {
                        setCustomTrendCats([val]);
                      }
                    }}
                    className="px-3 py-1.5 min-h-[34px] text-xs font-medium text-ink bg-surface border border-line rounded-md focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  >
                    <option value="">Bandingkan Multi-Kategori (Pilih)</option>
                    {categoryTrendSeries.map((cat) => (
                      <option key={cat.category} value={cat.category}>
                        Fokus: {cat.category} ({formatRupiah(cat.total)})
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() =>
                      setCustomTrendCats(
                        categoryTrendSeries.slice(0, 3).map((c) => c.category),
                      )
                    }
                    className="px-2.5 py-1.5 min-h-[32px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-md transition-colors whitespace-nowrap"
                  >
                    Top 3
                  </button>

                  <button
                    type="button"
                    onClick={() => setCustomTrendCats(null)}
                    className="px-2.5 py-1.5 min-h-[32px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-md transition-colors whitespace-nowrap"
                  >
                    Top 4 Default
                  </button>

                  {categoryTrendSeries.length >= 5 && (
                    <button
                      type="button"
                      onClick={() =>
                        setCustomTrendCats(
                          categoryTrendSeries.slice(0, 5).map((c) => c.category),
                        )
                      }
                      className="px-2.5 py-1.5 min-h-[32px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-md transition-colors whitespace-nowrap"
                    >
                      Top 5 Maks
                    </button>
                  )}
                </div>

                <span className="text-xs font-mono tabular-nums text-ink-subtle">
                  {selectedTrendCats.length} dari {categoryTrendSeries.length} kategori aktif
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {categoryTrendSeries.map((catSeries) => {
                  const active = selectedTrendCats.includes(catSeries.category);
                  return (
                    <button
                      key={catSeries.category}
                      type="button"
                      onClick={() => toggleTrendCategory(catSeries.category)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg border transition-colors ${
                        active
                          ? 'border-brand/40 bg-brand-soft text-brand-ink'
                          : 'border-line bg-surface text-ink-muted hover:text-ink hover:bg-surface-hover'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: catSeries.color }}
                      />
                      <span className="truncate max-w-[160px]">{catSeries.category}</span>
                      <span className="font-mono text-[11px] opacity-75 tabular-nums hidden sm:inline">
                        {formatRupiah(catSeries.total)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive SVG Line Chart */}
            {(() => {
              const svgW = 760;
              const svgH = 240;
              const padL = 56;
              const padR = 20;
              const padT = 18;
              const padB = 34;
              const plotW = svgW - padL - padR;
              const plotH = svgH - padT - padB;
              const stepCount = Math.max(1, monthSeries.length - 1);
              const xAt = (idx: number) =>
                monthSeries.length === 1 ? padL + plotW / 2 : padL + (idx / stepCount) * plotW;
              const yAt = (val: number) => padT + plotH - (val / maxTrendValue) * plotH;
              const ticks = [0, 0.25, 0.5, 0.75, 1];
              const colHalf = monthSeries.length > 1 ? plotW / (monthSeries.length * 2) : plotW / 2;

              return (
                <div className="space-y-3">
                  <div className="overflow-x-auto">
                    <div className="min-w-[540px]">
                      <svg
                        viewBox={`0 0 ${svgW} ${svgH}`}
                        className="w-full h-56 sm:h-64 select-none"
                        role="img"
                        aria-label={`Grafik tren kategori pengeluaran ${rangeMonths} bulan`}
                      >
                        {/* Gridlines & Y-Axis Ticks */}
                        {ticks.map((ratio) => {
                          const y = padT + plotH * (1 - ratio);
                          const val = maxTrendValue * ratio;
                          return (
                            <g key={ratio}>
                              <line
                                x1={padL}
                                x2={svgW - padR}
                                y1={y}
                                y2={y}
                                stroke="currentColor"
                                className="text-line-subtle"
                                strokeDasharray={ratio === 0 ? undefined : '3 3'}
                                strokeWidth={1}
                              />
                              <text
                                x={padL - 8}
                                y={y + 3.5}
                                textAnchor="end"
                                className="fill-ink-subtle text-[10px] font-mono"
                              >
                                {ratio === 0 ? '0' : formatCompactRupiahAxis(val)}
                              </text>
                            </g>
                          );
                        })}

                        {/* Vertical Inspection Guide Line */}
                        {monthSeries[safeInspectedIdx] && (
                          <line
                            x1={xAt(safeInspectedIdx)}
                            x2={xAt(safeInspectedIdx)}
                            y1={padT}
                            y2={padT + plotH}
                            stroke="currentColor"
                            className="text-brand/40"
                            strokeDasharray="4 3"
                            strokeWidth={1.5}
                          />
                        )}

                        {/* Category Polylines & Points */}
                        {activeTrendSeries.map((series) => {
                          const points = series.values.map((v, i) => ({
                            x: xAt(i),
                            y: yAt(v),
                            v,
                          }));
                          const d = points
                            .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
                            .join(' ');
                          return (
                            <g key={series.category}>
                              <path
                                d={d}
                                fill="none"
                                stroke={series.color}
                                strokeWidth={2.5}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                              {points.map((pt, idx) => {
                                const isInspected = idx === safeInspectedIdx;
                                return (
                                  <circle
                                    key={`${series.category}-${idx}`}
                                    cx={pt.x}
                                    cy={pt.y}
                                    r={isInspected ? 5 : 3}
                                    fill={isInspected ? series.color : 'var(--color-surface, #ffffff)'}
                                    stroke={series.color}
                                    strokeWidth={2}
                                  />
                                );
                              })}
                            </g>
                          );
                        })}

                        {/* X-Axis Labels */}
                        {monthSeries.map((m, idx) => {
                          const isSelected = idx === safeInspectedIdx;
                          return (
                            <text
                              key={m.monthKey}
                              x={xAt(idx)}
                              y={svgH - 10}
                              textAnchor="middle"
                              className={`text-[10px] font-mono ${
                                isSelected ? 'fill-brand-ink font-semibold' : 'fill-ink-subtle'
                              }`}
                            >
                              {m.shortLabel}
                            </text>
                          );
                        })}

                        {/* Interactive Month Hit Targets */}
                        {monthSeries.map((m, idx) => {
                          const cx = xAt(idx);
                          return (
                            <rect
                              key={`hit-${m.monthKey}`}
                              x={Math.max(padL, cx - colHalf)}
                              y={padT}
                              width={colHalf * 2}
                              height={plotH + padB}
                              fill="transparent"
                              className="cursor-pointer"
                              onMouseEnter={() => setInspectedMonthIdx(idx)}
                              onClick={() => setInspectedMonthIdx(idx)}
                            />
                          );
                        })}
                      </svg>
                    </div>
                  </div>

                  {/* Inspected Month Breakdown Bar */}
                  {monthSeries[safeInspectedIdx] && (
                    <div className="bg-surface-hover border border-line-subtle rounded-lg px-4 py-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-ink">
                          Rincian Bulan: {monthSeries[safeInspectedIdx].label}
                        </span>
                        <span className="text-[11px] text-ink-subtle">
                          Arahkan kursor atau ketuk kolom bulan pada grafik untuk memeriksa bulan lain
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
                        {activeTrendSeries.map((series) => (
                          <div key={series.category} className="inline-flex items-center gap-2">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: series.color }}
                            />
                            <span className="text-ink-muted">{series.category}:</span>
                            <span className="font-mono font-semibold tabular-nums text-ink">
                              {formatRupiah(series.values[safeInspectedIdx] || 0)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Per-Category Trend Metrics */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {activeTrendSeries.map((series) => {
                      const momPositive = series.momDeltaPct > 5;
                      const momNegative = series.momDeltaPct < -5;
                      return (
                        <div
                          key={`stat-${series.category}`}
                          className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1.5"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: series.color }}
                            />
                            <span className="text-xs font-semibold text-ink truncate">
                              {series.category}
                            </span>
                          </div>
                          <div className="flex items-baseline justify-between gap-2 text-xs">
                            <span className="text-ink-subtle">Rata-rata/bln</span>
                            <span className="font-mono font-semibold tabular-nums text-ink">
                              {formatRupiah(series.avgMonthly)}
                            </span>
                          </div>
                          <div className="flex items-baseline justify-between gap-2 text-xs">
                            <span className="text-ink-subtle">Puncak ({series.peakLabel})</span>
                            <span className="font-mono tabular-nums text-ink">
                              {formatRupiah(series.peakVal)}
                            </span>
                          </div>
                          <div className="flex items-baseline justify-between gap-2 text-xs">
                            <span className="text-ink-subtle">Bulan Terakhir</span>
                            <span
                              className={`font-mono font-medium tabular-nums ${
                                momPositive
                                  ? 'text-red-600 dark:text-red-400'
                                  : momNegative
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-ink-muted'
                              }`}
                            >
                              {series.momDeltaPct >= 0 ? '+' : ''}
                              {series.momDeltaPct.toFixed(0)}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </>
        )}
      </section>

      {/* AI Multi-Month Spending Trend Audit & Non-Essential Expense Cuts */}
      <div className="print:hidden">
        <SpendingTrendAuditPanel
          monthKey={monthKey}
          familyName={familyName}
          transactions={transactions}
          budgets={budgets}
          defaultHorizon={rangeMonths}
          onApplyBudgetSuggestion={onApplyBudgetSuggestion}
        />
      </div>

      {/* Top Expense Categories in Range */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
        <h3 className="text-base font-semibold text-ink">
          Pos Pengeluaran Terbesar ({rangeMonths} Bulan Terakhir)
        </h3>
        {topCategories.length === 0 ? (
          <p className="text-xs text-ink-subtle">
            Belum ada catatan pengeluaran pada rentang {rangeMonths} bulan ini.
          </p>
        ) : (
          <div className="divide-y divide-line-subtle">
            {topCategories.map((c, idx) => (
              <div
                key={c.category}
                className="py-3 flex items-center justify-between gap-4 text-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs tabular-nums text-ink-subtle">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span className="font-medium text-ink truncate">{c.category}</span>
                </div>
                <div className="flex items-baseline gap-3 shrink-0 font-mono tabular-nums">
                  <span className="font-semibold text-ink">{formatRupiah(c.total)}</span>
                  <span className="text-xs text-ink-subtle w-12 text-right">
                    {c.share.toFixed(1)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Yearly Recap & Annual CSV Export */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
          <div>
            <h3 className="text-base font-semibold text-ink">
              Rekap Tahunan {activeYear} & Ekspor CSV
            </h3>
            <p className="text-xs text-ink-subtle mt-0.5">
              Ringkasan akumulasi Januari–Desember {activeYear} ({yearlySummary.activeMonthCount} bulan aktif ·{' '}
              {yearlySummary.yearTxs.length} transaksi).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 print:hidden">
            <select
              aria-label="Pilih tahun laporan"
              value={activeYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="px-3 py-2 min-h-[40px] text-xs font-mono font-semibold text-ink bg-surface border border-line rounded-lg"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  Tahun {y}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleDownloadYearlyCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh CSV Tahunan</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
            <p className="text-[11px] text-ink-subtle">Pemasukan {activeYear}</p>
            <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 truncate">
              {formatRupiah(yearlySummary.totalIncome)}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
            <p className="text-[11px] text-ink-subtle">Pengeluaran {activeYear}</p>
            <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-red-600 dark:text-red-400 truncate">
              {formatRupiah(yearlySummary.totalExpense)}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
            <p className="text-[11px] text-ink-subtle">Surplus / Defisit {activeYear}</p>
            <p
              className={`text-sm sm:text-base font-bold font-mono tabular-nums truncate ${
                yearlySummary.totalNet >= 0 ? 'text-ink' : 'text-red-600 dark:text-red-400'
              }`}
            >
              {formatRupiah(yearlySummary.totalNet)}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
            <p className="text-[11px] text-ink-subtle">Rasio Tabungan Tahunan</p>
            <p
              className={`text-sm sm:text-base font-bold font-mono tabular-nums ${
                yearlySummary.savingsRatePct >= 0 ? 'text-brand-ink' : 'text-red-600 dark:text-red-400'
              }`}
            >
              {yearlySummary.savingsRatePct.toFixed(1)}%
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-hover text-[11px] font-medium text-ink-subtle">
                  <th className="py-2 px-3">Bulan</th>
                  <th className="py-2 px-3 text-right">Pemasukan</th>
                  <th className="py-2 px-3 text-right">Pengeluaran</th>
                  <th className="py-2 px-3 text-right">Selisih</th>
                  <th className="py-2 px-3 text-right">Trx</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {yearlySummary.months.map((m) => (
                  <tr key={m.monthKey} className={m.count === 0 ? 'opacity-55' : ''}>
                    <td className="py-2 px-3 font-medium text-ink whitespace-nowrap">{m.label}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {formatRupiah(m.income)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-red-600 dark:text-red-400 whitespace-nowrap">
                      {formatRupiah(m.expense)}
                    </td>
                    <td
                      className={`py-2 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        m.net >= 0 ? 'text-ink' : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {formatRupiah(m.net)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-ink-subtle">
                      {m.count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-4 bg-surface-hover border border-line-subtle rounded-xl p-4 space-y-3">
            <h4 className="text-xs font-semibold text-ink">
              5 Pos Pengeluaran Teratas {activeYear}
            </h4>
            {yearlySummary.topCats.length === 0 ? (
              <p className="text-xs text-ink-subtle">
                Belum ada pengeluaran tercatat pada tahun {activeYear}.
              </p>
            ) : (
              <div className="space-y-2.5">
                {yearlySummary.topCats.map((cat) => (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-ink truncate">{cat.category}</span>
                      <span className="font-mono tabular-nums text-ink-subtle shrink-0">
                        {formatRupiah(cat.total)} ({cat.share.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-brand rounded-full"
                        style={{ width: `${Math.min(100, Math.max(4, cat.share))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Year-on-Year Annual Comparison */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4 text-brand shrink-0" />
              <h3 className="text-base font-semibold text-ink">
                Perbandingan Tahunan (Year-on-Year): {activeYear} vs {effectiveCompareYear}
              </h3>
            </div>
            <p className="text-xs text-ink-subtle">
              Bandingkan pertumbuhan pemasukan, pengeluaran, dan surplus bersih antar tahun secara langsung.
            </p>
          </div>

          <select
            aria-label="Pilih tahun pembanding"
            value={effectiveCompareYear}
            onChange={(e) => setCompareYearInput(e.target.value)}
            className="px-3 py-2 min-h-[40px] text-xs font-mono font-semibold text-ink bg-surface border border-line rounded-lg print:hidden"
          >
            {compareYearOptions.map((y) => (
              <option key={y} value={y}>
                Bandingkan dengan {y}
              </option>
            ))}
          </select>
        </div>

        {(() => {
          const incomeDelta = yearlySummary.totalIncome - compareYearSummary.totalIncome;
          const expenseDelta = yearlySummary.totalExpense - compareYearSummary.totalExpense;
          const netDelta = yearlySummary.totalNet - compareYearSummary.totalNet;
          const savingsDeltaPct = yearlySummary.savingsRatePct - compareYearSummary.savingsRatePct;
          return (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
                <p className="text-[11px] text-ink-subtle">
                  Δ Pemasukan ({activeYear} − {effectiveCompareYear})
                </p>
                <p
                  className={`text-sm sm:text-base font-bold font-mono tabular-nums ${
                    incomeDelta >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {incomeDelta >= 0 ? '+' : ''}
                  {formatRupiah(incomeDelta)}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
                <p className="text-[11px] text-ink-subtle">
                  Δ Pengeluaran ({activeYear} − {effectiveCompareYear})
                </p>
                <p
                  className={`text-sm sm:text-base font-bold font-mono tabular-nums ${
                    expenseDelta <= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {expenseDelta >= 0 ? '+' : ''}
                  {formatRupiah(expenseDelta)}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
                <p className="text-[11px] text-ink-subtle">Δ Surplus Bersih</p>
                <p
                  className={`text-sm sm:text-base font-bold font-mono tabular-nums ${
                    netDelta >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {netDelta >= 0 ? '+' : ''}
                  {formatRupiah(netDelta)}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
                <p className="text-[11px] text-ink-subtle">Δ Rasio Tabungan</p>
                <p
                  className={`text-sm sm:text-base font-bold font-mono tabular-nums ${
                    savingsDeltaPct >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {savingsDeltaPct >= 0 ? '+' : ''}
                  {savingsDeltaPct.toFixed(1)} poin
                </p>
              </div>
            </div>
          );
        })()}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-line bg-surface-hover text-[11px] font-medium text-ink-subtle">
                <th className="py-2 px-3">Bulan</th>
                <th className="py-2 px-3 text-right">Keluar {activeYear}</th>
                <th className="py-2 px-3 text-right">Keluar {effectiveCompareYear}</th>
                <th className="py-2 px-3 w-40">Perbandingan Bar</th>
                <th className="py-2 px-3 text-right">Selisih Keluar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {yoyRows.rows.map((row) => {
                const currPct = Math.min(100, (row.currExpense / yoyRows.maxScale) * 100);
                const prevPct = Math.min(100, (row.prevExpense / yoyRows.maxScale) * 100);
                const emptyBoth = row.currExpense === 0 && row.prevExpense === 0;
                return (
                  <tr key={row.label} className={emptyBoth ? 'opacity-50' : ''}>
                    <td className="py-2 px-3 font-medium text-ink whitespace-nowrap">
                      {row.label}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-ink whitespace-nowrap">
                      {formatRupiah(row.currExpense)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-ink-subtle whitespace-nowrap">
                      {formatRupiah(row.prevExpense)}
                    </td>
                    <td className="py-2 px-3">
                      <div className="space-y-1">
                        <div className="h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-brand rounded-full"
                            style={{ width: `${row.currExpense > 0 ? Math.max(4, currPct) : 0}%` }}
                          />
                        </div>
                        <div className="h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-slate-400 dark:bg-slate-600 rounded-full"
                            style={{ width: `${row.prevExpense > 0 ? Math.max(4, prevPct) : 0}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td
                      className={`py-2 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        row.expenseDelta > 0
                          ? 'text-red-600 dark:text-red-400'
                          : row.expenseDelta < 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-ink-subtle'
                      }`}
                    >
                      {row.expenseDelta > 0 ? '+' : ''}
                      {formatRupiah(row.expenseDelta)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <MerchantAnalyticsPanel monthKey={monthKey} transactions={transactions} />
    </div>
  );
}
