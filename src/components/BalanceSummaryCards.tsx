import { type MouseEvent, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { formatMonthLabel } from '../lib/constants';
import { ActiveTab } from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';

interface BalanceSummaryCardsProps {
  monthKey: string;
  kpiPadding: string;
  totalBalance: number;
  fundingSourceCount: number;
  monthIncomeTotal: number;
  monthIncomeCount: number;
  monthExpenseTotal: number;
  monthExpenseCount: number;
  monthNetCashflow: number;
  onNavigateTab: (tab: ActiveTab) => void;
}

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const CARD_SPRING = {
  type: 'spring' as const,
  stiffness: 300,
  damping: 25,
  mass: 0.8,
};

const HOVER_SPRING = {
  type: 'spring' as const,
  stiffness: 480,
  damping: 26,
  mass: 0.58,
};

const TILT_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 28,
  mass: 0.52,
};

const TAP_SPRING = {
  type: 'spring' as const,
  stiffness: 560,
  damping: 32,
  mass: 0.58,
};

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.02,
    },
  },
};

const cardEntryVariants = {
  hidden: { opacity: 0, y: 16, scale: 0.97 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      ...CARD_SPRING,
      opacity: { duration: 0.28, ease: EASE_OUT },
    },
  },
};

const focalCardVariants = {
  rest: { y: 0, scale: 1, transition: HOVER_SPRING },
  hover: { y: -6, scale: 1.018, transition: HOVER_SPRING },
  tap: { y: -1, scale: 0.984, transition: TAP_SPRING },
};

const interactiveCardVariants = {
  rest: { y: 0, scale: 1, transition: HOVER_SPRING },
  hover: { y: -5, scale: 1.015, transition: HOVER_SPRING },
  tap: { y: 0, scale: 0.985, transition: TAP_SPRING },
};

const arrowShellVariants = {
  rest: { scale: 1, transition: HOVER_SPRING },
  hover: { scale: 1.08, transition: HOVER_SPRING },
  tap: { scale: 0.9, transition: TAP_SPRING },
};

const arrowBadgeBgVariants = {
  rest: { opacity: 0, scale: 0.72, transition: HOVER_SPRING },
  hover: { opacity: 1, scale: 1, transition: HOVER_SPRING },
  tap: { opacity: 0.85, scale: 0.92, transition: TAP_SPRING },
};

const arrowOutVariants = {
  rest: { x: 0, y: 0, opacity: 0.78, transition: HOVER_SPRING },
  hover: { x: 14, y: -14, opacity: 0, transition: { duration: 0.16, ease: EASE_OUT } },
  tap: { x: 10, y: -10, opacity: 0, transition: TAP_SPRING },
};

const arrowInVariants = {
  rest: { x: -14, y: 14, opacity: 0, transition: { duration: 0.15, ease: EASE_OUT } },
  hover: { x: 0, y: 0, opacity: 1, transition: HOVER_SPRING },
  tap: { x: 0, y: 0, scale: 0.92, opacity: 0.9, transition: TAP_SPRING },
};

const textShiftVariants = {
  rest: { x: 0, transition: HOVER_SPRING },
  hover: { x: 3, transition: HOVER_SPRING },
  tap: { x: 0, transition: TAP_SPRING },
};

const amountHoverVariants = {
  rest: { x: 0, scale: 1, transition: HOVER_SPRING },
  hover: { x: 3, scale: 1.022, transition: { ...HOVER_SPRING, delay: 0.015 } },
  tap: { x: 0, scale: 0.99, transition: TAP_SPRING },
};

const topAccentVariants = {
  rest: { opacity: 0, scaleX: 0.2, transition: HOVER_SPRING },
  hover: { opacity: 1, scaleX: 1, transition: HOVER_SPRING },
  tap: { opacity: 0.85, scaleX: 0.9, transition: TAP_SPRING },
};

const borderRingHoverVariants = {
  rest: { opacity: 0, scale: 0.994, transition: { duration: 0.16, ease: EASE_OUT } },
  hover: { opacity: 1, scale: 1, transition: HOVER_SPRING },
  tap: { opacity: 0.75, scale: 0.996, transition: TAP_SPRING },
};

const ringVariants = {
  rest: { scale: 1, rotate: 0, opacity: 0.11, transition: HOVER_SPRING },
  hover: { scale: 1.16, rotate: -8, opacity: 0.2, transition: HOVER_SPRING },
  tap: { scale: 1.04, rotate: -2, opacity: 0.13, transition: TAP_SPRING },
};

const ambientMotifVariants = {
  rest: { scale: 0.88, opacity: 0, x: 8, y: 8, transition: { duration: 0.2, ease: EASE_OUT } },
  hover: { scale: 1.08, opacity: 1, x: 0, y: 0, transition: HOVER_SPRING },
  tap: { scale: 0.96, opacity: 0.65, x: 3, y: 3, transition: TAP_SPRING },
};

const shimmerVariants = {
  rest: { x: '-125%', opacity: 0, transition: { duration: 0.18 } },
  hover: {
    x: '125%',
    opacity: [0, 0.95, 0],
    transition: { duration: 0.64, ease: EASE_OUT },
  },
};

const hintCueVariants = {
  rest: { opacity: 0, x: -7, transition: { duration: 0.14, ease: EASE_OUT } },
  hover: { opacity: 1, x: 0, transition: { ...HOVER_SPRING, delay: 0.025 } },
  tap: { opacity: 0.85, x: 0, transition: TAP_SPRING },
};

const hintUnderlineVariants = {
  rest: { scaleX: 0, opacity: 0, transition: { duration: 0.12, ease: EASE_OUT } },
  hover: { scaleX: 1, opacity: 0.9, transition: { ...HOVER_SPRING, delay: 0.05 } },
  tap: { scaleX: 0.85, opacity: 0.7, transition: TAP_SPRING },
};

type PulseKey = 'balance' | 'income' | 'expense' | 'net';

function HoverArrowPortal({
  shouldReduceMotion,
  badgeClassName,
  iconClassName = '',
}: {
  shouldReduceMotion: boolean;
  badgeClassName: string;
  iconClassName?: string;
}) {
  if (shouldReduceMotion) {
    return (
      <span
        className={`relative inline-flex items-center justify-center w-6 h-6 rounded-lg shrink-0 ${iconClassName}`}
        aria-hidden="true"
      >
        <ArrowUpRight className="w-3.5 h-3.5" />
      </span>
    );
  }

  return (
    <motion.span
      variants={arrowShellVariants}
      className="relative inline-flex items-center justify-center w-6 h-6 rounded-lg overflow-hidden shrink-0"
      aria-hidden="true"
    >
      <motion.span
        variants={arrowBadgeBgVariants}
        className={`absolute inset-0 rounded-lg ${badgeClassName}`}
      />
      <motion.span
        variants={arrowOutVariants}
        className={`relative inline-flex items-center justify-center ${iconClassName}`}
      >
        <ArrowUpRight className="w-3.5 h-3.5" />
      </motion.span>
      <motion.span
        variants={arrowInVariants}
        className={`absolute inset-0 inline-flex items-center justify-center ${iconClassName}`}
      >
        <ArrowUpRight className="w-3.5 h-3.5" />
      </motion.span>
    </motion.span>
  );
}

function HoverActionCue({
  label,
  shouldReduceMotion,
  textClassName,
  underlineClassName,
}: {
  label: string;
  shouldReduceMotion: boolean;
  textClassName: string;
  underlineClassName: string;
}) {
  if (shouldReduceMotion) {
    return (
      <span className={`hidden sm:inline text-[11px] font-medium ${textClassName}`}>
        {label}
      </span>
    );
  }

  return (
    <motion.span
      variants={hintCueVariants}
      className={`hidden sm:inline-flex flex-col items-end text-[11px] font-medium ${textClassName}`}
    >
      <span>{label}</span>
      <motion.span
        aria-hidden="true"
        variants={hintUnderlineVariants}
        className={`h-[1.5px] w-full rounded-full origin-left ${underlineClassName}`}
      />
    </motion.span>
  );
}

function useCardPointerSpotlight(
  shouldReduceMotion: boolean,
  rgbaColor: string,
  radiusPx = 200,
  tiltDegrees = 1.6,
) {
  const cardRef = useRef<HTMLButtonElement | null>(null);
  const [hovered, setHovered] = useState(false);

  const rawMouseX = useMotionValue(140);
  const rawMouseY = useMotionValue(56);
  const rawTiltX = useMotionValue(0);
  const rawTiltY = useMotionValue(0);

  const smoothMouseX = useSpring(rawMouseX, { stiffness: 380, damping: 28 });
  const smoothMouseY = useSpring(rawMouseY, { stiffness: 380, damping: 28 });
  const smoothTiltX = useSpring(rawTiltX, TILT_SPRING);
  const smoothTiltY = useSpring(rawTiltY, TILT_SPRING);

  const spotlightOpacity = useSpring(hovered && !shouldReduceMotion ? 1 : 0, {
    stiffness: 360,
    damping: 30,
  });

  const spotlightBackground = useMotionTemplate`radial-gradient(${radiusPx}px circle at ${smoothMouseX}px ${smoothMouseY}px, ${rgbaColor}, transparent 72%)`;
  const rotateX = useTransform(smoothTiltX, (v) =>
    shouldReduceMotion || tiltDegrees <= 0 ? 0 : v,
  );
  const rotateY = useTransform(smoothTiltY, (v) =>
    shouldReduceMotion || tiltDegrees <= 0 ? 0 : v,
  );
  const parallaxX = useTransform(smoothTiltY, (v) =>
    shouldReduceMotion || tiltDegrees <= 0 ? 0 : -v * 2.6,
  );
  const parallaxY = useTransform(smoothTiltX, (v) =>
    shouldReduceMotion || tiltDegrees <= 0 ? 0 : v * 2.4,
  );

  const updatePointer = (event: MouseEvent<HTMLButtonElement>, instantPosition = false) => {
    if (shouldReduceMotion) return;
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    if (instantPosition) {
      rawMouseX.jump(x);
      rawMouseY.jump(y);
    } else {
      rawMouseX.set(x);
      rawMouseY.set(y);
    }

    if (tiltDegrees > 0) {
      const normX = (x / rect.width - 0.5) * 2;
      const normY = (y / rect.height - 0.5) * 2;
      rawTiltX.set(-normY * tiltDegrees);
      rawTiltY.set(normX * (tiltDegrees + 0.15));
    }
  };

  const onMouseMove = (event: MouseEvent<HTMLButtonElement>) => {
    updatePointer(event, false);
  };

  const onMouseEnter = (event: MouseEvent<HTMLButtonElement>) => {
    if (shouldReduceMotion) return;
    updatePointer(event, true);
    setHovered(true);
  };

  const onMouseLeave = () => {
    setHovered(false);
    if (tiltDegrees > 0) {
      rawTiltX.set(0);
      rawTiltY.set(0);
    }
  };

  return {
    cardRef,
    spotlightBackground,
    spotlightOpacity,
    rotateX,
    rotateY,
    parallaxX,
    parallaxY,
    handlers: {
      onMouseMove,
      onMouseEnter,
      onMouseLeave,
    },
  };
}

export function BalanceSummaryCards({
  monthKey,
  kpiPadding,
  totalBalance,
  fundingSourceCount,
  monthIncomeTotal,
  monthIncomeCount,
  monthExpenseTotal,
  monthExpenseCount,
  monthNetCashflow,
  onNavigateTab,
}: BalanceSummaryCardsProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const monthLabel = formatMonthLabel(monthKey);
  const isSurplus = monthNetCashflow >= 0;

  // Reactive pulse tracking when live values or selected month update
  const hasMountedRef = useRef(false);
  const prevValuesRef = useRef({
    monthKey,
    balance: totalBalance,
    income: monthIncomeTotal,
    expense: monthExpenseTotal,
    net: monthNetCashflow,
  });

  const [pulses, setPulses] = useState<Record<PulseKey, boolean>>({
    balance: false,
    income: false,
    expense: false,
    net: false,
  });

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      prevValuesRef.current = {
        monthKey,
        balance: totalBalance,
        income: monthIncomeTotal,
        expense: monthExpenseTotal,
        net: monthNetCashflow,
      };
      return;
    }

    const prev = prevValuesRef.current;
    const monthChanged = prev.monthKey !== monthKey;
    const changed: PulseKey[] = [];

    if (prev.balance !== totalBalance) changed.push('balance');
    if (prev.income !== monthIncomeTotal || monthChanged) changed.push('income');
    if (prev.expense !== monthExpenseTotal || monthChanged) changed.push('expense');
    if (prev.net !== monthNetCashflow || monthChanged) changed.push('net');

    prevValuesRef.current = {
      monthKey,
      balance: totalBalance,
      income: monthIncomeTotal,
      expense: monthExpenseTotal,
      net: monthNetCashflow,
    };

    if (changed.length === 0) return;

    setPulses((curr) => {
      const next = { ...curr };
      changed.forEach((k) => {
        next[k] = true;
      });
      return next;
    });

    const timer = window.setTimeout(() => {
      setPulses((curr) => {
        const next = { ...curr };
        changed.forEach((k) => {
          next[k] = false;
        });
        return next;
      });
    }, 620);

    return () => window.clearTimeout(timer);
  }, [monthExpenseTotal, monthIncomeTotal, monthKey, monthNetCashflow, totalBalance]);

  const heroSpotlight = useCardPointerSpotlight(
    shouldReduceMotion,
    'rgba(255, 255, 255, 0.24)',
    250,
    2.6,
  );
  const incomeSpotlight = useCardPointerSpotlight(
    shouldReduceMotion,
    'rgba(16, 185, 129, 0.14)',
    210,
    1.7,
  );
  const expenseSpotlight = useCardPointerSpotlight(
    shouldReduceMotion,
    'rgba(239, 68, 68, 0.12)',
    210,
    1.7,
  );
  const netSpotlight = useCardPointerSpotlight(
    shouldReduceMotion,
    isSurplus ? 'rgba(15, 118, 110, 0.14)' : 'rgba(239, 68, 68, 0.12)',
    210,
    1.7,
  );

  return (
    <LayoutGroup id="balance-summary-strip">
      <motion.section
        variants={shouldReduceMotion ? undefined : containerVariants}
        initial={shouldReduceMotion ? false : 'hidden'}
        animate="visible"
        className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4"
        aria-label="Ringkasan saldo utama dan arus kas bulanan"
      >
        {/* 1. Focal Card: Total Saldo Dana */}
        <motion.div
          variants={shouldReduceMotion ? undefined : cardEntryVariants}
          className="col-span-2 xl:col-span-1 h-full"
        >
          <motion.button
            ref={heroSpotlight.cardRef}
            type="button"
            onClick={() => onNavigateTab('sources')}
            {...heroSpotlight.handlers}
            variants={shouldReduceMotion ? undefined : focalCardVariants}
            initial={shouldReduceMotion ? false : 'rest'}
            animate={shouldReduceMotion ? undefined : 'rest'}
            whileHover={shouldReduceMotion ? undefined : 'hover'}
            whileFocus={shouldReduceMotion ? undefined : 'hover'}
            whileTap={shouldReduceMotion ? undefined : 'tap'}
            style={
              shouldReduceMotion
                ? undefined
                : {
                    transformPerspective: 920,
                    rotateX: heroSpotlight.rotateX,
                    rotateY: heroSpotlight.rotateY,
                  }
            }
            className={`group relative w-full h-full overflow-hidden text-left bg-gradient-to-br from-hero-from via-hero-via to-hero-to text-white rounded-2xl xl:rounded-xl p-5 sm:p-5 ${kpiPadding} flex flex-col justify-between space-y-2.5 sm:space-y-2 shadow-[0_8px_22px_-6px_rgba(15,23,42,0.28)] hover:shadow-[0_22px_42px_-12px_rgba(15,23,42,0.4)] dark:hover:shadow-[0_22px_42px_-12px_rgba(0,0,0,0.62)] transition-shadow duration-200 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2`}
          >
            {/* Reactive Pulse Ring */}
            <AnimatePresence>
              {pulses.balance && !shouldReduceMotion && (
                <motion.span
                  aria-hidden="true"
                  initial={{ opacity: 0.75, scale: 0.985 }}
                  animate={{ opacity: 0, scale: 1.03 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.58, ease: EASE_OUT }}
                  className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-inset ring-white/65"
                />
              )}
            </AnimatePresence>

            {/* Hover Luminous Inner Border */}
            {!shouldReduceMotion && (
              <motion.span
                aria-hidden="true"
                variants={borderRingHoverVariants}
                className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-white/30"
              />
            )}

            {/* Interactive Cursor Spotlight */}
            {!shouldReduceMotion && (
              <motion.span
                aria-hidden="true"
                style={{
                  background: heroSpotlight.spotlightBackground,
                  opacity: heroSpotlight.spotlightOpacity,
                }}
                className="pointer-events-none absolute inset-0"
              />
            )}

            {/* Coordinated Hover Shimmer Sweep */}
            {!shouldReduceMotion && (
              <motion.span
                aria-hidden="true"
                variants={shimmerVariants}
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/0 via-white/22 to-white/0"
              />
            )}

            {/* Animated Concentric Decorative Rings with Pointer Parallax */}
            <motion.div
              aria-hidden="true"
              style={
                shouldReduceMotion
                  ? undefined
                  : { x: heroSpotlight.parallaxX, y: heroSpotlight.parallaxY }
              }
              className="absolute -right-6 -bottom-6 w-36 h-24 pointer-events-none"
            >
              <motion.svg
                viewBox="0 0 200 120"
                variants={shouldReduceMotion ? undefined : ringVariants}
                className="w-full h-full text-white"
              >
                <circle cx="140" cy="70" r="62" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="140" cy="70" r="40" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </motion.svg>
            </motion.div>

            <div className="relative flex items-center justify-between gap-2 w-full">
              <motion.p
                variants={shouldReduceMotion ? undefined : textShiftVariants}
                className="text-xs font-medium text-white/85 truncate"
              >
                Total Saldo Dana
              </motion.p>
              <HoverArrowPortal
                shouldReduceMotion={shouldReduceMotion}
                badgeClassName="bg-white/20 ring-1 ring-inset ring-white/30"
                iconClassName="text-white"
              />
            </div>

            <motion.div
              variants={shouldReduceMotion ? undefined : amountHoverVariants}
              className="relative text-2xl sm:text-3xl xl:text-2xl font-bold font-mono tracking-tight truncate origin-left"
            >
              <motion.div
                animate={
                  !shouldReduceMotion && pulses.balance
                    ? { scale: [1, 1.024, 1], transition: { duration: 0.42, ease: EASE_OUT } }
                    : { scale: 1 }
                }
                className="origin-left truncate"
              >
                <AnimatedRupiah value={totalBalance} variant="roll" />
              </motion.div>
            </motion.div>

            <div className="relative text-xs text-white/85 tabular-nums flex items-center justify-between gap-2 w-full">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={`sources-${fundingSourceCount}`}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                >
                  {fundingSourceCount} sumber dana aktif
                </motion.span>
              </AnimatePresence>
              <HoverActionCue
                label="Kelola"
                shouldReduceMotion={shouldReduceMotion}
                textClassName="text-white/95"
                underlineClassName="bg-white/80"
              />
            </div>
          </motion.button>
        </motion.div>

        {/* 2. Income Card */}
        <motion.div
          variants={shouldReduceMotion ? undefined : cardEntryVariants}
          className="h-full"
        >
          <motion.button
            ref={incomeSpotlight.cardRef}
            type="button"
            onClick={() => onNavigateTab('ledger')}
            {...incomeSpotlight.handlers}
            variants={shouldReduceMotion ? undefined : interactiveCardVariants}
            initial={shouldReduceMotion ? false : 'rest'}
            animate={shouldReduceMotion ? undefined : 'rest'}
            whileHover={shouldReduceMotion ? undefined : 'hover'}
            whileFocus={shouldReduceMotion ? undefined : 'hover'}
            whileTap={shouldReduceMotion ? undefined : 'tap'}
            style={
              shouldReduceMotion
                ? undefined
                : {
                    transformPerspective: 920,
                    rotateX: incomeSpotlight.rotateX,
                    rotateY: incomeSpotlight.rotateY,
                  }
            }
            className={`group relative w-full h-full overflow-hidden text-left bg-surface border ${
              pulses.income
                ? 'border-emerald-500/70'
                : 'border-line hover:border-emerald-500/55 focus-visible:border-emerald-500/55'
            } rounded-2xl xl:rounded-xl ${kpiPadding} flex flex-col justify-between space-y-1.5 sm:space-y-2 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] hover:shadow-[0_20px_38px_-12px_rgba(16,185,129,0.22)] dark:hover:shadow-[0_20px_38px_-12px_rgba(0,0,0,0.52)] transition-[box-shadow,border-color] duration-200 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2`}
          >
            {!shouldReduceMotion && (
              <motion.span
                aria-hidden="true"
                style={{
                  background: incomeSpotlight.spotlightBackground,
                  opacity: incomeSpotlight.spotlightOpacity,
                }}
                className="pointer-events-none absolute inset-0"
              />
            )}

            {!shouldReduceMotion && (
              <motion.span
                aria-hidden="true"
                variants={borderRingHoverVariants}
                className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-emerald-500/25"
              />
            )}

            {!shouldReduceMotion && (
              <motion.div
                aria-hidden="true"
                style={{ x: incomeSpotlight.parallaxX, y: incomeSpotlight.parallaxY }}
                className="pointer-events-none absolute -right-8 -bottom-8 w-28 h-28"
              >
                <motion.span
                  variants={ambientMotifVariants}
                  className="block w-full h-full rounded-full bg-emerald-500/12 blur-xl"
                />
              </motion.div>
            )}

            {!shouldReduceMotion && (
              <motion.span
                aria-hidden="true"
                variants={shimmerVariants}
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-emerald-500/0 via-emerald-500/10 to-emerald-500/0"
              />
            )}

            <AnimatePresence>
              {pulses.income && !shouldReduceMotion && (
                <motion.span
                  aria-hidden="true"
                  initial={{ opacity: 0.75, scale: 0.985 }}
                  animate={{ opacity: 0, scale: 1.025 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.56, ease: EASE_OUT }}
                  className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-inset ring-emerald-500/45"
                />
              )}
            </AnimatePresence>

            <motion.span
              aria-hidden="true"
              variants={shouldReduceMotion ? undefined : topAccentVariants}
              className="pointer-events-none absolute inset-x-0 top-0 h-0.5 origin-center bg-gradient-to-r from-emerald-500/0 via-emerald-500/90 to-emerald-500/0"
            />

            <div className="relative flex items-center justify-between gap-2 w-full">
              <motion.div
                variants={shouldReduceMotion ? undefined : textShiftVariants}
                className="text-xs font-medium text-ink-subtle truncate flex items-center gap-1 min-w-0"
              >
                <span>Pemasukan ·</span>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={`in-month-${monthKey}`}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                    className="truncate"
                  >
                    {monthLabel}
                  </motion.span>
                </AnimatePresence>
              </motion.div>
              <HoverArrowPortal
                shouldReduceMotion={shouldReduceMotion}
                badgeClassName="bg-emerald-500/14 ring-1 ring-inset ring-emerald-500/30"
                iconClassName="text-ink-subtle group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors duration-200"
              />
            </div>

            <motion.div
              variants={shouldReduceMotion ? undefined : amountHoverVariants}
              className="relative text-lg sm:text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400 truncate origin-left"
            >
              <motion.div
                animate={
                  !shouldReduceMotion && pulses.income
                    ? { scale: [1, 1.02, 1], transition: { duration: 0.4, ease: EASE_OUT } }
                    : { scale: 1 }
                }
                className="origin-left truncate"
              >
                <AnimatedRupiah value={monthIncomeTotal} variant="roll" />
              </motion.div>
            </motion.div>

            <div className="relative flex items-center justify-between gap-2 text-xs text-ink-subtle tabular-nums w-full">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.p
                  key={`${monthKey}-in-${monthIncomeCount}`}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                >
                  {monthIncomeCount} catatan pemasukan
                </motion.p>
              </AnimatePresence>
              <HoverActionCue
                label="Rincian"
                shouldReduceMotion={shouldReduceMotion}
                textClassName="text-emerald-700 dark:text-emerald-400"
                underlineClassName="bg-emerald-600/75 dark:bg-emerald-400/75"
              />
            </div>
          </motion.button>
        </motion.div>

        {/* 3. Expense Card */}
        <motion.div
          variants={shouldReduceMotion ? undefined : cardEntryVariants}
          className="h-full"
        >
          <motion.button
            ref={expenseSpotlight.cardRef}
            type="button"
            onClick={() => onNavigateTab('ledger')}
            {...expenseSpotlight.handlers}
            variants={shouldReduceMotion ? undefined : interactiveCardVariants}
            initial={shouldReduceMotion ? false : 'rest'}
            animate={shouldReduceMotion ? undefined : 'rest'}
            whileHover={shouldReduceMotion ? undefined : 'hover'}
            whileFocus={shouldReduceMotion ? undefined : 'hover'}
            whileTap={shouldReduceMotion ? undefined : 'tap'}
            style={
              shouldReduceMotion
                ? undefined
                : {
                    transformPerspective: 920,
                    rotateX: expenseSpotlight.rotateX,
                    rotateY: expenseSpotlight.rotateY,
                  }
            }
            className={`group relative w-full h-full overflow-hidden text-left bg-surface border ${
              pulses.expense
                ? 'border-red-500/70'
                : 'border-line hover:border-red-500/55 focus-visible:border-red-500/55'
            } rounded-2xl xl:rounded-xl ${kpiPadding} flex flex-col justify-between space-y-1.5 sm:space-y-2 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] hover:shadow-[0_20px_38px_-12px_rgba(239,68,68,0.2)] dark:hover:shadow-[0_20px_38px_-12px_rgba(0,0,0,0.52)] transition-[box-shadow,border-color] duration-200 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2`}
          >
            {!shouldReduceMotion && (
              <motion.span
                aria-hidden="true"
                style={{
                  background: expenseSpotlight.spotlightBackground,
                  opacity: expenseSpotlight.spotlightOpacity,
                }}
                className="pointer-events-none absolute inset-0"
              />
            )}

            {!shouldReduceMotion && (
              <motion.span
                aria-hidden="true"
                variants={borderRingHoverVariants}
                className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-red-500/25"
              />
            )}

            {!shouldReduceMotion && (
              <motion.div
                aria-hidden="true"
                style={{ x: expenseSpotlight.parallaxX, y: expenseSpotlight.parallaxY }}
                className="pointer-events-none absolute -right-8 -bottom-8 w-28 h-28"
              >
                <motion.span
                  variants={ambientMotifVariants}
                  className="block w-full h-full rounded-full bg-red-500/10 blur-xl"
                />
              </motion.div>
            )}

            {!shouldReduceMotion && (
              <motion.span
                aria-hidden="true"
                variants={shimmerVariants}
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-red-500/0 via-red-500/9 to-red-500/0"
              />
            )}

            <AnimatePresence>
              {pulses.expense && !shouldReduceMotion && (
                <motion.span
                  aria-hidden="true"
                  initial={{ opacity: 0.75, scale: 0.985 }}
                  animate={{ opacity: 0, scale: 1.025 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.56, ease: EASE_OUT }}
                  className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-inset ring-red-500/45"
                />
              )}
            </AnimatePresence>

            <motion.span
              aria-hidden="true"
              variants={shouldReduceMotion ? undefined : topAccentVariants}
              className="pointer-events-none absolute inset-x-0 top-0 h-0.5 origin-center bg-gradient-to-r from-red-500/0 via-red-500/90 to-red-500/0"
            />

            <div className="relative flex items-center justify-between gap-2 w-full">
              <motion.div
                variants={shouldReduceMotion ? undefined : textShiftVariants}
                className="text-xs font-medium text-ink-subtle truncate flex items-center gap-1 min-w-0"
              >
                <span>Pengeluaran ·</span>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={`out-month-${monthKey}`}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                    className="truncate"
                  >
                    {monthLabel}
                  </motion.span>
                </AnimatePresence>
              </motion.div>
              <HoverArrowPortal
                shouldReduceMotion={shouldReduceMotion}
                badgeClassName="bg-red-500/14 ring-1 ring-inset ring-red-500/30"
                iconClassName="text-ink-subtle group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors duration-200"
              />
            </div>

            <motion.div
              variants={shouldReduceMotion ? undefined : amountHoverVariants}
              className="relative text-lg sm:text-2xl font-bold font-mono text-red-600 dark:text-red-400 truncate origin-left"
            >
              <motion.div
                animate={
                  !shouldReduceMotion && pulses.expense
                    ? { scale: [1, 1.02, 1], transition: { duration: 0.4, ease: EASE_OUT } }
                    : { scale: 1 }
                }
                className="origin-left truncate"
              >
                <AnimatedRupiah value={monthExpenseTotal} variant="roll" />
              </motion.div>
            </motion.div>

            <div className="relative flex items-center justify-between gap-2 text-xs text-ink-subtle tabular-nums w-full">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.p
                  key={`${monthKey}-out-${monthExpenseCount}`}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                >
                  {monthExpenseCount} catatan pengeluaran
                </motion.p>
              </AnimatePresence>
              <HoverActionCue
                label="Rincian"
                shouldReduceMotion={shouldReduceMotion}
                textClassName="text-red-600 dark:text-red-400"
                underlineClassName="bg-red-600/75 dark:bg-red-400/75"
              />
            </div>
          </motion.button>
        </motion.div>

        {/* 4. Net Cashflow Card */}
        <motion.div
          variants={shouldReduceMotion ? undefined : cardEntryVariants}
          className="col-span-2 xl:col-span-1 h-full"
        >
          <motion.button
            ref={netSpotlight.cardRef}
            type="button"
            onClick={() => onNavigateTab('reports')}
            {...netSpotlight.handlers}
            variants={shouldReduceMotion ? undefined : interactiveCardVariants}
            initial={shouldReduceMotion ? false : 'rest'}
            animate={shouldReduceMotion ? undefined : 'rest'}
            whileHover={shouldReduceMotion ? undefined : 'hover'}
            whileFocus={shouldReduceMotion ? undefined : 'hover'}
            whileTap={shouldReduceMotion ? undefined : 'tap'}
            style={
              shouldReduceMotion
                ? undefined
                : {
                    transformPerspective: 920,
                    rotateX: netSpotlight.rotateX,
                    rotateY: netSpotlight.rotateY,
                  }
            }
            className={`group relative w-full h-full overflow-hidden text-left bg-surface border ${
              pulses.net
                ? isSurplus
                  ? 'border-brand/70'
                  : 'border-red-500/70'
                : isSurplus
                  ? 'border-line hover:border-brand/55 focus-visible:border-brand/55'
                  : 'border-line hover:border-red-500/55 focus-visible:border-red-500/55'
            } rounded-2xl xl:rounded-xl ${kpiPadding} flex flex-col justify-between space-y-1.5 sm:space-y-2 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] ${
              isSurplus
                ? 'hover:shadow-[0_20px_38px_-12px_rgba(15,118,110,0.2)]'
                : 'hover:shadow-[0_20px_38px_-12px_rgba(239,68,68,0.2)]'
            } dark:hover:shadow-[0_20px_38px_-12px_rgba(0,0,0,0.52)] transition-[box-shadow,border-color] duration-200 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2`}
          >
            {!shouldReduceMotion && (
              <motion.span
                aria-hidden="true"
                style={{
                  background: netSpotlight.spotlightBackground,
                  opacity: netSpotlight.spotlightOpacity,
                }}
                className="pointer-events-none absolute inset-0"
              />
            )}

            {!shouldReduceMotion && (
              <motion.span
                aria-hidden="true"
                variants={borderRingHoverVariants}
                className={`pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ${
                  isSurplus ? 'ring-brand/25' : 'ring-red-500/25'
                }`}
              />
            )}

            {!shouldReduceMotion && (
              <motion.div
                aria-hidden="true"
                style={{ x: netSpotlight.parallaxX, y: netSpotlight.parallaxY }}
                className="pointer-events-none absolute -right-8 -bottom-8 w-28 h-28"
              >
                <motion.span
                  variants={ambientMotifVariants}
                  className={`block w-full h-full rounded-full blur-xl ${
                    isSurplus ? 'bg-brand/12' : 'bg-red-500/10'
                  }`}
                />
              </motion.div>
            )}

            {!shouldReduceMotion && (
              <motion.span
                aria-hidden="true"
                variants={shimmerVariants}
                className={`pointer-events-none absolute inset-0 bg-gradient-to-r ${
                  isSurplus
                    ? 'from-brand/0 via-brand/12 to-brand/0'
                    : 'from-red-500/0 via-red-500/9 to-red-500/0'
                }`}
              />
            )}

            <AnimatePresence>
              {pulses.net && !shouldReduceMotion && (
                <motion.span
                  aria-hidden="true"
                  initial={{ opacity: 0.75, scale: 0.985 }}
                  animate={{ opacity: 0, scale: 1.025 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.56, ease: EASE_OUT }}
                  className={`pointer-events-none absolute inset-0 rounded-xl ring-2 ring-inset ${
                    isSurplus ? 'ring-brand/45' : 'ring-red-500/45'
                  }`}
                />
              )}
            </AnimatePresence>

            <motion.span
              aria-hidden="true"
              variants={shouldReduceMotion ? undefined : topAccentVariants}
              className={`pointer-events-none absolute inset-x-0 top-0 h-0.5 origin-center bg-gradient-to-r ${
                isSurplus
                  ? 'from-brand/0 via-brand/90 to-brand/0'
                  : 'from-red-500/0 via-red-500/90 to-red-500/0'
              }`}
            />

            <div className="relative flex items-center justify-between gap-2 w-full">
              <motion.p
                variants={shouldReduceMotion ? undefined : textShiftVariants}
                className="text-xs font-medium text-ink-subtle truncate"
              >
                Arus Kas Bersih
              </motion.p>
              <HoverArrowPortal
                shouldReduceMotion={shouldReduceMotion}
                badgeClassName={
                  isSurplus
                    ? 'bg-brand/14 ring-1 ring-inset ring-brand/30'
                    : 'bg-red-500/14 ring-1 ring-inset ring-red-500/30'
                }
                iconClassName={`text-ink-subtle transition-colors duration-200 ${
                  isSurplus
                    ? 'group-hover:text-brand-ink'
                    : 'group-hover:text-red-600 dark:group-hover:text-red-400'
                }`}
              />
            </div>

            <motion.div
              variants={shouldReduceMotion ? undefined : amountHoverVariants}
              className={`relative text-lg sm:text-2xl font-bold font-mono truncate origin-left transition-colors duration-200 ${
                isSurplus ? 'text-brand-ink' : 'text-red-600 dark:text-red-400'
              }`}
            >
              <motion.div
                animate={
                  !shouldReduceMotion && pulses.net
                    ? { scale: [1, 1.02, 1], transition: { duration: 0.4, ease: EASE_OUT } }
                    : { scale: 1 }
                }
                className="origin-left truncate"
              >
                <AnimatedRupiah value={monthNetCashflow} variant="roll" />
              </motion.div>
            </motion.div>

            <div className="relative flex items-center justify-between gap-2 text-xs text-ink-subtle w-full">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.p
                  key={`${monthKey}-${isSurplus ? 'surplus' : 'defisit'}`}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                  className="inline-flex items-center gap-1.5"
                >
                  <motion.span
                    initial={shouldReduceMotion ? false : { scale: 0.6 }}
                    animate={{ scale: 1 }}
                    transition={HOVER_SPRING}
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      isSurplus ? 'bg-emerald-500' : 'bg-red-500'
                    }`}
                  />
                  <span>{isSurplus ? 'Status: Surplus' : 'Status: Defisit'}</span>
                </motion.p>
              </AnimatePresence>
              <HoverActionCue
                label="Laporan"
                shouldReduceMotion={shouldReduceMotion}
                textClassName={isSurplus ? 'text-brand-ink' : 'text-red-600 dark:text-red-400'}
                underlineClassName={
                  isSurplus ? 'bg-brand/75' : 'bg-red-600/75 dark:bg-red-400/75'
                }
              />
            </div>
          </motion.button>
        </motion.div>
      </motion.section>
    </LayoutGroup>
  );
}
