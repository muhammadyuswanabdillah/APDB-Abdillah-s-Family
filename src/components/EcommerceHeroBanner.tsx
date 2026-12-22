import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Home,
  MessageCircle,
  NotebookPen,
  ShieldCheck,
  Target,
  UtensilsCrossed,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import bannerFamilyFinanceImg from '../assets/images/banner_family_finance_1796802371533.jpg';
import bannerFamilyFunImg from '../assets/images/banner_family_fun_photo_1797907433109.jpg';
import bannerSavingsGoalsImg from '../assets/images/banner_savings_goals_1796802372256.jpg';
import bannerSmartHomeImg from '../assets/images/banner_smart_home_budget_1796802372708.jpg';
import promoWhatsappImg from '../assets/images/feat_whatsapp_alerts_1797486008678.jpg';
import promoKitchenImg from '../assets/images/feat_kitchen_planner_1797486008937.jpg';
import type { FeatureDomainGroup } from '../lib/featuresCatalog';
import { MOTION_EASE_OUT } from '../lib/motionPresets';

interface BannerSlide {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  secondaryLabel: string;
  image: string;
  imageAlt: string;
  action: 'login' | 'group' | 'latest';
  group?: 'all' | FeatureDomainGroup;
  searchHint?: string;
}

const HERO_SLIDES: readonly BannerSlide[] = [
  {
    id: 'main-finance',
    tag: 'Kas Keluarga · All-in-One',
    title: 'Atur gaji, tagihan rutin & tabungan rumah tangga dalam satu layar.',
    subtitle:
      'Catat arus kas dari rekening bank hingga tunai, cocokkan saldo nyata, dan pantau laporan bulanan bersama pasangan.',
    ctaLabel: 'Mulai Catat Gratis',
    secondaryLabel: 'Lihat Semua Fitur',
    image: bannerFamilyFinanceImg,
    imageAlt: 'Ibu rumah tangga mencatat pembukuan keuangan keluarga di meja kayu yang hangat',
    action: 'login',
  },
  {
    id: 'family-fun',
    tag: 'Rilis Baru v3.10.0 · Hiburan',
    title: 'Seru & Game Keluarga: Roda Putar, Kuis Finansial & Nobar Film.',
    subtitle:
      'Isi waktu santai di rumah dengan Memory Match, Kocok Arisan beranimasi, Mixer Suara Santai offline, dan Tantangan Hemat.',
    ctaLabel: 'Lihat Fitur Hiburan',
    secondaryLabel: 'Masuk & Coba',
    image: bannerFamilyFunImg,
    imageAlt: 'Keluarga Indonesia bermain permainan papan bersama dengan ceria di ruang tamu',
    action: 'latest',
    group: 'keamanan_media',
  },
  {
    id: 'savings-zakat',
    tag: 'Rencana & Kebiasaan',
    title: 'Pisahkan target tabungan, Sinking Fund & hitung Zakat Mal otomatis.',
    subtitle:
      'Siapkan dana mudik, pendidikan anak, dan dana darurat lengkap dengan pelacak Haul 354 hari dan rollover anggaran.',
    ctaLabel: 'Jelajahi Rencana',
    secondaryLabel: 'Masuk & Coba',
    image: bannerSavingsGoalsImg,
    imageAlt: 'Miniatur rumah kayu, buku catatan kulit, dan kunci rumah di meja hangat',
    action: 'group',
    group: 'perencanaan_kebiasaan',
  },
  {
    id: 'wa-csv',
    tag: 'Otomasi & Kolaborasi',
    title: 'Ringkasan harian ke WhatsApp Web & impor mutasi CSV tanpa dobel.',
    subtitle:
      'Pindai QR sekali untuk laporan otomatis, catat transaksi langsung dari chat WA, dan hubungkan akun keluarga secara aman.',
    ctaLabel: 'Cek Otomasi WA',
    secondaryLabel: 'Masuk & Coba',
    image: bannerSmartHomeImg,
    imageAlt: 'Buku perencanaan rumah tangga terbuka dengan pena dan tanaman hijau di dekat jendela',
    action: 'group',
    group: 'otomasi_kolaborasi',
  },
];

interface QuickShortcut {
  id: string;
  label: string;
  icon: LucideIcon;
  toneClass: string;
  group?: 'all' | FeatureDomainGroup;
  search?: string;
  anchor?: string;
  onlyLatest?: boolean;
}

const QUICK_SHORTCUTS: readonly QuickShortcut[] = [
  {
    id: 'shortcut-ledger',
    label: 'Buku Kas',
    icon: NotebookPen,
    toneClass: 'bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/20',
    group: 'keuangan_harian',
    search: '',
  },
  {
    id: 'shortcut-budget',
    label: 'Anggaran',
    icon: Wallet,
    toneClass: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
    group: 'keuangan_harian',
    search: 'Saldo',
  },
  {
    id: 'shortcut-goals',
    label: 'Target & Zakat',
    icon: Target,
    toneClass: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/20',
    group: 'perencanaan_kebiasaan',
    search: 'Zakat',
  },
  {
    id: 'shortcut-kitchen',
    label: 'Menu Dapur',
    icon: UtensilsCrossed,
    toneClass: 'bg-orange-500/12 text-orange-700 dark:text-orange-300 border-orange-500/20',
    group: 'perencanaan_kebiasaan',
    search: 'Dapur',
  },
  {
    id: 'shortcut-wa',
    label: 'WhatsApp Web',
    icon: MessageCircle,
    toneClass: 'bg-green-500/12 text-green-700 dark:text-green-300 border-green-500/20',
    group: 'otomasi_kolaborasi',
    search: 'WhatsApp',
  },
  {
    id: 'shortcut-family',
    label: 'Keluarga',
    icon: Home,
    toneClass: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/20',
    group: 'otomasi_kolaborasi',
    search: 'Household',
  },
  {
    id: 'shortcut-fun',
    label: 'Seru & Game',
    icon: Gamepad2,
    toneClass: 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/20',
    group: 'keamanan_media',
    search: '',
    onlyLatest: true,
  },
  {
    id: 'shortcut-security',
    label: 'Keamanan',
    icon: ShieldCheck,
    toneClass: 'bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-500/20',
    anchor: 'keamanan',
  },
];

const AUTOPLAY_INTERVAL_MS = 5600;

interface EcommerceHeroBannerProps {
  totalFeaturesCount: number;
  latestVersion: string;
  signingIn: boolean;
  onStartLogin: () => void;
  onNavigateCatalog: (options: {
    group?: 'all' | FeatureDomainGroup;
    search?: string;
    onlyLatest?: boolean;
  }) => void;
  onScrollToSection: (sectionId: string) => void;
}

export function EcommerceHeroBanner({
  totalFeaturesCount,
  latestVersion,
  signingIn,
  onStartLogin,
  onNavigateCatalog,
  onScrollToSection,
}: EcommerceHeroBannerProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const slide = HERO_SLIDES[activeIndex] ?? HERO_SLIDES[0];

  useEffect(() => {
    if (shouldReduceMotion || isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, AUTOPLAY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, shouldReduceMotion]);

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  const handlePrimaryCta = (current: BannerSlide) => {
    if (current.action === 'login') {
      onStartLogin();
    } else if (current.action === 'latest') {
      onNavigateCatalog({
        group: current.group ?? 'all',
        search: '',
        onlyLatest: true,
      });
    } else {
      onNavigateCatalog({
        group: current.group ?? 'all',
        search: current.searchHint ?? '',
        onlyLatest: false,
      });
    }
  };

  return (
    <section
      id="beranda"
      className="border-b border-line-subtle bg-gradient-to-b from-surface to-canvas py-4 sm:py-6"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        {/* E-Commerce 12-Col Banner Split: 8-Col Main Carousel + 4-Col Stacked Promos */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          {/* Main Promo Carousel */}
          <div
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            className="lg:col-span-8 relative rounded-2xl overflow-hidden border border-line bg-slate-900 min-h-[260px] sm:min-h-[320px] lg:min-h-[340px] flex"
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={slide.id}
                initial={shouldReduceMotion ? false : { opacity: 0.25 }}
                animate={{ opacity: 1 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0.25 }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.35, ease: MOTION_EASE_OUT }}
                className="relative w-full h-full min-h-[260px] sm:min-h-[320px] lg:min-h-[340px] flex items-center"
              >
                <img
                  src={slide.image}
                  alt={slide.imageAlt}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
                {/* Crisp gradient scrim for guaranteed readability */}
                <div
                  className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/65 to-slate-950/20"
                  aria-hidden="true"
                />

                <div className="relative z-10 px-5 pt-6 pb-11 sm:px-14 sm:py-8 lg:px-14 lg:py-10 max-w-xl space-y-3 sm:space-y-4 text-white">
                  <div className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-semibold text-emerald-200 tracking-wide">
                    <span>{slide.tag}</span>
                    {slide.id === 'main-finance' && (
                      <span className="font-mono text-white/75 tabular-nums">{latestVersion}</span>
                    )}
                  </div>

                  <h1 className="text-xl sm:text-3xl font-bold tracking-tight leading-[1.18] text-white">
                    {slide.title}
                  </h1>

                  <p className="text-xs sm:text-sm text-white/85 leading-relaxed line-clamp-3 sm:line-clamp-none">
                    {slide.subtitle}
                  </p>

                  <div className="pt-1 flex flex-wrap items-center gap-2.5 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => handlePrimaryCta(slide)}
                      disabled={slide.action === 'login' && signingIn}
                      className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold text-white bg-brand hover:bg-brand-hover rounded-xl transition-colors shadow-sm cursor-pointer disabled:opacity-70 whitespace-nowrap"
                    >
                      <span>
                        {slide.action === 'login' && signingIn
                          ? 'Memproses...'
                          : slide.ctaLabel}
                      </span>
                      <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        slide.action === 'login'
                          ? onScrollToSection('fitur')
                          : onStartLogin()
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] text-xs sm:text-sm font-medium text-white bg-white/15 hover:bg-white/25 backdrop-blur-xs border border-white/25 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>
                        {slide.action === 'login'
                          ? `Lihat ${totalFeaturesCount} Fitur`
                          : slide.secondaryLabel}
                      </span>
                    </button>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Carousel Controls */}
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Banner sebelumnya"
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full bg-black/35 hover:bg-black/55 text-white border border-white/20 backdrop-blur-xs absolute left-3 top-1/2 -translate-y-1/2 z-20 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Banner berikutnya"
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full bg-black/35 hover:bg-black/55 text-white border border-white/20 backdrop-blur-xs absolute right-3 top-1/2 -translate-y-1/2 z-20 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Bottom Indicator Dots */}
            <div className="absolute bottom-3.5 left-5 sm:left-14 z-20 flex items-center gap-1.5">
              {HERO_SLIDES.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`Tampilkan banner ${idx + 1}: ${item.tag}`}
                    aria-pressed={isActive}
                    onClick={() => setActiveIndex(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      isActive ? 'w-6 bg-white' : 'w-2 bg-white/45 hover:bg-white/75'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Right 2 Stacked Side Promo Cards */}
          <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-3.5">
            <button
              type="button"
              onClick={() =>
                onNavigateCatalog({
                  group: 'otomasi_kolaborasi',
                  search: 'WhatsApp',
                  onlyLatest: false,
                })
              }
              className="group relative rounded-2xl overflow-hidden border border-line bg-slate-900 min-h-[126px] lg:min-h-0 lg:flex-1 text-left cursor-pointer flex items-end"
            >
              <img
                src={promoWhatsappImg}
                alt="Promo otomasi notifikasi WhatsApp Web"
                loading="lazy"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-slate-950/88 via-slate-950/45 to-transparent"
                aria-hidden="true"
              />
              <div className="relative z-10 p-3.5 sm:p-4 text-white space-y-0.5 w-full">
                <p className="text-[11px] font-medium text-emerald-200">Otomasi Harian</p>
                <p className="text-sm sm:text-base font-bold leading-snug">
                  Notifikasi &amp; Catat WA Web
                </p>
                <p className="hidden sm:block text-xs text-white/80">
                  Kirim rekap &amp; catat 2-arah lewat chat →
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                onNavigateCatalog({
                  group: 'perencanaan_kebiasaan',
                  search: 'Dapur',
                  onlyLatest: false,
                })
              }
              className="group relative rounded-2xl overflow-hidden border border-line bg-slate-900 min-h-[126px] lg:min-h-0 lg:flex-1 text-left cursor-pointer flex items-end"
            >
              <img
                src={promoKitchenImg}
                alt="Promo perencana menu dapur dan belanja troli"
                loading="lazy"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-slate-950/88 via-slate-950/45 to-transparent"
                aria-hidden="true"
              />
              <div className="relative z-10 p-3.5 sm:p-4 text-white space-y-0.5 w-full">
                <p className="text-[11px] font-medium text-amber-200">Dapur &amp; Belanja</p>
                <p className="text-sm sm:text-base font-bold leading-snug">
                  Menu 7 Hari &amp; Mode Troli
                </p>
                <p className="hidden sm:block text-xs text-white/80">
                  Hemat belanja dapur tanpa impulsif →
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* E-Commerce Quick Icon Shortcut Menu Grid */}
        <div className="bg-surface border border-line rounded-2xl p-3 sm:p-4">
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 sm:gap-3">
            {QUICK_SHORTCUTS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.anchor) {
                      onScrollToSection(item.anchor);
                    } else {
                      onNavigateCatalog({
                        group: item.group ?? 'all',
                        search: item.search ?? '',
                        onlyLatest: Boolean(item.onlyLatest),
                      });
                    }
                  }}
                  className="group flex flex-col items-center justify-start gap-2 py-2 px-1 rounded-xl hover:bg-surface-hover transition-colors cursor-pointer"
                >
                  <span
                    className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl border inline-flex items-center justify-center transition-transform duration-200 group-hover:-translate-y-0.5 ${item.toneClass}`}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] sm:text-xs font-medium text-ink text-center leading-tight line-clamp-2">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
