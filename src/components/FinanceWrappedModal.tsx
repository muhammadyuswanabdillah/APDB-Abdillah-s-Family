import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flame,
  MessageSquareShare,
  PiggyBank,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { formatRupiah } from '../lib/constants';
import { buildMonthlyWrappedData, buildWrappedShareText } from '../lib/financeWrapped';
import {
  buildWaShareHref,
  fetchWaWebStatus,
  getSavedMessagingPrefs,
  sendWaWebMessage,
} from '../lib/messagingHelper';
import { SavingsGoal, SinkingFundEnvelope, TransactionItem } from '../types/finance';

interface FinanceWrappedModalProps {
  open: boolean;
  uid?: string;
  monthKey: string;
  familyName: string;
  transactions: TransactionItem[];
  goals: SavingsGoal[];
  sinkingFunds: SinkingFundEnvelope[];
  onClose: () => void;
}

const TOTAL_SLIDES = 6;

export function FinanceWrappedModal({
  open,
  uid = 'default',
  monthKey,
  familyName,
  transactions,
  goals,
  sinkingFunds,
  onClose,
}: FinanceWrappedModalProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const [waWebConnected, setWaWebConnected] = useState(false);
  const [sendingWa, setSendingWa] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<string | null>(null);

  const wrapped = useMemo(
    () =>
      buildMonthlyWrappedData({
        monthKey,
        familyName,
        transactions,
        goals,
        sinkingFunds,
      }),
    [monthKey, familyName, transactions, goals, sinkingFunds],
  );

  const shareText = useMemo(() => buildWrappedShareText(wrapped), [wrapped]);
  const prefs = useMemo(() => getSavedMessagingPrefs(uid), [uid, open]);
  const waHref = useMemo(
    () => buildWaShareHref(shareText, prefs.defaultWaPhone),
    [shareText, prefs.defaultWaPhone],
  );

  useEffect(() => {
    if (!open) return;
    setSlideIdx(0);
    setSendFeedback(null);
    let mounted = true;
    void fetchWaWebStatus()
      .then((st) => {
        if (mounted) setWaWebConnected(st.status === 'connected');
      })
      .catch(() => {
        if (mounted) setWaWebConnected(false);
      });
    return () => {
      mounted = false;
    };
  }, [open, monthKey]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        setSlideIdx((prev) => Math.min(TOTAL_SLIDES - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setSlideIdx((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  async function handleSendViaWaWeb() {
    setSendingWa(true);
    setSendFeedback(null);
    try {
      const res = await sendWaWebMessage({
        phone: prefs.defaultWaPhone,
        useSelf: prefs.waUseSelfChat,
        text: shareText,
      });
      setSendFeedback(`Kartu Wrapped terkirim ke WhatsApp Web (+${res.to || 'nomor tujuan'}).`);
    } catch (err) {
      setSendFeedback(err instanceof Error ? err.message : 'Gagal mengirim via WA Web.');
    } finally {
      setSendingWa(false);
    }
  }

  const slideThemeClass =
    slideIdx === 0
      ? 'from-slate-900 via-emerald-950 to-slate-950'
      : slideIdx === 1
        ? 'from-slate-900 via-sky-950 to-slate-950'
        : slideIdx === 2
          ? 'from-slate-900 via-teal-950 to-slate-950'
          : slideIdx === 3
            ? 'from-slate-900 via-amber-950 to-slate-950'
            : slideIdx === 4
              ? 'from-slate-900 via-indigo-950 to-slate-950'
              : 'from-slate-900 via-slate-800 to-slate-950';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-xl rounded-2xl border border-slate-700/70 bg-gradient-to-br ${slideThemeClass} text-white shadow-2xl overflow-hidden flex flex-col min-h-[520px] max-h-[90dvh]`}
          >
            {/* Story Progress Bars */}
            <div className="px-5 pt-4 pb-2 space-y-3 shrink-0">
              <div className="grid grid-cols-6 gap-1.5">
                {Array.from({ length: TOTAL_SLIDES }).map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Buka slide ${i + 1}`}
                    onClick={() => setSlideIdx(i)}
                    className="h-1.5 rounded-full bg-white/20 overflow-hidden cursor-pointer"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${
                        i < slideIdx
                          ? 'w-full bg-emerald-400'
                          : i === slideIdx
                            ? 'w-full bg-white'
                            : 'w-0 bg-transparent'
                      }`}
                    />
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                  <p className="text-xs font-medium text-slate-300 truncate">
                    Keuangan Wrapped · {wrapped.monthLabel} · {wrapped.familyName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup Keuangan Wrapped"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Slide Content Body */}
            <div className="flex-1 px-6 sm:px-8 py-4 flex flex-col justify-center overflow-y-auto">
              <AnimatePresence mode="wait">
                <motion.div
                  key={slideIdx}
                  initial={{ opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -14 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-5"
                >
                  {slideIdx === 0 && (
                    <div className="space-y-4">
                      <p className="text-xs font-medium text-emerald-300">
                        01. Kilas Balik Bulan Ini
                      </p>
                      <h3 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight text-balance">
                        {wrapped.txCount > 0
                          ? `${wrapped.txCount} Catatan Keuangan Tersimpan Rapi di ${wrapped.monthLabel}`
                          : `Belum Ada Catatan di ${wrapped.monthLabel}`}
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                        <div className="p-4 rounded-xl bg-white/8 border border-white/12 space-y-1">
                          <p className="text-xs text-slate-300">Total Pemasukan</p>
                          <p className="text-lg font-bold font-mono tabular-nums text-emerald-300">
                            {formatRupiah(wrapped.incomeTotal)}
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-white/8 border border-white/12 space-y-1">
                          <p className="text-xs text-slate-300">Total Pengeluaran</p>
                          <p className="text-lg font-bold font-mono tabular-nums text-amber-300">
                            {formatRupiah(wrapped.expenseTotal)}
                          </p>
                        </div>
                      </div>
                      <div className="p-4 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-300">Arus Kas Bersih Bulan Ini</span>
                        <span className="text-base font-bold font-mono tabular-nums text-white">
                          {formatRupiah(wrapped.netCashflow)}
                        </span>
                      </div>
                    </div>
                  )}

                  {slideIdx === 1 && (
                    <div className="space-y-4">
                      <p className="text-xs font-medium text-sky-300">
                        02. Pos Paling Sering Muncul
                      </p>
                      <h3 className="text-2xl font-bold tracking-tight leading-tight text-balance">
                        {wrapped.topFrequencyCategories[0]
                          ? `"${wrapped.topFrequencyCategories[0].category}" Muncul ${wrapped.topFrequencyCategories[0].count} Kali`
                          : 'Belum Ada Pengeluaran Tercatat'}
                      </h3>
                      <div className="space-y-2.5 pt-1">
                        {wrapped.topFrequencyCategories.length > 0 ? (
                          wrapped.topFrequencyCategories.map((cat, idx) => (
                            <div
                              key={cat.category}
                              className="p-3.5 rounded-xl bg-white/8 border border-white/12 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-white truncate">
                                  #{idx + 1} {cat.category}
                                </p>
                                <p className="text-xs text-slate-300 tabular-nums">
                                  Frekuensi: {cat.count} transaksi
                                </p>
                              </div>
                              <span className="text-sm font-mono font-bold tabular-nums text-sky-300 shrink-0">
                                {formatRupiah(cat.amount)}
                              </span>
                            </div>
                          ))
                        ) : (
                          <p className="text-sm text-slate-300">
                            Catat transaksi pengeluaran agar peringkat kategori muncul di sini.
                          </p>
                        )}
                      </div>
                      {wrapped.topAmountCategory && (
                        <p className="text-xs text-slate-300">
                          Nominal pengeluaran terbesar: <strong>{wrapped.topAmountCategory.category}</strong> ({formatRupiah(wrapped.topAmountCategory.amount)}).
                        </p>
                      )}
                    </div>
                  )}

                  {slideIdx === 2 && (
                    <div className="space-y-4">
                      <p className="text-xs font-medium text-teal-300">
                        03. Ritme & Hari Paling Hemat
                      </p>
                      <h3 className="text-2xl font-bold tracking-tight leading-tight text-balance">
                        {wrapped.quietestWeekday
                          ? `Hari ${wrapped.quietestWeekday.label} Jadi Hari Paling Hemat`
                          : 'Analisis Hari Hemat Keluarga'}
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-4 rounded-xl bg-white/8 border border-white/12 space-y-1">
                          <div className="flex items-center gap-1.5 text-xs text-teal-300">
                            <Flame className="w-3.5 h-3.5" />
                            <span>Hari Tanpa Pengeluaran</span>
                          </div>
                          <p className="text-2xl font-bold font-mono tabular-nums text-white">
                            {wrapped.noSpendDayCount} hari
                          </p>
                          <p className="text-xs text-slate-300">di bulan {wrapped.monthLabel}</p>
                        </div>
                        <div className="p-4 rounded-xl bg-white/8 border border-white/12 space-y-1">
                          <div className="flex items-center gap-1.5 text-xs text-slate-300">
                            <Calendar className="w-3.5 h-3.5" />
                            <span>Hari Paling Ramai</span>
                          </div>
                          <p className="text-lg font-bold text-white">
                            {wrapped.busiestWeekday?.label || '-'}
                          </p>
                          <p className="text-xs font-mono tabular-nums text-amber-300">
                            {wrapped.busiestWeekday
                              ? formatRupiah(wrapped.busiestWeekday.total)
                              : 'Rp 0'}
                          </p>
                        </div>
                      </div>
                      {wrapped.peakHourWindow && (
                        <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-200">
                          Jam paling sering mencatat pengeluaran: <strong className="font-mono">{wrapped.peakHourWindow}</strong>.
                        </div>
                      )}
                    </div>
                  )}

                  {slideIdx === 3 && (
                    <div className="space-y-4">
                      <p className="text-xs font-medium text-amber-300">
                        04. Dibanding {wrapped.prevMonthLabel}
                      </p>
                      <h3 className="text-2xl font-bold tracking-tight leading-tight text-balance">
                        {wrapped.expenseDeltaPct === null
                          ? `Belum Ada Data Pembanding di ${wrapped.prevMonthLabel}`
                          : wrapped.expenseDeltaPct <= 0
                            ? `Lebih Hemat ${Math.abs(wrapped.expenseDeltaPct)}% Dari Bulan Lalu`
                            : `Pengeluaran Naik ${wrapped.expenseDeltaPct}% Dari Bulan Lalu`}
                      </h3>
                      <div className="p-4 rounded-xl bg-white/8 border border-white/12 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs text-slate-300">Selisih Pengeluaran</p>
                          <p className="text-xl font-bold font-mono tabular-nums text-white">
                            {wrapped.expenseDeltaAmount >= 0 ? '+' : '-'}
                            {formatRupiah(Math.abs(wrapped.expenseDeltaAmount))}
                          </p>
                        </div>
                        {wrapped.expenseDeltaAmount <= 0 ? (
                          <ArrowDownRight className="w-7 h-7 text-emerald-400 shrink-0" />
                        ) : (
                          <ArrowUpRight className="w-7 h-7 text-amber-400 shrink-0" />
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
                          <p className="text-slate-300">Pos Paling Berhasil Dihemat</p>
                          <p className="font-semibold text-emerald-300">
                            {wrapped.biggestSavingCategory
                              ? `${wrapped.biggestSavingCategory.category} (-${formatRupiah(wrapped.biggestSavingCategory.savedAmount)})`
                              : 'Belum ada penurunan pos'}
                          </p>
                        </div>
                        <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
                          <p className="text-slate-300">Pos Dengan Kenaikan Tertinggi</p>
                          <p className="font-semibold text-amber-300">
                            {wrapped.biggestIncreaseCategory
                              ? `${wrapped.biggestIncreaseCategory.category} (+${formatRupiah(wrapped.biggestIncreaseCategory.addedAmount)})`
                              : 'Tidak ada kenaikan pos'}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {slideIdx === 4 && (
                    <div className="space-y-4">
                      <p className="text-xs font-medium text-indigo-300">
                        05. Apresiasi Progres Tabungan
                      </p>
                      <h3 className="text-2xl font-bold tracking-tight leading-tight text-balance">
                        {wrapped.appreciationHeadline}
                      </h3>
                      <p className="text-sm text-slate-200 leading-relaxed">
                        {wrapped.appreciationNote}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div className="p-4 rounded-xl bg-white/8 border border-white/12 space-y-1">
                          <div className="flex items-center gap-1.5 text-xs text-indigo-300">
                            <PiggyBank className="w-3.5 h-3.5" />
                            <span>Tabungan Impian Terkumpul</span>
                          </div>
                          <p className="text-lg font-bold font-mono tabular-nums text-white">
                            {formatRupiah(wrapped.totalGoalSaved)}
                          </p>
                          {wrapped.topGoalTitle && (
                            <p className="text-xs text-slate-300 truncate">
                              Terbesar: {wrapped.topGoalTitle}
                            </p>
                          )}
                        </div>
                        <div className="p-4 rounded-xl bg-white/8 border border-white/12 space-y-1">
                          <div className="flex items-center gap-1.5 text-xs text-emerald-300">
                            <BarChart3 className="w-3.5 h-3.5" />
                            <span>Saving Rate & Sinking Fund</span>
                          </div>
                          <p className="text-lg font-bold font-mono tabular-nums text-white">
                            {wrapped.savingRatePct}% · {formatRupiah(wrapped.totalSinkingSaved)}
                          </p>
                          <p className="text-xs text-slate-300">cadangan masa depan</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {slideIdx === 5 && (
                    <div className="space-y-4">
                      <p className="text-xs font-medium text-emerald-300">
                        06. Kartu Ringkas Siap Bagikan
                      </p>
                      <div className="p-4 rounded-xl bg-white/8 border border-white/15 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-white">
                            {wrapped.familyName} · {wrapped.monthLabel}
                          </span>
                          <Award className="w-4 h-4 text-amber-400 shrink-0" />
                        </div>
                        <pre className="whitespace-pre-wrap font-sans text-xs text-slate-200 leading-relaxed">
                          {shareText}
                        </pre>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        {waWebConnected && (
                          <button
                            type="button"
                            disabled={sendingWa}
                            onClick={handleSendViaWaWeb}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>{sendingWa ? 'Mengirim...' : 'Kirim ke WhatsApp Web'}</span>
                          </button>
                        )}

                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-slate-900 bg-white hover:bg-slate-100 rounded-lg"
                        >
                          <MessageSquareShare className="w-3.5 h-3.5" />
                          <span>Bagikan via WhatsApp</span>
                        </a>

                        <button
                          type="button"
                          onClick={handleCopy}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[40px] text-xs font-medium text-white bg-white/10 hover:bg-white/20 rounded-lg"
                        >
                          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copied ? 'Tersalin' : 'Salin Teks'}</span>
                        </button>
                      </div>

                      {sendFeedback && (
                        <p className="text-xs text-emerald-300 font-medium">{sendFeedback}</p>
                      )}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Footer Navigation */}
            <div className="px-6 py-4 border-t border-white/10 flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                disabled={slideIdx === 0}
                onClick={() => setSlideIdx((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1 px-3.5 py-2 min-h-[40px] text-xs font-medium text-white bg-white/10 hover:bg-white/20 rounded-lg disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Sebelumnya</span>
              </button>

              <span className="text-xs font-mono tabular-nums text-slate-300">
                {slideIdx + 1} / {TOTAL_SLIDES}
              </span>

              {slideIdx < TOTAL_SLIDES - 1 ? (
                <button
                  type="button"
                  onClick={() => setSlideIdx((p) => Math.min(TOTAL_SLIDES - 1, p + 1))}
                  className="inline-flex items-center gap-1 px-4 py-2 min-h-[40px] text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg"
                >
                  <span>Lanjut</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-1 px-4 py-2 min-h-[40px] text-xs font-semibold text-slate-950 bg-white hover:bg-slate-100 rounded-lg"
                >
                  <span>Selesai</span>
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
