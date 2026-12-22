export const MOTION_EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const SUMMARY_SPRING = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 29,
  mass: 0.78,
};

export const SUBTLE_HOVER_SPRING = {
  type: 'spring' as const,
  stiffness: 440,
  damping: 28,
  mass: 0.6,
};

export const STAT_CARD_HOVER_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 30,
  mass: 0.65,
};

export const STAT_TILE_TAP_SPRING = {
  type: 'spring' as const,
  stiffness: 540,
  damping: 32,
  mass: 0.58,
};

export const SUMMARY_VIEWPORT = {
  once: true,
  amount: 0.06,
} as const;

export const STAT_STRIP_VIEWPORT = {
  once: true,
  amount: 0.12,
} as const;

export const cardEntranceVariants = {
  hidden: { opacity: 0, y: 14, scale: 0.985 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      ...SUMMARY_SPRING,
      delay,
      opacity: { duration: 0.25, delay, ease: MOTION_EASE_OUT },
    },
  }),
};

export const statSectionHoverVariants = {
  rest: { y: 0, transition: STAT_CARD_HOVER_SPRING },
  hover: { y: -3, transition: STAT_CARD_HOVER_SPRING },
};

export const statSectionAccentVariants = {
  rest: { opacity: 0, scaleX: 0.3, transition: { duration: 0.16, ease: MOTION_EASE_OUT } },
  hover: { opacity: 1, scaleX: 1, transition: STAT_CARD_HOVER_SPRING },
};

export const staggerListVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.03,
    },
  },
};

export const staggerItemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      ...SUMMARY_SPRING,
      opacity: { duration: 0.22, ease: MOTION_EASE_OUT },
    },
  },
};

export const statTileInteractiveVariants = {
  rest: { y: 0, scale: 1, transition: SUBTLE_HOVER_SPRING },
  hover: { y: -2.5, scale: 1.012, transition: SUBTLE_HOVER_SPRING },
  tap: { y: 0, scale: 0.992, transition: STAT_TILE_TAP_SPRING },
};

export const statTileGlowVariants = {
  rest: { opacity: 0, transition: { duration: 0.15, ease: MOTION_EASE_OUT } },
  hover: { opacity: 1, transition: { duration: 0.18, ease: MOTION_EASE_OUT } },
  tap: { opacity: 0.75, transition: { duration: 0.1 } },
};

export const statTileTopBarVariants = {
  rest: { opacity: 0, scaleX: 0.2, transition: { duration: 0.14, ease: MOTION_EASE_OUT } },
  hover: { opacity: 1, scaleX: 1, transition: SUBTLE_HOVER_SPRING },
  tap: { opacity: 0.85, scaleX: 0.9, transition: STAT_TILE_TAP_SPRING },
};

export const statTileContentShiftVariants = {
  rest: { x: 0, transition: SUBTLE_HOVER_SPRING },
  hover: { x: 2, transition: SUBTLE_HOVER_SPRING },
  tap: { x: 0, transition: STAT_TILE_TAP_SPRING },
};

export const SUMMARY_CARD_HOVER_CLASS =
  'hover:border-brand/40 hover:shadow-[0_16px_34px_-12px_rgba(15,23,42,0.12)] dark:hover:shadow-[0_16px_34px_-12px_rgba(0,0,0,0.46)] transition-[border-color,box-shadow] duration-200 ease-out';

export const NAV_INDICATOR_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 34,
  mass: 0.72,
};

export const PAGE_TRANSITION_SPRING = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 32,
  mass: 0.8,
};

export const mainPageTransitionVariants = {
  enter: (direction = 1) => ({
    opacity: 0,
    x: direction * 20,
    y: 6,
    scale: 0.994,
  }),
  center: {
    opacity: 1,
    x: 0,
    y: 0,
    scale: 1,
    transition: {
      ...PAGE_TRANSITION_SPRING,
      opacity: { duration: 0.22, ease: MOTION_EASE_OUT },
    },
  },
  exit: (direction = 1) => ({
    opacity: 0,
    x: direction * -14,
    y: -4,
    scale: 0.996,
    transition: {
      duration: 0.14,
      ease: [0.4, 0, 1, 1] as const,
    },
  }),
};

export const mainPageReducedMotionVariants = {
  enter: { opacity: 0 },
  center: { opacity: 1, transition: { duration: 0.12 } },
  exit: { opacity: 0, transition: { duration: 0.08 } },
};

export const monthChartTransitionVariants = {
  enter: (direction = 1) => ({
    opacity: 0,
    x: direction * 16,
    scale: 0.994,
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: {
      duration: 0.26,
      ease: MOTION_EASE_OUT,
    },
  },
  exit: (direction = 1) => ({
    opacity: 0,
    x: direction * -12,
    scale: 0.996,
    transition: {
      duration: 0.16,
      ease: [0.4, 0, 1, 1] as const,
    },
  }),
};

export const monthChartReducedMotionVariants = {
  enter: { opacity: 0 },
  center: { opacity: 1, transition: { duration: 0.12 } },
  exit: { opacity: 0, transition: { duration: 0.08 } },
};

export const monthLabelTransitionVariants = {
  enter: (direction = 1) => ({
    opacity: 0,
    x: direction * 8,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.2,
      ease: MOTION_EASE_OUT,
    },
  },
  exit: (direction = 1) => ({
    opacity: 0,
    x: direction * -6,
    transition: {
      duration: 0.12,
      ease: [0.4, 0, 1, 1] as const,
    },
  }),
};

export const monthLabelReducedMotionVariants = {
  enter: { opacity: 0 },
  center: { opacity: 1, transition: { duration: 0.1 } },
  exit: { opacity: 0, transition: { duration: 0.06 } },
};
