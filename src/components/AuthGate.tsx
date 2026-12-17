import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Lock,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import heroFamilyPlanningImg from '../assets/images/hero_family_planning_1797486008029.jpg';
import { auth, signInWithGoogle } from '../lib/firebase';
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_COLORS } from '../lib/constants';
import { getSyncedFeatureCatalog } from '../lib/featuresCatalog';
import {
  MOTION_EASE_OUT,
  STAT_STRIP_VIEWPORT,
  staggerItemVariants,
  staggerListVariants,
  SUBTLE_HOVER_SPRING,
  SUMMARY_CARD_HOVER_CLASS,
} from '../lib/motionPresets';
import { getSavedBranding } from '../lib/preferences';
import { LandingFeatureSlideshow } from './LandingFeatureSlideshow';
import { OverviewStatCardShell, OverviewStatTile } from './OverviewStatMotion';
import { PublicFeatureCatalog } from './PublicFeatureCatalog';

interface CategoryPreviewMeta {
  summary: string;
  examples: readonly string[];
  budgetTip: string;
}

const CATEGORY_PREVIEW_MAP: Record<string, CategoryPreviewMeta> = {
  'Keperluan Rumah Tangga': {
    summary: 'Belanja bahan makanan, kebutuhan dapur, perlengkapan rumah, dan kebutuhan harian anak.',
    examples: ['Belanja mingguan pasar & minimarket', 'Perlengkapan kebersihan rumah', 'Kebutuhan dapur & gas LPG'],
    budgetTip: 'Pantau porsi mingguan agar pengeluaran dapur tetap stabil sepanjang bulan.',
  },
  'Angsuran Rumah': {
    summary: 'Kewajiban cicilan tempat tinggal, KPR bulanan, atau iuran pengelolaan lingkungan.',
    examples: ['Cicilan KPR bank utama', 'Iuran pemeliharaan lingkungan (IPL)', 'Dana perawatan rumah rutin'],
    budgetTip: 'Aktifkan pengingat jatuh tempo agar pembayaran tidak terlambat.',
  },
  'Kasih Orang Tua': {
    summary: 'Alokasi bakti dan dukungan bulanan rutin untuk orang tua kedua pihak keluarga.',
    examples: ['Transfer dukungan bulanan rutin', 'Kebutuhan vitamin & kesehatan orang tua', 'Bingkisan momen khusus keluarga'],
    budgetTip: 'Pisahkan di awal bulan setelah gaji diterima agar konsisten terpenuhi.',
  },
  'Dana Liburan': {
    summary: 'Pos tabungan berkala (sinking fund) untuk rekreasi keluarga tanpa mengganggu kas pokok.',
    examples: ['Tiket perjalanan & akomodasi', 'Rekreasi akhir pekan bersama anak', 'Tabungan mudik & hari raya'],
    budgetTip: 'Gunakan fitur Target & Sinking Fund untuk menabung bertahap tiap bulan.',
  },
  Listrik: {
    summary: 'Pembelian token prabayar maupun tagihan listrik pascabayar rumah tangga.',
    examples: ['Token listrik prabayar bulanan', 'Tagihan PLN pascabayar', 'Penyesuaian beban puncak AC'],
    budgetTip: 'Bandingkan tren antarbulan pada grafik harian untuk mendeteksi lonjakan pemakaian.',
  },
  'Tagihan Internet': {
    summary: 'Langganan internet rumah (Wi-Fi) serta paket data komunikasi anggota keluarga.',
    examples: ['Tagihan fiber internet rumah', 'Paket data seluler Ayah & Ibu', 'Layanan komunikasi darurat'],
    budgetTip: 'Catat tanggal tagihan tetap di pengingat agar layanan kerja & belajar lancar.',
  },
  BBM: {
    summary: 'Pengeluaran bahan bakar kendaraan keluarga, tol, dan mobilitas harian.',
    examples: ['Pengisian BBM rutin mingguan', 'Saldo kartu tol perjalanan', 'Perawatan berkala kendaraan'],
    budgetTip: 'Lacak frekuensi pengisian per minggu langsung dari riwayat buku kas.',
  },
  'Tiket Kereta': {
    summary: 'Biaya transportasi komuter kereta api, KRL, atau perjalanan antarkota.',
    examples: ['Top-up kartu komuter harian', 'Tiket kereta perjalanan kerja', 'Tiket kereta kunjungan keluarga'],
    budgetTip: 'Gabungkan dalam analisis transportasi untuk evaluasi efisiensi rute kerja.',
  },
  'Parkir Stasiun': {
    summary: 'Biaya penitipan kendaraan dan parkir harian di area stasiun maupun pusat aktivitas.',
    examples: ['Parkir inap atau harian stasiun', 'Langganan parkir bulanan', 'Parkir area perkantoran'],
    budgetTip: 'Catat cepat dalam hitungan detik agar pengeluaran receh tetap terpantau.',
  },
};

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export function AuthGate() {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsDomainHint, setNeedsDomainHint] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const branding = getSavedBranding();
  const featureCatalogMeta = useMemo(() => getSyncedFeatureCatalog(), []);

  const activeCategoryMeta: CategoryPreviewMeta = CATEGORY_PREVIEW_MAP[selectedCategory] ?? {
    summary: 'Pos pengeluaran keluarga yang siap dikelola batas anggaran dan riwayatnya.',
    examples: ['Pencatatan transaksi harian', 'Monitoring batas anggaran bulanan', 'Ekspor laporan kategori'],
    budgetTip: 'Tetapkan target batas bulanan untuk menjaga arus kas tetap sehat.',
  };

  async function handleClearCacheAndReload() {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((reg) => reg.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
    } catch {
      // Ignore cache cleanup errors and proceed with reload
    }
    window.location.reload();
  }

  async function handleGoogleLogin() {
    if (signingIn) return;
    setSigningIn(true);
    setErrorMsg(null);
    setNeedsDomainHint(false);
    try {
      const signedInUser = await signInWithGoogle();
      if (!signedInUser) {
        setErrorMsg(
          'Login dibatalkan sebelum selesai. Jika jendela pop-up tertutup otomatis atau terblokir, izinkan pop-up untuk situs ini lalu klik masuk lagi.',
        );
      }
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code || '')
          : '';
      const rawMessage = error instanceof Error ? error.message : String(error || '');
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg(
          'Login dibatalkan sebelum selesai. Jika jendela pop-up tertutup otomatis atau terblokir, izinkan pop-up untuk situs ini lalu klik masuk lagi.',
        );
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg('Pop-up login diblokir oleh browser. Izinkan pop-up untuk situs ini lalu coba lagi.');
      } else if (code === 'auth/unauthorized-domain') {
        const currentHost =
          typeof window !== 'undefined' ? window.location.hostname : '';
        const activeProject = auth.app.options.projectId || 'Firebase';
        setNeedsDomainHint(true);
        setErrorMsg(
          `Domain "${currentHost}" belum diotorisasi di Firebase Authentication (proyek: ${activeProject}). Muat ulang aplikasi atau tambahkan domain ini di Firebase Console → Authentication → Settings → Authorized domains.`,
        );
      } else if (
        code === 'auth/access-denied' ||
        rawMessage.toLowerCase().includes('access_denied')
      ) {
        setErrorMsg(
          'Akses login ditolak (403 access_denied) karena layar izin OAuth masih berstatus Testing. Gunakan akun Google pemilik proyek atau tambahkan email Anda di Google Cloud Console → OAuth consent screen → Test users.',
        );
      } else if (code === 'auth/network-request-failed') {
        setErrorMsg('Koneksi ke layanan autentikasi Google gagal. Periksa jaringan atau nonaktifkan pemblokir skrip lalu coba lagi.');
      } else {
        setErrorMsg('Gagal masuk dengan Google. Pastikan pop-up browser diizinkan lalu coba lagi.');
      }
    } finally {
      setSigningIn(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#beranda"
            className="text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0"
          >
            {branding.appName}
          </a>

          <nav
            aria-label="Navigasi utama halaman depan"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-ink-muted"
          >
            <a
              href="#fitur"
              className="hover:text-ink hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Fitur
            </a>
            <a
              href="#slideshow-fitur"
              className="hover:text-ink hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Pratinjau
            </a>
            <a
              href="#pos-pengeluaran"
              className="hover:text-ink hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Pos Pengeluaran
            </a>
            <a
              href="#keamanan"
              className="hover:text-ink hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Keamanan
            </a>
          </nav>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={signingIn}
            className="inline-flex items-center gap-2.5 px-4 py-2 min-h-[40px] text-sm font-medium text-ink bg-surface border border-line rounded-lg hover:bg-surface-hover disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <GoogleMark />
            <span>{signingIn ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split + Warm Family Editorial Illustration */}
        <section
          id="beranda"
          className="relative overflow-hidden border-b border-line-subtle bg-[radial-gradient(ellipse_at_top_right,var(--theme-brand-soft),transparent_62%)]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Hero Left Proposition & Primary Action */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.34, ease: MOTION_EASE_OUT }}
              className="lg:col-span-6 space-y-6 flex flex-col justify-between"
            >
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-medium text-brand-ink">
                  <span>Catatan Keuangan Rumah Tangga</span>
                  <span aria-hidden="true" className="text-ink-subtle">
                    ·
                  </span>
                  <span className="font-mono tabular-nums text-ink-muted">
                    {featureCatalogMeta.latestVersion}
                  </span>
                </div>

                <h1 className="text-[clamp(2rem,3.6vw,3.1rem)] font-bold tracking-tight text-ink leading-[1.12]">
                  Kelola pemasukan, tagihan rutin, hingga rencana dapur keluarga dalam satu ruang kerja.
                </h1>

                <p className="text-[15px] sm:text-base text-ink-muted leading-relaxed max-w-xl">
                  Pantau arus kas bulanan dari rekening utama sampai dompet tunai, terima ringkasan otomatis ke WhatsApp Web, bangun rekor hemat harian, dan sinkronkan laporan ke Google Sheets.
                </p>

                <div className="pt-1 flex flex-wrap items-center gap-4">
                  <motion.button
                    type="button"
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                    whileHover={
                      shouldReduceMotion
                        ? undefined
                        : { y: -1, transition: SUBTLE_HOVER_SPRING }
                    }
                    onClick={handleGoogleLogin}
                    disabled={signingIn}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-5 py-3 min-h-[48px] text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
                  >
                    <span>{signingIn ? 'Memproses Masuk...' : 'Mulai Catat dengan Google'}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </motion.button>

                  <a
                    href="#fitur"
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 min-h-[44px] text-sm font-semibold text-brand-ink hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Lihat Menu Fitur ({featureCatalogMeta.items.length})</span>
                  </a>
                </div>

                {errorMsg && (
                  <div className="space-y-2 pt-1" role="alert">
                    <p className="text-sm text-red-600 dark:text-red-400 font-medium">
                      {errorMsg}
                    </p>
                    {needsDomainHint && (
                      <button
                        type="button"
                        onClick={() => void handleClearCacheAndReload()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Segarkan &amp; Bersihkan Cache</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Unboxed Quantitative Summary Strip */}
              <div className="pt-6 border-t border-line grid grid-cols-3 gap-4 sm:gap-0 sm:divide-x divide-line-subtle">
                <div className="sm:pr-4 space-y-0.5">
                  <span className="font-mono text-lg sm:text-xl font-bold text-ink tabular-nums block">
                    {featureCatalogMeta.items.length} Fitur
                  </span>
                  <span className="text-xs text-ink-muted leading-snug block">
                    Terintegrasi dalam 1 aplikasi
                  </span>
                </div>
                <div className="sm:px-4 space-y-0.5">
                  <span className="font-mono text-lg sm:text-xl font-bold text-ink tabular-nums block">
                    {EXPENSE_CATEGORIES.length} Pos
                  </span>
                  <span className="text-xs text-ink-muted leading-snug block">
                    Kategori rutin siap pakai
                  </span>
                </div>
                <div className="sm:pl-4 space-y-0.5">
                  <span className="font-mono text-lg sm:text-xl font-bold text-brand-ink tabular-nums block">
                    WA + Sheets
                  </span>
                  <span className="text-xs text-ink-muted leading-snug block">
                    Laporan otomatis &amp; PDF A4
                  </span>
                </div>
              </div>
            </motion.div>

            {/* Hero Right Focal Editorial Illustration (16:9) */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: shouldReduceMotion ? 0 : 0.38,
                delay: shouldReduceMotion ? 0 : 0.08,
                ease: MOTION_EASE_OUT,
              }}
              className="lg:col-span-6 flex"
            >
              <div className="w-full rounded-xl border border-line bg-surface overflow-hidden shadow-xs flex flex-col">
                <div className="relative aspect-[16/10] lg:flex-1 w-full bg-gradient-to-br from-brand-soft via-surface-muted to-surface overflow-hidden">
                  {!heroImgFailed ? (
                    <img
                      src={heroFamilyPlanningImg}
                      alt="Ilustrasi pasangan keluarga Indonesia merencanakan keuangan rumah tangga bersama di meja makan"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-8 text-center text-ink-muted">
                      <Users className="w-10 h-10 text-brand" aria-hidden="true" />
                      <p className="text-sm font-medium text-ink">
                        Perencanaan Keuangan Keluarga Bersama
                      </p>
                    </div>
                  )}
                </div>
                <div className="px-5 py-3.5 border-t border-line-subtle bg-surface flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-ink-muted">
                    Transparan untuk pasangan · Sinkron otomatis di HP &amp; Laptop
                  </span>
                  <a
                    href="#slideshow-fitur"
                    className="font-semibold text-brand-ink hover:underline whitespace-nowrap"
                  >
                    Buka Pratinjau Layar →
                  </a>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Section 2: Illustrated Feature Directory ("Menu Fitur") */}
        <PublicFeatureCatalog onStartLogin={handleGoogleLogin} signingIn={signingIn} />

        {/* Section 3: Interactive Live Feature Slideshow */}
        <section
          id="slideshow-fitur"
          className="border-t border-line-subtle bg-surface/50 py-14 sm:py-16 scroll-mt-20"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-medium text-brand-ink">Pratinjau Antarmuka Interaktif</p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                Lihat simulasi langsung tampilan dasbor, buku kas cepat, hingga laporan akhir bulan.
              </h2>
            </div>

            <LandingFeatureSlideshow
              onStartLogin={handleGoogleLogin}
              signingIn={signingIn}
            />
          </div>
        </section>

        {/* Section 4: Interactive 9 Pos Pengeluaran Keluarga Explorer */}
        <section
          id="pos-pengeluaran"
          className="border-y border-line-subtle bg-surface/60 scroll-mt-20"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-medium text-brand-ink">
                Struktur Kategori Bawaan
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                Sembilan pos pengeluaran rutin siap pakai sejak hari pertama.
              </h2>
              <p className="text-sm text-ink-muted leading-relaxed">
                Pilih salah satu kategori di samping untuk melihat cakupan transaksi dan tips pengelolaannya. Anda tetap dapat menambah pos kustom setelah masuk akun.
              </p>

              <div className="pt-4">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={selectedCategory}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: MOTION_EASE_OUT }}
                    className="bg-surface border border-line rounded-xl p-5 space-y-4 shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{
                            backgroundColor:
                              EXPENSE_CATEGORY_COLORS[selectedCategory] || 'var(--theme-brand)',
                          }}
                          aria-hidden="true"
                        />
                        <h3 className="text-base font-semibold text-ink truncate">
                          {selectedCategory}
                        </h3>
                      </div>
                      <span className="font-mono text-xs text-ink-subtle tabular-nums shrink-0">
                        Pos #
                        {String(
                          Math.max(
                            1,
                            EXPENSE_CATEGORIES.indexOf(
                              selectedCategory as (typeof EXPENSE_CATEGORIES)[number],
                            ) + 1,
                          ),
                        ).padStart(2, '0')}
                      </span>
                    </div>

                    <p className="text-sm text-ink-muted leading-relaxed">
                      {activeCategoryMeta.summary}
                    </p>

                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-ink">Contoh Pencatatan Umum</p>
                      <ul className="divide-y divide-line-subtle text-xs text-ink-muted">
                        {activeCategoryMeta.examples.map((example) => (
                          <li key={example} className="py-1.5">
                            {example}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <p className="pt-2 border-t border-line-subtle text-xs text-brand-ink leading-relaxed">
                      Tips Pengelolaan: {activeCategoryMeta.budgetTip}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            <div className="lg:col-span-7 bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-line-subtle pb-3.5">
                <div>
                  <h3 className="text-base font-semibold text-ink">
                    Pos Pengeluaran yang Tersedia
                  </h3>
                  <p className="text-xs text-ink-subtle mt-0.5">
                    Klik kategori untuk meninjau rincian dan contoh pos anggarannya
                  </p>
                </div>
                <span className="font-mono text-xs text-ink-subtle tabular-nums">
                  {EXPENSE_CATEGORIES.length} Pos
                </span>
              </div>

              <motion.div
                variants={shouldReduceMotion ? undefined : staggerListVariants}
                initial={shouldReduceMotion ? false : 'hidden'}
                whileInView="visible"
                viewport={STAT_STRIP_VIEWPORT}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                role="listbox"
                aria-label="Pilih pos pengeluaran rumah tangga"
              >
                {EXPENSE_CATEGORIES.map((category, idx) => {
                  const isActive = selectedCategory === category;
                  const accentColor = EXPENSE_CATEGORY_COLORS[category] || 'var(--theme-brand)';
                  return (
                    <motion.div
                      key={category}
                      variants={shouldReduceMotion ? undefined : staggerItemVariants}
                    >
                      <button
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onClick={() => setSelectedCategory(category)}
                        className={`relative w-full text-left px-3.5 py-3 min-h-[48px] rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          isActive
                            ? 'bg-brand-soft border-brand/40 text-ink'
                            : `bg-surface hover:bg-surface-hover border-line-subtle ${SUMMARY_CARD_HOVER_CLASS} text-ink-muted hover:text-ink`
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-2 h-2 rounded-xs shrink-0"
                            style={{ backgroundColor: accentColor }}
                            aria-hidden="true"
                          />
                          <span
                            className={`text-sm truncate ${
                              isActive ? 'font-semibold text-ink' : 'font-medium'
                            }`}
                          >
                            {category}
                          </span>
                        </span>
                        <span
                          className={`font-mono text-xs tabular-nums shrink-0 ${
                            isActive ? 'text-brand-ink font-semibold' : 'text-ink-subtle'
                          }`}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                      </button>
                    </motion.div>
                  );
                })}
              </motion.div>
            </div>
          </div>
        </section>

        {/* Section 5: Security & Closing Conversion Band */}
        <section
          id="keamanan"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 scroll-mt-20"
        >
          <OverviewStatCardShell
            as="div"
            tone="brand"
            contentClassName="p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
          >
            <div className="lg:col-span-7 space-y-3">
              <p className="text-xs font-medium text-brand-ink">
                Privasi &amp; Keamanan Buku Kas
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                Data keuangan keluarga tersimpan rapi dan hanya dapat dibuka oleh akun Google Anda.
              </h2>
              <p className="text-sm text-ink-muted leading-relaxed max-w-2xl">
                Dilengkapi mode samarkan nominal saat membuka aplikasi di tempat umum, kunci PIN otomatis saat idle, serta cadangan kapan saja ke Google Sheets atau berkas lokal.
              </p>

              <div className="pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-ink-muted">
                <OverviewStatTile
                  tone="brand"
                  innerClassName="px-3 py-2.5 -mx-3 flex items-center gap-2.5"
                >
                  <ShieldCheck className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
                  <span>Isolasi akses penuh berbasis autentikasi Google</span>
                </OverviewStatTile>
                <OverviewStatTile
                  tone="brand"
                  innerClassName="px-3 py-2.5 -mx-3 flex items-center gap-2.5"
                >
                  <Lock className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
                  <span>Kunci PIN aplikasi &amp; mode privasi saldo instan</span>
                </OverviewStatTile>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-center gap-3">
              <motion.button
                type="button"
                whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                whileHover={
                  shouldReduceMotion
                    ? undefined
                    : { y: -1, transition: SUBTLE_HOVER_SPRING }
                }
                onClick={handleGoogleLogin}
                disabled={signingIn}
                className="inline-flex items-center justify-center gap-3 px-6 py-3.5 min-h-[48px] text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
              >
                <span>{signingIn ? 'Memproses Masuk...' : 'Mulai Catat dengan Google'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </motion.button>
              <p className="text-xs text-ink-subtle text-left sm:text-right">
                Langsung aktif tanpa pengaturan rumit · Data contoh tersedia untuk uji coba
              </p>
            </div>
          </OverviewStatCardShell>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-line bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-ink-subtle">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-ink">{branding.appName}</span>
            <span aria-hidden="true">·</span>
            <span>Buku Kas &amp; Perencanaan Keuangan Keluarga</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#fitur" className="hover:text-ink transition-colors whitespace-nowrap">
              Menu Fitur
            </a>
            <a href="#slideshow-fitur" className="hover:text-ink transition-colors whitespace-nowrap">
              Pratinjau
            </a>
            <a href="#pos-pengeluaran" className="hover:text-ink transition-colors whitespace-nowrap">
              Pos Pengeluaran
            </a>
            <span className="font-mono tabular-nums">© 2026</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
