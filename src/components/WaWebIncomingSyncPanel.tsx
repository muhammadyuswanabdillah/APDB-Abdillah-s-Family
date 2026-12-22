import { useCallback, useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Camera,
  Check,
  Loader2,
  MessageSquareText,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  formatRupiah,
  getTodayDateString,
  INCOME_CATEGORIES,
} from '../lib/constants';
import {
  ackWaWebIncoming,
  fetchWaWebIncoming,
  parseWaWebIncoming,
  WaIncomingQueueItem,
  WaParsedTxDraft,
} from '../lib/messagingHelper';
import { SUBTLE_HOVER_SPRING } from '../lib/motionPresets';
import { TransactionInput } from '../lib/firestoreService';
import { FundingSource } from '../types/finance';

interface WaWebIncomingSyncPanelProps {
  waConnected: boolean;
  fundingSources: FundingSource[];
  memberOptions: string[];
  onSaveBatchTransactions?: (items: TransactionInput[]) => Promise<number>;
}

export function WaWebIncomingSyncPanel({
  waConnected,
  fundingSources,
  memberOptions,
  onSaveBatchTransactions,
}: WaWebIncomingSyncPanelProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [queueItems, setQueueItems] = useState<WaIncomingQueueItem[]>([]);
  const [drafts, setDrafts] = useState<WaParsedTxDraft[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sendReplyOnParse, setSendReplyOnParse] = useState(true);
  const [testText, setTestText] = useState('');
  const [selectedSourceId, setSelectedSourceId] = useState(fundingSources[0]?.id || '');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedSourceId && fundingSources[0]?.id) {
      setSelectedSourceId(fundingSources[0].id);
    }
  }, [fundingSources, selectedSourceId]);

  const loadQueue = useCallback(async () => {
    setLoadingQueue(true);
    setErrorMsg(null);
    try {
      const res = await fetchWaWebIncoming();
      setQueueItems(res.items);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat antrean pesan WA.');
    } finally {
      setLoadingQueue(false);
    }
  }, []);

  useEffect(() => {
    if (waConnected) {
      void loadQueue();
    }
  }, [waConnected, loadQueue]);

  function matchSourceForHint(hint: string): FundingSource | undefined {
    if (hint) {
      const lower = hint.toLowerCase();
      const matched = fundingSources.find((s) => s.name.toLowerCase().includes(lower));
      if (matched) return matched;
    }
    return fundingSources.find((s) => s.id === selectedSourceId) || fundingSources[0];
  }

  async function handleParseQueue() {
    setParsing(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const res = await parseWaWebIncoming({
        todayDate: getTodayDateString(),
        sendConfirmReply: sendReplyOnParse,
        expenseCategories: [...EXPENSE_CATEGORIES],
        incomeCategories: [...INCOME_CATEGORIES],
      });
      setDrafts(res.drafts);
      if (res.drafts.length === 0) {
        setFeedback('Belum ada pesan masuk baru yang mengandung nominal transaksi.');
      } else {
        setFeedback(
          `${res.drafts.length} draf transaksi siap ditinjau (${res.mode === 'ai' ? 'AI' : 'Parser Cepat'}).`,
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses pesan WA.');
    } finally {
      setParsing(false);
    }
  }

  async function handleParseManualTest() {
    if (!testText.trim()) return;
    setParsing(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const res = await parseWaWebIncoming({
        todayDate: getTodayDateString(),
        manualText: testText.trim(),
        expenseCategories: [...EXPENSE_CATEGORIES],
        incomeCategories: [...INCOME_CATEGORIES],
      });
      if (res.drafts.length > 0) {
        setDrafts((prev) => [...res.drafts, ...prev]);
        setTestText('');
        setFeedback('Contoh chat WA berhasil diubah menjadi draf transaksi.');
      } else {
        setErrorMsg('Tulis nominal di pesan, misal: "beli bensin 50rb bca".');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca contoh pesan.');
    } finally {
      setParsing(false);
    }
  }

  async function handleSaveDrafts(itemsToSave: WaParsedTxDraft[]) {
    if (!onSaveBatchTransactions || itemsToSave.length === 0) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload: TransactionInput[] = itemsToSave.map((d) => {
        const src = matchSourceForHint(d.fundingSourceHint);
        return {
          type: d.type,
          category: d.category,
          amount: d.amount,
          fundingSourceId: src?.id || '',
          fundingSourceName: src?.name || d.fundingSourceHint || 'Tunai',
          description: d.description,
          transactionDate: d.transactionDate,
          memberName: memberOptions[0] || d.senderName || 'Ayah',
        };
      });
      const savedCount = await onSaveBatchTransactions(payload);
      const savedIds = itemsToSave.map((d) => d.id);
      const serverIds = savedIds.filter((id) => !id.startsWith('manual-'));
      if (serverIds.length > 0) {
        await ackWaWebIncoming({ ids: serverIds }).catch(() => {});
      }
      setDrafts((prev) => prev.filter((d) => !savedIds.includes(d.id)));
      setQueueItems((prev) => prev.filter((q) => !serverIds.includes(q.id)));
      setFeedback(`${savedCount} transaksi berhasil dicatat ke Buku Kas.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan transaksi ke Buku Kas.');
    } finally {
      setSaving(false);
    }
  }

  async function handleClearQueue() {
    setErrorMsg(null);
    try {
      await ackWaWebIncoming({ clearAll: true });
      setQueueItems([]);
      setDrafts([]);
      setFeedback('Antrean pesan masuk WA Web dikosongkan.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengosongkan antrean.');
    }
  }

  return (
    <div className="border-t border-line-subtle pt-5 mt-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-ink">
            Catat Transaksi 2-Arah via Chat WhatsApp
          </h4>
          <p className="text-xs text-ink-subtle mt-0.5">
            Balas chat ke nomor sendiri atau kirim <span className="font-mono">/catat beli bensin 50rb bca</span> maupun foto struk di WA, lalu tarik ke Buku Kas.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadQueue()}
            disabled={loadingQueue}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-line bg-surface hover:bg-surface-hover text-ink transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingQueue ? 'animate-spin' : ''}`} />
            <span>Cek Pesan ({queueItems.length})</span>
          </button>
          <button
            type="button"
            onClick={() => void handleParseQueue()}
            disabled={parsing || queueItems.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-brand text-white hover:bg-brand-hover transition-colors disabled:opacity-50"
          >
            {parsing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <MessageSquareText className="w-3.5 h-3.5" />
            )}
            <span>Ubah ke Draf Kas</span>
          </button>
        </div>
      </div>

      {/* Config Row */}
      {!waConnected && (
        <div className="px-3.5 py-2.5 rounded-lg bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
          <strong className="font-semibold">Sesi WhatsApp Web belum aktif.</strong>{' '}
          Karena penyimpanan server bersifat sementara (<em>ephemeral</em>), jika server baru saja restart atau tidur, Anda cukup memindai ulang QR di panel atas untuk mengaktifkan kembali sinkronisasi pesan 2-arah. Fitur uji baca teks manual di bawah tetap dapat digunakan sekarang.
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={sendReplyOnParse}
            onChange={(e) => setSendReplyOnParse(e.target.checked)}
            className="rounded border-line text-brand focus:ring-brand"
          />
          <span>Kirim balasan konfirmasi otomatis ke chat WA pengirim</span>
        </label>

        {fundingSources.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-ink-subtle">Rekening default:</span>
            <select
              value={selectedSourceId}
              onChange={(e) => setSelectedSourceId(e.target.value)}
              className="px-2.5 py-1 text-xs rounded-lg border border-line bg-surface text-ink"
            >
              {fundingSources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Quick Test / Manual Chat Parser */}
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={testText}
          onChange={(e) => setTestText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void handleParseManualTest();
            }
          }}
          placeholder='Uji baca pesan cepat: mis. "beli bensin 50rb bca" atau "gaji 8jt mandiri"'
          className="flex-1 px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-brand/30"
        />
        <motion.button
          type="button"
          whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
          onClick={() => void handleParseManualTest()}
          disabled={parsing || !testText.trim()}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-line bg-surface hover:bg-surface-hover text-ink transition-colors disabled:opacity-50 whitespace-nowrap"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Uji Parser</span>
        </motion.button>
      </div>

      {feedback && (
        <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">{feedback}</p>
      )}
      {errorMsg && (
        <p className="text-xs text-red-600 dark:text-red-400 font-medium">{errorMsg}</p>
      )}

      {/* Raw Incoming Queue Preview */}
      {queueItems.length > 0 && drafts.length === 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-ink-subtle">
            <span>Pesan menunggu diproses</span>
            <button
              type="button"
              onClick={() => void handleClearQueue()}
              className="text-red-600 dark:text-red-400 hover:underline inline-flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" />
              <span>Kosongkan</span>
            </button>
          </div>
          <ul className="divide-y divide-line-subtle border-y border-line-subtle">
            {queueItems.slice(0, 8).map((q) => (
              <li key={q.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <span className="font-medium text-ink">{q.senderName}</span>
                  <span className="mx-1.5 text-ink-subtle">·</span>
                  <span className="text-ink-muted truncate">{q.rawText}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 text-ink-subtle font-mono tabular-nums">
                  {q.hasImage && <Camera className="w-3.5 h-3.5 text-brand" aria-label="Lampiran struk" />}
                  <span>{q.dateHint}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Parsed Transaction Drafts */}
      {drafts.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink">
              Draf Siap Masuk Buku Kas ({drafts.length})
            </p>
            {onSaveBatchTransactions && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveDrafts(drafts)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-brand text-white hover:bg-brand-hover transition-colors disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>Simpan Semua ({drafts.length})</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-line-subtle border-y border-line-subtle">
            {drafts.map((d) => (
              <motion.div
                key={d.id}
                layout={!shouldReduceMotion}
                transition={SUBTLE_HOVER_SPRING}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-ink">{d.description}</span>
                    <span className="text-ink-subtle">·</span>
                    <span className="text-ink-muted">{d.category}</span>
                    {d.fundingSourceHint && (
                      <>
                        <span className="text-ink-subtle">·</span>
                        <span className="text-brand-ink">{d.fundingSourceHint}</span>
                      </>
                    )}
                  </div>
                  <p className="text-[11px] text-ink-subtle">
                    {d.transactionDate} · Sumber: {d.senderName}
                    {d.hasImage ? ' · Struk Foto' : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      d.type === 'income'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {d.type === 'income' ? '+' : '-'}
                    {formatRupiah(d.amount)}
                  </span>
                  {onSaveBatchTransactions && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveDrafts([d])}
                      className="px-2.5 py-1 text-xs font-medium rounded-md bg-brand-soft text-brand-ink hover:opacity-85 transition-opacity"
                    >
                      Catat
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDrafts((prev) => prev.filter((item) => item.id !== d.id))}
                    className="p-1 text-ink-subtle hover:text-red-600 dark:hover:text-red-400"
                    aria-label="Hapus draf"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
