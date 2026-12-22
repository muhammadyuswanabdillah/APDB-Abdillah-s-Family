import { useEffect, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  ImageIcon,
  Pause,
  Play,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import { MOTION_EASE_OUT } from '../lib/motionPresets';
import { ActiveTab, BannerSettings, CloudSyncStatusInfo } from '../types/finance';

interface SlideshowBannerProps {
  settings: BannerSettings;
  cloudSyncStatus?: CloudSyncStatusInfo;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenBannerSettings: () => void;
}

function formatSyncTime(timestamp: number | null): string | null {
  if (!timestamp) return null;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return null;
  }
}

export function SlideshowBanner({
  settings,
  cloudSyncStatus,
  onNavigateTab,
  onOpenBannerSettings,
}: SlideshowBannerProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const slides = settings.slides;
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [paused, setPaused] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (activeIndex >= slides.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, slides.length]);

  useEffect(() => {
    if (
      shouldReduceMotion ||
      !settings.enabled ||
      !settings.autoPlay ||
      paused ||
      slides.length <= 1
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, settings.intervalSeconds * 1000);
    return () => window.clearInterval(timer);
  }, [
    settings.enabled,
    settings.autoPlay,
    settings.intervalSeconds,
    paused,
    shouldReduceMotion,
    slides.length,
  ]);

  if (!settings.enabled || slides.length === 0) {
    return null;
  }

  const currentSlide = slides[activeIndex] || slides[0];
  const hasImage = Boolean(currentSlide.imageUrl) && !failedImages[currentSlide.id];
  const hasMultipleSlides = slides.length > 1;

  const syncState = cloudSyncStatus?.state ?? 'synced';
  const lastSyncTimeLabel = formatSyncTime(cloudSyncStatus?.lastSyncedAt ?? null);

  const syncBadgeConfig = (() => {
    if (syncState === 'offline') {
      return {
        label: 'Offline · Cache Lokal',
        dotClass: 'bg-slate-300',
        badgeClass: 'bg-slate-900/75 border-white/20 text-white/90',
        tooltip: 'Perangkat sedang offline. Perubahan disimpan di cache lokal dan akan otomatis tersinkron saat terhubung kembali.',
        icon: <CloudOff className="w-3.5 h-3.5 text-slate-300 shrink-0" aria-hidden="true" />,
      };
    }
    if (syncState === 'attention') {
      return {
        label: 'Sinkron Parsial · Cek Rules',
        dotClass: 'bg-amber-400',
        badgeClass: 'bg-amber-950/75 border-amber-400/35 text-amber-100',
        tooltip: 'Sebagian koleksi cloud memerlukan pembaruan Firestore Rules agar sinkronisasi lintas modul berjalan penuh.',
        icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />,
      };
    }
    if (syncState === 'syncing') {
      return {
        label: 'Menyinkronkan Cloud...',
        dotClass: 'bg-sky-400',
        badgeClass: 'bg-sky-950/70 border-sky-400/35 text-sky-100',
        tooltip: 'Sedang mengirim atau memuat pembaruan data real-time dari server Firestore.',
        icon: (
          <RefreshCw
            className={`w-3.5 h-3.5 text-sky-300 shrink-0 ${
              shouldReduceMotion ? '' : 'animate-spin'
            }`}
            aria-hidden="true"
          />
        ),
      };
    }
    if (syncState === 'cache') {
      return {
        label: 'Cache Lokal · Menghubungkan',
        dotClass: 'bg-amber-300',
        badgeClass: 'bg-slate-900/70 border-white/20 text-white/90',
        tooltip: 'Menampilkan data dari cache lokal sambil menunggu konfirmasi server Firestore.',
        icon: <Cloud className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />,
      };
    }
    return {
      label: lastSyncTimeLabel
        ? `Cloud Real-Time · ${lastSyncTimeLabel}`
        : 'Cloud Real-Time · Tersinkron',
      dotClass: 'bg-emerald-400',
      badgeClass: 'bg-emerald-950/65 border-emerald-400/35 text-emerald-50',
      tooltip: lastSyncTimeLabel
        ? `Terhubung langsung ke database Firestore. Sinkronisasi server terakhir pukul ${lastSyncTimeLabel}.`
        : 'Terhubung langsung ke database Firestore secara real-time.',
      icon: <Cloud className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />,
    };
  })();

  function goToSlide(nextIndex: number) {
    if (nextIndex === activeIndex || !hasMultipleSlides) return;
    setDirection(nextIndex > activeIndex ? 1 : -1);
    setActiveIndex(nextIndex);
  }

  function goPrev() {
    if (!hasMultipleSlides) return;
    setDirection(-1);
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }

  function goNext() {
    if (!hasMultipleSlides) return;
    setDirection(1);
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (!hasMultipleSlides) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrev();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goNext();
    }
  }

  return (
    <section
      aria-label="Slideshow informasi keluarga"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="group relative overflow-hidden rounded-2xl sm:rounded-xl border border-line bg-slate-950 text-white shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      {/* Top Auto-Advance Progress Hairline (Compositor-only scaleX) */}
      {hasMultipleSlides && (
        <div
          className="relative z-20 h-0.5 w-full bg-white/15 overflow-hidden"
          aria-hidden="true"
        >
          {!shouldReduceMotion && settings.autoPlay && !paused ? (
            <motion.div
              key={`banner-progress-${currentSlide.id}-${activeIndex}`}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: settings.intervalSeconds, ease: 'linear' }}
              className="h-full w-full origin-left bg-white/80"
            />
          ) : (
            <div
              className="h-full w-full origin-left bg-white/60 transition-transform duration-200"
              style={{ transform: `scaleX(${(activeIndex + 1) / slides.length})` }}
            />
          )}
        </div>
      )}

      {/* Side Floating Prev / Next Arrows for Desktop */}
      {hasMultipleSlides && (
        <>
          <motion.button
            type="button"
            onClick={goPrev}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.92 }}
            aria-label="Slide fitur sebelumnya"
            title="Slide sebelumnya"
            className="hidden md:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 items-center justify-center rounded-full bg-slate-950/55 hover:bg-slate-950/80 border border-white/20 text-white backdrop-blur-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </motion.button>

          <motion.button
            type="button"
            onClick={goNext}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.92 }}
            aria-label="Slide fitur berikutnya"
            title="Slide berikutnya"
            className="hidden md:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 items-center justify-center rounded-full bg-slate-950/55 hover:bg-slate-950/80 border border-white/20 text-white backdrop-blur-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </motion.button>
        </>
      )}

      <div className="relative min-h-[172px] sm:min-h-[268px] lg:min-h-[288px] flex flex-col justify-between p-4 sm:p-7 md:px-16">
        {/* Background Media Layer */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentSlide.id}
            initial={shouldReduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.32, ease: MOTION_EASE_OUT }}
            className="absolute inset-0"
          >
            {hasImage ? (
              <img
                src={currentSlide.imageUrl}
                alt={currentSlide.title}
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedImages((prev) => ({ ...prev, [currentSlide.id]: true }))
                }
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                className={`h-full w-full bg-gradient-to-br ${
                  currentSlide.gradientClass || 'from-emerald-950 via-teal-900 to-slate-900'
                } flex items-center justify-end pr-12`}
              >
                <ImageIcon className="w-28 h-28 text-white/10" aria-hidden="true" />
              </div>
            )}
            <div
              className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/68 to-slate-950/30"
              aria-hidden="true"
            />
          </motion.div>
        </AnimatePresence>

        {/* Banner Header Row + Real-Time Cloud Sync Status Badge */}
        <div className="relative z-10 w-full space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-medium text-white/80 tracking-wide min-w-0">
              <span className="font-mono tabular-nums shrink-0">
                {String(activeIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{currentSlide.kicker}</span>
            </div>

            <div
              role="status"
              aria-live="polite"
              title={syncBadgeConfig.tooltip}
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full border backdrop-blur-xs text-[10px] sm:text-[11px] font-medium whitespace-nowrap shrink-0 ${syncBadgeConfig.badgeClass}`}
            >
              <span className="relative flex h-1.5 w-1.5 sm:h-2 sm:w-2 shrink-0" aria-hidden="true">
                {!shouldReduceMotion && syncState === 'synced' && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
                )}
                <span
                  className={`relative inline-flex rounded-full h-1.5 w-1.5 sm:h-2 sm:w-2 ${syncBadgeConfig.dotClass}`}
                />
              </span>
              {syncBadgeConfig.icon}
              <span className="tabular-nums">{syncBadgeConfig.label}</span>
            </div>
          </div>

          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={`${currentSlide.id}-text`}
              custom={direction}
              initial={
                shouldReduceMotion
                  ? false
                  : { opacity: 0, x: direction > 0 ? 18 : -18 }
              }
              animate={{ opacity: 1, x: 0 }}
              exit={
                shouldReduceMotion
                  ? undefined
                  : { opacity: 0, x: direction > 0 ? -18 : 18 }
              }
              transition={{ duration: shouldReduceMotion ? 0 : 0.24, ease: MOTION_EASE_OUT }}
              className="max-w-2xl space-y-1.5 sm:space-y-2"
            >
              <h2 className="text-lg sm:text-2xl lg:text-[26px] font-bold tracking-tight text-white leading-snug">
                {currentSlide.title}
              </h2>
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed max-w-xl line-clamp-2 sm:line-clamp-none">
                {currentSlide.subtitle}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Bottom Controls Bar */}
        <div className="relative z-10 pt-4 sm:pt-5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2">
            {currentSlide.ctaLabel && (
              <motion.button
                type="button"
                whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                onClick={() => onNavigateTab(currentSlide.ctaTab || 'ledger')}
                className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 min-h-[38px] sm:min-h-[40px] text-xs sm:text-sm font-semibold text-slate-950 bg-white hover:bg-slate-100 rounded-xl sm:rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{currentSlide.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </motion.button>
            )}
            <button
              type="button"
              onClick={onOpenBannerSettings}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] sm:min-h-[40px] text-xs font-medium text-white/90 bg-white/15 hover:bg-white/25 backdrop-blur-xs rounded-xl sm:rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Atur Banner</span>
              <span className="sm:hidden">Atur</span>
            </button>
          </div>

          {/* Interactive Dots + Manual Next/Prev + Pause/Play Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div
              className="flex items-center px-1.5 sm:px-2 rounded-full bg-black/30 backdrop-blur-xs border border-white/15"
              role="tablist"
              aria-label="Indikator titik pilih slide fitur"
            >
              {slides.map((s, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Slide ${idx + 1} dari ${slides.length}: ${s.kicker}`}
                    title={`${idx + 1}. ${s.kicker}`}
                    onClick={() => goToSlide(idx)}
                    className="h-8 sm:h-9 px-1 sm:px-1.5 inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-full"
                  >
                    <span
                      className={`block h-2 sm:h-2.5 rounded-full transition-all duration-200 ${
                        isActive
                          ? 'w-5 sm:w-6 bg-white shadow-xs'
                          : 'w-2 sm:w-2.5 bg-white/45 hover:bg-white/80'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {hasMultipleSlides && (
              <div className="flex items-center gap-1 sm:gap-1.5">
                {settings.autoPlay && (
                  <button
                    type="button"
                    onClick={() => setPaused((p) => !p)}
                    className="min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 border border-white/15 text-white transition-colors cursor-pointer"
                    aria-label={paused ? 'Putar otomatis banner' : 'Jeda otomatis banner'}
                    title={paused ? 'Putar otomatis' : 'Jeda sementara'}
                  >
                    {paused ? (
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}

                <motion.button
                  type="button"
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
                  onClick={goPrev}
                  className="min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 border border-white/15 text-white transition-colors cursor-pointer"
                  aria-label="Slide sebelumnya"
                  title="Slide sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
                  onClick={goNext}
                  className="min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 border border-white/15 text-white transition-colors cursor-pointer"
                  aria-label="Slide berikutnya"
                  title="Slide berikutnya"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </motion.button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
