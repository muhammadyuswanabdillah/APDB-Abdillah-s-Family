import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Loader2,
  Mic,
  Pencil,
  ReceiptText,
  ScanLine,
  Sparkles,
  Square,
  Wand2,
  X,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  EXPENSE_CATEGORIES,
  FAMILY_MEMBERS,
  formatRupiah,
  formatShortDate,
  getTodayDateString,
  INCOME_CATEGORIES,
  SCHEMA_LIMITS,
} from '../lib/constants';
import { TransactionInput } from '../lib/firestoreService';
import { FundingSource, TransactionType } from '../types/finance';
import { ScannedLineItem, TransactionPrefill } from './TransactionModal';

interface QuickAiEntryBarProps {
  fundingSources: FundingSource[];
  memberOptions?: string[];
  isCompact?: boolean;
  onOpenPrefilledTransaction: (prefill: TransactionPrefill) => void;
  onQuickSaveTransaction?: (input: TransactionInput) => Promise<void>;
}

interface ParsedAiResponse {
  type?: TransactionType;
  category?: string;
  subCategory?: string;
  tags?: string[];
  amount?: number;
  transactionDate?: string;
  merchant?: string;
  description?: string;
  confidenceNote?: string;
  items?: ScannedLineItem[];
  transcript?: string;
  fundingSourceName?: string;
  memberName?: string;
  error?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const QUICK_EXAMPLES = [
  'Beli token listrik 200rb',
  'Isi bensin 100rb kemarin',
  'Gajian masuk 8jt',
] as const;

function readFileAsBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca file gambar.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

export function QuickAiEntryBar({
  fundingSources,
  memberOptions,
  isCompact = false,
  onOpenPrefilledTransaction,
  onQuickSaveTransaction,
}: QuickAiEntryBarProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [text, setText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [voiceParsing, setVoiceParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [previewPrefill, setPreviewPrefill] = useState<TransactionPrefill | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<BrowserSpeechRecognition | null>(null);
  const liveTranscriptRef = useRef('');
  const recordTimerRef = useRef<number | null>(null);

  function cleanupAudioCapture() {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore stop error
      }
      speechRecRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setRecording(false);
    setRecordSeconds(0);
  }

  useEffect(() => {
    return () => cleanupAudioCapture();
  }, []);

  const effectiveMembers = useMemo(
    () => (memberOptions && memberOptions.length > 0 ? memberOptions : [...FAMILY_MEMBERS]),
    [memberOptions],
  );

  function buildPrefillFromPayload(
    payload: ParsedAiResponse,
    extras?: {
      receiptPreviewUrl?: string | null;
      noticeMessage?: string | null;
    },
  ): TransactionPrefill {
    const txType: TransactionType = payload.type === 'income' ? 'income' : 'expense';
    const validCats = txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    const category =
      payload.category && validCats.includes(payload.category as never)
        ? payload.category
        : validCats[0];

    const matchedSource = payload.fundingSourceName
      ? fundingSources.find(
          (s) => s.name.toLowerCase() === payload.fundingSourceName!.toLowerCase(),
        )
      : undefined;

    const matchedMember = payload.memberName
      ? effectiveMembers.find((m) => m.toLowerCase() === payload.memberName!.toLowerCase())
      : undefined;

    const cleanDate =
      payload.transactionDate && SCHEMA_LIMITS.DATE_PATTERN.test(payload.transactionDate)
        ? payload.transactionDate
        : getTodayDateString();

    const amount =
      typeof payload.amount === 'number' && Number.isFinite(payload.amount) && payload.amount > 0
        ? Math.round(payload.amount)
        : 0;

    return {
      type: txType,
      category,
      subCategory: typeof payload.subCategory === 'string' ? payload.subCategory.trim().slice(0, 60) : '',
      tags: Array.isArray(payload.tags) ? payload.tags.slice(0, 6) : [],
      amount,
      fundingSourceId: matchedSource?.id || fundingSources[0]?.id || '',
      description: String(payload.description || payload.merchant || category).slice(
        0,
        SCHEMA_LIMITS.DESCRIPTION_MAX,
      ),
      memberName: matchedMember || 'Bersama',
      transactionDate: cleanDate,
      receiptPreviewUrl: extras?.receiptPreviewUrl ?? null,
      scannedItems: Array.isArray(payload.items) ? payload.items.slice(0, 8) : [],
      noticeMessage: extras?.noticeMessage ?? null,
    };
  }

  async function handleParseText(e?: FormEvent, overrideText?: string) {
    if (e) e.preventDefault();
    const input = (overrideText ?? text).trim();
    if (!input) return;

    setErrorMsg(null);
    setSavedNotice(null);

    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      setErrorMsg('Sesi login tidak ditemukan. Silakan masuk ulang.');
      return;
    }

    setParsing(true);
    try {
      const res = await fetch('/api/smart-parse', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          text: input,
          todayDate: getTodayDateString(),
          sourceNames: fundingSources.map((s) => s.name),
          memberNames: effectiveMembers,
        }),
      });
      const payload = (await res.json()) as ParsedAiResponse;
      if (!res.ok) {
        throw new Error(payload.error || 'Gagal mengurai kalimat transaksi.');
      }

      const prefill = buildPrefillFromPayload(payload, {
        noticeMessage: 'Kalimat berhasil diisi otomatis oleh AI. Periksa kembali lalu simpan.',
      });
      setPreviewPrefill(prefill);
      if (!overrideText) setText('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memahami kalimat transaksi.',
      );
    } finally {
      setParsing(false);
    }
  }

  async function handleReceiptFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);
    setSavedNotice(null);

    if (file.size > 7 * 1024 * 1024) {
      setErrorMsg('Ukuran foto struk maksimal 7 MB.');
      e.target.value = '';
      return;
    }

    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      setErrorMsg('Sesi login tidak ditemukan. Silakan masuk ulang.');
      e.target.value = '';
      return;
    }

    setScanning(true);
    try {
      const dataUrl = await readFileAsBase64(file);
      const res = await fetch('/api/scan-receipt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: file.type || 'image/jpeg',
        }),
      });
      const payload = (await res.json()) as ParsedAiResponse;
      if (!res.ok) {
        throw new Error(payload.error || 'Gagal membaca foto struk.');
      }

      const itemCount = Array.isArray(payload.items) ? payload.items.length : 0;
      const notice =
        payload.confidenceNote ||
        (itemCount > 0
          ? `Berhasil membaca ${itemCount} item dari struk belanja.`
          : 'Data struk berhasil dibaca AI.');

      const prefill = buildPrefillFromPayload(payload, {
        receiptPreviewUrl: dataUrl,
        noticeMessage: notice,
      });
      setPreviewPrefill(prefill);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memindai struk belanja.',
      );
    } finally {
      setScanning(false);
      e.target.value = '';
    }
  }

  async function submitRecordedAudioBlob(blob: Blob, mimeType: string) {
    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      setErrorMsg('Sesi login tidak ditemukan. Silakan masuk ulang.');
      return;
    }

    setVoiceParsing(true);
    setErrorMsg(null);
    setSavedNotice(null);
    try {
      const audioBase64 = await readFileAsBase64(blob);
      const res = await fetch('/api/voice-parse', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          audioBase64,
          mimeType,
          transcriptHint: liveTranscriptRef.current,
          todayDate: getTodayDateString(),
          sourceNames: fundingSources.map((s) => s.name),
          memberNames: effectiveMembers,
        }),
      });
      const payload = (await res.json()) as ParsedAiResponse;
      if (!res.ok) {
        throw new Error(payload.error || 'Gagal memproses rekaman suara.');
      }
      const prefill = buildPrefillFromPayload(payload, {
        noticeMessage: payload.transcript
          ? `Suara dikenali: "${payload.transcript}"`
          : 'Rekaman suara berhasil diurai AI.',
      });
      setPreviewPrefill(prefill);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal memahami suara. Coba ucapkan lebih dekat ke mikrofon.',
      );
    } finally {
      setVoiceParsing(false);
    }
  }

  async function handleToggleVoiceRecording() {
    if (recording) {
      if (recordTimerRef.current !== null) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      if (speechRecRef.current) {
        try {
          speechRecRef.current.stop();
        } catch {
          // ignore
        }
        speechRecRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setRecording(false);
      return;
    }

    setErrorMsg(null);
    setSavedNotice(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg(
        'Browser atau pratinjau ini belum mendukung perekaman mikrofon langsung. Silakan ketik kalimat transaksi.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      liveTranscriptRef.current = '';

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const chosenMime = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const tracks = mediaStreamRef.current?.getTracks() || [];
        tracks.forEach((t) => t.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;

        const outMime = chosenMime || recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: outMime });
        audioChunksRef.current = [];
        setRecordSeconds(0);

        if (blob.size < 400 && !liveTranscriptRef.current.trim()) {
          setErrorMsg('Rekaman suara terlalu singkat. Tekan mic lalu ucapkan nominal transaksi.');
          return;
        }
        void submitRecordedAudioBlob(blob, outMime);
      };

      const win = window as unknown as {
        SpeechRecognition?: new () => BrowserSpeechRecognition;
        webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
      };
      const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (SpeechCtor) {
        try {
          const rec = new SpeechCtor();
          rec.lang = 'id-ID';
          rec.interimResults = true;
          rec.continuous = true;
          rec.onresult = (ev) => {
            const parts: string[] = [];
            for (let i = 0; i < ev.results.length; i += 1) {
              const seg = ev.results[i]?.[0]?.transcript;
              if (seg) parts.push(seg);
            }
            liveTranscriptRef.current = parts.join(' ').trim();
          };
          rec.onerror = () => {
            // fallback gracefully to server audio transcription
          };
          rec.start();
          speechRecRef.current = rec;
        } catch {
          // ignore SpeechRecognition init failure
        }
      }

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
      setRecordSeconds(0);

      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          const next = prev + 1;
          if (next >= 20) {
            if (recordTimerRef.current !== null) {
              window.clearInterval(recordTimerRef.current);
              recordTimerRef.current = null;
            }
            if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
              mediaRecorderRef.current.stop();
            }
            setRecording(false);
          }
          return next;
        });
      }, 1000);
    } catch {
      cleanupAudioCapture();
      setErrorMsg(
        'Izin mikrofon ditolak atau perangkat audio tidak tersedia. Izinkan akses mikrofon pada browser.',
      );
    }
  }

  async function handleInstantSave() {
    if (!previewPrefill || !onQuickSaveTransaction) return;
    if (previewPrefill.amount <= 0) {
      onOpenPrefilledTransaction(previewPrefill);
      setPreviewPrefill(null);
      return;
    }

    const selectedSource = fundingSources.find((s) => s.id === previewPrefill.fundingSourceId);
    let finalDesc = (previewPrefill.description || previewPrefill.category).trim();
    if (
      previewPrefill.scannedItems &&
      previewPrefill.scannedItems.length > 0 &&
      !finalDesc.includes('(')
    ) {
      const topItemNames = previewPrefill.scannedItems
        .slice(0, 3)
        .map((it) => it.name.trim())
        .filter(Boolean);
      if (topItemNames.length > 0) {
        const suffix = ` (${topItemNames.join(', ')}${
          previewPrefill.scannedItems.length > 3 ? ', dll' : ''
        })`;
        if (finalDesc.length + suffix.length <= SCHEMA_LIMITS.DESCRIPTION_MAX) {
          finalDesc = `${finalDesc}${suffix}`;
        }
      }
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await onQuickSaveTransaction({
        type: previewPrefill.type,
        category: previewPrefill.category,
        subCategory: previewPrefill.subCategory || '',
        tags: previewPrefill.tags || [],
        amount: previewPrefill.amount,
        fundingSourceId: selectedSource ? selectedSource.id : '',
        fundingSourceName: selectedSource ? selectedSource.name : 'Kas Umum',
        description: finalDesc.slice(0, SCHEMA_LIMITS.DESCRIPTION_MAX),
        transactionDate: previewPrefill.transactionDate || getTodayDateString(),
        memberName: previewPrefill.memberName || 'Bersama',
      });
      setSavedNotice(
        `Tersimpan: ${finalDesc} (${formatRupiah(previewPrefill.amount)}).`,
      );
      setPreviewPrefill(null);
    } catch {
      setErrorMsg('Gagal menyimpan transaksi langsung. Silakan coba ubah detail.');
    } finally {
      setSaving(false);
    }
  }

  const busy = parsing || scanning || voiceParsing || saving;
  const previewSourceName =
    fundingSources.find((s) => s.id === previewPrefill?.fundingSourceId)?.name || 'Kas Umum';

  return (
    <motion.section
      initial={shouldReduceMotion ? false : { opacity: 0, y: 12, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={
        shouldReduceMotion
          ? { duration: 0 }
          : {
              type: 'spring',
              stiffness: 320,
              damping: 28,
              mass: 0.85,
              delay: 0.18,
            }
      }
      whileHover={
        shouldReduceMotion
          ? undefined
          : {
              y: -2,
              transition: { type: 'spring', stiffness: 360, damping: 28 },
            }
      }
      className={`bg-surface border border-line hover:border-brand/35 hover:shadow-[0_10px_28px_-12px_rgba(15,23,42,0.1)] dark:hover:shadow-[0_10px_28px_-12px_rgba(0,0,0,0.4)] transition-[border-color,box-shadow] duration-200 rounded-xl ${
        isCompact ? 'p-4' : 'p-4 sm:p-5'
      } space-y-3`}
      aria-label="Catat cepat AI dengan bahasa alami dan scan struk"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <Sparkles className="w-4 h-4 text-brand shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-ink">
              Catat Cepat Bahasa Alami &amp; Scan Struk AI
            </h2>
            <p className="text-xs text-ink-subtle">
              Ketik kalimat santai atau unggah foto struk belanja untuk langsung mengisi transaksi.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleToggleVoiceRecording()}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
              recording
                ? 'bg-red-600 border-red-600 text-white'
                : voiceParsing
                  ? 'bg-surface border-line text-ink-subtle cursor-wait'
                  : 'bg-surface border-line text-ink hover:bg-surface-hover'
            }`}
          >
            {voiceParsing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Mengurai Suara...</span>
              </>
            ) : recording ? (
              <>
                <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                <span className="font-mono tabular-nums">Stop ({recordSeconds}d)</span>
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                <span>Catat Suara</span>
              </>
            )}
          </button>

          <label
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
              scanning
                ? 'bg-surface border-line text-ink-subtle cursor-wait'
                : 'bg-brand-soft border-brand/30 text-brand-ink hover:opacity-90 cursor-pointer'
            }`}
          >
            {scanning ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Memindai Struk...</span>
              </>
            ) : (
              <>
                <ScanLine className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Scan Struk Belanja</span>
              </>
            )}
            <input
              type="file"
              accept="image/*"
              onChange={handleReceiptFileChange}
              disabled={busy || recording}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <form onSubmit={(e) => void handleParseText(e)} className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={busy}
          maxLength={400}
          placeholder='Mis. "Beli bensin 100rb pakai BCA kemarin" atau "Gajian masuk 8jt"'
          className="flex-1 min-w-0 px-3.5 py-2.5 min-h-[42px] text-xs sm:text-sm text-ink bg-surface-hover border border-line rounded-lg focus:outline-none focus:bg-surface focus:border-brand"
        />
        <button
          type="submit"
          disabled={busy || !text.trim()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          {parsing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Mengurai...</span>
            </>
          ) : (
            <>
              <Wand2 className="w-4 h-4" aria-hidden="true" />
              <span>Urai AI</span>
            </>
          )}
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-subtle">
        <span>Contoh cepat:</span>
        {QUICK_EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            disabled={busy}
            onClick={() => setText(example)}
            className="text-xs font-medium text-brand-ink hover:underline disabled:opacity-50"
          >
            &ldquo;{example}&rdquo;
          </button>
        ))}
      </div>

      {errorMsg && (
        <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
          {errorMsg}
        </p>
      )}

      {savedNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-700 dark:text-emerald-400 font-medium"
        >
          <span className="inline-flex items-center gap-1.5">
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{savedNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setSavedNotice(null)}
            aria-label="Tutup pemberitahuan"
            className="p-1 hover:opacity-75"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {previewPrefill && (
        <div className="bg-surface-hover border border-brand/35 rounded-xl p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              {previewPrefill.receiptPreviewUrl && (
                <img
                  src={previewPrefill.receiptPreviewUrl}
                  alt="Pratinjau struk"
                  className="w-12 h-12 rounded-lg object-cover border border-line shrink-0"
                />
              )}
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-semibold text-ink">
                  {previewPrefill.type === 'income' ? 'Pemasukan' : 'Pengeluaran'} ·{' '}
                  {previewPrefill.category}
                  {previewPrefill.subCategory ? ` (${previewPrefill.subCategory})` : ''}
                </p>
                <p className="text-sm font-medium text-ink truncate">
                  {previewPrefill.description}
                </p>
                <p className="text-xs text-ink-subtle font-mono tabular-nums">
                  {formatShortDate(previewPrefill.transactionDate || getTodayDateString())} ·{' '}
                  {previewSourceName} · {previewPrefill.memberName || 'Bersama'}
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right shrink-0">
              <p
                className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
                  previewPrefill.type === 'income'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {previewPrefill.type === 'income' ? '+' : '-'}
                {formatRupiah(previewPrefill.amount)}
              </p>
              {previewPrefill.scannedItems && previewPrefill.scannedItems.length > 0 && (
                <p className="inline-flex items-center gap-1 text-[11px] text-ink-subtle mt-0.5">
                  <ReceiptText className="w-3 h-3 text-brand" aria-hidden="true" />
                  <span>{previewPrefill.scannedItems.length} item struk terbaca</span>
                </p>
              )}
            </div>
          </div>

          {previewPrefill.noticeMessage && (
            <p className="text-[11px] text-brand-ink font-medium">
              {previewPrefill.noticeMessage}
            </p>
          )}

          {previewPrefill.scannedItems && previewPrefill.scannedItems.length > 0 && (
            <div className="bg-surface border border-line rounded-lg px-3 py-2 space-y-1">
              <p className="text-[11px] font-semibold text-ink-muted">
                Rincian Item Struk ({previewPrefill.scannedItems.length})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5 text-[11px]">
                {previewPrefill.scannedItems.slice(0, 4).map((item, idx) => (
                  <div key={`${item.name}-${idx}`} className="flex items-center justify-between gap-2">
                    <span className="text-ink truncate">
                      {item.name}
                      {item.qty ? ` (${item.qty})` : ''}
                    </span>
                    {typeof item.price === 'number' && item.price > 0 && (
                      <span className="font-mono tabular-nums text-ink-subtle shrink-0">
                        {formatRupiah(item.price)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-line-subtle">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Pilih sumber dana"
                value={previewPrefill.fundingSourceId}
                onChange={(e) =>
                  setPreviewPrefill((prev) =>
                    prev ? { ...prev, fundingSourceId: e.target.value } : prev,
                  )
                }
                disabled={saving}
                className="px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface border border-line rounded-lg"
              >
                {fundingSources.length === 0 && <option value="">Kas Umum</option>}
                {fundingSources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Pilih anggota keluarga"
                value={previewPrefill.memberName || 'Bersama'}
                onChange={(e) =>
                  setPreviewPrefill((prev) =>
                    prev ? { ...prev, memberName: e.target.value } : prev,
                  )
                }
                disabled={saving}
                className="px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface border border-line rounded-lg"
              >
                {effectiveMembers.map((member) => (
                  <option key={member} value={member}>
                    {member}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewPrefill(null)}
                disabled={saving}
                className="px-3 py-2 min-h-[38px] text-xs font-medium text-ink-muted hover:text-ink rounded-lg"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  onOpenPrefilledTransaction(previewPrefill);
                  setPreviewPrefill(null);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ubah Detail</span>
              </button>
              {onQuickSaveTransaction && previewPrefill.amount > 0 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleInstantSave()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{saving ? 'Menyimpan...' : 'Simpan ke Buku Kas'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </motion.section>
  );
}
