import { useEffect, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Lock,
  NotebookPen,
  Pause,
  Play,
  Receipt,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { MOTION_EASE_OUT } from '../lib/motionPresets';
import { SLIDE_ICON_MAP } from '../lib/publicFeatureIcons';

export interface FeatureSlideItem {
  id: string;
  indexLabel: string;
  tabLabel: string;
  kicker: string;
  title: string;
  description: string;
  highlights: readonly string[];
  metricLabel: string;
  metricValue: string;
}

const AUTOPLAY_MS = 6200;

export const LANDING_FEATURE_SLIDES: readonly FeatureSlideItem[] = [
  {
    id: 'overview',
    indexLabel: '01',
    tabLabel: 'Ringkasan',
    kicker: 'Analitik Arus Kas Real-Time',
    title: 'Pantau saldo, pemasukan, dan skor kesehatan keuangan keluarga.',
    description:
      'Semua angka utama tersaji dalam satu layar ringkas lengkap dengan grafik donat persentase kategori, batas aman belanja harian, serta skor kesehatan keuangan.',
    highlights: [
      'Kartu saldo bersih & rasio tabungan otomatis',
      'Grafik donat per kategori & tren arus kas harian',
      'Skor kesehatan keuangan beserta pilar evaluasinya',
    ],
    metricLabel: 'Tabungan Bersih Bulan Ini',
    metricValue: '+28,4%',
  },
  {
    id: 'ledger',
    indexLabel: '02',
    tabLabel: 'Buku Kas AI',
    kicker: 'Pencatatan Harian Praktis',
    title: 'Catat transaksi cukup ketik satu kalimat atau unggah foto struk.',
    description:
      'Input cepat berbasis AI mengenali nominal, kategori pengeluaran, hingga sumber dana secara otomatis—menghemat waktu pencatatan harian Anda.',
    highlights: [
      'Input cepat teks natural: "Belanja sayur 85rb tunai"',
      'Pemisahan mutasi per rekening bank, e-wallet & tunai',
      'Transfer antar rekening tanpa mengacaukan total belanja',
    ],
    metricLabel: 'Waktu Catat Transaksi',
    metricValue: '< 5 dtk',
  },
  {
    id: 'budgets',
    indexLabel: '03',
    tabLabel: 'Anggaran',
    kicker: 'Kontrol Batas & Target Keluarga',
    title: 'Atur batas anggaran bulanan, sinking fund, dan pengingat tagihan.',
    description:
      'Cegah pengeluaran membengkak dengan indikator progres anggaran per kategori, pos dana berkala, serta pengingat jatuh tempo listrik, internet, dan KPR.',
    highlights: [
      'Peringatan dini saat pemakaian anggaran mendekati batas',
      'Target tabungan & pos dana khusus (pendidikan, liburan)',
      'Kalender pengingat tagihan rutin agar tidak terlewat',
    ],
    metricLabel: 'Pos Pengeluaran Terstruktur',
    metricValue: '9+ Kategori',
  },
  {
    id: 'sheets',
    indexLabel: '04',
    tabLabel: 'Google Sheets',
    kicker: 'Integrasi & Laporan Resmi',
    title: 'Sinkronkan buku kas ke Google Sheets dan cetak laporan PDF.',
    description:
      'Cadangkan data keuangan keluarga langsung ke spreadsheet Google Anda kapan saja, atau ekspor laporan bulanan rapi siap cetak untuk arsip keluarga.',
    highlights: [
      'Sinkronisasi langsung ke Google Sheets pribadi',
      'Laporan PDF bulanan dengan ringkasan & tanda tangan',
      'Ekspor CSV & Excel untuk analisis lanjutan',
    ],
    metricLabel: 'Format Laporan Tersedia',
    metricValue: 'Sheets · PDF · XLS',
  },
  {
    id: 'wealth',
    indexLabel: '05',
    tabLabel: 'Aset & Zakat',
    kicker: 'Kekayaan Bersih & Kewajiban',
    title: 'Hitung aset bersih, catat cicilan/piutang, serta kalkulator Zakat.',
    description:
      'Pantau perkembangan aset likuid, emas, maupun properti dikurangi utang aktif, sekaligus hitung kewajiban Zakat Mal dan alokasi THR tahunan secara presisi.',
    highlights: [
      'Pelacakan kekayaan bersih & proyeksi jangka panjang',
      'Buku utang-piutang & cicilan dengan progres pelunasan',
      'Kalkulator Zakat Penghasilan, Zakat Mal & rencana THR',
    ],
    metricLabel: 'Cakupan Perencanaan',
    metricValue: 'Jangka Panjang',
  },
  {
    id: 'security',
    indexLabel: '06',
    tabLabel: 'Kolaborasi',
    kicker: 'Ruang Keluarga & Privasi',
    title: 'Kolaborasi pasangan dengan perlindungan PIN dan mode privasi.',
    description:
      'Kelola buku kas bersama pasangan dengan log aktivitas transparan, ruang diskusi keuangan keluarga, sembunyikan nominal saldo sekali klik, dan kunci PIN.',
    highlights: [
      'Mode privasi untuk menyamarkan nominal di tempat umum',
      'Kunci PIN aplikasi & log aktivitas keamanan akun',
      'Brankas arsip dokumen garansi & catatan keluarga',
    ],
    metricLabel: 'Akses Data',
    metricValue: 'Terenkripsi',
  },
];

function SlideVisualPreview({ slideId }: { slideId: string }) {
  const shouldReduceMotion = Boolean(useReducedMotion());

  if (slideId === 'overview') {
    return (
      <div className="space-y-3.5">
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-lg bg-surface-hover border border-line-subtle p-3 space-y-1">
            <span className="text-[11px] text-ink-subtle block">Total Pemasukan</span>
            <span className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums block">
              Rp 18.500.000
            </span>
          </div>
          <div className="rounded-lg bg-surface-hover border border-line-subtle p-3 space-y-1">
            <span className="text-[11px] text-ink-subtle block">Total Pengeluaran</span>
            <span className="font-mono text-sm font-bold text-red-600 dark:text-red-400 tabular-nums block">
              Rp 13.245.000
            </span>
          </div>
          <div className="rounded-lg bg-brand-soft border border-brand/25 p-3 space-y-1">
            <span className="text-[11px] text-brand-ink block">Saldo Bersih</span>
            <span className="font-mono text-sm font-bold text-brand-ink tabular-nums block">
              Rp 5.255.000
            </span>
          </div>
        </div>

        <div className="rounded-lg bg-surface-hover border border-line-subtle p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-ink flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
              Distribusi Pengeluaran Bulanan
            </span>
            <span className="font-mono text-[11px] text-ink-subtle tabular-nums">
              Skor Sehat: 86/100
            </span>
          </div>
          <div className="space-y-2">
            {[
              { name: 'Keperluan Rumah Tangga', pct: 34, amount: 'Rp 4.500.000', color: 'bg-brand' },
              { name: 'Angsuran Rumah (KPR)', pct: 28, amount: 'Rp 3.700.000', color: 'bg-emerald-600 dark:bg-emerald-500' },
              { name: 'Listrik, Internet & BBM', pct: 18, amount: 'Rp 2.385.000', color: 'bg-amber-600 dark:bg-amber-500' },
            ].map((row, idx) => (
              <div key={row.name} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-ink-muted truncate">{row.name}</span>
                  <span className="font-mono tabular-nums text-ink shrink-0">
                    {row.amount} · {row.pct}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
                  <motion.div
                    initial={shouldReduceMotion ? false : { scaleX: 0 }}
                    animate={{ scaleX: row.pct / 40 }}
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.45,
                      delay: shouldReduceMotion ? 0 : 0.08 + idx * 0.06,
                      ease: MOTION_EASE_OUT,
                    }}
                    className={`h-full w-full origin-left rounded-full ${row.color}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (slideId === 'ledger') {
    return (
      <div className="space-y-3">
        <div className="rounded-lg bg-brand-soft/80 border border-brand/25 p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-brand-ink font-medium">
            <span className="inline-flex items-center gap-1.5">
              <NotebookPen className="w-3.5 h-3.5" aria-hidden="true" />
              Catat Cepat Cerdas
            </span>
            <span>Otomatis terklasifikasi</span>
          </div>
          <div className="rounded-md bg-surface border border-line px-3 py-2 flex items-center justify-between gap-2">
            <span className="text-xs text-ink font-medium truncate">
              "Bayar token listrik prabayar 350rb dari BCA"
            </span>
            <span className="text-[11px] font-mono text-brand-ink font-semibold shrink-0">
              Terdeteksi
            </span>
          </div>
        </div>

        <div className="rounded-lg bg-surface-hover border border-line-subtle divide-y divide-line-subtle">
          {[
            {
              title: 'Gaji Bulanan Utama',
              meta: 'Pemasukan · Rekening BCA',
              amount: '+Rp 15.000.000',
              positive: true,
            },
            {
              title: 'Belanja Mingguan Pasar',
              meta: 'Keperluan Rumah Tangga · Tunai',
              amount: '-Rp 420.000',
              positive: false,
            },
            {
              title: 'Token Listrik Rumah',
              meta: 'Listrik · Rekening BCA',
              amount: '-Rp 350.000',
              positive: false,
            },
          ].map((item) => (
            <div key={item.title} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink truncate">{item.title}</p>
                <p className="text-[11px] text-ink-subtle truncate">{item.meta}</p>
              </div>
              <span
                className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                  item.positive
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {item.amount}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (slideId === 'budgets') {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-lg bg-surface-hover border border-line-subtle p-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-ink-muted font-medium">Dana Darurat Keluarga</span>
              <span className="font-mono text-brand-ink font-semibold tabular-nums">78%</span>
            </div>
            <p className="font-mono text-xs font-bold text-ink tabular-nums">
              Rp 39.000.000 / 50 Jt
            </p>
            <div className="h-1.5 rounded-full bg-surface-muted overflow-hidden">
              <motion.div
                initial={shouldReduceMotion ? false : { scaleX: 0 }}
                animate={{ scaleX: 0.78 }}
                transition={{ duration: 0.5, ease: MOTION_EASE_OUT }}
                className="h-full w-full origin-left bg-brand rounded-full"
              />
            </div>
          </div>

          <div className="rounded-lg bg-surface-hover border border-line-subtle p-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-ink-muted font-medium">Pos Dana Liburan</span>
              <span className="font-mono text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
                64%
              </span>
            </div>
            <p className="font-mono text-xs font-bold text-ink tabular-nums">
              Rp 6.400.000 / 10 Jt
            </p>
            <div className="h-1.5 rounded-full bg-surface-muted overflow-hidden">
              <motion.div
                initial={shouldReduceMotion ? false : { scaleX: 0 }}
                animate={{ scaleX: 0.64 }}
                transition={{ duration: 0.5, delay: 0.08, ease: MOTION_EASE_OUT }}
                className="h-full w-full origin-left bg-emerald-600 dark:bg-emerald-500 rounded-full"
              />
            </div>
          </div>
        </div>

        <div className="rounded-lg bg-surface-hover border border-line-subtle p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-ink flex items-center gap-1.5">
              <BellRing className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              Pengingat Tagihan Mendatang
            </span>
            <span className="text-[11px] text-ink-subtle">Bulan Berjalan</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-md bg-surface border border-line-subtle px-2.5 py-2 flex items-center justify-between">
              <span className="text-ink-muted truncate">Tagihan Internet</span>
              <span className="font-mono text-amber-700 dark:text-amber-400 font-semibold shrink-0">
                Tgl 20
              </span>
            </div>
            <div className="rounded-md bg-surface border border-line-subtle px-2.5 py-2 flex items-center justify-between">
              <span className="text-ink-muted truncate">Angsuran KPR</span>
              <span className="font-mono text-emerald-700 dark:text-emerald-400 font-semibold shrink-0">
                Lunas
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (slideId === 'sheets') {
    return (
      <div className="space-y-3">
        <div className="rounded-lg bg-surface-hover border border-line-subtle overflow-hidden">
          <div className="px-3.5 py-2.5 bg-surface-muted/70 border-b border-line-subtle flex items-center justify-between text-xs">
            <span className="font-semibold text-ink inline-flex items-center gap-1.5">
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              Kas_Keluarga_2026.xlsx
            </span>
            <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
              Tersinkronisasi
            </span>
          </div>
          <div className="p-3 text-[11px] font-mono tabular-nums space-y-1.5">
            <div className="grid grid-cols-12 text-ink-subtle border-b border-line-subtle pb-1">
              <span className="col-span-3">Tanggal</span>
              <span className="col-span-5">Kategori</span>
              <span className="col-span-4 text-right">Nominal</span>
            </div>
            <div className="grid grid-cols-12 text-ink">
              <span className="col-span-3">14 Des</span>
              <span className="col-span-5 truncate font-sans">Keperluan Rumah</span>
              <span className="col-span-4 text-right text-red-600 dark:text-red-400">-285.000</span>
            </div>
            <div className="grid grid-cols-12 text-ink">
              <span className="col-span-3">12 Des</span>
              <span className="col-span-5 truncate font-sans">Kasih Orang Tua</span>
              <span className="col-span-4 text-right text-red-600 dark:text-red-400">-1.500.000</span>
            </div>
            <div className="grid grid-cols-12 text-ink">
              <span className="col-span-3">01 Des</span>
              <span className="col-span-5 truncate font-sans">Gaji &amp; Tunjangan</span>
              <span className="col-span-4 text-right text-emerald-700 dark:text-emerald-400">+15.000.000</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg bg-surface-hover border border-line-subtle px-3.5 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 text-ink-muted">
            <Receipt className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
            Laporan Keuangan Bulanan (PDF A4)
          </span>
          <span className="font-mono text-[11px] font-semibold text-brand-ink">Siap Cetak</span>
        </div>
      </div>
    );
  }

  if (slideId === 'wealth') {
    return (
      <div className="space-y-3">
        <div className="rounded-lg bg-surface-hover border border-line-subtle p-3.5 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <span className="text-[11px] text-ink-subtle block">Estimasi Kekayaan Bersih</span>
            <span className="font-mono text-base font-bold text-ink tabular-nums block">
              Rp 342.800.000
            </span>
          </div>
          <div className="text-right space-y-0.5">
            <span className="text-[11px] text-ink-subtle block">Rasio Utang / Aset</span>
            <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums block">
              14,2% Sehat
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-lg bg-surface-hover border border-line-subtle p-3 space-y-1">
            <span className="text-[11px] text-ink-subtle block">Aset Likuid &amp; Emas</span>
            <span className="font-mono font-bold text-ink tabular-nums block">Rp 98.400.000</span>
            <span className="text-[11px] text-emerald-700 dark:text-emerald-400 block">
              +18,5 gr Logam Mulia
            </span>
          </div>
          <div className="rounded-lg bg-surface-hover border border-line-subtle p-3 space-y-1">
            <span className="text-[11px] text-ink-subtle block">Kalkulator Zakat (2,5%)</span>
            <span className="font-mono font-bold text-brand-ink tabular-nums block">
              Rp 462.500 / bln
            </span>
            <span className="text-[11px] text-ink-subtle block">Sesuai nisab emas terkini</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-lg bg-surface-hover border border-line-subtle p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-ink inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
            Anggota Buku Kas Keluarga
          </span>
          <span className="text-[11px] text-ink-subtle">Sinkron Real-Time</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-md bg-surface border border-line-subtle px-3 py-2">
            <p className="font-semibold text-ink">Ayah · Pengelola Utama</p>
            <p className="text-[11px] text-ink-subtle">Rekening Gaji &amp; KPR</p>
          </div>
          <div className="rounded-md bg-surface border border-line-subtle px-3 py-2">
            <p className="font-semibold text-ink">Ibu · Bendahara Harian</p>
            <p className="text-[11px] text-ink-subtle">Belanja &amp; Pos Rutin</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-lg bg-surface-hover border border-line-subtle px-3 py-2.5 flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 text-brand shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-semibold text-ink truncate">Kunci PIN &amp; Privasi</p>
            <p className="text-[11px] text-ink-subtle truncate">Sembunyikan saldo cepat</p>
          </div>
        </div>
        <div className="rounded-lg bg-surface-hover border border-line-subtle px-3 py-2.5 flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-brand shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-semibold text-ink truncate">Akses Google Pribadi</p>
            <p className="text-[11px] text-ink-subtle truncate">Terisolasi per akun</p>
          </div>
        </div>
      </div>
    </div>
  );
}

interface LandingFeatureSlideshowProps {
  onStartLogin?: () => void;
  signingIn?: boolean;
}

export function LandingFeatureSlideshow({
  onStartLogin,
  signingIn = false,
}: LandingFeatureSlideshowProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isPaused, setIsPaused] = useState(false);

  const slides = LANDING_FEATURE_SLIDES;
  const activeSlide = slides[activeIndex] ?? slides[0];

  useEffect(() => {
    if (shouldReduceMotion || isPaused || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, shouldReduceMotion, slides.length]);

  const goToIndex = (nextIdx: number) => {
    if (nextIdx === activeIndex) return;
    setDirection(nextIdx > activeIndex ? 1 : -1);
    setActiveIndex(nextIdx);
  };

  const handlePrev = () => {
    setDirection(-1);
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleNext = () => {
    setDirection(1);
    setActiveIndex((prev) => (prev + 1) % slides.length);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      handlePrev();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      handleNext();
    }
  };

  return (
    <section
      aria-label="Slideshow interaktif fitur Kas Keluarga"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      className="relative bg-surface border border-line rounded-xl overflow-hidden shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      {/* Top Auto-Advance Progress Hairline (Compositor-only scaleX) */}
      <div className="h-0.5 w-full bg-line-subtle overflow-hidden" aria-hidden="true">
        {!shouldReduceMotion && !isPaused ? (
          <motion.div
            key={`progress-${activeSlide.id}`}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: AUTOPLAY_MS / 1000, ease: 'linear' }}
            className="h-full w-full origin-left bg-brand"
          />
        ) : (
          <div
            className="h-full w-full origin-left bg-brand/60 transition-transform duration-200"
            style={{ transform: `scaleX(${(activeIndex + 1) / slides.length})` }}
          />
        )}
      </div>

      <div className="p-5 sm:p-6 space-y-5">
        {/* Chapter Selector Tabs */}
        <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-3.5">
          <div
            role="tablist"
            aria-label="Pilih fitur aplikasi"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5"
          >
            {slides.map((slide, idx) => {
              const selected = idx === activeIndex;
              const SlideIcon = SLIDE_ICON_MAP[slide.id] || BarChart3;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => goToIndex(idx)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selected
                      ? 'bg-brand text-white'
                      : 'text-ink-muted hover:text-ink hover:bg-surface-hover'
                  }`}
                >
                  <SlideIcon
                    className={`w-3.5 h-3.5 shrink-0 ${selected ? 'text-white' : 'text-ink-subtle'}`}
                    aria-hidden="true"
                  />
                  <span>{slide.tabLabel}</span>
                </button>
              );
            })}
          </div>

          <span className="hidden sm:inline-block font-mono text-xs text-ink-subtle tabular-nums shrink-0">
            {activeSlide.indexLabel} / {String(slides.length).padStart(2, '0')}
          </span>
        </div>

        {/* Animated Slide Body */}
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={activeSlide.id}
            custom={direction}
            initial={
              shouldReduceMotion
                ? false
                : { opacity: 0, x: direction > 0 ? 14 : -14 }
            }
            animate={{ opacity: 1, x: 0 }}
            exit={
              shouldReduceMotion
                ? undefined
                : { opacity: 0, x: direction > 0 ? -14 : 14 }
            }
            transition={{
              duration: shouldReduceMotion ? 0 : 0.24,
              ease: MOTION_EASE_OUT,
            }}
            className="space-y-4"
          >
            {/* Slide Copy Header */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1.5 max-w-xl">
                <p className="text-xs font-medium text-brand-ink">
                  {activeSlide.indexLabel} · {activeSlide.kicker}
                </p>
                <h2 className="text-lg sm:text-xl font-bold tracking-tight text-ink leading-snug">
                  {activeSlide.title}
                </h2>
                <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                  {activeSlide.description}
                </p>
              </div>

              <div className="sm:text-right shrink-0 pt-0.5">
                <span className="text-[11px] text-ink-subtle block">
                  {activeSlide.metricLabel}
                </span>
                <span className="font-mono text-base font-bold text-ink tabular-nums">
                  {activeSlide.metricValue}
                </span>
              </div>
            </div>

            {/* Interactive UI Preview Window */}
            <SlideVisualPreview slideId={activeSlide.id} />

            {/* Clean Hairline-Divided Highlights */}
            <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-0 sm:divide-x divide-line-subtle pt-3 border-t border-line-subtle text-xs text-ink-muted">
              {activeSlide.highlights.map((item, hIdx) => (
                <li
                  key={item}
                  className={`flex items-baseline gap-2 ${
                    hIdx === 0
                      ? 'sm:pr-4'
                      : hIdx === 1
                        ? 'sm:px-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-line-subtle'
                        : 'sm:pl-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-line-subtle'
                  }`}
                >
                  <span className="font-mono text-[11px] text-brand-ink font-semibold tabular-nums shrink-0">
                    0{hIdx + 1}
                  </span>
                  <span className="leading-snug">{item}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </AnimatePresence>

        {/* Slideshow Footer Controls */}
        <div className="pt-3 border-t border-line-subtle flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Slide fitur sebelumnya"
                title="Slide sebelumnya"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-line bg-surface hover:bg-surface-hover text-ink-muted hover:text-ink transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Slide fitur berikutnya"
                title="Slide berikutnya"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-line bg-surface hover:bg-surface-hover text-ink-muted hover:text-ink transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setIsPaused((prev) => !prev)}
                aria-pressed={isPaused}
                aria-label={isPaused ? 'Lanjutkan putar otomatis' : 'Jeda putar otomatis'}
                className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-medium rounded-lg border border-line bg-surface hover:bg-surface-hover text-ink-muted hover:text-ink transition-colors whitespace-nowrap cursor-pointer"
              >
                {isPaused ? (
                  <>
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Putar</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Jeda</span>
                  </>
                )}
              </button>
            </div>

            {/* Interactive Dots Indicator */}
            <div
              role="group"
              aria-label="Titik navigasi slide fitur"
              className="flex items-center px-1.5 rounded-full bg-surface-muted border border-line-subtle"
            >
              {slides.map((slide, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={`dot-${slide.id}`}
                    type="button"
                    aria-pressed={isActive}
                    aria-label={`Pilih slide ${idx + 1}: ${slide.tabLabel}`}
                    title={`${slide.indexLabel}. ${slide.tabLabel}`}
                    onClick={() => goToIndex(idx)}
                    className="h-8 px-1.5 inline-flex items-center justify-center cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    <span
                      className={`block h-2 rounded-full transition-all duration-200 ${
                        isActive
                          ? 'w-5 bg-brand'
                          : 'w-2 bg-ink-subtle/40 hover:bg-ink-muted'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {onStartLogin && (
            <button
              type="button"
              onClick={onStartLogin}
              disabled={signingIn}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-ink hover:underline whitespace-nowrap min-h-[36px] px-1 cursor-pointer disabled:opacity-60"
            >
              <span>Coba Fitur Ini Sekarang</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
