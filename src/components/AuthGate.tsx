import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  LayoutGrid,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { auth, signInWithGoogle } from '../lib/firebase';
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_COLORS } from '../lib/constants';
import {
  FEATURE_GROUP_TABS,
  type FeatureDomainGroup,
  getSyncedFeatureCatalog,
} from '../lib/featuresCatalog';
import {
  MOTION_EASE_OUT,
  STAT_STRIP_VIEWPORT,
  staggerItemVariants,
  staggerListVariants,
  SUBTLE_HOVER_SPRING,
  SUMMARY_CARD_HOVER_CLASS,
} from '../lib/motionPresets';
import { getSavedBranding } from '../lib/preferences';
import { FEATURE_GROUP_ICON_MAP, getExpenseCategoryIcon } from '../lib/publicFeatureIcons';
import { EcommerceHeroBanner } from './EcommerceHeroBanner';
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
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [selectedGroup, setSelectedGroup] = useState<'all' | FeatureDomainGroup>('all');
  const [onlyLatest, setOnlyLatest] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const categoryMenuRef = useRef<HTMLDivElement | null>(null);
  const branding = getSavedBranding();
  const featureCatalogMeta = useMemo(() => getSyncedFeatureCatalog(), []);
  const SelectedCategoryIcon = getExpenseCategoryIcon(selectedCategory);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        categoryMenuRef.current &&
        !categoryMenuRef.current.contains(event.target as Node)
      ) {
        setCategoryMenuOpen(false);
      }
    }
    if (categoryMenuOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [categoryMenuOpen]);

  function scrollToSection(sectionId: string) {
    setCategoryMenuOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }

  function handleNavigateCatalog(options: {
    group?: 'all' | FeatureDomainGroup;
    search?: string;
    onlyLatest?: boolean;
  }) {
    if (options.group !== undefined) setSelectedGroup(options.group);
    if (options.search !== undefined) setCatalogSearch(options.search);
    if (options.onlyLatest !== undefined) setOnlyLatest(options.onlyLatest);
    setCategoryMenuOpen(false);
    window.setTimeout(() => scrollToSection('fitur'), 20);
  }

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

  async function handleCopyCurrentHost() {
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    if (!host) return;
    try {
      await navigator.clipboard.writeText(host);
      setCopiedDomain(true);
      window.setTimeout(() => setCopiedDomain(false), 2000);
    } catch {
      // ignore clipboard errors
    }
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
      {/* E-Commerce Top Utility Strip */}
      <div className="hidden sm:block border-b border-line-subtle bg-surface-muted/70 text-[11px] text-ink-muted">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 truncate">
            <span className="font-medium text-brand-ink">Gratis dipakai keluarga</span>
            <span aria-hidden="true">·</span>
            <span>Sinkron HP &amp; Laptop</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Rilis {featureCatalogMeta.latestVersion}</span>
          </div>
          <nav aria-label="Tautan cepat" className="flex items-center gap-5 shrink-0">
            <button
              type="button"
              onClick={() => scrollToSection('slideshow-fitur')}
              className="hover:text-ink transition-colors cursor-pointer whitespace-nowrap"
            >
              Pratinjau
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('pos-pengeluaran')}
              className="hover:text-ink transition-colors cursor-pointer whitespace-nowrap"
            >
              Pos Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('keamanan')}
              className="hover:text-ink transition-colors cursor-pointer whitespace-nowrap"
            >
              Keamanan
            </button>
          </nav>
        </div>
      </div>

      {/* E-Commerce Sticky Main Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-md shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center gap-3 sm:gap-4">
          {/* Brand */}
          <a
            href="#beranda"
            className="inline-flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0"
          >
            <span className="w-9 h-9 rounded-xl bg-brand text-white inline-flex items-center justify-center shrink-0">
              <Wallet className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
            <span>{branding.appName}</span>
          </a>

          {/* Category Dropdown Button (Marketplace Menu) */}
          <div className="relative" ref={categoryMenuRef}>
            <button
              type="button"
              aria-expanded={categoryMenuOpen}
              onClick={() => setCategoryMenuOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-ink bg-surface-hover border border-line rounded-xl hover:bg-surface-muted transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LayoutGrid className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Kategori</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-ink-subtle transition-transform ${
                  categoryMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            <AnimatePresence>
              {categoryMenuOpen && (
                <motion.div
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: 4 }}
                  transition={{ duration: 0.16, ease: MOTION_EASE_OUT }}
                  className="absolute left-0 top-full mt-2 w-72 bg-surface border border-line rounded-2xl shadow-lg p-2 z-40"
                >
                  <p className="px-3 py-1.5 text-[11px] font-semibold text-ink-subtle">
                    Jelajahi Modul &amp; Menu
                  </p>
                  <div className="space-y-0.5">
                    {FEATURE_GROUP_TABS.map((tab) => {
                      const TabIcon = FEATURE_GROUP_ICON_MAP[tab.id];
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() =>
                            handleNavigateCatalog({
                              group: tab.id,
                              search: '',
                              onlyLatest: false,
                            })
                          }
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs sm:text-sm font-medium text-ink hover:bg-surface-hover rounded-xl transition-colors text-left cursor-pointer"
                        >
                          <span className="w-8 h-8 rounded-lg bg-surface-muted text-brand inline-flex items-center justify-center shrink-0">
                            <TabIcon className="w-4 h-4" aria-hidden="true" />
                          </span>
                          <span>{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2 pt-2 border-t border-line-subtle space-y-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleNavigateCatalog({
                          group: 'all',
                          search: '',
                          onlyLatest: true,
                        })
                      }
                      className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-brand-ink hover:bg-brand-soft/50 rounded-xl transition-colors cursor-pointer"
                    >
                      <span>Fitur Terbaru ({featureCatalogMeta.latestVersion})</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToSection('pos-pengeluaran')}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-ink-muted hover:text-ink hover:bg-surface-hover rounded-xl transition-colors cursor-pointer"
                    >
                      <span>9 Pos Pengeluaran Keluarga</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Central E-Commerce Search Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              scrollToSection('fitur');
            }}
            className="order-3 sm:order-none w-full sm:w-auto sm:flex-1 max-w-2xl relative"
          >
            <Search
              className="w-4 h-4 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              placeholder="Cari fitur: WhatsApp, Zakat, Nobar, CSV, Arisan..."
              aria-label="Cari fitur Kas Keluarga"
              className="w-full pl-10 pr-9 py-2 min-h-[40px] text-xs sm:text-sm text-ink bg-surface-hover border border-line rounded-xl focus:outline-none focus:bg-surface focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors"
            />
            {catalogSearch && (
              <button
                type="button"
                onClick={() => setCatalogSearch('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-subtle hover:text-ink cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </form>

          {/* Login Action */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={signingIn}
            className="ml-auto sm:ml-0 inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 min-h-[40px] text-xs sm:text-sm font-semibold text-ink bg-surface border border-line rounded-xl hover:bg-surface-hover disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <GoogleMark />
            <span className="hidden md:inline">
              {signingIn ? 'Menghubungkan...' : 'Masuk dengan Google'}
            </span>
            <span className="md:hidden">{signingIn ? 'Memuat...' : 'Masuk'}</span>
          </button>
        </div>

        {/* Auth Error Notice (visible right below header if login fails) */}
        {errorMsg && (
          <div className="border-t border-red-500/25 bg-red-500/5 px-4 sm:px-6 lg:px-8 py-2.5">
            <div
              className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              role="alert"
            >
              <p className="text-xs sm:text-sm text-red-600 dark:text-red-400 font-medium">
                {errorMsg}
              </p>
              {needsDomainHint && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleClearCacheAndReload()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Segarkan Cache</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyCurrentHost()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {copiedDomain ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{copiedDomain ? 'Domain Disalin' : 'Salin Domain'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* E-Commerce Hero Promo Carousel + Side Promos + Quick Icon Shortcut Menu */}
        <EcommerceHeroBanner
          totalFeaturesCount={featureCatalogMeta.items.length}
          latestVersion={featureCatalogMeta.latestVersion}
          signingIn={signingIn}
          onStartLogin={handleGoogleLogin}
          onNavigateCatalog={handleNavigateCatalog}
          onScrollToSection={scrollToSection}
        />

        {/* Section 2: Storefront Feature Directory ("Menu Fitur") */}
        <PublicFeatureCatalog
          onStartLogin={handleGoogleLogin}
          signingIn={signingIn}
          selectedGroup={selectedGroup}
          onSelectGroup={setSelectedGroup}
          onlyLatest={onlyLatest}
          onSetOnlyLatest={setOnlyLatest}
          searchQuery={catalogSearch}
          onSearchQueryChange={setCatalogSearch}
        />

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
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-9 h-9 rounded-lg inline-flex items-center justify-center shrink-0 border border-line-subtle bg-surface-hover"
                          style={{
                            color:
                              EXPENSE_CATEGORY_COLORS[selectedCategory] || 'var(--theme-brand)',
                          }}
                          aria-hidden="true"
                        >
                          <SelectedCategoryIcon className="w-4 h-4" />
                        </span>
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
                  const CategoryIcon = getExpenseCategoryIcon(category);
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
                        className={`relative w-full text-left px-3.5 py-3 min-h-[52px] rounded-xl border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          isActive
                            ? 'bg-brand-soft border-brand/40 text-ink'
                            : `bg-surface hover:bg-surface-hover border-line-subtle ${SUMMARY_CARD_HOVER_CLASS} text-ink-muted hover:text-ink`
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors ${
                              isActive
                                ? 'bg-surface border border-brand/25'
                                : 'bg-surface-muted border border-transparent'
                            }`}
                            style={{ color: accentColor }}
                            aria-hidden="true"
                          >
                            <CategoryIcon className="w-4 h-4" />
                          </span>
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
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="w-6 h-6 rounded-md bg-brand text-white inline-flex items-center justify-center shrink-0">
              <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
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
