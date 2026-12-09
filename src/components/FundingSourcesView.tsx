import { motion } from 'motion/react';
import { Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import { ACCOUNT_TYPE_LABELS, formatRupiah } from '../lib/constants';
import { FundingSource, TransactionItem } from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';

interface FundingSourcesViewProps {
  fundingSources: FundingSource[];
  transactions: TransactionItem[];
  onOpenNewSource: () => void;
  onEditSource: (source: FundingSource) => void;
  onDeleteSource: (source: FundingSource) => void;
}

export function FundingSourcesView({
  fundingSources,
  transactions,
  onOpenNewSource,
  onEditSource,
  onDeleteSource,
}: FundingSourcesViewProps) {
  const enrichedSources = fundingSources.map((src) => {
    const totalIn = transactions
      .filter((t) => t.fundingSourceId === src.id && t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const totalOut = transactions
      .filter((t) => t.fundingSourceId === src.id && t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const txCount = transactions.filter((t) => t.fundingSourceId === src.id).length;
    return {
      ...src,
      totalIn,
      totalOut,
      txCount,
      currentBalance: src.initialBalance + totalIn - totalOut,
    };
  });

  const totalCurrentAll = enrichedSources.reduce((s, x) => s + x.currentBalance, 0);

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-800 text-white rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <p className="text-xs font-medium text-teal-100">Total Akumulasi Sumber Dana Terdaftar</p>
          <p className="text-2xl font-bold font-mono">
            <AnimatedRupiah value={totalCurrentAll} />
          </p>
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={onOpenNewSource}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-teal-900 bg-white rounded-lg hover:bg-teal-50 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Sumber Dana</span>
        </motion.button>
      </section>

      {enrichedSources.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <Wallet className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-base font-semibold text-slate-900">Belum Ada Sumber Dana</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Catat rekening bank, dompet tunai, atau tabungan keluarga untuk memantau keluar masuknya dana dari masing-masing sumber.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onOpenNewSource}
              className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
            >
              Buat Sumber Dana Pertama
            </button>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {enrichedSources.map((src, idx) => (
            <motion.div
              key={src.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
              whileHover={{ y: -2 }}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-5 transition-shadow hover:shadow-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-slate-900 truncate">{src.name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {ACCOUNT_TYPE_LABELS[src.accountType]} · {src.txCount} transaksi
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEditSource(src)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
                    aria-label={`Ubah ${src.name}`}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSource(src)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-red-600 rounded-lg transition-colors"
                    aria-label={`Hapus ${src.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div>
                <p className="text-xs text-slate-500">Saldo Saat Ini</p>
                <p
                  className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${
                    src.currentBalance >= 0 ? 'text-slate-900' : 'text-red-600'
                  }`}
                >
                  {formatRupiah(src.currentBalance)}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <p className="text-slate-400">Saldo Awal</p>
                  <p className="font-mono tabular-nums text-slate-700 font-medium mt-0.5">
                    {formatRupiah(src.initialBalance)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Masuk</p>
                  <p className="font-mono tabular-nums text-emerald-700 font-medium mt-0.5">
                    +{formatRupiah(src.totalIn)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Keluar</p>
                  <p className="font-mono tabular-nums text-red-600 font-medium mt-0.5">
                    -{formatRupiah(src.totalOut)}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </section>
      )}
    </div>
  );
}
