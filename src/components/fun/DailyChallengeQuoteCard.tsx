import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  PiggyBank,
  Quote,
  RefreshCw,
  Shuffle,
  Trophy,
} from 'lucide-react';
import {
  DAILY_FUN_QUOTES,
  MINI_SAVINGS_CHALLENGES,
  getSavedFunHighScores,
  saveFunHighScores,
} from '../../lib/familyFunStorage';
import { ambientSoundEngine } from '../../lib/ambientSoundEngine';

interface DailyChallengeQuoteCardProps {
  uid: string;
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function getDayIndex(length: number): number {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const diff = now.getTime() - start.getTime();
  const dayOfYear = Math.floor(diff / 86_400_000);
  return dayOfYear % length;
}

export function DailyChallengeQuoteCard({ uid }: DailyChallengeQuoteCardProps) {
  const [quoteIdx, setQuoteIdx] = useState(() => getDayIndex(DAILY_FUN_QUOTES.length));
  const [challengeIdx, setChallengeIdx] = useState(() =>
    getDayIndex(MINI_SAVINGS_CHALLENGES.length),
  );
  const [copied, setCopied] = useState(false);
  const [completedCount, setCompletedCount] = useState(
    () => getSavedFunHighScores(uid).completedChallengesCount,
  );
  const [justCompleted, setJustCompleted] = useState(false);

  useEffect(() => {
    setCompletedCount(getSavedFunHighScores(uid).completedChallengesCount);
  }, [uid]);

  const quote = DAILY_FUN_QUOTES[quoteIdx];
  const challenge = MINI_SAVINGS_CHALLENGES[challengeIdx];

  const handleNextQuote = () => {
    setQuoteIdx((prev) => (prev + 1) % DAILY_FUN_QUOTES.length);
    setCopied(false);
  };

  const handleCopyQuote = async () => {
    const text = `"${quote.quote}" — ${quote.author}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const handleShuffleChallenge = () => {
    let next = Math.floor(Math.random() * MINI_SAVINGS_CHALLENGES.length);
    if (MINI_SAVINGS_CHALLENGES.length > 1 && next === challengeIdx) {
      next = (next + 1) % MINI_SAVINGS_CHALLENGES.length;
    }
    setChallengeIdx(next);
    setJustCompleted(false);
    ambientSoundEngine.playShortChime('tick');
  };

  const handleCompleteChallenge = () => {
    if (justCompleted) return;
    const current = getSavedFunHighScores(uid);
    const nextCount = current.completedChallengesCount + 1;
    saveFunHighScores(uid, {
      ...current,
      completedChallengesCount: nextCount,
    });
    setCompletedCount(nextCount);
    setJustCompleted(true);
    ambientSoundEngine.playShortChime('win');
  };

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-semibold text-ink">Kartu Tantangan Hemat &amp; Quote Harian</h3>
        <p className="text-xs sm:text-sm text-ink-muted">
          Penyemangat singkat harian dan misi hemat ringan yang bisa langsung dicoba bersama keluarga hari ini.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Daily Quote Card */}
        <div className="bg-surface-hover border border-line rounded-xl p-5 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-brand">
              <Quote className="w-4 h-4 shrink-0" />
              <span className="text-xs font-semibold">Quote Keuangan Keluarga</span>
            </div>
            <blockquote className="text-base sm:text-lg font-medium text-ink leading-relaxed">
              &ldquo;{quote.quote}&rdquo;
            </blockquote>
            <p className="text-xs text-ink-subtle">— {quote.author}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-line-subtle">
            <button
              type="button"
              onClick={handleCopyQuote}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-muted rounded-lg transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleNextQuote}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-muted rounded-lg transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Quote Lain</span>
            </button>
          </div>
        </div>

        {/* Mini Savings Challenge Card */}
        <div className="bg-surface-hover border border-line rounded-xl p-5 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-brand">
                <PiggyBank className="w-4 h-4 shrink-0" />
                <span className="text-xs font-semibold">Tantangan Hemat Hari Ini</span>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted tabular-nums">
                <Trophy className="w-3.5 h-3.5 text-amber-500" />
                <span>{completedCount} selesai</span>
              </span>
            </div>

            <div className="space-y-1.5">
              <h4 className="text-base sm:text-lg font-semibold text-ink">{challenge.title}</h4>
              <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                Potensi hemat: ±{formatRupiah(challenge.savingEstimate)}
              </p>
              <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">{challenge.tip}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-line-subtle">
            <button
              type="button"
              onClick={handleCompleteChallenge}
              disabled={justCompleted}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors disabled:opacity-75"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{justCompleted ? 'Tantangan Tercatat!' : 'Tandai Selesai'}</span>
            </button>
            <button
              type="button"
              onClick={handleShuffleChallenge}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-muted rounded-lg transition-colors"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Acak Tantangan Hemat</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
