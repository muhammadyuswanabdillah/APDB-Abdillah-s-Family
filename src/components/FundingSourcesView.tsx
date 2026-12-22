import { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRightLeft,
  BellRing,
  CheckCircle2,
  Pencil,
  Plus,
  Scale,
  Trash2,
  Wallet,
} from 'lucide-react';
import { ACCOUNT_TYPE_LABELS, formatRupiah, formatShortDate } from '../lib/constants';
import { computeFundingSourceStats } from '../lib/transfersStorage';
import { FundingSource, TransactionItem, TransferRecord } from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';
import { TransactionPrefill } from './TransactionModal';

interface FundingSourcesViewProps {
  fundingSources: FundingSource[];
  transactions: TransactionItem[];
  transfers: TransferRecord[];
  lowBalanceThresholds?: Record<string, number>;
  onSaveLowBalanceThreshold?: (sourceId: string, amount: number) => void;
  onOpenNewSource: () => void;
  onOpenTransfer: () => void;
  onEditSource: (source: FundingSource) => void;
  onDeleteSource: (source: FundingSource) => void;
  onDeleteTransfer: (id: string) => void;
  onReconcileAdjustment?: (prefill: TransactionPrefill) => void;
}

export function FundingSourcesView({
  fundingSources,
  transactions,
  transfers,
  lowBalanceThresholds,
  onSaveLowBalanceThreshold,
  onOpenNewSource,
  onOpenTransfer,
  onEditSource,
  onDeleteSource,
  onDeleteTransfer,
  onReconcileAdjustment,
}: FundingSourcesViewProps) {
  const [reconcileSourceId, setReconcileSourceId] = useState<string | null>(null);
  const [actualBalanceInput, setActualBalanceInput] = useState('');
  const [thresholdSourceId, setThresholdSourceId] = useState<string | null>(null);
  const [thresholdInput, setThresholdInput] = useState('');

  const enrichedSources = fundingSources.map((src) => ({
    ...src,
    ...computeFundingSourceStats(src, transactions, transfers),
  }));

  const totalCurrentAll = enrichedSources.reduce((s, x) => s + x.currentBalance, 0);

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden bg-gradient-to-br from-hero-from via-hero-via to-hero-to text-white rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <p className="text-xs font-medium text-white/80">Total Akumulasi Sumber Dana Terdaftar</p>
          <p className="text-2xl font-bold font-mono">
            <AnimatedRupiah value={totalCurrentAll} />
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {fundingSources.length >= 2 && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onOpenTransfer}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-white/15 border border-white/25 rounded-lg hover:bg-white/25 transition-colors whitespace-nowrap"
            >
              <ArrowRightLeft className="w-4 h-4" />
              <span>Transfer Saldo</span>
            </motion.button>
          )}
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onOpenNewSource}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Sumber Dana</span>
          </motion.button>
        </div>
      </section>

      {enrichedSources.length === 0 ? (
        <section className="bg-surface border border-line rounded-xl p-12 text-center space-y-3">
          <Wallet className="w-8 h-8 text-ink-subtle mx-auto" />
          <h3 className="text-base font-semibold text-ink">Belum Ada Sumber Dana</h3>
          <p className="text-sm text-ink-subtle max-w-md mx-auto">
            Catat rekening bank, dompet tunai, atau tabungan keluarga untuk memantau keluar masuknya dana dari masing-masing sumber.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onOpenNewSource}
              className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors"
            >
              Buat Sumber Dana Pertama
            </button>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {enrichedSources.map((src, idx) => {
            const isReconciling = reconcileSourceId === src.id;
            const isEditingThreshold = thresholdSourceId === src.id;
            const minThreshold = lowBalanceThresholds?.[src.id] ?? 0;
            const isLowBalance = minThreshold > 0 && src.currentBalance >= 0 && src.currentBalance <= minThreshold;
            const parsedActual =
              actualBalanceInput.trim() !== ''
                ? Number(actualBalanceInput.replace(/[^\d]/g, '') || '0')
                : null;
            const diff = parsedActual !== null ? parsedActual - src.currentBalance : null;

            return (
              <motion.div
                key={src.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
                whileHover={{ y: -2 }}
                className="bg-surface border border-line rounded-xl p-5 flex flex-col justify-between space-y-5 transition-shadow hover:shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-ink truncate">{src.name}</h3>
                    <p className="text-xs text-ink-subtle mt-0.5">
                      {ACCOUNT_TYPE_LABELS[src.accountType]} · {src.txCount} mutasi
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {onSaveLowBalanceThreshold && (
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditingThreshold) {
                            setThresholdSourceId(null);
                            setThresholdInput('');
                          } else {
                            setReconcileSourceId(null);
                            setActualBalanceInput('');
                            setThresholdSourceId(src.id);
                            setThresholdInput(minThreshold > 0 ? String(minThreshold) : '');
                          }
                        }}
                        className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg transition-colors ${
                          isEditingThreshold || isLowBalance
                            ? 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40'
                            : minThreshold > 0
                              ? 'text-brand-ink bg-brand-soft/60'
                              : 'text-ink-subtle hover:text-ink'
                        }`}
                        title="Atur batas minimum saldo menipis"
                        aria-label={`Atur batas saldo ${src.name}`}
                      >
                        <BellRing className="w-4 h-4" />
                      </button>
                    )}
                    {onReconcileAdjustment && (
                      <button
                        type="button"
                        onClick={() => {
                          if (isReconciling) {
                            setReconcileSourceId(null);
                            setActualBalanceInput('');
                          } else {
                            setThresholdSourceId(null);
                            setThresholdInput('');
                            setReconcileSourceId(src.id);
                            setActualBalanceInput(String(Math.max(0, Math.round(src.currentBalance))));
                          }
                        }}
                        className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg transition-colors ${
                          isReconciling
                            ? 'text-brand-ink bg-brand-soft'
                            : 'text-ink-subtle hover:text-ink'
                        }`}
                        title="Cocokkan saldo nyata m-banking / dompet"
                        aria-label={`Cocokkan saldo ${src.name}`}
                      >
                        <Scale className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditSource(src)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg transition-colors"
                      aria-label={`Ubah ${src.name}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSource(src)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors"
                      aria-label={`Hapus ${src.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <p className="text-xs text-ink-subtle">Saldo Saat Ini</p>
                  <p
                    className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${
                      src.currentBalance < 0
                        ? 'text-red-600 dark:text-red-400'
                        : isLowBalance
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-ink'
                    }`}
                  >
                    {formatRupiah(src.currentBalance)}
                  </p>
                  {minThreshold > 0 && (
                    <p
                      className={`mt-1.5 flex items-center gap-1.5 text-[11px] font-medium ${
                        isLowBalance
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-ink-subtle'
                      }`}
                    >
                      {isLowBalance ? (
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <BellRing className="w-3 h-3 shrink-0" />
                      )}
                      <span>
                        Batas minimum {formatRupiah(minThreshold)}
                        {isLowBalance ? ' · Saldo menipis' : ''}
                      </span>
                    </p>
                  )}
                </div>

                {isEditingThreshold && onSaveLowBalanceThreshold && (
                  <div className="p-3 rounded-lg bg-surface-muted/70 border border-line space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">Pengingat Saldo Menipis</span>
                      <button
                        type="button"
                        onClick={() => {
                          setThresholdSourceId(null);
                          setThresholdInput('');
                        }}
                        className="text-ink-subtle hover:text-ink min-h-[28px]"
                      >
                        Tutup
                      </button>
                    </div>
                    <p className="text-[11px] text-ink-subtle leading-relaxed">
                      Muncul di ikon lonceng jika saldo menyentuh atau turun di bawah batas ini.
                    </p>
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label={`Batas saldo minimum ${src.name}`}
                      value={
                        thresholdInput
                          ? new Intl.NumberFormat('id-ID').format(
                              Number(thresholdInput.replace(/[^\d]/g, '') || '0'),
                            )
                          : ''
                      }
                      onChange={(e) => setThresholdInput(e.target.value.replace(/[^\d]/g, ''))}
                      placeholder="Contoh: 500.000 (kosongkan untuk nonaktif)"
                      className="w-full px-2.5 py-2 min-h-[40px] text-xs font-mono tabular-nums bg-surface border border-line rounded-md text-ink"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const parsed = Number(thresholdInput.replace(/[^\d]/g, '') || '0');
                          onSaveLowBalanceThreshold(src.id, parsed);
                          setThresholdSourceId(null);
                          setThresholdInput('');
                        }}
                        className="flex-1 px-3 py-2 min-h-[38px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-md transition-colors"
                      >
                        Simpan Batas
                      </button>
                      {minThreshold > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            onSaveLowBalanceThreshold(src.id, 0);
                            setThresholdSourceId(null);
                            setThresholdInput('');
                          }}
                          className="px-3 py-2 min-h-[38px] text-xs font-medium text-ink-muted bg-surface border border-line hover:bg-surface-hover rounded-md transition-colors"
                        >
                          Matikan
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {isReconciling && onReconcileAdjustment && (
                  <div className="p-3 rounded-lg bg-surface-muted/70 border border-line space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">Cocokkan Saldo Nyata</span>
                      <button
                        type="button"
                        onClick={() => {
                          setReconcileSourceId(null);
                          setActualBalanceInput('');
                        }}
                        className="text-ink-subtle hover:text-ink"
                      >
                        Tutup
                      </button>
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label={`Saldo nyata ${src.name}`}
                      value={
                        actualBalanceInput
                          ? new Intl.NumberFormat('id-ID').format(
                              Number(actualBalanceInput.replace(/[^\d]/g, '') || '0'),
                            )
                          : ''
                      }
                      onChange={(e) => setActualBalanceInput(e.target.value.replace(/[^\d]/g, ''))}
                      placeholder="Masukkan saldo asli m-banking..."
                      className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-surface border border-line rounded-md text-ink"
                    />
                    {diff !== null && diff === 0 && (
                      <p className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Saldo cocok! Tidak ada selisih.
                      </p>
                    )}
                    {diff !== null && diff !== 0 && (
                      <div className="space-y-2">
                        <p className="text-ink-muted">
                          Selisih:{' '}
                          <strong
                            className={`font-mono tabular-nums ${
                              diff > 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {diff > 0 ? '+' : ''}
                            {formatRupiah(diff)}
                          </strong>
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            onReconcileAdjustment({
                              type: diff > 0 ? 'income' : 'expense',
                              category: diff > 0 ? 'Sumber Dana Lainnya' : 'Keperluan Rumah Tangga',
                              amount: Math.abs(diff),
                              fundingSourceId: src.id,
                              description: `Penyesuaian saldo ${src.name} (${
                                diff > 0 ? 'bunga / selisih lebih' : 'biaya admin / selisih kurang'
                              })`,
                            });
                            setReconcileSourceId(null);
                            setActualBalanceInput('');
                          }}
                          className="w-full px-3 py-2 text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-md transition-colors"
                        >
                          Catat Penyesuaian {diff > 0 ? 'Pemasukan' : 'Pengeluaran'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-3 border-t border-line-subtle grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <p className="text-ink-subtle">Saldo Awal</p>
                    <p className="font-mono tabular-nums text-ink-muted font-medium mt-0.5">
                      {formatRupiah(src.initialBalance)}
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-subtle">Masuk</p>
                    <p className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium mt-0.5">
                      +{formatRupiah(src.totalIn + src.transferIn)}
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-subtle">Keluar</p>
                    <p className="font-mono tabular-nums text-red-600 dark:text-red-400 font-medium mt-0.5">
                      -{formatRupiah(src.totalOut + src.transferOut)}
                    </p>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </section>
      )}

      {transfers.length > 0 && (
        <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-3">
            <div>
              <h3 className="text-base font-semibold text-ink">
                Riwayat Transfer Antar Sumber Dana
              </h3>
              <p className="text-xs text-ink-subtle">
                Mutasi pindah saldo antar rekening/dompet tanpa memengaruhi total pengeluaran bulanan.
              </p>
            </div>
            {fundingSources.length >= 2 && (
              <button
                type="button"
                onClick={onOpenTransfer}
                className="text-xs font-medium text-brand-ink hover:underline whitespace-nowrap"
              >
                + Transfer Baru
              </button>
            )}
          </div>

          <div className="divide-y divide-line-subtle">
            {transfers.map((tr) => (
              <div key={tr.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-ink truncate">
                    {tr.fromSourceName} → {tr.toSourceName}
                  </p>
                  <p className="text-xs text-ink-subtle truncate">
                    {formatShortDate(tr.transferDate)} · {tr.memberName} · {tr.notes}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono font-semibold tabular-nums text-ink">
                    {formatRupiah(tr.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteTransfer(tr.id)}
                    className="p-2 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg"
                    aria-label={`Hapus transfer ${tr.notes}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
