import { motion } from 'motion/react';
import { ArrowDownLeft, ArrowUpRight, Pencil, Plus, Sparkles, Trash2, Wallet } from 'lucide-react';
import {
  ACCOUNT_TYPE_LABELS,
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_COLORS,
  formatMonthLabel,
  formatRupiah,
  formatShortDate,
} from '../lib/constants';
import {
  CategoryBudget,
  FundingSource,
  TransactionItem,
  TransactionType,
} from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';
import { ExpenseDonutChart } from './ExpenseDonutChart';

interface OverviewViewProps {
  monthKey: string;
  loading: boolean;
  transactions: TransactionItem[];
  monthTransactions: TransactionItem[];
  fundingSources: FundingSource[];
  budgets: CategoryBudget[];
  seeding: boolean;
  onSeedSample: () => void;
  onOpenNewTransaction: (type?: TransactionType) => void;
  onOpenNewSource: () => void;
  onEditTransaction: (tx: TransactionItem) => void;
  onDeleteTransaction: (tx: TransactionItem) => void;
  onNavigateLedgerCategory: (category: string) => void;
  onNavigateTab: (tab: 'ledger' | 'sources' | 'budgets') => void;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export function OverviewView({
  monthKey,
  loading,
  transactions,
  monthTransactions,
  fundingSources,
  budgets,
  seeding,
  onSeedSample,
  onOpenNewTransaction,
  onOpenNewSource,
  onEditTransaction,
  onDeleteTransaction,
  onNavigateLedgerCategory,
  onNavigateTab,
}: OverviewViewProps) {
  const monthIncomeTx = monthTransactions.filter((t) => t.type === 'income');
  const monthExpenseTx = monthTransactions.filter((t) => t.type === 'expense');

  const monthIncomeTotal = monthIncomeTx.reduce((sum, t) => sum + t.amount, 0);
  const monthExpenseTotal = monthExpenseTx.reduce((sum, t) => sum + t.amount, 0);
  const monthNetCashflow = monthIncomeTotal - monthExpenseTotal;

  const totalInitialBalance = fundingSources.reduce((sum, s) => sum + s.initialBalance, 0);
  const allTimeIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const allTimeExpense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalBalance = totalInitialBalance + allTimeIncome - allTimeExpense;

  const budgetMap = new Map<string, number>();
  budgets.forEach((b) => budgetMap.set(b.category, b.monthlyLimit));

  const categoryTotals = EXPENSE_CATEGORIES.map((category) => {
    const spent = monthExpenseTx
      .filter((t) => t.category === category)
      .reduce((sum, t) => sum + t.amount, 0);
    const count = monthExpenseTx.filter((t) => t.category === category).length;
    const share = monthExpenseTotal > 0 ? (spent / monthExpenseTotal) * 100 : 0;
    const limit = budgetMap.get(category) ?? 0;
    return { category, spent, count, share, limit };
  });

  const sortedForChart = [...categoryTotals].sort((a, b) => b.spent - a.spent);

  const incomeCategoryMap = new Map<string, number>();
  monthIncomeTx.forEach((t) => {
    incomeCategoryMap.set(t.category, (incomeCategoryMap.get(t.category) ?? 0) + t.amount);
  });
  const incomeBreakdown = Array.from(incomeCategoryMap.entries()).sort((a, b) => b[1] - a[1]);

  const sourceSummaries = fundingSources.map((src) => {
    const inSum = transactions
      .filter((t) => t.fundingSourceId === src.id && t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const outSum = transactions
      .filter((t) => t.fundingSourceId === src.id && t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    return {
      ...src,
      currentBalance: src.initialBalance + inSum - outSum,
    };
  });

  const recentTransactions = [...monthTransactions]
    .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate))
    .slice(0, 6);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          {[1, 2, 3, 4].map((idx) => (
            <div key={idx} className="bg-white border border-slate-200 rounded-xl p-5 h-28 animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl h-96 animate-pulse" />
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl h-96 animate-pulse" />
        </div>
      </div>
    );
  }

  const isBrandNew = transactions.length === 0 && fundingSources.length === 0;

  return (
    <div className="space-y-6">
      {/* 4-Column KPI Strip with Focal Balance Card */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
          whileHover={{ y: -2 }}
          className="relative overflow-hidden bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-800 text-white rounded-xl p-4 sm:p-5 space-y-1.5 sm:space-y-2 shadow-sm"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 200 120"
            className="absolute -right-6 -bottom-6 w-36 h-24 text-white/10 pointer-events-none"
          >
            <circle cx="140" cy="70" r="62" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="140" cy="70" r="40" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          <p className="text-xs font-medium text-teal-100">Total Saldo Dana</p>
          <p className="text-lg sm:text-2xl font-bold font-mono truncate">
            <AnimatedRupiah value={totalBalance} />
          </p>
          <p className="text-xs text-teal-100/90 tabular-nums">
            {fundingSources.length} sumber dana aktif
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.04, ease: EASE_OUT }}
          whileHover={{ y: -2 }}
          className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-1.5 sm:space-y-2 transition-shadow hover:shadow-xs"
        >
          <p className="text-xs font-medium text-slate-500 truncate">
            Pemasukan · {formatMonthLabel(monthKey)}
          </p>
          <p className="text-lg sm:text-2xl font-bold font-mono text-emerald-700 truncate">
            <AnimatedRupiah value={monthIncomeTotal} />
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {monthIncomeTx.length} catatan pemasukan
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.08, ease: EASE_OUT }}
          whileHover={{ y: -2 }}
          className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-1.5 sm:space-y-2 transition-shadow hover:shadow-xs"
        >
          <p className="text-xs font-medium text-slate-500 truncate">
            Pengeluaran · {formatMonthLabel(monthKey)}
          </p>
          <p className="text-lg sm:text-2xl font-bold font-mono text-red-600 truncate">
            <AnimatedRupiah value={monthExpenseTotal} />
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {monthExpenseTx.length} catatan pengeluaran
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.12, ease: EASE_OUT }}
          whileHover={{ y: -2 }}
          className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-1.5 sm:space-y-2 transition-shadow hover:shadow-xs"
        >
          <p className="text-xs font-medium text-slate-500">Arus Kas Bersih</p>
          <p
            className={`text-lg sm:text-2xl font-bold font-mono truncate ${
              monthNetCashflow >= 0 ? 'text-teal-700' : 'text-red-600'
            }`}
          >
            <AnimatedRupiah value={monthNetCashflow} />
          </p>
          <p className="text-xs text-slate-500">
            {monthNetCashflow >= 0 ? 'Status: Surplus' : 'Status: Defisit'}
          </p>
        </motion.div>
      </section>

      {/* Onboarding Empty State */}
      {isBrandNew && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: EASE_OUT }}
          className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-5"
        >
          <div className="space-y-1.5 min-w-0 max-w-2xl">
            <h2 className="text-base font-semibold text-slate-900">
              Mulai Catat Keuangan Keluarga Anda
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Tambahkan rekening atau dompet sebagai sumber dana, catat pemasukan pertama, atau muat contoh data keluarga untuk langsung melihat ringkasan kategori rumah tangga.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onSeedSample}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-teal-700" />
              <span>{seeding ? 'Memuat Contoh...' : 'Muat Contoh Data'}</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onOpenNewSource}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Wallet className="w-4 h-4" />
              <span>Tambah Sumber Dana</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => onOpenNewTransaction('income')}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Catat Pemasukan</span>
            </motion.button>
          </div>
        </motion.section>
      )}

      {/* 2-Column Main Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 7 Cols: Interactive Donut + 9 Expense Categories */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.08, ease: EASE_OUT }}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between space-y-6"
        >
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Pengeluaran per Kategori
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {formatMonthLabel(monthKey)} · Sentuh grafik atau pos untuk lihat rincian
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('budgets')}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0 min-h-[40px] px-2"
            >
              Atur Anggaran
            </button>
          </div>

          <ExpenseDonutChart
            items={sortedForChart}
            totalExpense={monthExpenseTotal}
            onSelectCategory={onNavigateLedgerCategory}
          />

          <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
            {categoryTotals.map((item, idx) => {
              const barColor = EXPENSE_CATEGORY_COLORS[item.category] || '#0F766E';
              const hasBudget = item.limit > 0;
              const ratio = hasBudget ? Math.min((item.spent / item.limit) * 100, 100) : item.share;
              const overBudget = hasBudget && item.spent > item.limit;
              const scaleFactor = item.spent > 0 ? Math.max(ratio / 100, 0.02) : 0;

              return (
                <button
                  key={item.category}
                  type="button"
                  onClick={() => onNavigateLedgerCategory(item.category)}
                  className="w-full py-3 min-h-[48px] text-left hover:bg-slate-50/90 transition-colors rounded-lg px-2 -mx-2 group"
                >
                  <div className="flex items-center justify-between gap-4 text-sm">
                    <div className="min-w-0">
                      <span className="font-medium text-slate-900 group-hover:text-teal-700 transition-colors">
                        {item.category}
                      </span>
                      <span className="ml-2 text-xs text-slate-400 tabular-nums">
                        {item.count > 0 ? `${item.count}x` : 'Belum ada'}
                      </span>
                    </div>
                    <div className="text-right shrink-0 flex items-baseline gap-2.5">
                      <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                        {formatRupiah(item.spent)}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-slate-500 w-10 text-right">
                        {item.share.toFixed(0)}%
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: scaleFactor }}
                      transition={{ duration: 0.45, delay: 0.05 + idx * 0.02, ease: EASE_OUT }}
                      className="h-full w-full rounded-full origin-left"
                      style={{
                        backgroundColor: overBudget ? '#DC2626' : barColor,
                      }}
                    />
                  </div>

                  {hasBudget && (
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                      <span>Batas anggaran: {formatRupiah(item.limit)}</span>
                      <span className={overBudget ? 'text-red-600 font-medium' : 'text-slate-500'}>
                        {overBudget
                          ? `Melebihi ${formatRupiah(item.spent - item.limit)}`
                          : `Sisa ${formatRupiah(item.limit - item.spent)}`}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Right 5 Cols: Sumber Dana & Pemasukan */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: 0.12, ease: EASE_OUT }}
            className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Sumber Dana Keluarga</h2>
                <p className="text-xs text-slate-500 mt-0.5">Saldo terkini per rekening dan kas</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('sources')}
                className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0 min-h-[40px] px-2"
              >
                Kelola
              </button>
            </div>

            {sourceSummaries.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-sm text-slate-500">Belum ada sumber dana terdaftar.</p>
                <button
                  type="button"
                  onClick={onOpenNewSource}
                  className="px-4 py-2 min-h-[44px] text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors"
                >
                  + Tambah Rekening / Tunai
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {sourceSummaries.map((src) => (
                  <div key={src.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{src.name}</p>
                      <p className="text-xs text-slate-500">
                        {ACCOUNT_TYPE_LABELS[src.accountType]}
                      </p>
                    </div>
                    <p
                      className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                        src.currentBalance >= 0 ? 'text-slate-900' : 'text-red-600'
                      }`}
                    >
                      {formatRupiah(src.currentBalance)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: 0.16, ease: EASE_OUT }}
            className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 flex-1"
          >
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Rincian Pemasukan</h2>
                <p className="text-xs text-slate-500 mt-0.5">{formatMonthLabel(monthKey)}</p>
              </div>
              <button
                type="button"
                onClick={() => onOpenNewTransaction('income')}
                className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0 min-h-[40px] px-2"
              >
                + Tambah
              </button>
            </div>

            {incomeBreakdown.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <p className="text-sm text-slate-500">
                  Belum ada pemasukan tercatat di bulan ini.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {incomeBreakdown.map(([cat, amt]) => (
                  <div key={cat} className="py-2.5 flex items-center justify-between gap-4">
                    <span className="text-sm text-slate-700">{cat}</span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-emerald-700">
                      +{formatRupiah(amt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </div>
      </section>

      {/* Recent Transactions */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.2, ease: EASE_OUT }}
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Transaksi Terbaru · {formatMonthLabel(monthKey)}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('ledger')}
            className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0 min-h-[40px] px-2"
          >
            Lihat Semua
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="px-6 py-10 text-center space-y-3">
            <p className="text-sm text-slate-500">
              Belum ada transaksi pada bulan {formatMonthLabel(monthKey)}.
            </p>
            <button
              type="button"
              onClick={() => onOpenNewTransaction('expense')}
              className="px-4 py-2.5 min-h-[44px] text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
            >
              Catat Transaksi
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {recentTransactions.map((tx) => (
                <div key={tx.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {tx.description}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {tx.category} · {tx.fundingSourceName}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                        tx.type === 'income' ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatRupiah(tx.amount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono tabular-nums text-slate-400">
                      {formatShortDate(tx.transactionDate)} · {tx.memberName}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
                        aria-label={`Ubah ${tx.description}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTransaction(tx)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-red-600 rounded-lg transition-colors"
                        aria-label={`Hapus ${tx.description}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-6 whitespace-nowrap">Tanggal</th>
                    <th className="py-3 px-4">Keterangan & Detail</th>
                    <th className="py-3 px-4 whitespace-nowrap">Kategori</th>
                    <th className="py-3 px-4 whitespace-nowrap">Sumber Dana</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Nominal</th>
                    <th className="py-3 px-6 text-right whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {recentTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-6 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                        {formatShortDate(tx.transactionDate)}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{tx.description}</p>
                        <p className="text-xs text-slate-500">
                          {tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'} · {tx.memberName}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{tx.category}</td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {tx.fundingSourceName}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 font-mono font-semibold tabular-nums ${
                            tx.type === 'income' ? 'text-emerald-700' : 'text-red-600'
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
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            className="p-2 text-slate-400 hover:text-slate-700 rounded-md transition-colors"
                            aria-label={`Ubah ${tx.description}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx)}
                            className="p-2 text-slate-400 hover:text-red-600 rounded-md transition-colors"
                            aria-label={`Hapus ${tx.description}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </motion.section>
    </div>
  );
}
