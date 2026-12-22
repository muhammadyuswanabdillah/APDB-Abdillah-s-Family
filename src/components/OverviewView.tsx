import { useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  BellRing,
  CalendarDays,
  Compass,
  Copy,
  Download,
  FileSpreadsheet,
  Flame,
  GraduationCap,
  Lock,
  Minus,
  Pencil,
  Plus,
  Printer,
  ShieldCheck,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_COLORS,
  formatMonthLabel,
  formatRupiah,
  formatShortDate,
  getCurrentMonthKey,
  shiftMonthKey,
} from '../lib/constants';
import { TransactionInput } from '../lib/firestoreService';
import { exportLedgerToCsv, exportLedgerToExcel } from '../lib/ledgerExport';
import { calculateFinancialHealth } from '../lib/financialHealth';
import { MonthlyBookCloseRecord } from '../lib/monthlyClosingStorage';
import { evaluateReminderForToday } from '../lib/notifications';
import {
  cardEntranceVariants,
  MOTION_EASE_OUT as EASE_OUT,
  staggerItemVariants,
  staggerListVariants,
  SUBTLE_HOVER_SPRING,
  SUMMARY_CARD_HOVER_CLASS,
} from '../lib/motionPresets';
import { OverviewStatCardShell, OverviewStatTile } from './OverviewStatMotion';
import { computeFundingSourceStats } from '../lib/transfersStorage';
import {
  ActiveTab,
  BannerSettings,
  BillReminder,
  CategoryBudget,
  CloudSyncStatusInfo,
  DebtReceivableItem,
  FundingSource,
  LayoutMode,
  SavingsGoal,
  SinkingFundEnvelope,
  TransactionItem,
  TransactionType,
  TransferRecord,
} from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';
import { BalanceSummaryCards } from './BalanceSummaryCards';
import { CashflowBarTrendChart } from './CashflowBarTrendChart';
import { CategoryComparisonPieChart } from './CategoryComparisonPieChart';
import { CategoryExpenseBarChart } from './CategoryExpenseBarChart';
import { DailyCashflowBarChart } from './DailyCashflowBarChart';
import { DailyCumulativeCashflowChart } from './DailyCumulativeCashflowChart';
import { AnimatedPercent } from './DonutPrimitives';
import { ExpenseDonutChart } from './ExpenseDonutChart';
import {
  MonthChartTransition,
  MonthLabelTransition,
  useMonthTransitionDirection,
} from './MonthChartTransition';
import { FundingSourceBalanceRow } from './FundingSourceBalanceRow';
import { MarketplaceQuickGrid } from './MarketplaceMenu';
import { MonthlyAiSummaryCard } from './MonthlyAiSummaryCard';
import { MonthlyExpenseAnalysis } from './MonthlyExpenseAnalysis';
import { QuickAiEntryBar } from './QuickAiEntryBar';
import { SlideshowBanner } from './SlideshowBanner';
import { SmartSavingsAdvisor } from './SmartSavingsAdvisor';
import { SpendingTrendAuditPanel } from './SpendingTrendAuditPanel';
import { TransactionPrefill } from './TransactionModal';

interface OverviewViewProps {
  layout: LayoutMode;
  monthKey: string;
  familyName?: string;
  loading: boolean;
  transactions: TransactionItem[];
  monthTransactions: TransactionItem[];
  fundingSources: FundingSource[];
  memberOptions?: string[];
  transfers?: TransferRecord[];
  budgets: CategoryBudget[];
  reminders: BillReminder[];
  goals?: SavingsGoal[];
  debts?: DebtReceivableItem[];
  sinkingFunds?: SinkingFundEnvelope[];
  expenseCategories?: string[];
  categoryColorMap?: Record<string, string>;
  closedMonthRecord?: MonthlyBookCloseRecord | null;
  seeding: boolean;
  bannerSettings: BannerSettings;
  cloudSyncStatus?: CloudSyncStatusInfo;
  activeNotifCount?: number;
  onSeedSample: () => void;
  onOpenNewTransaction: (type?: TransactionType) => void;
  onOpenPrefilledTransaction?: (prefill: TransactionPrefill) => void;
  onQuickSaveTransaction?: (input: TransactionInput) => Promise<void>;
  onOpenNewSource: () => void;
  onOpenTransfer?: () => void;
  onEditTransaction: (tx: TransactionItem) => void;
  onDuplicateTransaction?: (tx: TransactionItem) => void;
  onDeleteTransaction: (tx: TransactionItem) => void;
  onNavigateLedgerCategory: (category: string) => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenCalendarView?: () => void;
  onOpenSimulatorsView?: (simKind: 'education' | 'emergency') => void;
  onOpenBannerSettings: () => void;
  onOpenImportMarketplace?: () => void;
  onOpenAllMenus?: () => void;
  onOpenMonthlyPdfReport?: () => void;
  onOpenWrapped?: () => void;
  onApplyBudgetSuggestion?: (
    category: string,
    monthlyLimit: number,
    existingId?: string,
  ) => Promise<void>;
  showTourPrompt?: boolean;
  onStartTour?: () => void;
  onDismissTourPrompt?: () => void;
}

export function OverviewView({
  layout,
  monthKey,
  familyName,
  loading,
  transactions,
  monthTransactions,
  fundingSources,
  memberOptions,
  transfers = [],
  budgets,
  reminders,
  goals = [],
  debts = [],
  sinkingFunds = [],
  expenseCategories,
  categoryColorMap,
  closedMonthRecord,
  seeding,
  bannerSettings,
  cloudSyncStatus,
  activeNotifCount = 0,
  onSeedSample,
  onOpenNewTransaction,
  onOpenPrefilledTransaction,
  onQuickSaveTransaction,
  onOpenNewSource,
  onOpenTransfer,
  onEditTransaction,
  onDuplicateTransaction,
  onDeleteTransaction,
  onNavigateLedgerCategory,
  onNavigateTab,
  onOpenCalendarView,
  onOpenSimulatorsView,
  onOpenBannerSettings,
  onOpenImportMarketplace,
  onOpenAllMenus,
  onOpenMonthlyPdfReport,
  onOpenWrapped,
  onApplyBudgetSuggestion,
  showTourPrompt = false,
  onStartTour,
  onDismissTourPrompt,
}: OverviewViewProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const monthDirection = useMonthTransitionDirection(monthKey);
  const prevMonthKey = useMemo(() => shiftMonthKey(monthKey, -1), [monthKey]);

  const {
    monthIncomeTx,
    monthExpenseTx,
    monthIncomeTotal,
    monthExpenseTotal,
    monthNetCashflow,
    allExpenseCategoryKeys,
    categoryTotals,
    sortedForChart,
    prevMonthExpenseTx,
    prevMonthExpenseTotal,
    topComparisonRows,
    maxComparisonScale,
    overallMomExpenseDiff,
    overallMomExpensePct,
    incomeBreakdown,
    sourceSummaries,
    totalBalance,
    recentTransactions,
  } = useMemo(() => {
    const incomeTx = monthTransactions.filter((t) => t.type === 'income');
    const expenseTx = monthTransactions.filter((t) => t.type === 'expense');

    const incomeTotal = incomeTx.reduce((sum, t) => sum + t.amount, 0);
    const expenseTotal = expenseTx.reduce((sum, t) => sum + t.amount, 0);
    const netCashflow = incomeTotal - expenseTotal;

    const budgetMap = new Map<string, number>();
    budgets.forEach((b) => budgetMap.set(b.category, b.monthlyLimit));

    const baseExpenseCategories =
      expenseCategories && expenseCategories.length > 0
        ? expenseCategories
        : [...EXPENSE_CATEGORIES];

    const categoryKeys = Array.from(
      new Set<string>([
        ...baseExpenseCategories,
        ...expenseTx.map((t) => t.category),
        ...budgets.map((b) => b.category),
      ]),
    );

    const totals = categoryKeys.map((category) => {
      const matching = expenseTx.filter((t) => t.category === category);
      const spent = matching.reduce((sum, t) => sum + t.amount, 0);
      const count = matching.length;
      const share = expenseTotal > 0 ? (spent / expenseTotal) * 100 : 0;
      const limit = budgetMap.get(category) ?? 0;
      return { category, spent, count, share, limit };
    });

    const sortedChart = [...totals].sort((a, b) => b.spent - a.spent);

    const prevExpenseTx = transactions.filter(
      (t) => t.type === 'expense' && t.transactionDate.startsWith(prevMonthKey),
    );
    const prevExpenseTotal = prevExpenseTx.reduce((sum, t) => sum + t.amount, 0);

    const currCatTotalsMap = new Map<string, { spent: number; count: number }>();
    expenseTx.forEach((tx) => {
      const entry = currCatTotalsMap.get(tx.category) ?? { spent: 0, count: 0 };
      entry.spent += tx.amount;
      entry.count += 1;
      currCatTotalsMap.set(tx.category, entry);
    });

    const prevCatTotalsMap = new Map<string, number>();
    prevExpenseTx.forEach((tx) => {
      prevCatTotalsMap.set(tx.category, (prevCatTotalsMap.get(tx.category) ?? 0) + tx.amount);
    });

    const comparisonCategoryKeys = Array.from(
      new Set<string>([...currCatTotalsMap.keys(), ...prevCatTotalsMap.keys()]),
    );

    const comparisonRows = comparisonCategoryKeys
      .map((category) => {
        const curr = currCatTotalsMap.get(category) ?? { spent: 0, count: 0 };
        const prevSpent = prevCatTotalsMap.get(category) ?? 0;
        const diff = curr.spent - prevSpent;
        const changePct = prevSpent > 0 ? (diff / prevSpent) * 100 : null;
        return {
          category,
          currSpent: curr.spent,
          currCount: curr.count,
          prevSpent,
          diff,
          changePct,
          color:
            categoryColorMap?.[category] || EXPENSE_CATEGORY_COLORS[category] || '#0F766E',
        };
      })
      .filter((row) => row.currSpent > 0 || row.prevSpent > 0)
      .sort((a, b) => {
        if (b.currSpent !== a.currSpent) return b.currSpent - a.currSpent;
        return b.prevSpent - a.prevSpent;
      })
      .slice(0, 5);

    const maxScale = Math.max(
      ...comparisonRows.flatMap((r) => [r.currSpent, r.prevSpent]),
      1,
    );
    const momDiff = expenseTotal - prevExpenseTotal;
    const momPct = prevExpenseTotal > 0 ? (momDiff / prevExpenseTotal) * 100 : null;

    const incomeCategoryMap = new Map<string, number>();
    incomeTx.forEach((t) => {
      incomeCategoryMap.set(t.category, (incomeCategoryMap.get(t.category) ?? 0) + t.amount);
    });
    const incBreakdown = Array.from(incomeCategoryMap.entries()).sort((a, b) => b[1] - a[1]);

    const sourcesWithBalance = fundingSources.map((src) => ({
      ...src,
      currentBalance: computeFundingSourceStats(src, transactions, transfers).currentBalance,
    }));

    const unlinkedIncome = transactions
      .filter((t) => !t.fundingSourceId && t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const unlinkedExpense = transactions
      .filter((t) => !t.fundingSourceId && t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const netTotalBalance =
      sourcesWithBalance.reduce((sum, s) => sum + s.currentBalance, 0) +
      unlinkedIncome -
      unlinkedExpense;

    const recent = [...monthTransactions]
      .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate))
      .slice(0, layout === 'compact' ? 8 : 6);

    return {
      monthIncomeTx: incomeTx,
      monthExpenseTx: expenseTx,
      monthIncomeTotal: incomeTotal,
      monthExpenseTotal: expenseTotal,
      monthNetCashflow: netCashflow,
      allExpenseCategoryKeys: categoryKeys,
      categoryTotals: totals,
      sortedForChart: sortedChart,
      prevMonthExpenseTx: prevExpenseTx,
      prevMonthExpenseTotal: prevExpenseTotal,
      topComparisonRows: comparisonRows,
      maxComparisonScale: maxScale,
      overallMomExpenseDiff: momDiff,
      overallMomExpensePct: momPct,
      incomeBreakdown: incBreakdown,
      sourceSummaries: sourcesWithBalance,
      totalBalance: netTotalBalance,
      recentTransactions: recent,
    };
  }, [
    budgets,
    categoryColorMap,
    expenseCategories,
    fundingSources,
    layout,
    monthTransactions,
    prevMonthKey,
    transactions,
    transfers,
  ]);

  const evaluatedAlerts = useMemo(
    () =>
      reminders
        .map((r) => evaluateReminderForToday(r))
        .filter((e) => e.state === 'overdue' || e.state === 'due_today' || e.state === 'upcoming')
        .sort((a, b) => {
          const rank: Record<string, number> = { overdue: 0, due_today: 1, upcoming: 2 };
          const diff = (rank[a.state] ?? 3) - (rank[b.state] ?? 3);
          return diff !== 0 ? diff : a.daysUntilDue - b.daysUntilDue;
        }),
    [reminders],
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

  const isCompact = layout === 'compact';
  const cardPadding = isCompact ? 'p-4 sm:p-5' : 'p-5 sm:p-6';
  const kpiPadding = isCompact ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5';
  const sectionGap = isCompact ? 'space-y-4' : 'space-y-6';
  const gridGap = isCompact ? 'gap-4' : 'gap-6';

  if (loading) {
    return (
      <div className={sectionGap}>
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          {[1, 2, 3, 4].map((idx) => (
            <div key={idx} className="bg-surface border border-line rounded-xl p-5 h-28 animate-pulse" />
          ))}
        </div>
        <div className={`grid grid-cols-1 lg:grid-cols-12 ${gridGap}`}>
          <div className="lg:col-span-7 bg-surface border border-line rounded-xl h-96 animate-pulse" />
          <div className="lg:col-span-5 bg-surface border border-line rounded-xl h-96 animate-pulse" />
        </div>
      </div>
    );
  }

  const urgentAlertCount = evaluatedAlerts.filter(
    (e) => e.state === 'overdue' || e.state === 'due_today',
  ).length;
  const upcomingAlertCount = evaluatedAlerts.length - urgentAlertCount;

  const isBrandNew = transactions.length === 0 && fundingSources.length === 0;

  const currentMonthKey = getCurrentMonthKey();
  const isViewingCurrentMonth = monthKey === currentMonthKey;
  const [mYear, mNum] = monthKey.split('-').map(Number);
  const daysInSelectedMonth =
    Number.isFinite(mYear) && Number.isFinite(mNum) ? new Date(mYear, mNum, 0).getDate() : 30;
  const todayDay = new Date().getDate();
  const daysRemaining = isViewingCurrentMonth
    ? Math.max(1, daysInSelectedMonth - todayDay + 1)
    : daysInSelectedMonth;
  const daysElapsed = isViewingCurrentMonth ? Math.max(1, todayDay) : daysInSelectedMonth;

  const unpaidRemindersTotal = isViewingCurrentMonth
    ? reminders
        .filter((r) => r.isActive && r.lastPaidMonth !== currentMonthKey)
        .reduce((sum, r) => sum + r.amount, 0)
    : 0;
  const projectedMonthEndNet = monthNetCashflow - unpaidRemindersTotal;
  const dailySafeSpend =
    projectedMonthEndNet > 0 ? Math.floor(projectedMonthEndNet / daysRemaining) : 0;
  const avgDailyExpense = Math.round(monthExpenseTotal / daysElapsed);

  const recentTransactionsBlock = (
    <motion.section
      variants={shouldReduceMotion ? undefined : cardEntranceVariants}
      initial={shouldReduceMotion ? false : 'hidden'}
      whileInView="visible"
      viewport={{ once: true, amount: 0.06 }}
      custom={0.04}
      whileHover={shouldReduceMotion ? undefined : { y: -2, transition: SUBTLE_HOVER_SPRING }}
      className={`bg-surface border border-line ${SUMMARY_CARD_HOVER_CLASS} rounded-2xl sm:rounded-xl overflow-hidden`}
    >
      <div
        className={`${
          isCompact ? 'px-4 sm:px-5 py-3.5' : 'px-5 sm:px-6 py-4'
        } border-b border-line flex flex-wrap items-center justify-between gap-3`}
      >
        <div>
          <h2 className="text-base font-semibold text-ink">
            Transaksi Terbaru · {formatMonthLabel(monthKey)}
          </h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {monthTransactions.length > 0 && (
            <>
              <button
                type="button"
                onClick={() =>
                  void exportLedgerToExcel(monthTransactions, {
                    periodLabel: formatMonthLabel(monthKey),
                    filenameSlug: monthKey,
                    familyName,
                  })
                }
                title={`Ekspor arsip buku kas ${formatMonthLabel(monthKey)} ke Excel (.xlsx)`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Excel</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportLedgerToCsv(monthTransactions, {
                    periodLabel: formatMonthLabel(monthKey),
                    filenameSlug: monthKey,
                    familyName,
                  })
                }
                title={`Ekspor arsip buku kas ${formatMonthLabel(monthKey)} ke CSV (.csv)`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-brand" />
                <span>CSV</span>
              </button>
            </>
          )}
          {onOpenMonthlyPdfReport && (
            <button
              type="button"
              onClick={onOpenMonthlyPdfReport}
              title={`Cetak laporan keuangan ${formatMonthLabel(monthKey)} (PDF + Tanda Tangan)`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>PDF</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigateTab('ledger')}
            className="text-xs font-medium text-brand-ink hover:underline whitespace-nowrap shrink-0 min-h-[36px] px-2"
          >
            Lihat Semua
          </button>
        </div>
      </div>

      {recentTransactions.length === 0 ? (
        <div className="px-6 py-10 text-center space-y-3">
          <p className="text-sm text-ink-subtle">
            Belum ada transaksi pada bulan {formatMonthLabel(monthKey)}.
          </p>
          <button
            type="button"
            onClick={() => onOpenNewTransaction('expense')}
            className="px-4 py-2.5 min-h-[44px] text-xs font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors"
          >
            Catat Transaksi
          </button>
        </div>
      ) : (
        <>
          {/* Mobile Card List */}
          <motion.div
            variants={shouldReduceMotion ? undefined : staggerListVariants}
            initial={shouldReduceMotion ? false : 'hidden'}
            whileInView="visible"
            viewport={{ once: true, amount: 0.05 }}
            className="md:hidden divide-y divide-line-subtle"
          >
            {recentTransactions.map((tx) => (
              <motion.div
                key={tx.id}
                variants={shouldReduceMotion ? undefined : staggerItemVariants}
                className="px-3.5 py-3.5 hover:bg-surface-hover/50 active:bg-surface-hover transition-colors"
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                      tx.type === 'income'
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                        : 'bg-red-500/12 text-red-600 dark:text-red-400'
                    }`}
                    aria-hidden="true"
                  >
                    {tx.type === 'income' ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">{tx.description}</p>
                        <p className="text-xs text-ink-subtle truncate mt-0.5">
                          {tx.category} · {tx.fundingSourceName}
                        </p>
                      </div>
                      <span
                        className={`font-mono text-sm font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                          tx.type === 'income'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatRupiah(tx.amount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[11px] font-mono tabular-nums text-ink-subtle truncate">
                        {formatShortDate(tx.transactionDate)} · {tx.memberName}
                      </span>
                      <div className="flex items-center gap-0.5 -mr-2">
                        {onDuplicateTransaction && (
                          <button
                            type="button"
                            onClick={() => onDuplicateTransaction(tx)}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-ink-subtle hover:text-brand active:scale-95 rounded-full transition-all"
                            aria-label={`Catat ulang ${tx.description}`}
                            title="Catat ulang transaksi serupa"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center text-ink-subtle hover:text-ink active:scale-95 rounded-full transition-all"
                          aria-label={`Ubah ${tx.description}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx)}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center text-ink-subtle hover:text-red-600 dark:hover:text-red-400 active:scale-95 rounded-full transition-all"
                          aria-label={`Hapus ${tx.description}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line bg-surface-hover text-xs font-medium text-ink-subtle">
                  <th className={`${isCompact ? 'py-2.5 px-4' : 'py-3 px-6'} whitespace-nowrap`}>
                    Tanggal
                  </th>
                  <th className={`${isCompact ? 'py-2.5 px-3' : 'py-3 px-4'}`}>
                    Keterangan & Detail
                  </th>
                  <th className={`${isCompact ? 'py-2.5 px-3' : 'py-3 px-4'} whitespace-nowrap`}>
                    Kategori
                  </th>
                  <th className={`${isCompact ? 'py-2.5 px-3' : 'py-3 px-4'} whitespace-nowrap`}>
                    Sumber Dana
                  </th>
                  <th
                    className={`${
                      isCompact ? 'py-2.5 px-3' : 'py-3 px-4'
                    } text-right whitespace-nowrap`}
                  >
                    Nominal
                  </th>
                  <th
                    className={`${
                      isCompact ? 'py-2.5 px-4' : 'py-3 px-6'
                    } text-right whitespace-nowrap`}
                  >
                    Aksi
                  </th>
                </tr>
              </thead>
              <motion.tbody
                variants={shouldReduceMotion ? undefined : staggerListVariants}
                initial={shouldReduceMotion ? false : 'hidden'}
                whileInView="visible"
                viewport={{ once: true, amount: 0.05 }}
                className="divide-y divide-line-subtle text-sm"
              >
                {recentTransactions.map((tx) => (
                  <motion.tr
                    key={tx.id}
                    variants={shouldReduceMotion ? undefined : staggerItemVariants}
                    className="hover:bg-surface-hover transition-colors"
                  >
                    <td
                      className={`${
                        isCompact ? 'py-2 px-4' : 'py-3 px-6'
                      } font-mono text-xs tabular-nums text-ink-subtle whitespace-nowrap`}
                    >
                      {formatShortDate(tx.transactionDate)}
                    </td>
                    <td className={`${isCompact ? 'py-2 px-3' : 'py-3 px-4'}`}>
                      <p className="font-medium text-ink">{tx.description}</p>
                      <p className="text-xs text-ink-subtle">
                        {tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'} · {tx.memberName}
                      </p>
                    </td>
                    <td className={`${isCompact ? 'py-2 px-3' : 'py-3 px-4'} text-ink-muted whitespace-nowrap`}>
                      {tx.category}
                    </td>
                    <td className={`${isCompact ? 'py-2 px-3' : 'py-3 px-4'} text-ink-subtle whitespace-nowrap`}>
                      {tx.fundingSourceName}
                    </td>
                    <td className={`${isCompact ? 'py-2 px-3' : 'py-3 px-4'} text-right whitespace-nowrap`}>
                      <span
                        className={`inline-flex items-center gap-1 font-mono font-semibold tabular-nums ${
                          tx.type === 'income'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {tx.type === 'income' ? (
                          <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {tx.type === 'income' ? '+' : '-'}
                        {formatRupiah(tx.amount)}
                      </span>
                    </td>
                    <td className={`${isCompact ? 'py-2 px-4' : 'py-3 px-6'} text-right whitespace-nowrap`}>
                      <div className="inline-flex items-center gap-1">
                        {onDuplicateTransaction && (
                          <button
                            type="button"
                            onClick={() => onDuplicateTransaction(tx)}
                            className="p-2 text-ink-subtle hover:text-brand rounded-md transition-colors"
                            aria-label={`Catat ulang ${tx.description}`}
                            title="Catat ulang transaksi serupa"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          className="p-2 text-ink-subtle hover:text-ink rounded-md transition-colors"
                          aria-label={`Ubah ${tx.description}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx)}
                          className="p-2 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-md transition-colors"
                          aria-label={`Hapus ${tx.description}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </motion.tbody>
            </table>
          </div>
        </>
      )}
    </motion.section>
  );

  const leftBreakdownSpan = layout === 'topnav' ? 'lg:col-span-6' : 'lg:col-span-7';
  const rightBreakdownSpan = layout === 'topnav' ? 'lg:col-span-6' : 'lg:col-span-5';

  const breakdownSection = (
    <section className={`grid grid-cols-1 lg:grid-cols-12 ${gridGap} items-stretch`}>
      {/* Interactive Donut + 9 Expense Categories */}
      <OverviewStatCardShell
        as="div"
        delay={0.04}
        tone="brand"
        className={leftBreakdownSpan}
        contentClassName={`${cardPadding} flex flex-col justify-between space-y-5 h-full`}
      >
        <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-4">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Persentase Pengeluaran per Kategori
            </h2>
            <MonthLabelTransition
              transitionKey={monthKey}
              direction={monthDirection}
              as="p"
              className="text-xs text-ink-subtle mt-0.5"
            >
              {formatMonthLabel(monthKey)} · Klik irisan diagram pie atau pos untuk rincian &amp; filter
            </MonthLabelTransition>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('budgets')}
            className="text-xs font-medium text-brand-ink hover:underline whitespace-nowrap shrink-0 min-h-[40px] px-2"
          >
            Atur Anggaran
          </button>
        </div>

        <ExpenseDonutChart
          items={sortedForChart}
          totalExpense={monthExpenseTotal}
          monthKey={monthKey}
          monthLabel={formatMonthLabel(monthKey)}
          monthDirection={monthDirection}
          categoryColorMap={categoryColorMap}
          onSelectCategory={onNavigateLedgerCategory}
        />

        <MonthChartTransition
          transitionKey={monthKey}
          direction={monthDirection}
          className="divide-y divide-line-subtle border-t border-line-subtle pt-2"
        >
          {categoryTotals.map((item, idx) => {
            const barColor =
              categoryColorMap?.[item.category] ||
              EXPENSE_CATEGORY_COLORS[item.category] ||
              '#0F766E';
            const hasBudget = item.limit > 0;
            const ratio = hasBudget ? Math.min((item.spent / item.limit) * 100, 100) : item.share;
            const overBudget = hasBudget && item.spent > item.limit;
            const scaleFactor = item.spent > 0 ? Math.max(ratio / 100, 0.02) : 0;

            return (
              <motion.button
                key={item.category}
                type="button"
                whileHover={
                  shouldReduceMotion ? undefined : { x: 3, transition: SUBTLE_HOVER_SPRING }
                }
                whileTap={shouldReduceMotion ? undefined : { scale: 0.992 }}
                onClick={() => onNavigateLedgerCategory(item.category)}
                className={`w-full ${
                  isCompact ? 'py-2 min-h-[44px]' : 'py-3 min-h-[48px]'
                } text-left hover:bg-surface-hover transition-colors rounded-lg px-2 -mx-2 group`}
              >
                <div className="flex items-center justify-between gap-4 text-sm">
                  <div className="min-w-0">
                    <span className="font-medium text-ink group-hover:text-brand-ink transition-colors">
                      {item.category}
                    </span>
                    <span className="ml-2 text-xs text-ink-subtle tabular-nums">
                      {item.count > 0 ? `${item.count}x` : 'Belum ada'}
                    </span>
                  </div>
                  <div className="text-right shrink-0 flex items-baseline gap-2.5">
                    <span className="font-mono text-sm font-semibold tabular-nums text-ink">
                      {formatRupiah(item.spent)}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-ink-subtle w-12 text-right">
                      <AnimatedPercent value={item.share} decimals={0} />
                    </span>
                  </div>
                </div>

                <div className="mt-2 h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: scaleFactor }}
                    transition={{ duration: 0.56, delay: 0.03 + idx * 0.015, ease: EASE_OUT }}
                    className="h-full w-full rounded-full origin-left"
                    style={{
                      backgroundColor: overBudget ? '#DC2626' : barColor,
                    }}
                  />
                </div>

                {hasBudget && (
                  <div className="mt-1 flex items-center justify-between text-[11px] text-ink-subtle tabular-nums">
                    <span>Batas anggaran: {formatRupiah(item.limit)}</span>
                    <span
                      className={
                        overBudget ? 'text-red-600 dark:text-red-400 font-medium' : 'text-ink-subtle'
                      }
                    >
                      {overBudget
                        ? `Melebihi ${formatRupiah(item.spent - item.limit)}`
                        : `Sisa ${formatRupiah(item.limit - item.spent)}`}
                    </span>
                  </div>
                )}
              </motion.button>
            );
          })}
        </MonthChartTransition>
      </OverviewStatCardShell>

      {/* Sumber Dana & Pemasukan */}
      <div className={`${rightBreakdownSpan} flex flex-col ${gridGap}`}>
        <OverviewStatCardShell
          as="div"
          delay={0.09}
          tone="brand"
          contentClassName={`${cardPadding} space-y-4`}
        >
          <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-4">
            <div>
              <h2 className="text-base font-semibold text-ink">Sumber Dana Keluarga</h2>
              <p className="text-xs text-ink-subtle mt-0.5">Saldo terkini per rekening dan kas</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {fundingSources.length >= 2 && onOpenTransfer && (
                <button
                  type="button"
                  onClick={onOpenTransfer}
                  className="text-xs font-medium text-ink-muted hover:text-ink whitespace-nowrap min-h-[40px] px-1"
                >
                  Transfer
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigateTab('sources')}
                className="text-xs font-medium text-brand-ink hover:underline whitespace-nowrap min-h-[40px] px-1"
              >
                Kelola
              </button>
            </div>
          </div>

          {sourceSummaries.length === 0 ? (
            <div className="py-6 text-center space-y-3">
              <p className="text-sm text-ink-subtle">Belum ada sumber dana terdaftar.</p>
              <button
                type="button"
                onClick={onOpenNewSource}
                className="px-4 py-2 min-h-[44px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity"
              >
                + Tambah Rekening / Tunai
              </button>
            </div>
          ) : (
            <motion.div
              variants={shouldReduceMotion ? undefined : staggerListVariants}
              initial={shouldReduceMotion ? false : 'hidden'}
              whileInView="visible"
              viewport={{ once: true, amount: 0.05 }}
              className="divide-y divide-line-subtle"
            >
              {sourceSummaries.map((src) => (
                <motion.div
                  key={src.id}
                  variants={shouldReduceMotion ? undefined : staggerItemVariants}
                >
                  <FundingSourceBalanceRow
                    id={src.id}
                    name={src.name}
                    accountType={src.accountType}
                    currentBalance={src.currentBalance}
                    isCompact={isCompact}
                    onClick={() => onNavigateTab('sources')}
                  />
                </motion.div>
              ))}
            </motion.div>
          )}
        </OverviewStatCardShell>

        <OverviewStatCardShell
          as="div"
          delay={0.14}
          tone="emerald"
          className="flex-1"
          contentClassName={`${cardPadding} space-y-4 h-full`}
        >
          <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-4">
            <div>
              <h2 className="text-base font-semibold text-ink">Rincian Pemasukan</h2>
              <MonthLabelTransition
                transitionKey={monthKey}
                direction={monthDirection}
                as="p"
                className="text-xs text-ink-subtle mt-0.5"
              >
                {formatMonthLabel(monthKey)}
              </MonthLabelTransition>
            </div>
            <button
              type="button"
              onClick={() => onOpenNewTransaction('income')}
              className="text-xs font-medium text-brand-ink hover:underline whitespace-nowrap shrink-0 min-h-[40px] px-2"
            >
              + Tambah
            </button>
          </div>

          <MonthChartTransition transitionKey={monthKey} direction={monthDirection}>
            {incomeBreakdown.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <p className="text-sm text-ink-subtle">
                  Belum ada pemasukan tercatat di bulan ini.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-line-subtle">
                {incomeBreakdown.map(([cat, amt]) => (
                  <motion.div
                    key={cat}
                    whileHover={
                      shouldReduceMotion ? undefined : { x: 2, transition: SUBTLE_HOVER_SPRING }
                    }
                    className={`${isCompact ? 'py-2' : 'py-2.5'} flex items-center justify-between gap-4 rounded-lg px-2 -mx-2 hover:bg-surface-hover/50 transition-colors`}
                  >
                    <span className="text-sm text-ink-muted">{cat}</span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      <AnimatedRupiah value={amt} prefix="+" variant="roll" />
                    </span>
                  </motion.div>
                ))}
              </div>
            )}
          </MonthChartTransition>
        </OverviewStatCardShell>
      </div>
    </section>
  );

  return (
    <div className={sectionGap}>
      {/* Banner stays on top on both mobile and desktop; on mobile BalanceSummaryCards sits right beneath it */}
      <div className={`flex flex-col ${sectionGap}`}>
        <div className="order-1" data-tour="overview-banner">
          <SlideshowBanner
            settings={bannerSettings}
            cloudSyncStatus={cloudSyncStatus}
            onNavigateTab={onNavigateTab}
            onOpenBannerSettings={onOpenBannerSettings}
          />
        </div>

        {/* Marketplace Quick Icon Grid (Mobile & Tablet only) */}
        <div className="order-3 md:order-2">
          <MarketplaceQuickGrid
            activeTab="overview"
            activeNotifCount={activeNotifCount}
            hasTransfers={fundingSources.length >= 2}
            onNavigateTab={onNavigateTab}
            onOpenNewTransaction={onOpenNewTransaction}
            onOpenTransfer={onOpenTransfer}
            onOpenImportMarketplace={onOpenImportMarketplace}
            onOpenAllMenus={() => (onOpenAllMenus ? onOpenAllMenus() : onNavigateTab('ledger'))}
          />
        </div>

        {closedMonthRecord && (
          <motion.div
            variants={shouldReduceMotion ? undefined : cardEntranceVariants}
            initial={shouldReduceMotion ? false : 'hidden'}
            animate="visible"
            custom={0.02}
            className="order-4 md:order-3 bg-surface border border-line rounded-2xl sm:rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Lock className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
              <span className="text-ink-muted">
                Buku Kas <strong className="text-ink">{formatMonthLabel(monthKey)}</strong> sudah ditutup pada{' '}
                <span className="font-mono">{formatShortDate(closedMonthRecord.closedAt.slice(0, 10))}</span>
                {' · '}Saldo akhir tercatat{' '}
                <strong className="font-mono text-ink">
                  {formatRupiah(closedMonthRecord.endingBalance)}
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('reports')}
              className="text-xs font-medium text-brand-ink hover:underline whitespace-nowrap shrink-0"
            >
              Lihat di Laporan
            </button>
          </motion.div>
        )}

        {/* 4-Column KPI Strip with Focal Balance Card */}
        <div className="order-2 md:order-4" data-tour="overview-balances">
          <BalanceSummaryCards
            monthKey={monthKey}
            kpiPadding={kpiPadding}
            totalBalance={totalBalance}
            fundingSourceCount={fundingSources.length}
            monthIncomeTotal={monthIncomeTotal}
            monthIncomeCount={monthIncomeTx.length}
            monthExpenseTotal={monthExpenseTotal}
            monthExpenseCount={monthExpenseTx.length}
            monthNetCashflow={monthNetCashflow}
            onNavigateTab={onNavigateTab}
          />
        </div>
      </div>

      {/* Inline non-blocking welcome tour invitation (only until completed/dismissed) */}
      {showTourPrompt && onStartTour && (
        <div className="bg-surface border border-line rounded-2xl sm:rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-brand-soft text-brand flex items-center justify-center shrink-0">
              <Compass className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-ink">
                Baru pertama kali di sini?
              </p>
              <p className="text-xs text-ink-muted">
                Ikuti tur singkat 1 menit untuk mengenal fitur utama aplikasi.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
            {onDismissTourPrompt && (
              <button
                type="button"
                onClick={onDismissTourPrompt}
                className="inline-flex items-center gap-1 px-3 py-2 min-h-[38px] text-xs font-medium text-ink-subtle hover:text-ink rounded-lg transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Nanti</span>
              </button>
            )}
            <button
              type="button"
              onClick={onStartTour}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Mulai Tur</span>
            </button>
          </div>
        </div>
      )}

      {/* Quick AI Entry Bar: Natural Language & Receipt Scan */}
      {!loading && onOpenPrefilledTransaction && (
        <QuickAiEntryBar
          fundingSources={fundingSources}
          memberOptions={memberOptions}
          isCompact={isCompact}
          onOpenPrefilledTransaction={onOpenPrefilledTransaction}
          onQuickSaveTransaction={onQuickSaveTransaction}
        />
      )}

      {/* Daily Family Engagement Strip: Horizontal snap carousel on mobile, 3-col grid on tablet/desktop */}
      {!loading && (
        <section
          aria-label="Fitur kebiasaan keluarga"
          className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 -mx-3.5 px-3.5 no-scrollbar md:grid md:grid-cols-3 md:gap-3.5 md:mx-0 md:px-0 md:pb-0 md:overflow-visible"
        >
          <button
            type="button"
            onClick={() => onNavigateTab('streak')}
            className="w-[76vw] max-w-[272px] shrink-0 snap-start md:w-auto md:max-w-none text-left p-4 bg-surface border border-line hover:border-brand/50 active:scale-[0.985] rounded-2xl md:rounded-xl transition-all flex items-start gap-3"
          >
            <span className="w-9 h-9 rounded-xl bg-orange-500/10 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5 text-orange-600 dark:text-orange-400" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold text-ink">Streak Hemat & Celengan</p>
              <p className="text-xs text-ink-muted leading-snug">
                Pantau tantangan No-Spend Day & isi celengan impian visual.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => (onOpenWrapped ? onOpenWrapped() : onNavigateTab('reports'))}
            className="w-[76vw] max-w-[272px] shrink-0 snap-start md:w-auto md:max-w-none text-left p-4 bg-surface border border-line hover:border-brand/50 active:scale-[0.985] rounded-2xl md:rounded-xl transition-all flex items-start gap-3"
          >
            <span className="w-9 h-9 rounded-xl bg-brand-soft flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-brand" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold text-ink">Keuangan Wrapped</p>
              <p className="text-xs text-ink-muted leading-snug">
                Slide kilas balik {formatMonthLabel(monthKey)} & perbandingan bulan lalu.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('mealplan')}
            className="w-[76vw] max-w-[272px] shrink-0 snap-start md:w-auto md:max-w-none text-left p-4 bg-surface border border-line hover:border-brand/50 active:scale-[0.985] rounded-2xl md:rounded-xl transition-all flex items-start gap-3"
          >
            <span className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold text-ink">Menu Makan & Dapur</p>
              <p className="text-xs text-ink-muted leading-snug">
                Susun menu harian, daftar belanja otomatis & putar radio pagi.
              </p>
            </div>
          </button>
        </section>
      )}

      {/* Daily Safe-to-Spend & End-of-Month Cashflow Forecast */}
      {!isBrandNew && (
        <OverviewStatCardShell
          delay={0.22}
          useInView={false}
          tone="brand"
          contentClassName={isCompact ? 'p-4' : 'p-4 sm:p-5'}
        >
          <motion.div
            variants={shouldReduceMotion ? undefined : staggerListVariants}
            initial={shouldReduceMotion ? false : 'hidden'}
            animate="visible"
            className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-0 md:divide-x divide-line-subtle"
          >
            <OverviewStatTile
              tone={isViewingCurrentMonth ? (dailySafeSpend > 0 ? 'brand' : 'red') : 'neutral'}
              className="md:pr-4"
              innerClassName="p-2.5 -m-1.5"
            >
              <div className="space-y-1">
                <p className="text-xs font-medium text-ink-subtle">
                  {isViewingCurrentMonth
                    ? `Batas Belanja Harian Aman (${daysRemaining} hari lagi)`
                    : 'Rata-rata Pengeluaran Harian'}
                </p>
                <p
                  className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
                    isViewingCurrentMonth
                      ? dailySafeSpend > 0
                        ? 'text-brand-ink'
                        : 'text-red-600 dark:text-red-400'
                      : 'text-ink'
                  }`}
                >
                  {formatRupiah(isViewingCurrentMonth ? dailySafeSpend : avgDailyExpense)}
                  <span className="text-xs font-normal text-ink-subtle"> / hari</span>
                </p>
                <p className="text-xs text-ink-subtle tabular-nums">
                  Rata-rata keluar bulan ini: {formatRupiah(avgDailyExpense)}/hari
                </p>
              </div>
            </OverviewStatTile>

            <OverviewStatTile
              tone="amber"
              className="md:px-4 pt-3 md:pt-0 border-t md:border-t-0 border-line-subtle"
              innerClassName="p-2.5 -m-1.5"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-ink-subtle">
                    Tagihan Rutin Tersisa Bulan Ini
                  </p>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => (onOpenCalendarView ? onOpenCalendarView() : onNavigateTab('reminders'))}
                      className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink whitespace-nowrap"
                    >
                      <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Kalender</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('reminders')}
                      className="text-xs font-medium text-brand-ink hover:underline whitespace-nowrap"
                    >
                      Cek Tagihan
                    </button>
                  </div>
                </div>
                <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                  {formatRupiah(unpaidRemindersTotal)}
                </p>
                <p className="text-xs text-ink-subtle">
                  {isViewingCurrentMonth
                    ? 'Akumulasi jadwal aktif yang belum lunas'
                    : 'Khusus periode bulan berjalan'}
                </p>
              </div>
            </OverviewStatTile>

            <OverviewStatTile
              tone={projectedMonthEndNet >= 0 ? 'emerald' : 'red'}
              className="md:pl-4 pt-3 md:pt-0 border-t md:border-t-0 border-line-subtle"
              innerClassName="p-2.5 -m-1.5"
            >
              <div className="space-y-1">
                <p className="text-xs font-medium text-ink-subtle">
                  Proyeksi Sisa Kas Akhir Bulan
                </p>
                <p
                  className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
                    projectedMonthEndNet >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {formatRupiah(projectedMonthEndNet)}
                </p>
                <p className="text-xs text-ink-subtle">
                  {projectedMonthEndNet >= 0
                    ? 'Arus kas bersih setelah sisa tagihan'
                    : 'Pengeluaran + tagihan melebihi pemasukan'}
                </p>
              </div>
            </OverviewStatTile>
          </motion.div>
        </OverviewStatCardShell>
      )}

      {/* Automatic Monthly AI Financial Analysis */}
      {!isBrandNew && (
        <MonthlyAiSummaryCard
          monthKey={monthKey}
          monthTransactions={monthTransactions}
          monthIncomeTotal={monthIncomeTotal}
          monthExpenseTotal={monthExpenseTotal}
          prevMonthExpenseTotal={prevMonthExpenseTotal}
          totalBalance={totalBalance}
          unpaidRemindersTotal={unpaidRemindersTotal}
          categoryTotals={categoryTotals}
          isCompact={isCompact}
        />
      )}

      {/* Financial Health Score (0-100) */}
      {!isBrandNew && (
        <OverviewStatCardShell
          delay={0.27}
          useInView={false}
          tone={
            healthSummary.totalScore >= 80
              ? 'emerald'
              : healthSummary.totalScore >= 65
                ? 'brand'
                : healthSummary.totalScore >= 45
                  ? 'amber'
                  : 'red'
          }
          contentClassName={`${isCompact ? 'p-4' : 'p-5 sm:p-6'} space-y-4`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
            <div className="flex items-start gap-3">
              <motion.div
                whileHover={
                  shouldReduceMotion
                    ? undefined
                    : { scale: 1.06, rotate: -2, transition: SUBTLE_HOVER_SPRING }
                }
                className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center shrink-0 font-mono tabular-nums border ${
                  healthSummary.totalScore >= 80
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                    : healthSummary.totalScore >= 65
                      ? 'bg-brand-soft border-brand/25 text-brand-ink'
                      : healthSummary.totalScore >= 45
                        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400'
                        : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-600 dark:text-red-400'
                }`}
              >
                <span className="text-lg font-bold leading-none">{healthSummary.totalScore}</span>
                <span className="text-[9px] font-medium opacity-75">/100</span>
              </motion.div>
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-ink">
                    Skor Kesehatan Keuangan
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold ${
                      healthSummary.totalScore >= 80
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : healthSummary.totalScore >= 65
                          ? 'text-brand-ink'
                          : healthSummary.totalScore >= 45
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span>{healthSummary.gradeLabel}</span>
                  </span>
                </div>
                <p className="text-xs text-ink-subtle">
                  Penilaian otomatis 5 pilar kas keluarga untuk periode {formatMonthLabel(monthKey)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onOpenSimulatorsView && (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenSimulatorsView('emergency')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                    <span>Dana Darurat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSimulatorsView('education')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
                  >
                    <GraduationCap className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                    <span>Pendidikan Anak</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => onNavigateTab('goals')}
                className="px-3 py-1.5 min-h-[36px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity"
              >
                Target & Sinking Fund
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('budgets')}
                className="px-3 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface-muted hover:opacity-90 rounded-lg transition-opacity"
              >
                Atur Anggaran
              </button>
            </div>
          </div>

          <motion.div
            variants={shouldReduceMotion ? undefined : staggerListVariants}
            initial={shouldReduceMotion ? false : 'hidden'}
            animate="visible"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs"
          >
            <OverviewStatTile
              tone="emerald"
              innerClassName="bg-surface-hover/70 border border-line-subtle hover:border-emerald-500/35 px-3 py-2.5 transition-colors duration-200"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-subtle">Rasio Tabungan</span>
                <span className="font-mono font-semibold tabular-nums text-ink">
                  {healthSummary.metrics.savingsRatePct !== null
                    ? `${healthSummary.metrics.savingsRatePct.toFixed(1)}%`
                    : 'Belum ada pemasukan'}
                </span>
              </div>
            </OverviewStatTile>
            <OverviewStatTile
              tone="brand"
              innerClassName="bg-surface-hover/70 border border-line-subtle hover:border-brand/35 px-3 py-2.5 transition-colors duration-200"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-subtle">Ketahanan Dana Darurat</span>
                <span className="font-mono font-semibold tabular-nums text-ink">
                  {healthSummary.metrics.emergencyCoverageMonths !== null
                    ? `${healthSummary.metrics.emergencyCoverageMonths.toFixed(1)} bln`
                    : 'Belum terukur'}
                </span>
              </div>
            </OverviewStatTile>
            <OverviewStatTile
              tone={
                healthSummary.metrics.debtToIncomeRatioPct !== null &&
                healthSummary.metrics.debtToIncomeRatioPct > 30
                  ? 'red'
                  : 'neutral'
              }
              innerClassName="bg-surface-hover/70 border border-line-subtle hover:border-line px-3 py-2.5 transition-colors duration-200"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-subtle">Beban Cicilan / Hutang</span>
                <span className="font-mono font-semibold tabular-nums text-ink">
                  {healthSummary.metrics.debtToIncomeRatioPct !== null
                    ? `${healthSummary.metrics.debtToIncomeRatioPct.toFixed(0)}% pemasukan`
                    : healthSummary.metrics.openDebtsTotal > 0
                      ? formatRupiah(healthSummary.metrics.openDebtsTotal)
                      : 'Bebas hutang'}
                </span>
              </div>
            </OverviewStatTile>
          </motion.div>

          <motion.div
            variants={shouldReduceMotion ? undefined : staggerListVariants}
            initial={shouldReduceMotion ? false : 'hidden'}
            animate="visible"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5"
          >
            {healthSummary.pillars.map((p, idx) => {
              const pct = Math.round((p.score / p.maxScore) * 100);
              const pillarTargetMap: Record<string, ActiveTab> = {
                savings: 'reports',
                emergency: 'sources',
                budget: 'budgets',
                obligations: 'debts',
                planning: 'goals',
              };
              const targetTab = pillarTargetMap[p.id] || 'overview';
              const pillarTone = pct >= 75 ? 'emerald' : pct >= 50 ? 'brand' : 'amber';

              return (
                <OverviewStatTile
                  key={p.id}
                  tone={pillarTone}
                  onClick={() => onNavigateTab(targetTab)}
                  innerClassName="bg-surface-hover/60 border border-line-subtle hover:border-brand/40 hover:shadow-sm p-3 space-y-1.5 transition-[border-color,box-shadow] duration-200"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-ink group-hover:text-brand-ink transition-colors truncate">
                        {p.label}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-ink shrink-0">
                        {p.score}/{p.maxScore}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                      <motion.div
                        initial={shouldReduceMotion ? false : { scaleX: 0 }}
                        animate={{ scaleX: Math.max(pct / 100, 0) }}
                        transition={{ duration: 0.5, delay: 0.14 + idx * 0.04, ease: EASE_OUT }}
                        className={`h-full w-full origin-left rounded-full ${
                          pct >= 75
                            ? 'bg-emerald-600'
                            : pct >= 50
                              ? 'bg-brand'
                              : 'bg-amber-500'
                        }`}
                      />
                    </div>
                    <p className="text-[11px] text-ink-subtle truncate">{p.statusText}</p>
                  </div>
                </OverviewStatTile>
              );
            })}
          </motion.div>

          {healthSummary.tips.length > 0 && (
            <div className="bg-surface-hover border border-line-subtle rounded-lg px-3.5 py-2.5 text-xs text-ink-muted space-y-1">
              <p className="font-semibold text-ink">Saran Perbaikan Prioritas:</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {healthSummary.tips.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            </div>
          )}
        </OverviewStatCardShell>
      )}

      {/* Onboarding Empty State */}
      {isBrandNew && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: EASE_OUT }}
          className={`bg-surface border border-line rounded-xl ${cardPadding} flex flex-col xl:flex-row xl:items-center justify-between gap-4 xl:gap-6`}
        >
          <div className="space-y-1.5 min-w-0 xl:max-w-md">
            <h2 className="text-base font-semibold text-ink">
              Mulai Catat Keuangan Keluarga Anda
            </h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              Tambahkan rekening atau dompet sebagai sumber dana, catat pemasukan pertama, atau muat contoh data keluarga untuk langsung melihat ringkasan kategori rumah tangga.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 xl:flex xl:items-center gap-2.5 shrink-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onSeedSample}
              disabled={seeding}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-ink bg-surface-muted hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-brand shrink-0" />
              <span>{seeding ? 'Memuat Contoh...' : 'Muat Contoh Data'}</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onOpenNewSource}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <Wallet className="w-4 h-4 shrink-0" />
              <span>Tambah Sumber Dana</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => onOpenNewTransaction('income')}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Catat Pemasukan</span>
            </motion.button>
          </div>
        </motion.section>
      )}

      {/* Bill Reminder Alert Banner */}
      {evaluatedAlerts.length > 0 && (
        <motion.section
          variants={shouldReduceMotion ? undefined : cardEntranceVariants}
          initial={shouldReduceMotion ? false : 'hidden'}
          whileInView="visible"
          viewport={{ once: true, amount: 0.08 }}
          custom={0.04}
          whileHover={shouldReduceMotion ? undefined : { y: -2, transition: SUBTLE_HOVER_SPRING }}
          className={`bg-surface border border-line ${SUMMARY_CARD_HOVER_CLASS} rounded-xl ${
            isCompact ? 'p-4' : 'p-4 sm:p-5'
          } space-y-3`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              {urgentAlertCount > 0 ? (
                <AlertTriangle
                  className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5 sm:mt-0"
                  aria-hidden="true"
                />
              ) : (
                <BellRing
                  className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-ink">
                  {urgentAlertCount > 0
                    ? `${urgentAlertCount} Tagihan Perlu Segera Dibayar`
                    : `${upcomingAlertCount} Tagihan Jatuh Tempo Sebentar Lagi`}
                </h2>
                <p className="text-xs text-ink-subtle">
                  {urgentAlertCount > 0 && upcomingAlertCount > 0
                    ? `Juga ada ${upcomingAlertCount} tagihan mendatang dalam jadwal pengingat Anda.`
                    : 'Catat pembayaran langsung dari menu Pengingat agar status bulan ini lunas.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
              {onOpenCalendarView && (
                <button
                  type="button"
                  onClick={onOpenCalendarView}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
                >
                  <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Kalender</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigateTab('reminders')}
                className="inline-flex items-center justify-center px-3.5 py-2 min-h-[40px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap"
              >
                Kelola Pengingat
              </button>
            </div>
          </div>

          <motion.div
            variants={shouldReduceMotion ? undefined : staggerListVariants}
            initial={shouldReduceMotion ? false : 'hidden'}
            whileInView="visible"
            viewport={{ once: true, amount: 0.05 }}
            className="divide-y divide-line-subtle border-t border-line-subtle"
          >
            {evaluatedAlerts.slice(0, 3).map((item) => (
              <motion.div
                key={item.reminder.id}
                variants={shouldReduceMotion ? undefined : staggerItemVariants}
                whileHover={shouldReduceMotion ? undefined : { x: 3, transition: SUBTLE_HOVER_SPRING }}
                className="py-2.5 flex items-center justify-between gap-3 text-sm rounded-lg px-2 -mx-2 hover:bg-surface-hover/50 transition-colors"
              >
                <div className="min-w-0">
                  <p className="font-medium text-ink truncate">{item.reminder.title}</p>
                  <p className="text-xs text-ink-subtle truncate">
                    {item.reminder.category} ·{' '}
                    <span
                      className={
                        item.state === 'overdue' || item.state === 'due_today'
                          ? 'text-red-600 dark:text-red-400 font-medium'
                          : 'text-amber-600 dark:text-amber-400 font-medium'
                      }
                    >
                      {item.statusLabel}
                    </span>
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold tabular-nums text-ink shrink-0">
                  {formatRupiah(item.reminder.amount)}
                </span>
              </motion.div>
            ))}
          </motion.div>
        </motion.section>
      )}

      {/* Interactive Recharts Category Expense Comparison Pie Chart */}
      {!isBrandNew && (
        <CategoryComparisonPieChart
          monthKey={monthKey}
          prevMonthKey={prevMonthKey}
          monthDirection={monthDirection}
          monthExpenseTx={monthExpenseTx}
          prevMonthExpenseTx={prevMonthExpenseTx}
          categoryColorMap={categoryColorMap}
          isCompact={isCompact}
          onNavigateLedgerCategory={onNavigateLedgerCategory}
          onOpenNewTransaction={onOpenNewTransaction}
        />
      )}

      {/* Top Categories vs Last Month Comparison Card */}
      {!isBrandNew && (
        <OverviewStatCardShell
          delay={0.04}
          tone="brand"
          ariaLabelledBy="top-category-mom-title"
          contentClassName={`${cardPadding} space-y-4`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <ArrowLeftRight className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
                <h2 id="top-category-mom-title" className="text-base font-semibold text-ink">
                  Kategori Teratas vs{' '}
                  <MonthLabelTransition transitionKey={prevMonthKey} direction={monthDirection}>
                    {formatMonthLabel(prevMonthKey)}
                  </MonthLabelTransition>
                </h2>
              </div>
              <MonthLabelTransition
                transitionKey={`mom-sub-${monthKey}`}
                direction={monthDirection}
                as="p"
                className="text-xs text-ink-subtle"
              >
                Perbandingan pos pengeluaran terbesar bulan {formatMonthLabel(monthKey)} terhadap bulan lalu
                {overallMomExpensePct !== null && (
                  <>
                    {' · Total '}
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        overallMomExpenseDiff > 0
                          ? 'text-red-600 dark:text-red-400'
                          : overallMomExpenseDiff < 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-ink'
                      }`}
                    >
                      {overallMomExpenseDiff > 0 ? '+' : ''}
                      {overallMomExpensePct.toFixed(1)}%
                    </span>
                  </>
                )}
              </MonthLabelTransition>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-ink-subtle shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-brand shrink-0" />
                <MonthLabelTransition transitionKey={`leg-curr-${monthKey}`} direction={monthDirection}>
                  {formatMonthLabel(monthKey)}
                </MonthLabelTransition>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-400/55 dark:bg-slate-500/60 shrink-0" />
                <MonthLabelTransition transitionKey={`leg-prev-${prevMonthKey}`} direction={monthDirection}>
                  {formatMonthLabel(prevMonthKey)}
                </MonthLabelTransition>
              </span>
            </div>
          </div>

          <MonthChartTransition transitionKey={monthKey} direction={monthDirection}>
          {topComparisonRows.length === 0 ? (
            <p className="text-xs sm:text-sm text-ink-subtle py-3">
              Belum ada catatan pengeluaran pada {formatMonthLabel(monthKey)} maupun {formatMonthLabel(prevMonthKey)} untuk dibandingkan.
            </p>
          ) : (
            <div className="divide-y divide-line-subtle">
              {topComparisonRows.map((item, idx) => {
                const currBarWidth =
                  item.currSpent > 0 ? Math.max((item.currSpent / maxComparisonScale) * 100, 3) : 0;
                const prevBarWidth =
                  item.prevSpent > 0 ? Math.max((item.prevSpent / maxComparisonScale) * 100, 3) : 0;
                const isIncrease = item.diff > 0;
                const isDecrease = item.diff < 0;

                return (
                  <motion.button
                    key={item.category}
                    type="button"
                    whileHover={
                      shouldReduceMotion ? undefined : { x: 3, transition: SUBTLE_HOVER_SPRING }
                    }
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.992 }}
                    onClick={() => onNavigateLedgerCategory(item.category)}
                    className="w-full py-3.5 first:pt-1 last:pb-1 text-left group hover:bg-surface-hover/60 rounded-lg px-2 -mx-2 transition-colors grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-center"
                  >
                    {/* Category Label & Count */}
                    <div className="md:col-span-4 flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink group-hover:text-brand-ink transition-colors truncate">
                          {item.category}
                        </p>
                        <p className="text-[11px] text-ink-subtle tabular-nums">
                          {item.currCount > 0
                            ? `${item.currCount} transaksi bulan ini`
                            : 'Tidak ada transaksi bulan ini'}
                        </p>
                      </div>
                    </div>

                    {/* Paired Proportional Bars */}
                    <div className="md:col-span-5 space-y-1.5">
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-2 bg-surface-muted rounded-full overflow-hidden">
                          <motion.div
                            initial={shouldReduceMotion ? false : { scaleX: 0 }}
                            animate={{ scaleX: currBarWidth / 100 }}
                            transition={{ duration: 0.52, delay: 0.04 + idx * 0.04, ease: EASE_OUT }}
                            className="h-full w-full origin-left rounded-full"
                            style={{
                              backgroundColor: item.color,
                            }}
                          />
                        </div>
                        <span className="w-28 text-right text-xs font-mono font-semibold tabular-nums text-ink shrink-0">
                          {formatRupiah(item.currSpent)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-1.5 bg-surface-muted rounded-full overflow-hidden">
                          <motion.div
                            initial={shouldReduceMotion ? false : { scaleX: 0 }}
                            animate={{ scaleX: prevBarWidth / 100 }}
                            transition={{ duration: 0.52, delay: 0.08 + idx * 0.04, ease: EASE_OUT }}
                            className="h-full w-full origin-left rounded-full bg-slate-400/55 dark:bg-slate-500/60"
                          />
                        </div>
                        <span className="w-28 text-right text-[11px] font-mono tabular-nums text-ink-subtle shrink-0">
                          {formatRupiah(item.prevSpent)}
                        </span>
                      </div>
                    </div>

                    {/* Delta Percentage & Nominal Change */}
                    <div className="md:col-span-3 flex md:flex-col items-center md:items-end justify-between md:justify-center gap-1 font-mono tabular-nums">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          item.changePct === null
                            ? 'text-brand-ink'
                            : isIncrease
                              ? 'text-red-600 dark:text-red-400'
                              : isDecrease
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-ink-muted'
                        }`}
                      >
                        {item.changePct === null ? (
                          'Pos Baru'
                        ) : (
                          <>
                            {isIncrease ? (
                              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            ) : isDecrease ? (
                              <ArrowDownRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <Minus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            )}
                            {item.changePct > 0 ? '+' : ''}
                            {item.changePct.toFixed(1)}%
                          </>
                        )}
                      </span>
                      <span className="text-[11px] text-ink-subtle">
                        {item.diff > 0 ? '+' : ''}
                        {formatRupiah(item.diff)}
                      </span>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}
          </MonthChartTransition>
        </OverviewStatCardShell>
      )}

      {/* Expense Donut/Pie Percentage Breakdown, Funding Sources & Income Summary */}
      {isCompact ? (
        <>
          {recentTransactionsBlock}
          {breakdownSection}
        </>
      ) : (
        breakdownSection
      )}

      {/* Monthly Household Expense Percentage Analysis Summary */}
      <MonthlyExpenseAnalysis
        monthKey={monthKey}
        transactions={transactions}
        monthTransactions={monthTransactions}
        budgets={budgets}
        isCompact={isCompact}
        onNavigateLedgerCategory={onNavigateLedgerCategory}
        onNavigateTab={onNavigateTab}
        onOpenNewTransaction={onOpenNewTransaction}
        onEditTransaction={onEditTransaction}
      />

      {/* AI Smart Savings Recommendations based on Monthly Spending Patterns */}
      {!isBrandNew && (
        <SmartSavingsAdvisor
          monthKey={monthKey}
          familyName={familyName}
          transactions={transactions}
          monthTransactions={monthTransactions}
          budgets={budgets}
          isCompact={isCompact}
          onApplyBudgetSuggestion={onApplyBudgetSuggestion}
          onOpenNewTransaction={onOpenNewTransaction}
        />
      )}

      {/* Interactive Recharts Expense Recapitulation Bar Chart by Category */}
      {!isBrandNew && (
        <CategoryExpenseBarChart
          monthKey={monthKey}
          monthDirection={monthDirection}
          transactions={transactions}
          monthTransactions={monthTransactions}
          budgets={budgets}
          expenseCategories={allExpenseCategoryKeys}
          categoryColorMap={categoryColorMap}
          isCompact={isCompact}
          onNavigateLedgerCategory={onNavigateLedgerCategory}
          onOpenNewTransaction={onOpenNewTransaction}
          onEditTransaction={onEditTransaction}
        />
      )}

      {/* Interactive Daily Income vs Expense Comparison Bar Chart */}
      {!isBrandNew && (
        <DailyCashflowBarChart
          monthKey={monthKey}
          monthDirection={monthDirection}
          monthTransactions={monthTransactions}
          isCompact={isCompact}
          onOpenNewTransaction={onOpenNewTransaction}
          onEditTransaction={onEditTransaction}
        />
      )}

      {/* Interactive Recharts Cumulative Daily Cashflow Line Chart */}
      {!isBrandNew && (
        <DailyCumulativeCashflowChart
          monthKey={monthKey}
          monthDirection={monthDirection}
          monthTransactions={monthTransactions}
          isCompact={isCompact}
          onOpenNewTransaction={onOpenNewTransaction}
        />
      )}

      {/* Animated 6-Month Income vs Expense Trend Comparison Bar Chart */}
      {!isBrandNew && (
        <CashflowBarTrendChart
          monthKey={monthKey}
          monthDirection={monthDirection}
          transactions={transactions}
          rangeMonths={6}
          expenseCategories={allExpenseCategoryKeys}
          isCompact={isCompact}
          onOpenReports={() => onNavigateTab('reports')}
          onOpenNewTransaction={onOpenNewTransaction}
        />
      )}

      {/* AI Multi-Month Spending Trend Audit & Non-Essential Cuts */}
      {!isBrandNew && (
        <SpendingTrendAuditPanel
          monthKey={monthKey}
          familyName={familyName}
          transactions={transactions}
          budgets={budgets}
          defaultHorizon={6}
          isCompact={isCompact}
          onApplyBudgetSuggestion={onApplyBudgetSuggestion}
          onOpenNewTransaction={onOpenNewTransaction}
        />
      )}

      {!isCompact && recentTransactionsBlock}
    </div>
  );
}
