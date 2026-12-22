import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  MessageSquareText,
  X,
} from 'lucide-react';
import { MOTION_EASE_OUT } from '../lib/motionPresets';
import { ActiveTab } from '../types/finance';

export interface AppTourStep {
  id: string;
  title: string;
  description: string;
  selectors?: string[];
  placementHint?: 'top' | 'bottom' | 'center';
}

const APP_TOUR_STEPS: AppTourStep[] = [
  {
    id: 'welcome',
    title: 'Selamat Datang di Keuangan Keluarga',
    description:
      'Tur singkat ini akan mengenalkan area penting agar Anda bisa langsung mencatat arus kas, memantau tagihan, dan berkolaborasi bersama keluarga dalam kurang dari 1 menit.',
    placementHint: 'center',
  },
  {
    id: 'banner',
    title: 'Banner Ringkas & Status Cloud',
    description:
      'Pantau informasi ringkas serta status sinkronisasi cloud Anda di bagian paling atas. Tekan "Atur" untuk mengganti tampilan banner sesuai selera.',
    selectors: ['[data-tour="overview-banner"]'],
    placementHint: 'bottom',
  },
  {
    id: 'balances',
    title: 'Ringkasan Saldo & Arus Kas Bulanan',
    description:
      'Lihat Total Saldo Dana dari seluruh rekening, Pemasukan, Pengeluaran, dan Arus Kas Bersih bulan berjalan. Ketuk salah satu kartu untuk langsung membuka rinciannya.',
    selectors: ['[data-tour="overview-balances"]'],
    placementHint: 'bottom',
  },
  {
    id: 'quick-add',
    title: 'Catat Transaksi Dalam Hitungan Detik',
    description:
      'Gunakan tombol ini kapan saja untuk mencatat pengeluaran, pemasukan, atau memilih mata uang asing. Di ponsel, tombol (+) selalu berada di tengah jangkauan ibu jari.',
    selectors: ['[data-tour="quick-add-btn"]'],
    placementHint: 'top',
  },
  {
    id: 'search',
    title: 'Cari Cepat & Lompat Menu (Ctrl+K)',
    description:
      'Tekan ikon Cari (atau pintasan Ctrl+K / ⌘K di komputer) untuk berpindah menu, mencari transaksi lintas bulan, menduplikat transaksi rutin, hingga mengulang tur ini kapan saja.',
    selectors: ['[data-tour="header-search"]'],
    placementHint: 'bottom',
  },
  {
    id: 'menus',
    title: 'Notifikasi & Semua Layanan Keluarga',
    description:
      'Cek pengingat tagihan dan dokumen kedaluwarsa lewat ikon Lonceng, atau buka menu lengkap (Target Tabungan, Anggaran, Menu Dapur, Streak Hemat, Arsip Dokumen, hingga Panduan).',
    selectors: ['[data-tour="mobile-more-btn"]', '[data-tour="header-notifications"]'],
    placementHint: 'top',
  },
  {
    id: 'finish',
    title: 'Siap Dipakai Bersama Keluarga',
    description:
      'Kini Anda juga bisa saling menulis pesan dan menempel daftar belanja di fitur baru Papan Catatan Bersama dalam menu Obrolan & Catatan. Tur ini dapat diulang kapan saja dari menu Panduan Pakai.',
    placementHint: 'center',
  },
];

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface AppTourOverlayProps {
  open: boolean;
  onClose: () => void;
  onComplete: () => void;
  onNavigateTab: (tab: ActiveTab) => void;
}

function isElementVisible(el: Element): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width < 4 || rect.height < 4) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false;
  }
  return true;
}

function findVisibleTarget(selectors?: string[]): HTMLElement | null {
  if (!selectors || selectors.length === 0) return null;
  for (const selector of selectors) {
    const matches = Array.from(document.querySelectorAll(selector));
    for (const match of matches) {
      if (isElementVisible(match)) {
        return match;
      }
    }
  }
  return null;
}

export function AppTourOverlay({
  open,
  onClose,
  onComplete,
  onNavigateTab,
}: AppTourOverlayProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });

  const totalSteps = APP_TOUR_STEPS.length;
  const currentStep = APP_TOUR_STEPS[stepIndex] || APP_TOUR_STEPS[0];
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === totalSteps - 1;
  const isMobile = viewport.width < 640;

  useEffect(() => {
    if (open) {
      setStepIndex(0);
    }
  }, [open]);

  const measureTarget = useCallback(() => {
    setViewport({ width: window.innerWidth, height: window.innerHeight });
    if (!open) return;
    const el = findVisibleTarget(currentStep.selectors);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const pad = 6;
    setTargetRect({
      top: Math.max(0, r.top - pad),
      left: Math.max(0, r.left - pad),
      width: Math.min(window.innerWidth, r.width + pad * 2),
      height: Math.min(window.innerHeight, r.height + pad * 2),
    });
  }, [currentStep.selectors, open]);

  useEffect(() => {
    if (!open) {
      setTargetRect(null);
      return;
    }

    const el = findVisibleTarget(currentStep.selectors);
    if (el) {
      el.scrollIntoView({
        behavior: shouldReduceMotion ? 'auto' : 'smooth',
        block: 'center',
        inline: 'nearest',
      });
    }

    let rafId = 0;
    const scheduleMeasure = () => {
      cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(measureTarget);
    };

    scheduleMeasure();
    const timer = window.setTimeout(scheduleMeasure, 340);

    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('scroll', scheduleMeasure, true);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, true);
    };
  }, [currentStep, measureTarget, open, shouldReduceMotion]);

  const handleSkip = useCallback(() => {
    onClose();
  }, [onClose]);

  const handleFinish = useCallback(() => {
    onComplete();
  }, [onComplete]);

  const handleNext = useCallback(() => {
    if (isLastStep) {
      handleFinish();
      return;
    }
    setStepIndex((prev) => Math.min(prev + 1, totalSteps - 1));
  }, [handleFinish, isLastStep, totalSteps]);

  const handlePrev = useCallback(() => {
    setStepIndex((prev) => Math.max(prev - 1, 0));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleSkip();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePrev, handleSkip, open]);

  const cardStyle = useMemo<React.CSSProperties>(() => {
    if (isMobile) {
      if (targetRect && targetRect.top + targetRect.height / 2 > viewport.height * 0.56) {
        return {
          position: 'fixed',
          left: 12,
          right: 12,
          top: 'calc(env(safe-area-inset-top, 0px) + 12px)',
        };
      }
      return {
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
      };
    }

    const cardWidth = 380;
    const margin = 16;
    const estimatedHeight = 230;

    if (!targetRect || currentStep.placementHint === 'center') {
      return {
        position: 'fixed',
        top: '50%',
        left: '50%',
        width: `min(${cardWidth}px, calc(100vw - 32px))`,
        transform: 'translate(-50%, -50%)',
      };
    }

    const spaceBelow = viewport.height - (targetRect.top + targetRect.height);
    const placeAbove =
      (currentStep.placementHint === 'top' && targetRect.top > estimatedHeight + margin) ||
      (spaceBelow < estimatedHeight + margin && targetRect.top > spaceBelow);

    let top = placeAbove
      ? targetRect.top - estimatedHeight - 14
      : targetRect.top + targetRect.height + 14;
    top = Math.max(margin, Math.min(top, viewport.height - estimatedHeight - margin));

    let left = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    left = Math.max(margin, Math.min(left, viewport.width - cardWidth - margin));

    return {
      position: 'fixed',
      top,
      left,
      width: cardWidth,
    };
  }, [currentStep.placementHint, isMobile, targetRect, viewport.height, viewport.width]);

  const progressPct = ((stepIndex + 1) / totalSteps) * 100;
  const mobileTopDock = Boolean(
    isMobile && targetRect && targetRect.top + targetRect.height / 2 > viewport.height * 0.56,
  );

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[70]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="app-tour-title"
        >
          {/* Backdrop with SVG Spotlight Cutout */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.2, ease: MOTION_EASE_OUT }}
            className="fixed inset-0"
            onClick={handleSkip}
          >
            <svg
              className="w-full h-full block"
              aria-hidden="true"
              preserveAspectRatio="none"
            >
              <defs>
                <mask id="app-tour-spotlight-mask">
                  <rect x="0" y="0" width="100%" height="100%" fill="white" />
                  {targetRect && (
                    <rect
                      x={targetRect.left}
                      y={targetRect.top}
                      width={targetRect.width}
                      height={targetRect.height}
                      rx="14"
                      ry="14"
                      fill="black"
                    />
                  )}
                </mask>
              </defs>
              <rect
                x="0"
                y="0"
                width="100%"
                height="100%"
                fill="rgba(15, 23, 42, 0.62)"
                mask="url(#app-tour-spotlight-mask)"
              />
            </svg>
          </motion.div>

          {/* Subtle Ring Around Highlighted Target */}
          {targetRect && (
            <div
              className="fixed pointer-events-none rounded-[14px] ring-2 ring-brand shadow-[0_0_0_4px_rgba(255,255,255,0.2)] transition-all duration-200"
              style={{
                top: targetRect.top,
                left: targetRect.left,
                width: targetRect.width,
                height: targetRect.height,
              }}
              aria-hidden="true"
            />
          )}

          {/* Tour Step Card */}
          <motion.div
            key={currentStep.id}
            style={cardStyle}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.22, ease: MOTION_EASE_OUT }}
            onClick={(e) => e.stopPropagation()}
            className={`bg-surface border border-line shadow-2xl overflow-hidden ${
              isMobile
                ? mobileTopDock
                  ? 'rounded-2xl'
                  : 'rounded-t-3xl pb-safe-sheet'
                : 'rounded-2xl'
            }`}
          >
            {/* Progress Hairline */}
            <div className="h-1 w-full bg-surface-muted overflow-hidden">
              <div
                className="h-full bg-brand transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="p-5 space-y-4">
              {/* Top Row */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-ink-subtle">
                  <Compass className="w-4 h-4 text-brand shrink-0" />
                  <span className="font-medium text-brand-ink">Tur Pengenalan</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Langkah {stepIndex + 1} dari {totalSteps}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSkip}
                  className="min-h-[34px] min-w-[34px] -mt-1 -mr-1 flex items-center justify-center rounded-lg text-ink-subtle hover:text-ink hover:bg-surface-hover transition-colors"
                  aria-label="Tutup tur pengenalan"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Copy */}
              <div className="space-y-1.5">
                <h3
                  id="app-tour-title"
                  className="text-base font-semibold text-ink leading-snug"
                >
                  {currentStep.title}
                </h3>
                <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                  {currentStep.description}
                </p>
              </div>

              {/* Final Step Quick Action */}
              {isLastStep && (
                <button
                  type="button"
                  onClick={() => {
                    handleFinish();
                    onNavigateTab('chat');
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-xl transition-opacity"
                >
                  <MessageSquareText className="w-4 h-4 shrink-0" />
                  <span>Coba Obrolan &amp; Papan Catatan</span>
                </button>
              )}

              {/* Footer Controls */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-line-subtle">
                <button
                  type="button"
                  onClick={handleSkip}
                  className="px-2.5 py-2 min-h-[40px] text-xs font-medium text-ink-subtle hover:text-ink transition-colors whitespace-nowrap"
                >
                  {isLastStep ? 'Tutup' : 'Lewati'}
                </button>

                <div className="flex items-center gap-2">
                  {!isFirstStep && (
                    <button
                      type="button"
                      onClick={handlePrev}
                      className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-xl transition-colors whitespace-nowrap"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Kembali</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-xl transition-colors whitespace-nowrap"
                  >
                    <span>
                      {isFirstStep ? 'Mulai Tur' : isLastStep ? 'Selesai' : 'Lanjut'}
                    </span>
                    {!isLastStep && <ArrowRight className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
