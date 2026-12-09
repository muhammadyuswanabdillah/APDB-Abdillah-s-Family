import { FormEvent, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  FAMILY_MEMBERS,
  getTodayDateString,
  INCOME_CATEGORIES,
  SCHEMA_LIMITS,
} from '../lib/constants';
import { FundingSource, TransactionItem, TransactionType } from '../types/finance';
import { TransactionInput } from '../lib/firestoreService';

interface TransactionModalProps {
  open: boolean;
  editingTransaction: TransactionItem | null;
  defaultType?: TransactionType;
  fundingSources: FundingSource[];
  onClose: () => void;
  onSave: (input: TransactionInput) => Promise<void>;
}

export function TransactionModal({
  open,
  editingTransaction,
  defaultType = 'expense',
  fundingSources,
  onClose,
  onSave,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>('expense');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [amountInput, setAmountInput] = useState('');
  const [fundingSourceId, setFundingSourceId] = useState('');
  const [description, setDescription] = useState('');
  const [transactionDate, setTransactionDate] = useState(getTodayDateString());
  const [memberName, setMemberName] = useState<string>('Bersama');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingTransaction) {
      setType(editingTransaction.type);
      setCategory(editingTransaction.category);
      setAmountInput(String(editingTransaction.amount));
      const stillExists = fundingSources.some((s) => s.id === editingTransaction.fundingSourceId);
      setFundingSourceId(stillExists ? editingTransaction.fundingSourceId : '');
      setDescription(editingTransaction.description);
      setTransactionDate(editingTransaction.transactionDate);
      setMemberName(editingTransaction.memberName || 'Bersama');
    } else {
      const nextType = defaultType;
      setType(nextType);
      setCategory(nextType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
      setAmountInput('');
      setFundingSourceId(fundingSources[0]?.id || '');
      setDescription('');
      setTransactionDate(getTodayDateString());
      setMemberName('Bersama');
    }
    setErrorMsg(null);
  }, [open, editingTransaction, defaultType, fundingSources]);

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  function handleTypeSwitch(nextType: TransactionType) {
    setType(nextType);
    const list = nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!list.includes(category as never)) {
      setCategory(list[0]);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amountInput.replace(/[^\d]/g, '') || '0');
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      setErrorMsg('Nominal harus lebih besar dari Rp 0.');
      return;
    }
    if (!SCHEMA_LIMITS.DATE_PATTERN.test(transactionDate)) {
      setErrorMsg('Format tanggal tidak valid.');
      return;
    }

    const selectedSource = fundingSources.find((s) => s.id === fundingSourceId);
    const sourceIdToSave = selectedSource ? selectedSource.id : '';
    const sourceNameToSave = selectedSource ? selectedSource.name : 'Kas Umum';
    const trimmedDesc = description.trim() || category;

    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave({
        type,
        category,
        amount: numericAmount,
        fundingSourceId: sourceIdToSave,
        fundingSourceName: sourceNameToSave,
        description: trimmedDesc.slice(0, SCHEMA_LIMITS.DESCRIPTION_MAX),
        transactionDate,
        memberName: memberName.trim().slice(0, SCHEMA_LIMITS.MEMBER_MAX) || 'Bersama',
      });
      onClose();
    } catch (error) {
      console.error(error);
      setErrorMsg('Gagal menyimpan transaksi. Silakan coba lagi.');
    } finally {
      setSaving(false);
    }
  }

  const formattedPreview = amountInput
    ? new Intl.NumberFormat('id-ID').format(Number(amountInput.replace(/[^\d]/g, '') || '0'))
    : '';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-0 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl max-w-lg w-full max-h-[92dvh] overflow-y-auto p-5 sm:p-6 space-y-5 shadow-xl"
          >
            <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto sm:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3 sm:pb-4">
              <h3 className="text-base font-semibold text-slate-900">
                {editingTransaction ? 'Ubah Transaksi' : 'Catat Transaksi Keluarga'}
              </h3>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-600 rounded-lg transition-colors"
                aria-label="Tutup"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="relative grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    ['expense', 'Pengeluaran', 'Pengeluaran'],
                    ['income', 'Pemasukan / Sumber Dana', 'Pemasukan'],
                  ] as const
                ).map(([itemType, label, mobileLabel]) => {
                  const active = type === itemType;
                  return (
                    <button
                      key={itemType}
                      type="button"
                      onClick={() => handleTypeSwitch(itemType)}
                      className={`relative z-10 py-2.5 px-2.5 sm:px-3 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                        active ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="txTypePill"
                          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                          className="absolute inset-0 bg-white rounded-md shadow-xs -z-10"
                        />
                      )}
                      <span className="sm:hidden">{mobileLabel}</span>
                      <span className="hidden sm:inline">{label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="tx-category" className="block text-xs font-medium text-slate-700">
                  {type === 'income' ? 'Kategori Pemasukan' : 'Kategori Pengeluaran'}
                </label>
                <select
                  id="tx-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="tx-amount" className="block text-xs font-medium text-slate-700">
                    Nominal (Rp)
                  </label>
                  <input
                    id="tx-amount"
                    type="text"
                    inputMode="numeric"
                    value={formattedPreview}
                    onChange={(e) => setAmountInput(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Contoh: 250.000"
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="tx-date" className="block text-xs font-medium text-slate-700">
                    Tanggal
                  </label>
                  <input
                    id="tx-date"
                    type="date"
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="tx-source" className="block text-xs font-medium text-slate-700">
                    {type === 'income' ? 'Masuk ke Sumber Dana' : 'Diambil dari Sumber Dana'}
                  </label>
                  <select
                    id="tx-source"
                    value={fundingSourceId}
                    onChange={(e) => setFundingSourceId(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  >
                    <option value="">Kas Umum (Tanpa Rekening)</option>
                    {fundingSources.map((src) => (
                      <option key={src.id} value={src.id}>
                        {src.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="tx-member" className="block text-xs font-medium text-slate-700">
                    Dicatat oleh / Untuk
                  </label>
                  <select
                    id="tx-member"
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  >
                    {FAMILY_MEMBERS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="tx-desc" className="block text-xs font-medium text-slate-700">
                  Keterangan
                </label>
                <input
                  id="tx-desc"
                  type="text"
                  maxLength={SCHEMA_LIMITS.DESCRIPTION_MAX}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    type === 'income'
                      ? 'Contoh: Gaji bulanan atau bonus proyek'
                      : 'Contoh: Belanja mingguan, isi bensin, tiket KRL'
                  }
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>

              {errorMsg && (
                <p className="text-xs font-medium text-red-600" role="alert">
                  {errorMsg}
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={saving}
                  className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Batal
                </button>
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.98 }}
                  disabled={saving}
                  className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Transaksi'}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
