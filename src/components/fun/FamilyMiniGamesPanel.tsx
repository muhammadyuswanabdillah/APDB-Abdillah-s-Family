import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Coffee,
  Coins,
  Gamepad2,
  Gift,
  Heart,
  Home,
  PiggyBank,
  RotateCcw,
  ShoppingBag,
  Star,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  FINANCIAL_QUIZ_QUESTIONS,
  getSavedFunHighScores,
  saveFunHighScores,
  type FunHighScores,
} from '../../lib/familyFunStorage';
import { ambientSoundEngine } from '../../lib/ambientSoundEngine';

interface FamilyMiniGamesPanelProps {
  uid: string;
}

type MiniGameMode = 'memory' | 'quiz';

interface MemoryCard {
  id: string;
  pairId: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  flipped: boolean;
  matched: boolean;
}

const MEMORY_SYMBOLS = [
  { pairId: 'piggy', label: 'Tabungan', icon: PiggyBank },
  { pairId: 'home', label: 'Rumah', icon: Home },
  { pairId: 'coins', label: 'Koin', icon: Coins },
  { pairId: 'bag', label: 'Belanja', icon: ShoppingBag },
  { pairId: 'gift', label: 'Hadiah', icon: Gift },
  { pairId: 'coffee', label: 'Santai', icon: Coffee },
  { pairId: 'heart', label: 'Keluarga', icon: Heart },
  { pairId: 'star', label: 'Target', icon: Star },
];

function createShuffledDeck(): MemoryCard[] {
  const doubled = [...MEMORY_SYMBOLS, ...MEMORY_SYMBOLS].map((sym, idx) => ({
    id: `${sym.pairId}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    pairId: sym.pairId,
    label: sym.label,
    icon: sym.icon,
    flipped: false,
    matched: false,
  }));

  for (let i = doubled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return doubled;
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function FamilyMiniGamesPanel({ uid }: FamilyMiniGamesPanelProps) {
  const [mode, setMode] = useState<MiniGameMode>('memory');
  const [scores, setScores] = useState<FunHighScores>(() => getSavedFunHighScores(uid));

  // Memory Match state
  const [cards, setCards] = useState<MemoryCard[]>(() => createShuffledDeck());
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [memoryStarted, setMemoryStarted] = useState(false);
  const [memoryWon, setMemoryWon] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  // Quiz state
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  useEffect(() => {
    setScores(getSavedFunHighScores(uid));
  }, [uid]);

  useEffect(() => {
    if (!memoryStarted || memoryWon || mode !== 'memory') return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [memoryStarted, memoryWon, mode]);

  const matchedPairs = useMemo(
    () => cards.filter((c) => c.matched).length / 2,
    [cards],
  );

  const handleResetMemory = () => {
    setCards(createShuffledDeck());
    setSelectedIds([]);
    setMoves(0);
    setElapsedSeconds(0);
    setMemoryStarted(false);
    setMemoryWon(false);
    setIsChecking(false);
  };

  const handleCardClick = (cardId: string) => {
    if (isChecking || memoryWon) return;
    const clicked = cards.find((c) => c.id === cardId);
    if (!clicked || clicked.flipped || clicked.matched) return;
    if (selectedIds.length >= 2) return;

    if (!memoryStarted) {
      setMemoryStarted(true);
    }

    ambientSoundEngine.playShortChime('tick');
    const nextCards = cards.map((c) => (c.id === cardId ? { ...c, flipped: true } : c));
    const nextSelected = [...selectedIds, cardId];
    setCards(nextCards);
    setSelectedIds(nextSelected);

    if (nextSelected.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [firstId, secondId] = nextSelected;
      const first = nextCards.find((c) => c.id === firstId);
      const second = nextCards.find((c) => c.id === secondId);

      if (first && second && first.pairId === second.pairId) {
        const updated = nextCards.map((c) =>
          c.id === firstId || c.id === secondId ? { ...c, matched: true } : c,
        );
        setCards(updated);
        setSelectedIds([]);
        ambientSoundEngine.playShortChime('win');

        if (updated.every((c) => c.matched)) {
          setMemoryWon(true);
          const currentScores = getSavedFunHighScores(uid);
          const isBetterMoves =
            currentScores.memoryBestMoves === 0 || nextMoves < currentScores.memoryBestMoves;
          const isBetterTime =
            currentScores.memoryBestSeconds === 0 || elapsedSeconds < currentScores.memoryBestSeconds;
          if (isBetterMoves || isBetterTime) {
            const nextHigh: FunHighScores = {
              ...currentScores,
              memoryBestMoves: isBetterMoves ? nextMoves : currentScores.memoryBestMoves,
              memoryBestSeconds: isBetterTime ? elapsedSeconds : currentScores.memoryBestSeconds,
            };
            saveFunHighScores(uid, nextHigh);
            setScores(nextHigh);
          }
        }
      } else {
        setIsChecking(true);
        window.setTimeout(() => {
          setCards((prev) =>
            prev.map((c) =>
              c.id === firstId || c.id === secondId ? { ...c, flipped: false } : c,
            ),
          );
          setSelectedIds([]);
          setIsChecking(false);
        }, 720);
      }
    }
  };

  const currentQuestion = FINANCIAL_QUIZ_QUESTIONS[quizIndex];

  const handleSelectQuizOption = (optionIdx: number) => {
    if (selectedOption !== null || quizFinished) return;
    setSelectedOption(optionIdx);
    const isCorrect = optionIdx === currentQuestion.correctIndex;
    if (isCorrect) {
      ambientSoundEngine.playShortChime('win');
      setQuizScore((prev) => prev + 1);
    } else {
      ambientSoundEngine.playShortChime('tick');
    }
  };

  const handleNextQuestion = () => {
    if (quizIndex + 1 >= FINANCIAL_QUIZ_QUESTIONS.length) {
      setQuizFinished(true);
      const currentScores = getSavedFunHighScores(uid);
      if (quizScore > currentScores.quizBestScore) {
        const nextHigh: FunHighScores = {
          ...currentScores,
          quizBestScore: quizScore,
        };
        saveFunHighScores(uid, nextHigh);
        setScores(nextHigh);
      }
      return;
    }
    setQuizIndex((prev) => prev + 1);
    setSelectedOption(null);
  };

  const handleRestartQuiz = () => {
    setQuizIndex(0);
    setSelectedOption(null);
    setQuizScore(0);
    setQuizFinished(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-ink">Mini-Game Keluarga</h3>
          <p className="text-xs sm:text-sm text-ink-muted">
            Latih ingatan dan kenalkan konsep uang secara ringan bersama anak. Rekor tersimpan otomatis di perangkat ini.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-surface-muted rounded-lg self-start">
          <button
            type="button"
            onClick={() => setMode('memory')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-md transition-colors ${
              mode === 'memory' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
            <span>Memory Match</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('quiz')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-md transition-colors ${
              mode === 'quiz' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>Kuis Finansial</span>
          </button>
        </div>
      </div>

      {mode === 'memory' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 bg-surface-hover border border-line rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-ink-muted">
                <span className="tabular-nums">
                  Pasangan: <strong className="text-ink">{matchedPairs}/8</strong>
                </span>
                <span className="tabular-nums">
                  Langkah: <strong className="text-ink">{moves}</strong>
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  <strong className="text-ink">{formatTimer(elapsedSeconds)}</strong>
                </span>
              </div>

              <button
                type="button"
                onClick={handleResetMemory}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-muted rounded-lg transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Acak Ulang</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
              {cards.map((card) => {
                const Icon = card.icon;
                const isRevealed = card.flipped || card.matched;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => handleCardClick(card.id)}
                    aria-label={isRevealed ? card.label : 'Kartu tertutup'}
                    className={`aspect-square min-h-[68px] sm:min-h-[82px] rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-all select-none ${
                      card.matched
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                        : isRevealed
                          ? 'bg-brand-soft border-brand/40 text-brand'
                          : 'bg-surface border-line text-ink-subtle hover:border-brand/40 hover:bg-surface-muted'
                    }`}
                  >
                    {isRevealed ? (
                      <>
                        <Icon className="w-6 h-6 sm:w-7 sm:h-7" />
                        <span className="text-[11px] font-medium leading-none">{card.label}</span>
                      </>
                    ) : (
                      <span className="text-lg font-semibold opacity-50">?</span>
                    )}
                  </button>
                );
              })}
            </div>

            {memoryWon && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                <div className="flex items-center gap-2.5">
                  <Trophy className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <p className="text-sm font-medium text-ink">
                    Selesai dalam <strong className="tabular-nums">{moves}</strong> langkah ({formatTimer(elapsedSeconds)})!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetMemory}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Main Lagi</span>
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 bg-surface-hover border border-line rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2 text-ink">
              <Award className="w-4 h-4 text-brand" />
              <h4 className="text-sm font-semibold">Rekor Terbaik Perangkat</h4>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between py-2 border-b border-line-subtle text-sm">
                <span className="text-ink-muted">Langkah Tersedikit</span>
                <span className="font-semibold text-ink tabular-nums">
                  {scores.memoryBestMoves > 0 ? `${scores.memoryBestMoves} langkah` : 'Belum ada'}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-line-subtle text-sm">
                <span className="text-ink-muted">Waktu Tercepat</span>
                <span className="font-semibold text-ink tabular-nums">
                  {scores.memoryBestSeconds > 0 ? formatTimer(scores.memoryBestSeconds) : 'Belum ada'}
                </span>
              </div>
            </div>
            <p className="text-xs text-ink-subtle leading-relaxed">
              Cocokkan 8 pasang ikon keuangan &amp; rumah tangga secepat mungkin dengan langkah paling sedikit.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 bg-surface-hover border border-line rounded-xl p-4 sm:p-6 space-y-5">
            {quizFinished ? (
              <div className="py-6 text-center space-y-4">
                <div className="w-12 h-12 mx-auto rounded-xl bg-brand-soft text-brand flex items-center justify-center">
                  <Trophy className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-lg font-semibold text-ink">Kuis Selesai!</h4>
                  <p className="text-sm text-ink-muted">
                    Skor akhir:{' '}
                    <strong className="text-ink tabular-nums">
                      {quizScore} / {FINANCIAL_QUIZ_QUESTIONS.length}
                    </strong>
                  </p>
                </div>
                <p className="text-xs sm:text-sm text-ink-subtle max-w-md mx-auto">
                  {quizScore >= 7
                    ? 'Hebat! Pemahaman finansial keluarga sudah sangat kuat.'
                    : quizScore >= 5
                      ? 'Bagus sekali! Sedikit latihan lagi bisa jadi juara hemat.'
                      : 'Awal yang seru! Coba ulangi lagi bersama keluarga sambil berdiskusi.'}
                </p>
                <button
                  type="button"
                  onClick={handleRestartQuiz}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Ulangi Kuis</span>
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                  <span className="tabular-nums">
                    Pertanyaan {quizIndex + 1} dari {FINANCIAL_QUIZ_QUESTIONS.length}
                  </span>
                  <span className="tabular-nums">
                    Skor sementara: <strong className="text-ink">{quizScore}</strong>
                  </span>
                </div>

                <div className="w-full h-1.5 bg-surface-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-brand transition-all duration-300"
                    style={{
                      width: `${((quizIndex + (selectedOption !== null ? 1 : 0)) / FINANCIAL_QUIZ_QUESTIONS.length) * 100}%`,
                    }}
                  />
                </div>

                <h4 className="text-base sm:text-lg font-semibold text-ink leading-snug">
                  {currentQuestion.question}
                </h4>

                <div className="space-y-2.5">
                  {currentQuestion.options.map((opt, idx) => {
                    const isPicked = selectedOption === idx;
                    const isCorrect = idx === currentQuestion.correctIndex;
                    let cls =
                      'bg-surface border-line text-ink hover:bg-surface-muted hover:border-brand/40';
                    if (selectedOption !== null) {
                      if (isCorrect) {
                        cls = 'bg-emerald-500/10 border-emerald-500/40 text-emerald-800 dark:text-emerald-200';
                      } else if (isPicked) {
                        cls = 'bg-rose-500/10 border-rose-500/40 text-rose-800 dark:text-rose-200';
                      } else {
                        cls = 'bg-surface border-line text-ink-subtle opacity-70';
                      }
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={selectedOption !== null}
                        onClick={() => handleSelectQuizOption(idx)}
                        className={`w-full min-h-[46px] px-4 py-3 text-left text-sm font-medium rounded-xl border transition-colors flex items-center justify-between gap-3 ${cls}`}
                      >
                        <span>{opt}</span>
                        {selectedOption !== null && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                        {selectedOption !== null && isPicked && !isCorrect && (
                          <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {selectedOption !== null && (
                  <div className="p-4 rounded-xl bg-surface border border-line space-y-3">
                    <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                      <strong className="text-ink">Penjelasan:</strong> {currentQuestion.explanation}
                    </p>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleNextQuestion}
                        className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors"
                      >
                        <span>
                          {quizIndex + 1 >= FINANCIAL_QUIZ_QUESTIONS.length
                            ? 'Lihat Hasil Akhir'
                            : 'Pertanyaan Berikutnya'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="lg:col-span-4 bg-surface-hover border border-line rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2 text-ink">
              <Award className="w-4 h-4 text-brand" />
              <h4 className="text-sm font-semibold">Rekor Kuis Finansial</h4>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-line-subtle text-sm">
              <span className="text-ink-muted">Skor Tertinggi</span>
              <span className="font-semibold text-ink tabular-nums">
                {scores.quizBestScore} / {FINANCIAL_QUIZ_QUESTIONS.length}
              </span>
            </div>
            <p className="text-xs text-ink-subtle leading-relaxed">
              Berisi {FINANCIAL_QUIZ_QUESTIONS.length} soal seputar tabungan, kebutuhan vs keinginan, dana darurat, dan kebiasaan hemat sehari-hari.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
