import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ACCOUNT_TYPE_LABELS, formatRupiah } from '../lib/constants';
import { SUBTLE_HOVER_SPRING } from '../lib/motionPresets';
import { AccountType } from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';

interface FundingSourceBalanceRowProps {
  id: string;
  name: string;
  accountType: AccountType;
  currentBalance: number;
  isCompact?: boolean;
  onClick?: () => void;
}

export function FundingSourceBalanceRow({
  id,
  name,
  accountType,
  currentBalance,
  isCompact = false,
  onClick,
}: FundingSourceBalanceRowProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const prevBalanceRef = useRef<number>(currentBalance);
  const timerRef = useRef<number | null>(null);
  const [pulseState, setPulseState] = useState<{
    delta: number;
    token: number;
  } | null>(null);

  useEffect(() => {
    const prev = prevBalanceRef.current;
    if (prev !== currentBalance) {
      const delta = currentBalance - prev;
      prevBalanceRef.current = currentBalance;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      const token = Date.now();
      setPulseState({ delta, token });
      timerRef.current = window.setTimeout(() => {
        setPulseState((curr) => (curr && curr.token === token ? null : curr));
        timerRef.current = null;
      }, 2200);
    }
  }, [currentBalance]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const isIncrease = pulseState !== null && pulseState.delta > 0;
  const isDecrease = pulseState !== null && pulseState.delta < 0;

  return (
    <motion.div
      key={id}
      layout="position"
      onClick={onClick}
      whileHover={shouldReduceMotion ? undefined : { x: 2, transition: SUBTLE_HOVER_SPRING }}
      className={`relative overflow-hidden ${isCompact ? 'py-2' : 'py-3'} flex items-center justify-between gap-4 rounded-lg px-2 -mx-2 hover:bg-surface-hover/50 transition-colors ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      {/* Subtle transient sweep highlight on balance change */}
      <AnimatePresence>
        {pulseState && !shouldReduceMotion && (
          <motion.span
            key={pulseState.token}
            aria-hidden="true"
            initial={{ opacity: 0, x: '-18%' }}
            animate={{ opacity: [0, 0.9, 0], x: '18%' }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
            className={`pointer-events-none absolute inset-0 rounded-lg ${
              isIncrease
                ? 'bg-gradient-to-r from-emerald-500/0 via-emerald-500/15 to-emerald-500/0 dark:via-emerald-400/15'
                : 'bg-gradient-to-r from-red-500/0 via-red-500/12 to-red-500/0 dark:via-red-400/15'
            }`}
          />
        )}
      </AnimatePresence>

      <div className="relative min-w-0">
        <p className="text-sm font-medium text-ink truncate">{name}</p>
        <p className="text-xs text-ink-subtle">{ACCOUNT_TYPE_LABELS[accountType]}</p>
      </div>

      <div className="relative flex flex-col items-end shrink-0">
        <motion.p
          animate={
            pulseState && !shouldReduceMotion
              ? { scale: [1, 1.045, 1] }
              : { scale: 1 }
          }
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className={`font-mono text-sm font-semibold tabular-nums transition-colors ${
            currentBalance < 0
              ? 'text-red-600 dark:text-red-400'
              : isIncrease
                ? 'text-emerald-700 dark:text-emerald-400'
                : isDecrease
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-ink'
          }`}
        >
          <AnimatedRupiah value={currentBalance} variant="roll" />
        </motion.p>

        <AnimatePresence>
          {pulseState && (
            <motion.span
              key={pulseState.token}
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 4, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.96 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className={`font-mono text-[10px] font-semibold tabular-nums leading-tight mt-0.5 ${
                isIncrease
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {pulseState.delta > 0 ? '+' : ''}
              {formatRupiah(pulseState.delta)}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
