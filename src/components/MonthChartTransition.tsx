import { ReactNode, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  monthChartReducedMotionVariants,
  monthChartTransitionVariants,
  monthLabelReducedMotionVariants,
  monthLabelTransitionVariants,
} from '../lib/motionPresets';

export function useMonthTransitionDirection(monthKey: string): number {
  const [state, setState] = useState<{ key: string; direction: number }>({
    key: monthKey,
    direction: 1,
  });

  if (monthKey !== state.key) {
    const nextDirection = monthKey.localeCompare(state.key) >= 0 ? 1 : -1;
    setState({ key: monthKey, direction: nextDirection });
    return nextDirection;
  }

  return state.direction;
}

interface MonthChartTransitionProps {
  transitionKey: string;
  direction?: number;
  className?: string;
  children: ReactNode;
}

export function MonthChartTransition({
  transitionKey,
  direction = 1,
  className,
  children,
}: MonthChartTransitionProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());

  return (
    <AnimatePresence mode="wait" initial={false} custom={direction}>
      <motion.div
        key={transitionKey}
        custom={direction}
        variants={
          shouldReduceMotion
            ? monthChartReducedMotionVariants
            : monthChartTransitionVariants
        }
        initial="enter"
        animate="center"
        exit="exit"
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

interface MonthLabelTransitionProps {
  transitionKey: string;
  direction?: number;
  className?: string;
  as?: 'span' | 'p';
  children: ReactNode;
}

export function MonthLabelTransition({
  transitionKey,
  direction = 1,
  className,
  as = 'span',
  children,
}: MonthLabelTransitionProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const MotionTag = as === 'p' ? motion.p : motion.span;

  return (
    <AnimatePresence mode="wait" initial={false} custom={direction}>
      <MotionTag
        key={transitionKey}
        custom={direction}
        variants={
          shouldReduceMotion
            ? monthLabelReducedMotionVariants
            : monthLabelTransitionVariants
        }
        initial="enter"
        animate="center"
        exit="exit"
        className={
          as === 'span'
            ? `inline-block ${className ?? ''}`.trim()
            : className
        }
      >
        {children}
      </MotionTag>
    </AnimatePresence>
  );
}
