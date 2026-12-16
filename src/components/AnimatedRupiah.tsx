import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { formatRupiah, isPrivacyMaskEnabled } from '../lib/constants';

interface AnimatedRupiahProps {
  value: number;
  prefix?: string;
  className?: string;
  variant?: 'count' | 'roll';
}

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

function RollingDigit({
  digit,
  delayMs,
  reducedMotion,
}: {
  digit: number;
  delayMs: number;
  reducedMotion: boolean;
}) {
  return (
    <span
      className="relative inline-block h-[1.2em] w-[1ch] overflow-hidden align-middle"
      aria-hidden="true"
    >
      <motion.span
        className="inline-flex w-full flex-col will-change-transform"
        initial={false}
        animate={{ y: `-${digit * 10}%` }}
        transition={
          reducedMotion
            ? { duration: 0 }
            : {
                type: 'spring',
                stiffness: 320,
                damping: 29,
                mass: 0.68,
                delay: Math.min(delayMs / 1000, 0.14),
              }
        }
      >
        {DIGITS.map((n) => (
          <span
            key={n}
            className="h-[1.2em] leading-[1.2em] flex items-center justify-center select-none"
          >
            {n}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

function RollingRupiahText({
  value,
  prefix = '',
  className = '',
}: Omit<AnimatedRupiahProps, 'variant'>) {
  const prefersReduced = useReducedMotion();
  const masked = isPrivacyMaskEnabled();
  const formatted = masked ? formatRupiah(value) : `${prefix}${formatRupiah(value)}`;

  const tokens = useMemo(() => {
    const chars = Array.from(formatted);
    return chars.map((ch, idx) => {
      const fromEnd = chars.length - 1 - idx;
      const isDigit = !masked && ch >= '0' && ch <= '9';
      return {
        ch,
        isDigit,
        digit: isDigit ? Number(ch) : 0,
        fromEnd,
        key: isDigit ? `d-${fromEnd}` : `s-${fromEnd}-${ch}`,
      };
    });
  }, [formatted, masked]);

  if (masked) {
    return <span className={`tabular-nums ${className}`}>{formatted}</span>;
  }

  return (
    <span
      className={`inline-flex items-center tabular-nums leading-[1.2em] ${className}`}
      aria-label={formatted}
    >
      <span className="sr-only">{formatted}</span>
      {tokens.map((tok) =>
        tok.isDigit ? (
          <RollingDigit
            key={tok.key}
            digit={tok.digit}
            delayMs={Math.min(tok.fromEnd * 18, 160)}
            reducedMotion={Boolean(prefersReduced)}
          />
        ) : (
          <span
            key={tok.key}
            aria-hidden="true"
            className="inline-flex items-center h-[1.2em] leading-[1.2em] whitespace-pre"
          >
            {tok.ch}
          </span>
        ),
      )}
    </span>
  );
}

export function AnimatedRupiah({
  value,
  prefix = '',
  className = '',
  variant = 'count',
}: AnimatedRupiahProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    if (variant === 'roll') {
      currentRef.current = value;
      setDisplayValue(value);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || isPrivacyMaskEnabled()) {
      currentRef.current = value;
      setDisplayValue(value);
      return;
    }

    const startValue = currentRef.current;
    const diff = value - startValue;
    if (diff === 0) return;

    const duration = 380;
    const startTime = performance.now();
    let frameId = 0;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startValue + diff * eased);
      currentRef.current = next;
      setDisplayValue(next);
      if (t < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        currentRef.current = value;
        setDisplayValue(value);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [value, variant]);

  if (variant === 'roll') {
    return <RollingRupiahText value={value} prefix={prefix} className={className} />;
  }

  const rendered = isPrivacyMaskEnabled()
    ? formatRupiah(value)
    : `${prefix}${formatRupiah(displayValue)}`;

  return <span className={`tabular-nums ${className}`}>{rendered}</span>;
}
