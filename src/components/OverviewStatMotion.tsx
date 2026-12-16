import { type MouseEvent, type ReactNode, useRef, useState } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import {
  cardEntranceVariants,
  staggerItemVariants,
  statSectionAccentVariants,
  statSectionHoverVariants,
  statTileContentShiftVariants,
  statTileGlowVariants,
  statTileInteractiveVariants,
  statTileTopBarVariants,
  SUMMARY_CARD_HOVER_CLASS,
  SUMMARY_VIEWPORT,
} from '../lib/motionPresets';

export type StatTone = 'brand' | 'emerald' | 'red' | 'amber' | 'neutral';

const TONE_GLOW_BG: Record<StatTone, string> = {
  brand: 'bg-brand/[0.045] dark:bg-brand/[0.09]',
  emerald: 'bg-emerald-500/[0.055] dark:bg-emerald-500/[0.09]',
  red: 'bg-red-500/[0.05] dark:bg-red-500/[0.085]',
  amber: 'bg-amber-500/[0.055] dark:bg-amber-500/[0.09]',
  neutral: 'bg-surface-hover/85',
};

const TONE_TOP_ACCENT: Record<StatTone, string> = {
  brand: 'from-brand/0 via-brand/75 to-brand/0',
  emerald: 'from-emerald-500/0 via-emerald-500/75 to-emerald-500/0',
  red: 'from-red-500/0 via-red-500/75 to-red-500/0',
  amber: 'from-amber-500/0 via-amber-500/75 to-amber-500/0',
  neutral: 'from-ink/0 via-ink/25 to-ink/0',
};

const TONE_SPOTLIGHT_RGBA: Record<StatTone, string> = {
  brand: 'rgba(15, 118, 110, 0.055)',
  emerald: 'rgba(16, 185, 129, 0.06)',
  red: 'rgba(239, 68, 68, 0.05)',
  amber: 'rgba(217, 119, 6, 0.055)',
  neutral: 'rgba(100, 116, 139, 0.05)',
};

interface OverviewStatCardShellProps {
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  delay?: number;
  useInView?: boolean;
  tone?: StatTone;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  as?: 'section' | 'div';
}

export function OverviewStatCardShell({
  children,
  className = '',
  contentClassName = 'space-y-5',
  delay = 0,
  useInView = true,
  tone = 'brand',
  ariaLabel,
  ariaLabelledBy,
  as = 'section',
}: OverviewStatCardShellProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState(false);

  const mouseX = useMotionValue(180);
  const mouseY = useMotionValue(48);
  const smoothX = useSpring(mouseX, { stiffness: 320, damping: 30 });
  const smoothY = useSpring(mouseY, { stiffness: 320, damping: 30 });
  const spotOpacity = useSpring(hovered && !shouldReduceMotion ? 1 : 0, {
    stiffness: 300,
    damping: 30,
  });

  const spotlightBg = useMotionTemplate`radial-gradient(340px circle at ${smoothX}px ${smoothY}px, ${TONE_SPOTLIGHT_RGBA[tone]}, transparent 74%)`;

  const updatePointer = (event: MouseEvent<HTMLElement>, jump = false) => {
    if (shouldReduceMotion) return;
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (jump) {
      mouseX.jump(x);
      mouseY.jump(y);
    } else {
      mouseX.set(x);
      mouseY.set(y);
    }
  };

  const OuterTag = as === 'div' ? motion.div : motion.section;
  const entranceProps = useInView
    ? {
        initial: shouldReduceMotion ? false : ('hidden' as const),
        whileInView: 'visible' as const,
        viewport: SUMMARY_VIEWPORT,
      }
    : {
        initial: shouldReduceMotion ? false : ('hidden' as const),
        animate: 'visible' as const,
      };

  return (
    <OuterTag
      variants={shouldReduceMotion ? undefined : cardEntranceVariants}
      {...entranceProps}
      custom={delay}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      className={className}
    >
      <motion.div
        ref={cardRef}
        variants={shouldReduceMotion ? undefined : statSectionHoverVariants}
        initial={shouldReduceMotion ? false : 'rest'}
        animate={shouldReduceMotion ? undefined : 'rest'}
        whileHover={shouldReduceMotion ? undefined : 'hover'}
        onMouseEnter={(e) => {
          if (shouldReduceMotion) return;
          updatePointer(e, true);
          setHovered(true);
        }}
        onMouseMove={(e) => updatePointer(e, false)}
        onMouseLeave={() => setHovered(false)}
        className={`relative h-full overflow-hidden bg-surface border border-line ${SUMMARY_CARD_HOVER_CLASS} rounded-xl`}
      >
        {!shouldReduceMotion && (
          <motion.span
            aria-hidden="true"
            style={{ background: spotlightBg, opacity: spotOpacity }}
            className="pointer-events-none absolute inset-0"
          />
        )}
        {!shouldReduceMotion && (
          <motion.span
            aria-hidden="true"
            variants={statSectionAccentVariants}
            className={`pointer-events-none absolute inset-x-0 top-0 h-[1.5px] origin-center bg-gradient-to-r ${TONE_TOP_ACCENT[tone]}`}
          />
        )}
        <div className={`relative ${contentClassName}`}>{children}</div>
      </motion.div>
    </OuterTag>
  );
}

interface OverviewStatTileProps {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  tone?: StatTone;
  onClick?: () => void;
  ariaLabel?: string;
}

export function OverviewStatTile({
  children,
  className = '',
  innerClassName = '',
  tone = 'brand',
  onClick,
  ariaLabel,
}: OverviewStatTileProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());

  const content = (
    <>
      {!shouldReduceMotion && (
        <motion.span
          aria-hidden="true"
          variants={statTileGlowVariants}
          className={`pointer-events-none absolute inset-0 rounded-lg ${TONE_GLOW_BG[tone]}`}
        />
      )}
      {!shouldReduceMotion && (
        <motion.span
          aria-hidden="true"
          variants={statTileTopBarVariants}
          className={`pointer-events-none absolute inset-x-2 top-0 h-[1.5px] origin-center bg-gradient-to-r ${TONE_TOP_ACCENT[tone]}`}
        />
      )}
      <motion.div
        variants={shouldReduceMotion ? undefined : statTileContentShiftVariants}
        className="relative"
      >
        {children}
      </motion.div>
    </>
  );

  return (
    <motion.div
      variants={shouldReduceMotion ? undefined : staggerItemVariants}
      className={className}
    >
      {onClick ? (
        <motion.button
          type="button"
          onClick={onClick}
          aria-label={ariaLabel}
          variants={shouldReduceMotion ? undefined : statTileInteractiveVariants}
          initial={shouldReduceMotion ? false : 'rest'}
          animate={shouldReduceMotion ? undefined : 'rest'}
          whileHover={shouldReduceMotion ? undefined : 'hover'}
          whileFocus={shouldReduceMotion ? undefined : 'hover'}
          whileTap={shouldReduceMotion ? undefined : 'tap'}
          className={`group relative w-full text-left overflow-hidden rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${innerClassName}`}
        >
          {content}
        </motion.button>
      ) : (
        <motion.div
          variants={shouldReduceMotion ? undefined : statTileInteractiveVariants}
          initial={shouldReduceMotion ? false : 'rest'}
          animate={shouldReduceMotion ? undefined : 'rest'}
          whileHover={shouldReduceMotion ? undefined : 'hover'}
          className={`relative overflow-hidden rounded-lg ${innerClassName}`}
        >
          {content}
        </motion.div>
      )}
    </motion.div>
  );
}
